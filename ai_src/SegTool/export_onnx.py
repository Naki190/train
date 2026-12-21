import torch
import os
import json
import numpy as np
from .custom_model import CustomModel
from ai_src.mask_utils import find_exclusion_mask_for_training, load_exclusion_mask
import shutil
import traceback
import inspect


def _safe_torch_onnx_export(model, args, f, **kwargs):
    """Force legacy TorchScript ONNX exporter (dynamo=False) on PyTorch >= 2.6 so onnxscript is not required."""
    sig = inspect.signature(torch.onnx.export)
    if "dynamo" in sig.parameters and "dynamo" not in kwargs:
        kwargs["dynamo"] = False
    return torch.onnx.export(model, args, f, **kwargs)


def _load_state_dict_fp32(path):
    sd = torch.load(path, map_location="cpu")
    if isinstance(sd, dict) and "state_dict" in sd:
        inner = sd["state_dict"]
        if isinstance(inner, dict):
            sd["state_dict"] = {
                k: (v.float() if isinstance(v, torch.Tensor) and v.is_floating_point() else v)
                for k, v in inner.items()
            }
        return sd
    if isinstance(sd, dict):
        return {
            k: (v.float() if isinstance(v, torch.Tensor) and v.is_floating_point() else v)
            for k, v in sd.items()
        }
    return sd


def _log_export_error(training_path, err_text):
    print(err_text)
    try:
        log_path = os.path.join(training_path, "logs", "training.log")
        os.makedirs(os.path.dirname(log_path), exist_ok=True)
        with open(log_path, "a", encoding="utf-8") as lf:
            lf.write(f"[ONNX EXPORT ERROR]\n{err_text}\n")
    except Exception:
        pass


class _MaskedSegToolONNX(torch.nn.Module):
    """Bake dataset exclusion mask directly into SegTool ONNX graph (input + output logits)."""

    def __init__(self, base_model: torch.nn.Module, valid_mask_np: np.ndarray, num_channels: int):
        super().__init__()
        self.base_model = base_model
        valid_t = torch.from_numpy(valid_mask_np.astype(np.float32)).unsqueeze(0).unsqueeze(0)
        excl = 1.0 - valid_t
        bias = torch.zeros((1, num_channels, valid_t.shape[2], valid_t.shape[3]), dtype=torch.float32)
        bias[:, 0:1, :, :] = 20.0 * excl
        if num_channels > 1:
            bias[:, 1:, :, :] = -20.0 * excl
        self.register_buffer("valid_mask", valid_t)
        self.register_buffer("excl_class_bias", bias)

    def forward(self, x):
        masked_x = x * self.valid_mask
        logits = self.base_model(masked_x)
        masked_logits = logits * self.valid_mask + self.excl_class_bias
        return torch.softmax(masked_logits, dim=1)


def load_model(model_path, model_name, class_names):
    arch = "Unet"
    if model_name == "small":
        backbone = "resnet18"
    elif model_name == "normal":
        backbone = "resnext50_32x4d"
    elif model_name == "large":
        backbone = "resnext101_32x8d"
    model = CustomModel(arch, backbone, in_channels=3, out_classes=len(class_names) + 1)
    model.load_state_dict(_load_state_dict_fp32(model_path))
    return model


def export_onnx(training_path, model=None):
    try:
        config_path = os.path.join(training_path, "train_config.json")
        if not os.path.exists(config_path):
            return False
        output_training_path = os.path.join(training_path, "output_training")
        onnx_output_path = os.path.join(training_path, "weights", "model.onnx")

        with open(config_path, "r", encoding="utf-8") as f:
            config = json.load(f)
        model_name = config["model"]["model_name"]
        image_size = int(config["model"]["image_size"])
        class_names = config["dataset"]["class_names"]
        model_path = os.path.join(training_path, "weights", "best.pth")
        if not os.path.exists(model_path):
            _log_export_error(training_path, f"best.pth not found at {model_path}")
            return False
        if model is None:
            model = load_model(model_path, model_name, class_names)
        if os.path.exists(onnx_output_path):
            os.remove(onnx_output_path)

        model.eval()
        model.to("cpu")

        class _ProbSegToolONNX(torch.nn.Module):
            def __init__(self, base_model: torch.nn.Module):
                super().__init__()
                self.base_model = base_model

            def forward(self, x):
                return torch.softmax(self.base_model(x), dim=1)

        export_model = _ProbSegToolONNX(model)
        excl_mask_path = find_exclusion_mask_for_training(training_path, config)
        if excl_mask_path:
            excl_mask = load_exclusion_mask(excl_mask_path, (image_size, image_size))
            if np.any(excl_mask):
                valid_mask_np = (1.0 - excl_mask.astype(np.float32))
                export_model = _MaskedSegToolONNX(model, valid_mask_np, len(class_names) + 1)
        export_model.eval().to("cpu")

        _safe_torch_onnx_export(
            export_model,
            torch.randn(1, 3, image_size, image_size).to("cpu"),
            onnx_output_path,
            opset_version=11,
            do_constant_folding=True,
        )

        os.makedirs(output_training_path, exist_ok=True)
        shutil.copy(config_path, os.path.join(output_training_path, "train_config.json"))
        dst_onnx = os.path.join(output_training_path, "model.onnx")
        if os.path.exists(dst_onnx):
            os.remove(dst_onnx)
        shutil.move(onnx_output_path, dst_onnx)
        return True
    except Exception:
        _log_export_error(training_path, traceback.format_exc())
        return False
