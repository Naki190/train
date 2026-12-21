import torch
import torch.nn as nn
import torch.nn.functional as F
import random
import os
import cv2
from .utils import get_heatmap
from .tools import GradCAM, Reporter
from typing import List


def testing(
    model: nn.Module,
    test_loader: torch.utils.data.DataLoader,
    threshold: float,
    reporter: Reporter,
    device: torch.device = torch.device("cuda" if torch.cuda.is_available() else "cpu"),
    classes_map: List[str] = None,
    is_heatmap: bool = True,
    heatmap_ratio: float = 0.1,
):
    model.eval().to(device)
    model_dict = {
        "type": "resnet",
        "layer_name": "layer4",
        "input_size": (224, 224),
    }
    gradcam = (
        GradCAM(model_dict, model.base_model, True)
        if hasattr(model.base_model, "layer4")
        else None
    )
    class_map_reverse = {v: k for k, v in classes_map.items()}
    main_label_name = "NG"
    main_label_idx = None
    for i, (key, value) in enumerate(class_map_reverse.items()):
        if value.lower() == main_label_name.lower():
            main_label_idx = i

    y_true = []
    y_pred = []
    y_true_threshold = []

    for inputs, labels, paths in test_loader:
        inputs = inputs.to(device)
        outputs = model(inputs, return_feature_map=False)
        outputs = F.softmax(outputs, dim=1)
        predictions = torch.argmax(outputs, 1)
        y_true.extend(labels.numpy().astype(int))
        y_pred.extend(predictions.cpu().numpy().astype(int))
        for i, output in enumerate(outputs):
            pred = int(predictions[i])
            label = int(labels[i])
            label_name_pred = class_map_reverse[pred]
            label_name_true = class_map_reverse[label]
            score = output[pred].item()
            y_true_threshold.append(pred if score > threshold else 1000)
            if gradcam is not None and ((is_heatmap and random.random() < heatmap_ratio) or pred != label):
                heatmap = get_heatmap(
                    paths[i], inputs[i], main_label_idx, gradcam, device
                )
                if pred != label:
                    color = (0, 0, 255)
                else:
                    color = (0, 255, 0)
                text = f"pred: {label_name_pred} {score:.2f} true: {label_name_true}"
                cv2.putText(
                    heatmap, text, (10, 50), cv2.FONT_HERSHEY_SIMPLEX, 1.5, color, 3
                )
                height, width = heatmap.shape[:2]
                heatmap = cv2.resize(heatmap, (int(width * 640 / height), 640))
                image_name = os.path.basename(paths[i]).replace(".png", ".jpg")
                cv2.imwrite(
                    os.path.join(
                        reporter.heatmap_output_path,
                        f"{image_name}",
                    ),
                    heatmap,
                )

    reporter.export_result_test(
        y_true, y_pred, y_true_threshold, threshold, classes_map
    )

    return reporter.heatmap_output_path
