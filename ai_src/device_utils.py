import os
import torch


def is_rocm() -> bool:
    return bool(getattr(torch.version, "hip", None))


def get_compute_device():
    """
    Auto-detect best available compute device:
      1. AMD ROCm (PyTorch HIP) or NVIDIA CUDA -> torch.device("cuda:0")
      2. AMD/Intel/NVIDIA DirectML (torch-directml) -> torch_directml.device()
      3. Fallback -> torch.device("cpu")
    """
    if torch.cuda.is_available():
        return torch.device("cuda:0")
    try:
        import torch_directml  # type: ignore

        return torch_directml.device()
    except Exception:
        return torch.device("cpu")


def get_device_label(device) -> str:
    if device.type == "cuda":
        name = torch.cuda.get_device_name(0)
        backend = "AMD ROCm (HIP)" if is_rocm() else "NVIDIA CUDA"
        return f"{name} [{backend}]"
    if device.type != "cpu":
        return f"DirectML ({device})"
    return "CPU"


def configure_backend_for_device(device) -> None:
    """
    On NVIDIA CUDA, cudnn.benchmark speeds up fixed-size convolutions.
    On AMD ROCm (especially RX 7600 / gfx1102 on Windows), MIOpen exhaustive
    benchmarking can cause long stalls on epoch 1, so keep it disabled.
    """
    if device.type == "cuda":
        torch.backends.cudnn.benchmark = not is_rocm()


def detect_amp_config(device, logger=None):
    """
    Return (amp_dtype, scaler) tuned for AMD RX 7600 (ROCm / DirectML) and NVIDIA GPUs.
    Set env AMD_DISABLE_AMP=1 to force pure FP32 on AMD if needed.
    """
    def _log(msg: str):
        if logger is not None:
            logger.info(msg)
        else:
            print(msg)

    if device.type != "cuda":
        if device.type != "cpu":
            _log("DirectML device detected: AMP disabled (running FP32).")
        return None, None

    gpu_name = torch.cuda.get_device_name(device)
    if is_rocm():
        if os.environ.get("AMD_DISABLE_AMP", "0").strip() == "1":
            _log(f"AMD ROCm '{gpu_name}': AMP disabled by AMD_DISABLE_AMP=1 (FP32).")
            return None, None
        from torch.cuda.amp import GradScaler

        _log(f"AMD ROCm '{gpu_name}': float16 AMP enabled + GradScaler.")
        return torch.float16, GradScaler()

    cc_major, cc_minor = torch.cuda.get_device_capability(device)
    if cc_major >= 8:
        _log(f"NVIDIA '{gpu_name}' [cc={cc_major}.{cc_minor}]: bfloat16 AMP enabled.")
        return torch.bfloat16, None
    if cc_major >= 7:
        from torch.cuda.amp import GradScaler

        _log(f"NVIDIA '{gpu_name}' [cc={cc_major}.{cc_minor}]: float16 AMP + GradScaler.")
        return torch.float16, GradScaler()
    _log(f"NVIDIA '{gpu_name}' [cc={cc_major}.{cc_minor}]: AMP disabled (FP32).")
    return None, None


def get_ort_providers():
    """
    Select ONNX Runtime Execution Providers in priority order for AMD RX 7600 / NVIDIA / CPU.
    """
    import onnxruntime as ort

    available = set(ort.get_available_providers())
    preferred = [
        "ROCMExecutionProvider",
        "MIGraphXExecutionProvider",
        "DmlExecutionProvider",
        "CUDAExecutionProvider",
        "CPUExecutionProvider",
    ]
    selected = [p for p in preferred if p in available]
    return selected or ["CPUExecutionProvider"]
