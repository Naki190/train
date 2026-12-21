import cv2
import numpy as np
import onnxruntime as ort
import os
import json
from typing import List, Dict, Any, Tuple

TOOL_TYPE = "Blue Tool"


class BlueToolPredictor:
    def __init__(self, tool_path: str):
        self.tool_path = tool_path
        self.tool_type = TOOL_TYPE
        self.onnx_file = os.path.join(tool_path, "model.onnx")
        self.config_file = os.path.join(tool_path, "train_config.json")

        with open(self.config_file) as f:
            config = json.load(f)

        self.image_size = config["model"]["image_size"]
        self.class_names = config["dataset"]["class_names"]
        self.input_shape = (self.image_size, self.image_size)
        self.threshold = config["training"]["test_threshold"]
        self.setup()

    def setup(self) -> None:
        providers = ["CUDAExecutionProvider", "CPUExecutionProvider"]
        self.session = ort.InferenceSession(self.onnx_file, providers=providers)
        self.input_names = [input.name for input in self.session.get_inputs()]
        self.output_names = [output.name for output in self.session.get_outputs()]

    def draw(self, image: np.ndarray, dets: List[Dict[str, Any]]) -> np.ndarray:
        img = image.copy()
        for det in dets:
            x1, y1, x2, y2 = map(int, det["box"])
            cv2.rectangle(img, (x1, y1), (x2, y2), (0, 0, 255), 2)
            text = f"{det['class_name']}: {det['score']:.2f}"
            cv2.putText(
                img, text, (x1, y1 - 5), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 255), 1
            )
        return img

    def preprocess(self, image: np.ndarray) -> np.ndarray:
        img = cv2.resize(image, self.input_shape[::-1])
        img = img.astype(np.float32) / 255.0
        return img.transpose(2, 0, 1)[np.newaxis, :]

    def detect_image(self, image: np.ndarray) -> List[Dict[str, Any]]:
        orig_h, orig_w = image.shape[:2]
        image = cv2.resize(image, (self.image_size, self.image_size))
        h, w = image.shape[:2]
        orig_size = np.array([[h, w]], dtype=np.int64)
        preprocess_image = self.preprocess(image)
        outputs = self.session.run(
            None, {"images": preprocess_image, "orig_target_sizes": orig_size}
        )

        labels, boxes, scores = outputs
        output = []

        scale_w = orig_w / self.image_size
        scale_h = orig_h / self.image_size

        # Group detections by class for NMS
        class_boxes = {}
        class_scores = {}
        class_indices = {}

        for i, (label, box, score) in enumerate(zip(labels[0], boxes[0], scores[0])):
            if score > self.threshold:
                x1, y1, x2, y2 = box
                x1 = int(x1 * scale_w)
                y1 = int(y1 * scale_h)
                x2 = int(x2 * scale_w)
                y2 = int(y2 * scale_h)

                class_name = self.class_names[label]
                if class_name not in class_boxes:
                    class_boxes[class_name] = []
                    class_scores[class_name] = []
                    class_indices[class_name] = []

                class_boxes[class_name].append([x1, y1, x2, y2])
                class_scores[class_name].append(score)
                class_indices[class_name].append(i)
        for class_name in class_boxes:
            boxes = np.array(class_boxes[class_name])
            scores = np.array(class_scores[class_name])
            keep_indices = cv2.dnn.NMSBoxes(
                boxes.tolist(), scores.tolist(), self.threshold, 0.45
            )
            if len(keep_indices) > 0:
                if isinstance(keep_indices, tuple):
                    keep_indices = keep_indices[0]
                for idx in keep_indices:
                    box = boxes[idx]
                    output.append(
                        {
                            "box": [
                                max(int(box[0]), 0),
                                max(int(box[1]), 0),
                                min(int(box[2]), orig_w),
                                min(int(box[3]), orig_h),
                            ],
                            "class_name": class_name,
                            "score": round(float(scores[idx]), 2),
                        }
                    )

        return output

    def demo_image(self, image: np.ndarray) -> Tuple[str, np.ndarray]:
        draw_img = image.copy()
        result = self.detect_image(image)

        for res in result:
            box = res["box"]
            cv2.rectangle(draw_img, (box[0], box[1]), (box[2], box[3]), (0, 0, 255), 2)
            cv2.putText(
                draw_img,
                f"{res['class_name']}: {res['score']:.2f}",
                (box[0], box[1]),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.5,
                (255, 0, 0),
                2,
            )

        return f"Num of objects: {len(result)} detected", draw_img

    def predict_image(self, image: np.ndarray, data: dict = {"threshold": 0.5}) -> str:
        dets = self.detect_image(image)
        output = {
            "blue_output": [
                {
                    "class_name": det["class_name"],
                    "score": int(det["score"] * 100),
                    "box": [int(x) for x in det["box"]],
                }
                for det in dets
                if det["score"] * 100 > data["threshold"]
            ]
        }
        return str(output)

    def close(self) -> None:
        del self.session
