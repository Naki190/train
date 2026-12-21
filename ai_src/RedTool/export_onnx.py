import torch
import torch.nn.functional as F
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
                k: (
                    v.float()
                    if isinstance(v, torch.Tensor) and v.is_floating_point()
                    else v
                )
                for k, v in inner.items()
            }
        return sd
    if isinstance(sd, dict):
        return {
            k: (
                v.float()
                if isinstance(v, torch.Tensor) and v.is_floating_point()
                else v
            )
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


class _RedToolONNXExportWrapper(torch.nn.Module):
    """
    ONNX export wrapper for Multi-Label RedTool:
    - Optionally bakes shared (H, W) or per-channel (N, H, W) exclusion mask into the graph.
    - When collapse_channels=True (default for N > 1), reduces (B, N, H, W) defect logits
      to (B, 1, H, W) via max over channels AFTER per-channel masking.
      Because sigmoid is strictly monotonic, max_c sigmoid(z_c) == sigmoid(max_c z_c),
      so external 1-channel runtimes (e.g. HPTM) detect ALL defect classes seamlessly
      with zero Softmax competition and zero runtime code changes.
    """

    def __init__(
        self,
        base_model: torch.nn.Module,
        valid_mask_np: np.ndarray = None,
        collapse_channels: bool = False,
    ):
        super().__init__()
        self.base_model = base_model
        self.collapse_channels = bool(collapse_channels)
        self.has_mask = valid_mask_np is not None

        if valid_mask_np is not None:
            if valid_mask_np.ndim == 2:
                out_valid_t = (
                    torch.from_numpy(valid_mask_np.astype(np.float32))
                    .unsqueeze(0)
                    .unsqueeze(0)
                )  # (1, 1, H, W)
                in_valid_t = out_valid_t
            else:
                out_valid_t = torch.from_numpy(
                    valid_mask_np.astype(np.float32)
                ).unsqueeze(0)  # (1, N, H, W)
                # Only zero input pixels excluded by ALL defect channels
                in_valid_t, _ = torch.max(out_valid_t, dim=1, keepdim=True)  # (1, 1, H, W)

            excl_bias = -20.0 * (1.0 - out_valid_t)
            self.register_buffer("in_valid_mask", in_valid_t)
            self.register_buffer("out_valid_mask", out_valid_t)
            self.register_buffer("excl_logit_bias", excl_bias)

    def forward(self, x):
        if self.has_mask:
            masked_x = x * self.in_valid_mask
            mask, classification, focused_feature_map = self.base_model(masked_x)
            masked_logits = mask * self.out_valid_mask + self.excl_logit_bias
            feat_h = int(focused_feature_map.shape[2])
            feat_w = int(focused_feature_map.shape[3])
            valid_feat = F.interpolate(
                self.in_valid_mask, size=(feat_h, feat_w), mode="nearest"
            )
            masked_feature = focused_feature_map * valid_feat
        else:
            masked_logits, classification, masked_feature = self.base_model(x)

        if self.collapse_channels:
            masked_logits, _ = torch.max(masked_logits, dim=1, keepdim=True)

        return masked_logits, classification, masked_feature


def load_model(model_path, model_name, num_defect_classes=1):
    model_name_map = {
        "small": "resnet18",
        "normal": "resnext50_32x4d",
        "large": "resnext101_32x8d",
    }
    model = CustomModel(
        model_name_map[model_name], num_defect_classes=max(1, int(num_defect_classes))
    )
    model.load_state_dict(_load_state_dict_fp32(model_path))
    return model


def _load_per_channel_valid_mask(excl_mask_path, class_names, image_size):
    """
    Support optional per-class masks `_masks/_mask_<class_name>.png` alongside shared `_dataset_mask.png`.
    Returns (H, W) or (N, H, W) float32 valid_mask array, or None if no exclusion mask is active.
    """
    shared_excl = (
        load_exclusion_mask(excl_mask_path, (image_size, image_size))
        if excl_mask_path
        else np.zeros((image_size, image_size), dtype=np.uint8)
    )
    if len(class_names) > 1 and excl_mask_path:
        mask_dir = os.path.dirname(excl_mask_path)
        per_ch_paths = [
            os.path.join(mask_dir, f"_mask_{cname}.png") for cname in class_names
        ]
        if any(os.path.exists(p) for p in per_ch_paths):
            valid_channels = []
            any_excl = False
            for p in per_ch_paths:
                ch_excl = (
                    load_exclusion_mask(p, (image_size, image_size))
                    if os.path.exists(p)
                    else shared_excl
                )
                if np.any(ch_excl):
                    any_excl = True
                valid_channels.append(1.0 - ch_excl.astype(np.float32))
            if any_excl:
                return np.stack(valid_channels, axis=0)  # (N, H, W)
            return None

    if np.any(shared_excl):
        return 1.0 - shared_excl.astype(np.float32)  # (H, W)
    return None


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
        class_names = config.get("dataset", {}).get("class_names") or ["NG"]
        num_defect_classes = int(
            config["model"].get("num_defect_classes", len(class_names))
        )
        model_path = os.path.join(training_path, "weights", "best.pth")
        if model is None:
            if not os.path.exists(model_path):
                _log_export_error(training_path, f"best.pth not found at {model_path}")
                return False
            model = load_model(
                model_path, model_name, num_defect_classes=num_defect_classes
            )
        if os.path.exists(onnx_output_path):
            os.remove(onnx_output_path)

        model.eval()
        model.to("cpu")

        excl_mask_path = find_exclusion_mask_for_training(training_path, config)
        valid_mask_np = _load_per_channel_valid_mask(
            excl_mask_path, class_names, image_size
        )
        collapse_channels = num_defect_classes > 1
        if valid_mask_np is not None or collapse_channels:
            export_model = _RedToolONNXExportWrapper(
                model,
                valid_mask_np=valid_mask_np,
                collapse_channels=collapse_channels,
            )
            export_model.eval().to("cpu")
        else:
            export_model = model

        dummy_input = torch.randn(1, 3, image_size, image_size).to("cpu")
        _safe_torch_onnx_export(
            export_model,
            dummy_input,
            onnx_output_path,
            export_params=True,
            opset_version=11,
            do_constant_folding=True,
            input_names=["input"],
            output_names=["mask", "classifier", "feature"],
            dynamic_axes={
                "input": {0: "batch_size"},
                "mask": {0: "batch_size"},
                "classifier": {0: "batch_size"},
                "feature": {0: "batch_size"},
            },
        )

        os.makedirs(output_training_path, exist_ok=True)
        shutil.copy(
            config_path, os.path.join(output_training_path, "train_config.json")
        )
        dst_onnx = os.path.join(output_training_path, "model.onnx")
        if os.path.exists(dst_onnx):
            os.remove(dst_onnx)
        shutil.move(onnx_output_path, dst_onnx)
        return True
    except Exception:
        _log_export_error(training_path, traceback.format_exc())
        return False
