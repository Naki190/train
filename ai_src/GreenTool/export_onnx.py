import torch
import os
import json
import numpy as np
from .models import CustomModel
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


class _MaskedGreenToolONNX(torch.nn.Module):
    """Bake dataset exclusion mask directly into GreenTool ONNX graph (input masking)."""

    def __init__(self, base_model: torch.nn.Module, valid_mask_np: np.ndarray):
        super().__init__()
        self.base_model = base_model
        valid_t = torch.from_numpy(valid_mask_np.astype(np.float32)).unsqueeze(0).unsqueeze(0)
        self.register_buffer("valid_mask", valid_t)

    def forward(self, x):
        return self.base_model(x * self.valid_mask)


def load_model(model_name: str, class_names: list, model_path: str):
    model = CustomModel(model_name, len(class_names)).get_model()
    ckpt = _load_state_dict_fp32(model_path)
    state_dict = ckpt["state_dict"] if isinstance(ckpt, dict) and "state_dict" in ckpt else ckpt
    model.load_state_dict(state_dict)
    return model


def export_onnx(training_path: str, model: torch.nn.Module = None):
    try:
        config_path = os.path.join(training_path, "train_config.json")
        output_path = os.path.join(training_path, "output_training")
        model_path = os.path.join(training_path, "weights", "best.pth")
        onnx_path = os.path.join(training_path, "weights", "model.onnx")
        if not os.path.exists(config_path) or not os.path.exists(model_path):
            return False
        with open(config_path, "r", encoding="utf-8") as f:
            config = json.load(f)
        image_size = int(config["dataset"]["image_size"][0])
        model_name = config["model"]["model_name"]
        class_names = config["dataset"]["class_names"]

        if model is None:
            model = load_model(model_name, class_names, str(model_path))
        model.eval().cpu()

        export_model = model
        excl_mask_path = find_exclusion_mask_for_training(training_path, config)
        if excl_mask_path:
            excl_mask = load_exclusion_mask(excl_mask_path, (image_size, image_size))
            if np.any(excl_mask):
                valid_mask_np = (1.0 - excl_mask.astype(np.float32))
                export_model = _MaskedGreenToolONNX(model, valid_mask_np)
                export_model.eval().cpu()

        dummy_input = torch.randn(
            1, 3, image_size, image_size, requires_grad=True
        ).cpu()
        _safe_torch_onnx_export(
            export_model,
            dummy_input,
            onnx_path,
            export_params=True,
            opset_version=11,
            do_constant_folding=True,
            input_names=["input"],
            output_names=["feature_map", "output"],
            dynamic_axes={
                "input": {0: "batch_size"},
                "feature_map": {0: "batch_size"},
                "output": {0: "batch_size"},
            },
        )
        os.makedirs(output_path, exist_ok=True)
        shutil.copy(config_path, os.path.join(output_path, "train_config.json"))
        dst_onnx = os.path.join(output_path, "model.onnx")
        if os.path.exists(dst_onnx):
            os.remove(dst_onnx)
        shutil.move(onnx_path, dst_onnx)
        return True
    except Exception:
        _log_export_error(training_path, traceback.format_exc())
        return False
