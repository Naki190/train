import cv2
import numpy as np
import onnxruntime as ort
import json
import os
import base64

from ai_src.mask_utils import TOOL_MASK_FILENAME, load_exclusion_mask
from ai_src.device_utils import get_ort_providers

TOOL_TYPE = "Seg Tool"


class SegToolPredictor:
    def __init__(self, tool_path):
        self.tool_path = tool_path
        self.tool_type = TOOL_TYPE
        self.onnx_file = os.path.join(tool_path, "model.onnx")
        self.config_file = os.path.join(tool_path, "train_config.json")
        self.exclusion_mask_file = os.path.join(tool_path, TOOL_MASK_FILENAME)
        self.has_exclusion_mask = os.path.exists(self.exclusion_mask_file)
        with open(self.config_file, "r") as f:
            self.class_names = json.load(f)["dataset"]["class_names"]
        self.class_map = {
            i + 1: class_name for i, class_name in enumerate(self.class_names)
        }
        providers = get_ort_providers()
        self.session = ort.InferenceSession(self.onnx_file, providers=providers)
        input_shape = self.session.get_inputs()[0].shape
        self.input_size = (input_shape[3], input_shape[2])
        self._input_excl_mask = (
            load_exclusion_mask(
                self.exclusion_mask_file, (self.input_size[1], self.input_size[0])
            )
            if self.has_exclusion_mask
            else None
        )

    def _get_exclusion_mask(self, target_hw):
        if not self.has_exclusion_mask:
            return None
        return load_exclusion_mask(self.exclusion_mask_file, target_hw)

    def preprocess(self, image):
        image_resized = cv2.resize(image, self.input_size)
        if self._input_excl_mask is not None and np.any(self._input_excl_mask):
            image_resized = image_resized.copy()
            image_resized[self._input_excl_mask > 0] = 0
        image_chw = np.transpose(image_resized, (2, 0, 1))
        image_batch = np.expand_dims(image_chw, axis=0).astype(np.float32)
        return image_batch

    def predict(self, image):
        input_tensor = self.preprocess(image)
        input_name = self.session.get_inputs()[0].name
        output = self.session.run(None, {input_name: input_tensor})[0]
        return output

    def postprocess(self, model_output, original_image_size, threshold=0.5):
        max_probs = np.max(model_output, axis=1)[0]
        below_threshold = max_probs < threshold
        model_output = np.argmax(model_output, axis=1)[0]
        model_output[below_threshold] = 0
        if self._input_excl_mask is not None and np.any(self._input_excl_mask):
            model_output[self._input_excl_mask > 0] = 0
        model_output = model_output.astype(np.uint8)
        kernel_size = 3
        model_output = cv2.GaussianBlur(model_output, (kernel_size, kernel_size), 0)
        model_output = cv2.resize(
            model_output, original_image_size, interpolation=cv2.INTER_LINEAR
        )
        if self.has_exclusion_mask:
            excl = self._get_exclusion_mask(
                (original_image_size[1], original_image_size[0])
            )
            if excl is not None and np.any(excl):
                model_output[excl > 0] = 0
        return model_output

    def mask_to_polygons(self, mask, min_area=100):
        polygons = []
        for class_id in range(1, len(self.class_names) + 1):
            binary_mask = (mask == class_id).astype(np.uint8)
            contours, _ = cv2.findContours(
                binary_mask, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE
            )
            for contour in contours:
                polygon = contour.reshape(-1, 2).tolist()
                temp_mask = np.zeros_like(binary_mask)
                cv2.fillPoly(temp_mask, [contour], 1)
                area = cv2.countNonZero(cv2.bitwise_and(temp_mask, binary_mask))
                area_contour = cv2.contourArea(contour)
                x_min = int(np.min(contour[:, :, 0]))
                y_min = int(np.min(contour[:, :, 1]))
                x_max = int(np.max(contour[:, :, 0]))
                y_max = int(np.max(contour[:, :, 1]))
                if (
                    len(polygon) >= 3
                    and area >= min_area
                    and area_contour > 0
                    and area / area_contour >= 0.8
                ):
                    polygons.append(
                        {
                            "class_name": self.class_names[class_id - 1],
                            "polygon": polygon,
                            "area": area,
                            "box": [int(x_min), int(y_min), int(x_max), int(y_max)],
                        }
                    )
        return polygons

    def polygon_to_mask(self, polygons, image_shape):
        mask = np.zeros(image_shape, dtype=np.uint8)
        for poly_data in polygons:
            class_name = poly_data["class_name"]
            polygon = poly_data["polygon"]
            class_id = [k for k, v in enumerate(self.class_names) if v == class_name][0]
            cv2.fillPoly(mask, [np.array(polygon, dtype=np.int32)], class_id)
        return mask

    def draw_polygons(self, image, polygons, alpha=0.5):
        overlay = image.copy()
        colors = [
            (255, 0, 0),
            (0, 255, 0),
            (0, 0, 255),
            (255, 255, 0),
            (255, 0, 255),
            (0, 255, 255),
            (128, 0, 0),
            (0, 128, 0),
            (0, 0, 128),
        ]

        for poly_data in polygons:
            class_name = poly_data["class_name"]
            polygon = poly_data["polygon"]
            box = poly_data["box"]
            area = poly_data["area"]
            class_id = [k for k, v in enumerate(self.class_names) if v == class_name][0]
            color = colors[class_id % len(colors)]
            cv2.fillPoly(overlay, [np.array(polygon, dtype=np.int32)], color)
            cv2.polylines(overlay, [np.array(polygon, dtype=np.int32)], True, color, 2)
            cv2.rectangle(overlay, (box[0], box[1]), (box[2], box[3]), color, 2)
            text = f"{class_name}: {area}"
            cv2.putText(
                overlay,
                text,
                (box[0], box[1] - 10),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.5,
                color,
                2,
            )

        output = cv2.addWeighted(overlay, alpha, image, 1 - alpha, 0)
        return output

    def image_to_base64(self, image):
        _, img_encoded = cv2.imencode(".png", image)
        return base64.b64encode(img_encoded).decode("utf-8")

    def demo_image(self, image):
        original_image = image.copy()
        original_image_size = (image.shape[1], image.shape[0])
        model_output = self.predict(image)
        mask = self.postprocess(model_output, original_image_size)
        polygons = self.mask_to_polygons(mask)
        vis = self.draw_polygons(original_image, polygons)
        results = []
        for poly_data in polygons:
            results.append(
                {
                    "class_name": poly_data["class_name"],
                    "box": poly_data["box"],
                    "area": poly_data["area"],
                }
            )
        return str(results), vis

    def predict_image(self, image, data={"min_area": 1000}):
        min_area = data["min_area"]
        original_image_size = (image.shape[1], image.shape[0])
        model_output = self.predict(image)
        mask = self.postprocess(model_output, original_image_size)
        polygons = self.mask_to_polygons(mask, min_area)
        output = {"seg_output": polygons}
        return str(output)

    def close(self):
        del self.session
