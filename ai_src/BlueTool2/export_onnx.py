import os
import torch
from .src.core import Model, YAMLConfig
from .src import DetSolver
import json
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



def load_model(model_name, image_size, class_names):
    current_dir = os.path.dirname(os.path.abspath(__file__))
    model_maps = {
        model: {
            "config": os.path.join(current_dir, f"configs/rtdetrv2/{model}.yml"),
            "pretrained": f"weights/{model}.pth",
            "postprocessor": "RTDETRPostProcessor",
        }
        for model in ["small", "normal", "large"]
    }
    cfg = YAMLConfig(model_maps[model_name]["config"])
    cfg.yaml_cfg["num_classes"] = len(class_names)
    cfg.yaml_cfg["postprocessor"] = model_maps[model_name]["postprocessor"]
    cfg.yaml_cfg["eval_spatial_size"] = [image_size, image_size]
    solver = DetSolver(cfg)
    solver._setup()
    return cfg, solver


def export_onnx(training_path, cfg=None, solver=None):
    try:
        config_path = os.path.join(training_path, "train_config.json")
        output_training_path = os.path.join(training_path, "output_training")
        if not os.path.exists(config_path):
            return False
        config = json.load(open(config_path))
        image_size = config["model"]["image_size"]
        model_name = config["model"]["model_name"]
        class_names = config["dataset"]["class_names"]
        model_path = os.path.join(training_path, "weights/best.pth")
        if not os.path.exists(model_path):
            return False
        onnx_output_path = os.path.join(training_path, "weights/model.onnx")

        checkpoint = torch.load(model_path, map_location='cpu')
        if cfg is None or solver is None:
            cfg, solver = load_model(model_name, image_size, class_names)
        if "ema" in checkpoint:
            solver.model.load_state_dict(checkpoint["ema"]["module"])
        else:
            solver.model.load_state_dict(checkpoint["model"])
        solver.model.eval()
        solver.postprocessor.eval()
        model = Model(solver.model, solver.postprocessor, cfg).to("cpu")
        data = torch.rand(1, 3, image_size, image_size)
        size = torch.tensor([[image_size, image_size]])
        _ = model(data, size)
        input_names = ["images", "orig_target_sizes"]
        if os.path.exists(onnx_output_path):
            os.remove(onnx_output_path)
        _safe_torch_onnx_export(
            model, (data, size), onnx_output_path, input_names=input_names, opset_version=16
        )
        if not os.path.exists(output_training_path):
            os.makedirs(output_training_path, exist_ok=True)
            shutil.copy(config_path, output_training_path)
        dst_onnx = os.path.join(output_training_path, 'model.onnx')
        if os.path.exists(dst_onnx):
            os.remove(dst_onnx)
        shutil.move(onnx_output_path, dst_onnx)
        return True
    except Exception as e:
        traceback.print_exc()
        print(f"ONNX export failed: {e}")
        return False
