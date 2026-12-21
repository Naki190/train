import cv2
import numpy as np
import onnxruntime as ort
import json
import os
import base64

from ai_src.mask_utils import TOOL_MASK_FILENAME, load_exclusion_mask
from ai_src.device_utils import get_ort_providers

TOOL_TYPE = "Red Tool"

DEFECT_COLORS_BGR = [
    (0, 0, 255),      # Red
    (0, 165, 255),    # Orange
    (255, 0, 255),    # Magenta
    (0, 255, 255),    # Yellow
    (255, 255, 0),    # Cyan
    (0, 255, 0),      # Green
    (255, 0, 128),    # Purple
    (128, 0, 255),    # Pink
]


class RedToolPredictor:
    def __init__(self, tool_path):
        self.tool_path = tool_path
        self.tool_type = TOOL_TYPE
        self.onnx_file = os.path.join(tool_path, "model.onnx")
        self.config_file = os.path.join(tool_path, "train_config.json")
        self.exclusion_mask_file = os.path.join(tool_path, TOOL_MASK_FILENAME)
        self.has_exclusion_mask = os.path.exists(self.exclusion_mask_file)
        self.class_names = ["NG", "OK"]
        self.class_map = {0: "NG", 1: "OK"}
        providers = get_ort_providers()
        self.session = ort.InferenceSession(self.onnx_file, providers=providers)
        input_shape = self.session.get_inputs()[0].shape
        self.input_size = (input_shape[3], input_shape[2])

        output_shape = self.session.get_outputs()[0].shape
        onnx_channels = (
            int(output_shape[1])
            if len(output_shape) >= 2 and isinstance(output_shape[1], int)
            else 1
        )

        with open(self.config_file, "r") as f:
            cfg = json.load(f)
        self.test_threshold = cfg.get("training", {}).get("test_threshold", 0.5)
        cfg_defect_names = cfg.get("dataset", {}).get("class_names") or ["NG"]
        if len(cfg_defect_names) == onnx_channels:
            self.defect_class_names = [str(c) for c in cfg_defect_names]
        elif onnx_channels == 1:
            self.defect_class_names = (
                [str(cfg_defect_names[0])] if len(cfg_defect_names) == 1 else ["NG"]
            )
        else:
            self.defect_class_names = [f"NG_{i + 1}" for i in range(onnx_channels)]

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
        outputs = self.session.run(None, {input_name: input_tensor})

        logits_masks = outputs[0]  # (1, N, H, W)
        output_classifications = outputs[1]
        prob_masks = 1.0 / (1.0 + np.exp(-np.clip(logits_masks, -50.0, 50.0)))
        if self._input_excl_mask is not None and np.any(self._input_excl_mask):
            prob_masks = prob_masks.copy()
            prob_masks[:, :, self._input_excl_mask > 0] = 0.0
        exp_outputs = np.exp(
            output_classifications
            - np.max(output_classifications, axis=1, keepdims=True)
        )
        class_probs = exp_outputs / np.sum(exp_outputs, axis=1, keepdims=True)
        class_predictions = np.argmax(class_probs, axis=1)
        score_predictions = np.max(class_probs, axis=1)

        return {
            "prob_masks": prob_masks,
            "class_predictions": class_predictions,
            "score_predictions": score_predictions,
        }

    def postprocess(self, model_output, original_image_size, threshold=0.5):
        """
        Returns:
          - 2D uint8 mask (H, W) when N == 1 (100% backwards-compatible)
          - 3D uint8 mask (N, H, W) when N > 1 (one independent binary mask per defect channel)
        """
        prob_masks = model_output["prob_masks"][0]  # (N, h, w)
        num_channels = prob_masks.shape[0]
        excl = (
            self._get_exclusion_mask((original_image_size[1], original_image_size[0]))
            if self.has_exclusion_mask
            else None
        )

        channel_masks = []
        for c in range(num_channels):
            pm = (prob_masks[c] > threshold).astype(np.uint8)
            pm = cv2.resize(pm, original_image_size, interpolation=cv2.INTER_LINEAR)
            pm = cv2.GaussianBlur(pm, (3, 3), 0)
            pm = (pm > 0.5).astype(np.uint8)
            if excl is not None and np.any(excl):
                pm[excl > 0] = 0
            channel_masks.append(pm)

        if num_channels == 1:
            return channel_masks[0]
        return np.stack(channel_masks, axis=0)

    def mask_to_polygons(self, mask, min_area=100):
        polygons = []
        if mask.ndim == 2:
            masks_iter = [(0, mask)]
        else:
            masks_iter = [(c, mask[c]) for c in range(mask.shape[0])]

        for ch_idx, ch_mask in masks_iter:
            cname = (
                self.defect_class_names[ch_idx]
                if ch_idx < len(self.defect_class_names)
                else f"NG_{ch_idx + 1}"
            )
            binary_mask = (ch_mask > 0).astype(np.uint8)
            if not np.any(binary_mask):
                continue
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
                            "class_name": cname,
                            "channel_id": ch_idx,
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
            if class_name in self.defect_class_names:
                class_id = self.defect_class_names.index(class_name)
            else:
                class_id = 0
            cv2.fillPoly(mask, [np.array(polygon, dtype=np.int32)], class_id + 1)
        return mask

    def draw_polygons(self, image, polygons, alpha=0.5):
        overlay = image.copy()

        for poly_data in polygons:
            class_name = poly_data["class_name"]
            polygon = poly_data["polygon"]
            box = poly_data["box"]
            area = poly_data["area"]
            ch_idx = poly_data.get("channel_id", 0)
            color = DEFECT_COLORS_BGR[ch_idx % len(DEFECT_COLORS_BGR)]
            cv2.fillPoly(overlay, [np.array(polygon, dtype=np.int32)], color)
            cv2.polylines(overlay, [np.array(polygon, dtype=np.int32)], True, color, 2)
            cv2.rectangle(overlay, (box[0], box[1]), (box[2], box[3]), color, 2)
            text = f"{class_name}: {area}"
            cv2.putText(
                overlay,
                text,
                (box[0], max(box[1] - 10, 15)),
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
        mask = self.postprocess(model_output, original_image_size, self.test_threshold)
        polygons = self.mask_to_polygons(mask, 50)
        vis = self.draw_polygons(original_image, polygons)
        class_pred = model_output["class_predictions"][0]
        score_pred = model_output["score_predictions"][0]
        class_name = self.class_names[class_pred]
        cv2.putText(
            vis,
            f"Class: {class_name} ({score_pred:.2f})",
            (10, 30),
            cv2.FONT_HERSHEY_SIMPLEX,
            1,
            (255, 0, 0),
            2,
        )

        results = []
        for poly_data in polygons:
            results.append(
                {
                    "class_name": poly_data["class_name"],
                    "channel_id": poly_data.get("channel_id", 0),
                    "box": poly_data["box"],
                    "area": poly_data["area"],
                }
            )
        return str(results), vis

    def predict_image(self, image, data={"min_area": 50}):
        min_area = data["min_area"]
        original_image_size = (image.shape[1], image.shape[0])
        model_output = self.predict(image)
        mask = self.postprocess(model_output, original_image_size, self.test_threshold)
        polygons = self.mask_to_polygons(mask, min_area)
        class_pred = model_output["class_predictions"][0]
        score_pred = model_output["score_predictions"][0]
        class_name = self.class_names[class_pred]

        output = {
            "red_output": {
                "polygons": polygons,
                "class_name": class_name,
                "score": int(float(score_pred) * 100),
            },
        }
        return str(output)

    def close(self):
        del self.session
