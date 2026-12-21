import os
import json
import shutil
import base64
import cv2
import numpy as np
import torch


MASKS_SUBDIR = "_masks"
DATASET_MASK_FILENAME = "_dataset_mask.png"
TOOL_MASK_FILENAME = "exclusion_mask.png"


def hardlink_or_copy(src: str, dst: str) -> None:
    """Create a hard link to save disk space (0 extra bytes on same drive); fallback to copy."""
    if not os.path.exists(src):
        return
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    if os.path.exists(dst):
        try:
            os.remove(dst)
        except OSError:
            pass
    try:
        os.link(src, dst)
    except OSError:
        shutil.copy2(src, dst)


def prune_old_epoch_dirs(wrong_val_image_dir: str, keep_last: int = 2) -> None:
    """Keep only the latest `keep_last` epoch_* folders in val_wrong_images to prevent disk bloat."""
    if not wrong_val_image_dir or not os.path.isdir(wrong_val_image_dir):
        return
    epoch_dirs = []
    for name in os.listdir(wrong_val_image_dir):
        full_path = os.path.join(wrong_val_image_dir, name)
        if os.path.isdir(full_path) and name.startswith("epoch_"):
            try:
                ep = int(name.split("_", 1)[1])
                epoch_dirs.append((ep, full_path))
            except ValueError:
                continue
    epoch_dirs.sort(key=lambda x: x[0])
    if len(epoch_dirs) > keep_last:
        for _, old_dir in epoch_dirs[:-keep_last]:
            shutil.rmtree(old_dir, ignore_errors=True)


def cleanup_training_weights(model_dir: str, keep_best_fp16: bool = True) -> None:
    """
    Reclaim disk space after ONNX export:
    - Always remove redundant last.pth.
    - Convert best.pth to FP16 (~50% smaller) for future fine-tuning, or delete it if keep_best_fp16=False.
    """
    if not model_dir or not os.path.isdir(model_dir):
        return
    last_pth = os.path.join(model_dir, "last.pth")
    if os.path.exists(last_pth):
        try:
            os.remove(last_pth)
        except OSError:
            pass

    best_pth = os.path.join(model_dir, "best.pth")
    if not os.path.exists(best_pth):
        return

    delete_pth = os.environ.get("DELETE_PTH_AFTER_EXPORT", "0").strip() == "1"
    if delete_pth or not keep_best_fp16:
        try:
            os.remove(best_pth)
        except OSError:
            pass
        return

    try:
        ckpt = torch.load(best_pth, map_location="cpu")
        if isinstance(ckpt, dict) and "state_dict" in ckpt and isinstance(ckpt["state_dict"], dict):
            ckpt["state_dict"] = {
                k: (v.half() if isinstance(v, torch.Tensor) and v.is_floating_point() else v)
                for k, v in ckpt["state_dict"].items()
            }
            torch.save(ckpt, best_pth)
        elif isinstance(ckpt, dict):
            fp16_sd = {
                k: (v.half() if isinstance(v, torch.Tensor) and v.is_floating_point() else v)
                for k, v in ckpt.items()
            }
            torch.save(fp16_sd, best_pth)
    except Exception:
        pass


def get_mask_dir_for_image(image_path: str) -> str:
    return os.path.join(os.path.dirname(image_path), MASKS_SUBDIR)


def resolve_exclusion_mask_path(image_path: str) -> str | None:
    """
    Resolve exclusion mask PNG for a dataset image:
    1. Per-image mask: <dataset_dir>/_masks/<image_filename>.png
    2. Dataset-wide mask: <dataset_dir>/_masks/_dataset_mask.png
    """
    if not image_path:
        return None
    norm_path = image_path[1:] if image_path.startswith("/") else image_path
    mask_dir = get_mask_dir_for_image(norm_path)
    if not os.path.isdir(mask_dir):
        return None
    per_image = os.path.join(mask_dir, f"{os.path.basename(norm_path)}.png")
    if os.path.exists(per_image):
        return per_image
    dataset_mask = os.path.join(mask_dir, DATASET_MASK_FILENAME)
    if os.path.exists(dataset_mask):
        return dataset_mask
    return None


def find_dataset_exclusion_mask(annotations) -> str | None:
    """Find dataset-level exclusion mask (or first available per-image mask) for bundling into runtime tool."""
    if not annotations:
        return None
    first_per_image = None
    for ann in annotations:
        url = getattr(ann, "url_image", None)
        if not url and isinstance(ann, dict):
            url = ann.get("url_image") or ann.get("file_name") or ann.get("image_path")
        if not url:
            continue
        norm_path = url[1:] if url.startswith("/") else url
        mask_dir = get_mask_dir_for_image(norm_path)
        dataset_mask = os.path.join(mask_dir, DATASET_MASK_FILENAME)
        if os.path.exists(dataset_mask):
            return dataset_mask
        if first_per_image is None:
            per_image = os.path.join(mask_dir, f"{os.path.basename(norm_path)}.png")
            if os.path.exists(per_image):
                first_per_image = per_image
    return first_per_image


def find_exclusion_mask_for_training(training_path: str, config: dict | None = None) -> str | None:
    """
    Locate exclusion mask PNG for a training run so ONNX export can bake it directly into model.onnx.
    Checks:
      1. <training_path>/output_training/exclusion_mask.png
      2. Dataset _masks/_dataset_mask.png (or per-image mask) via train_val_annotation.json
    """
    bundled = os.path.join(training_path, "output_training", TOOL_MASK_FILENAME)
    if os.path.exists(bundled):
        return bundled

    candidate_ann_paths = []
    if isinstance(config, dict):
        ds = config.get("dataset") or {}
        ann_path = ds.get("train_val_annotation_path")
        if ann_path:
            candidate_ann_paths.append(ann_path)
    candidate_ann_paths.append(os.path.join(training_path, "train_val_annotation.json"))

    for ann_path in candidate_ann_paths:
        if not ann_path or not os.path.exists(ann_path):
            continue
        try:
            with open(ann_path, "r", encoding="utf-8") as f:
                data = json.load(f)
            images = []
            if isinstance(data, dict) and isinstance(data.get("images"), list):
                images = data["images"]
            elif isinstance(data, list):
                images = data
            found = find_dataset_exclusion_mask(images)
            if found and os.path.exists(found):
                return found
        except Exception:
            continue
    return None


def load_exclusion_mask(mask_path: str | None, target_hw: tuple[int, int]) -> np.ndarray:
    """
    Load binary exclusion mask as uint8 array of shape (H, W) with values in {0, 1}.
    1 = masked (ignored) region, 0 = active inspection region.
    """
    h, w = target_hw
    if not mask_path or not os.path.exists(mask_path):
        return np.zeros((h, w), dtype=np.uint8)
    mask = cv2.imread(mask_path, cv2.IMREAD_GRAYSCALE)
    if mask is None:
        try:
            mask = cv2.imdecode(np.fromfile(mask_path, dtype=np.uint8), cv2.IMREAD_GRAYSCALE)
        except Exception:
            mask = None
    if mask is None:
        return np.zeros((h, w), dtype=np.uint8)
    if mask.shape[0] != h or mask.shape[1] != w:
        mask = cv2.resize(mask, (w, h), interpolation=cv2.INTER_NEAREST)
    return (mask > 127).astype(np.uint8)


def save_exclusion_mask_base64(mask_base64: str, dst_path: str) -> bool:
    """Decode base64 PNG (with or without data URL header) and save as compact 1-channel binary PNG."""
    if not mask_base64:
        return False
    if "," in mask_base64:
        mask_base64 = mask_base64.split(",", 1)[1]
    raw = base64.b64decode(mask_base64)
    arr = np.frombuffer(raw, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_UNCHANGED)
    if img is None:
        return False
    if img.ndim == 3:
        if img.shape[2] == 4:
            alpha = img[:, :, 3]
            gray = cv2.cvtColor(img[:, :, :3], cv2.COLOR_BGR2GRAY)
            if np.any(alpha < 250):
                # Transparent PNG: mask is non-transparent pixels (prefer white if present)
                binary = ((alpha > 10) & (gray > 127)).astype(np.uint8) * 255
                if not np.any(binary):
                    binary = (alpha > 10).astype(np.uint8) * 255
            else:
                # Opaque RGBA PNG from canvas.toDataURL(): white = masked, black = active
                binary = (gray > 127).astype(np.uint8) * 255
        else:
            gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
            binary = (gray > 127).astype(np.uint8) * 255
    else:
        binary = (img > 127).astype(np.uint8) * 255

    os.makedirs(os.path.dirname(dst_path), exist_ok=True)
    # Save with maximum PNG compression (tiny ~5-15KB for binary mask)
    ok, encoded = cv2.imencode(".png", binary, [cv2.IMWRITE_PNG_COMPRESSION, 9])
    if not ok:
        return False
    with open(dst_path, "wb") as f:
        f.write(encoded.tobytes())
    return True


def encode_mask_to_base64(mask_path: str) -> str | None:
    if not mask_path or not os.path.exists(mask_path):
        return None
    with open(mask_path, "rb") as f:
        b64 = base64.b64encode(f.read()).decode("utf-8")
    return f"data:image/png;base64,{b64}"
