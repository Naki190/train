import os
import cv2
import onnxruntime
import json
import numpy as np
from ai_src.device_utils import get_ort_providers

TOOL_TYPE = "Green Tool"


class GreenToolPredictor:
    def __init__(self, tool_path):
        self.tool_path = tool_path
        self.image_size = (224, 224)
        self.input_mean = [0.485, 0.456, 0.406]
        self.input_std = [0.229, 0.224, 0.225]
        self.tool_type = TOOL_TYPE
        self.onnx_file = os.path.join(tool_path, "model.onnx")
        self.config_file = os.path.join(tool_path, "train_config.json")
        self.class_map = json.load(open(self.config_file, "r"))["dataset"]["class_map"]
        self.class_names = list(self.class_map.keys())
        self.class_id_to_name = {v: k for k, v in self.class_map.items()}
        self.ort_session = onnxruntime.InferenceSession(
            self.onnx_file, providers=get_ort_providers()
        )

    def softmax(self, x):
        return np.exp(x) / np.sum(np.exp(x))

    def predict_image(self, image, data=None):
        data = self.preprocess_image(image)
        result = self.ort_session.run(None, {"input": data})
        feature_map = result[0]
        result = self.softmax(result[1])[0]
        max_index = np.argmax(result)
        class_name = self.class_id_to_name[max_index]
        score = int(float(result[max_index]) * 100)
        output = {"green_output": {"class_name": class_name, "score": score}}
        return str(output)

    def preprocess_image(self, image):
        image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
        resized_image = cv2.resize(image, self.image_size)
        normalized_image = resized_image / 255.0
        normalized_image = (normalized_image - self.input_mean) / self.input_std
        chw_image = np.transpose(normalized_image, (2, 0, 1))
        input_tensor = chw_image.astype(np.float32)
        input_tensor = np.expand_dims(input_tensor, axis=0)
        return input_tensor

 

    def get_gradcam(self, original_image, feature_map):
        if len(feature_map.shape) != 4:
            raise ValueError(
                "Feature map must have 4 dimensions (batch, channels, height, width)."
            )
        feature_map = feature_map[0]
        gradients = np.ones_like(feature_map)
        weights = np.mean(gradients, axis=(1, 2))
        cam = np.sum(weights[:, None, None] * feature_map, axis=0)
        cam = np.maximum(cam, 0)
        cam = (cam - np.min(cam)) / (np.max(cam) - np.min(cam) + 1e-8)
        original_image = cv2.cvtColor(original_image, cv2.COLOR_BGR2RGB)
        cam = cv2.resize(cam, (original_image.shape[1], original_image.shape[0]))
        heatmap = cv2.applyColorMap(np.uint8(255 * cam), cv2.COLORMAP_JET)
        heatmap = cv2.cvtColor(heatmap, cv2.COLOR_BGR2RGB)
        overlay = cv2.addWeighted(original_image, 0.6, heatmap, 0.4, 0)
        return cv2.cvtColor(overlay, cv2.COLOR_RGB2BGR)

    def demo_image(self, image):
        data = self.preprocess_image(image.copy())
        result = self.ort_session.run(None, {"input": data})
        feature_map = result[0]
        result = self.softmax(result[1])[0]
        max_index = np.argmax(result)
        class_name = self.class_id_to_name[max_index]
        score = int(float(result[max_index]) * 100)
        gradcam = self.get_gradcam(image, feature_map)
        result_text = "class: " + class_name + " score: " + str(score)
        return result_text, gradcam

    def predict_images(self, images):
        data = [self.preprocess_image(image) for image in images]
        data = np.concatenate(data, axis=0)
        results = self.ort_session.run(None, {"input": data})
        outputs = []
        for result in results:
            class_name = self.class_id_to_name[result[0].argmax()]
            score = self.softmax(result[0])[class_name]
            outputs.append({"class_name": class_name, "score": int(score * 100)})
        return outputs

    def close(self):
        del self.ort_session
