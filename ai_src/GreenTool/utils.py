import torch
import torch.nn as nn
import numpy as np
from typing import Tuple
import cv2
from .tools import GradCAM


def get_heatmap(
    path: str,
    input_tensor: torch.Tensor,
    class_idx: int,
    grad_cam: GradCAM,
    device: torch.device,
) -> np.ndarray:
    img = cv2.imread(path)
    shape = img.shape[:2]

    input_tensor = input_tensor.unsqueeze(0).to(device)
    mask, _ = grad_cam(input_tensor, class_idx)

    mask = mask.cpu().numpy()
    heatmap = cv2.applyColorMap(np.uint8(255 * mask.squeeze()), cv2.COLORMAP_JET)
    heatmap = cv2.resize(heatmap, (shape[1], shape[0]))

    result = cv2.addWeighted(heatmap, 0.4, img, 0.6, 0)
    return np.hstack((img, result))
