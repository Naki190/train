import cv2
import os
import numpy as np
import random
from PIL import Image
import matplotlib.pyplot as plt
import matplotlib

from ai_src.mask_utils import prune_old_epoch_dirs

matplotlib.use("Agg")
import warnings

warnings.filterwarnings(
    "ignore", message="No contour levels were found within the data range"
)


def get_gradcam(original_image, feature_map):
    feature_map = feature_map.cpu().detach().float().numpy()
    weights = np.mean(feature_map, axis=(1, 2))
    cam = np.sum(weights[:, None, None] * feature_map, axis=0)
    cam = (cam - np.min(cam)) / (np.max(cam) - np.min(cam) + 1e-8)
    original_image = cv2.cvtColor(original_image.copy(), cv2.COLOR_BGR2RGB)
    cam = cv2.resize(cam, (original_image.shape[1], original_image.shape[0]))
    heatmap = cv2.applyColorMap(np.uint8(255 * (1 - cam)), cv2.COLORMAP_JET)
    return cv2.addWeighted(original_image, 0.7, heatmap, 0.3, 0)


def _collapse_mask_for_vis(mask_arr):
    """Collapse (C, H, W) or (1, H, W) or (H, W) mask to 2D (H, W) for matplotlib visualization."""
    arr = np.asarray(mask_arr, dtype=np.float32)
    if arr.ndim == 3:
        if arr.shape[0] == 1:
            return arr[0]
        return np.max(arr, axis=0)
    return arr.squeeze()


def save_wrong_samples(
    samples,
    wrong_val_image_dir,
    epoch=0,
    data_dir=None,
):
    is_epoch_dir = data_dir is None
    if data_dir is None:
        data_dir = os.path.join(wrong_val_image_dir, f"epoch_{epoch}")
    os.makedirs(data_dir, exist_ok=True)

    for i, sample in enumerate(samples):
        (
            image,
            class_pred,
            label,
            score_pred,
            feature_map,
            prob_mask,
            true_mask,
            image_path,
        ) = sample
        image = image.cpu().detach().float().permute(1, 2, 0).numpy()
        img_range = image.max() - image.min()
        image = (image - image.min()) / (img_range if img_range > 1e-8 else 1.0)
        image = (image * 255).astype(np.uint8)
        image = cv2.cvtColor(image, cv2.COLOR_RGB2BGR)
        gradcam_result = get_gradcam(image, feature_map)
        true_mask_2d = _collapse_mask_for_vis(true_mask.cpu().detach().float().numpy())
        pred_mask_2d = _collapse_mask_for_vis(prob_mask.cpu().detach().float().numpy())
        class_pred = int(class_pred.item())
        score_pred = float(score_pred.item())
        label = int(label.item())
        label_name = "NG" if label == 0 else "OK"
        pred_name = "NG" if class_pred == 0 else "OK"
        fig, axes = plt.subplots(1, 4, figsize=(16, 4))

        axes[0].imshow(image)
        axes[0].set_title(
            "Original Image " + os.path.basename(image_path), fontsize=11, pad=8
        )
        axes[0].set_xlabel(f"Ground Truth: {label_name}", fontsize=9)

        axes[1].imshow(image)
        axes[1].imshow(true_mask_2d, alpha=0.5, cmap="jet")
        axes[1].set_title("Ground Truth Mask", fontsize=11, pad=8)
        axes[1].set_xlabel(f"Ground Truth: {label_name}", fontsize=9)

        axes[2].imshow(image)
        axes[2].imshow(pred_mask_2d, alpha=0.5, cmap="jet")
        if np.any(pred_mask_2d > 0) and np.any(pred_mask_2d < 1):
            axes[2].contour(pred_mask_2d, levels=[0.5], colors="r", linewidths=2)
        axes[2].set_title("Predicted Mask", fontsize=11, pad=8)
        axes[2].set_xlabel(f"Prediction: {pred_name} ({score_pred:.1%})", fontsize=9)

        axes[3].imshow(gradcam_result)
        axes[3].set_title("Attention Map", fontsize=11, pad=8)
        axes[3].set_xlabel("Model Focus Areas", fontsize=9)

        for ax in axes:
            ax.set_xticks([])
            ax.set_yticks([])

        plt.tight_layout()
        plt.savefig(f"{data_dir}/{i}.jpg", bbox_inches="tight", dpi=100)
        plt.close(fig)

    if is_epoch_dir:
        prune_old_epoch_dirs(wrong_val_image_dir, keep_last=2)


def get_image_size(image_path):
    try:
        with Image.open(image_path) as image:
            return image.height, image.width
    except Exception as e:
        print(f"Error getting image size: {e}")
        return 0, 0


def _resolve_class_name(item, classes_map):
    if not isinstance(item, dict):
        return "NG"
    label_id = item.get("label_id")
    if label_id is not None and classes_map:
        if label_id in classes_map:
            return str(classes_map[label_id])
        if str(label_id) in classes_map:
            return str(classes_map[str(label_id)])
    if item.get("label_name"):
        return str(item["label_name"])
    if item.get("class_name"):
        return str(item["class_name"])
    return "NG"


def red_mask_to_polygons(height, width, annotation_data, classes_map=None, min_area=0):
    """
    Convert RedTool / SegTool annotation_data into per-class polygons.
    Supports both legacy single-class ("NG") and multi-label (N independent defect channels).
    """
    polygons = []
    if not annotation_data or height <= 0 or width <= 0:
        return polygons

    class_masks = {}

    def _get_mask(cname):
        if cname not in class_masks:
            class_masks[cname] = np.zeros((height, width), dtype=np.uint8)
        return class_masks[cname]

    def _resolve_stamp_class(point, default_cname):
        tag_obj = point.get("tag")
        if isinstance(tag_obj, dict):
            tid = tag_obj.get("id")
            if tid is not None and classes_map:
                if tid in classes_map:
                    return str(classes_map[tid])
                if str(tid) in classes_map:
                    return str(classes_map[str(tid)])
            if tag_obj.get("name"):
                return str(tag_obj["name"])
        return default_cname

    def _draw_mask_stamps(default_cname, stamps):
        for point in stamps or []:
            if not isinstance(point, dict):
                continue
            if point.get("mode") == "erase":
                continue
            stamp_cname = _resolve_stamp_class(point, default_cname)
            target_mask = _get_mask(stamp_cname)
            w_pt = float(point.get("width", 0))
            h_pt = float(point.get("height", 0))
            x = float(point.get("x", 0))
            y = float(point.get("y", 0))
            x1 = max(0, min(width, int(round(x))))
            y1 = max(0, min(height, int(round(y))))
            x2 = max(0, min(width, int(round(x + w_pt))))
            y2 = max(0, min(height, int(round(y + h_pt))))
            if x2 > x1 and y2 > y1:
                target_mask[y1:y2, x1:x2] = 1

    def _draw_points(mask, points):
        if not points:
            return
        pts = np.array(
            [[float(p["x"]), float(p["y"])] for p in points],
            dtype=np.int32,
        )
        if len(pts) >= 3:
            cv2.fillPoly(mask, [pts], 1)

    if isinstance(annotation_data, dict):
        cname = _resolve_class_name(annotation_data, classes_map)
        if "mask" in annotation_data:
            _draw_mask_stamps(cname, annotation_data.get("mask"))
        elif "points" in annotation_data:
            _draw_points(_get_mask(cname), annotation_data.get("points"))
    elif isinstance(annotation_data, list):
        for item in annotation_data:
            if not isinstance(item, dict):
                continue
            cname = _resolve_class_name(item, classes_map)
            data_field = item.get("data", item)
            if isinstance(data_field, dict) and "mask" in data_field:
                _draw_mask_stamps(cname, data_field.get("mask"))
            elif isinstance(data_field, dict) and "points" in data_field:
                _draw_points(_get_mask(cname), data_field.get("points"))
            elif "x" in item and "y" in item and "width" in item and "height" in item:
                _draw_mask_stamps(cname, [item])

    close_kernel = np.ones((3, 3), dtype=np.uint8)
    for cname, mask in class_masks.items():
        binary_mask = (mask == 1).astype(np.uint8)
        if not np.any(binary_mask):
            continue
        # Seal 1px sub-pixel rounding seams between adjacent spans so contiguous defects stay unified
        binary_mask = cv2.morphologyEx(binary_mask, cv2.MORPH_CLOSE, close_kernel)
        contours, _ = cv2.findContours(
            binary_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
        )
        for contour in contours:
            polygon = contour.reshape(-1, 2).tolist()
            temp_mask = np.zeros_like(binary_mask)
            cv2.fillPoly(temp_mask, [contour], 1)
            area = cv2.countNonZero(cv2.bitwise_and(temp_mask, binary_mask))
            area_contour = cv2.contourArea(contour)
            x_min = int(np.min(contour[:, :, 0]))
            y_min = int(np.min(contour[:, :, 1]))
            x_max = int(np.max(contour[:, :, 0]))
            y_max = int(np.max(contour[:, :, 1]))
            if (
                len(polygon) >= 3
                and area >= min_area
                and area_contour > 0
                and area / area_contour >= 0.8
            ):
                polygons.append(
                    {
                        "class_name": cname,
                        "polygon": polygon,
                        "area": area,
                        "box": [int(x_min), int(y_min), int(x_max), int(y_max)],
                    }
                )
    return polygons


def convert_polygon_to_coco(annotations, classes_map=None, category_map=None):
    """
    Convert RedTool annotations to multi-class COCO format.
    - If classes_map has multiple classes (e.g. 3 defect types), creates 1 category per defect class
      in deterministic order so each class maps to an independent Sigmoid channel.
    - If classes_map is empty or annotations have no label_id, defaults to single class ["NG"].
    """
    coco_format = {"images": [], "annotations": [], "categories": []}
    if category_map is None:
        category_map = {}
        if classes_map:
            for cname in classes_map.values():
                cname_str = str(cname)
                if cname_str not in category_map:
                    cid = len(category_map) + 1
                    category_map[cname_str] = cid
                    coco_format["categories"].append({"id": cid, "name": cname_str})
    else:
        category_map = dict(category_map)
        for cname, cid in sorted(category_map.items(), key=lambda x: x[1]):
            coco_format["categories"].append({"id": cid, "name": cname})

    file_to_image_id = {}
    image_annotations = {}
    annotation_id = 1
    image_id = 1

    for annotation in annotations or []:
        file_path = annotation.url_image[1:]
        if file_path.startswith("/"):
            file_path = file_path[1:]
        annotation_data = annotation.annotation_data
        if annotation_data is None:
            continue

        if file_path not in file_to_image_id:
            height, width = get_image_size(file_path)
            if width == 0 or height == 0:
                continue
            file_to_image_id[file_path] = image_id
            image_id += 1
            image = {
                "id": file_to_image_id[file_path],
                "file_name": file_path,
                "width": width,
                "height": height,
            }
            coco_format["images"].append(image)
            image_annotations[file_to_image_id[file_path]] = []
        else:
            img = next(
                img
                for img in coco_format["images"]
                if img["id"] == file_to_image_id[file_path]
            )
            height, width = img["height"], img["width"]

        polygons = red_mask_to_polygons(height, width, annotation_data, classes_map=classes_map)
        for polygon in polygons:
            category_name = polygon["class_name"]
            if category_name not in category_map:
                cid = len(category_map) + 1
                category_map[category_name] = cid
                coco_format["categories"].append({"id": cid, "name": category_name})
            category_id = category_map[category_name]

            points = polygon["polygon"]
            segmentation = points
            x_coords = [p[0] for p in points]
            y_coords = [p[1] for p in points]

            x_min = min(x_coords)
            y_min = min(y_coords)
            bbox_width = max(x_coords) - x_min
            bbox_height = max(y_coords) - y_min
            bbox = [x_min, y_min, bbox_width, bbox_height]

            ann_obj = {
                "id": annotation_id,
                "image_id": file_to_image_id[file_path],
                "category_id": category_id,
                "segmentation": [segmentation],
                "bbox": bbox,
                "area": bbox_width * bbox_height,
                "iscrowd": 0,
            }
            coco_format["annotations"].append(ann_obj)
            image_annotations[file_to_image_id[file_path]].append(
                {
                    "category": category_name,
                    "bbox": bbox,
                    "segmentation": segmentation,
                }
            )
            annotation_id += 1

    # Fallback if no categories were discovered
    if not coco_format["categories"]:
        category_map["NG"] = 1
        coco_format["categories"].append({"id": 1, "name": "NG"})

    sample_image = np.zeros((960, 960, 3), dtype=np.uint8)
    if len(image_annotations) > 0:
        category_colors = {}
        for category in category_map:
            color = (
                random.randint(50, 255),
                random.randint(50, 255),
                random.randint(50, 255),
            )
            category_colors[category] = color
        sample_ids = random.sample(
            list(image_annotations.keys()), min(9, len(image_annotations))
        )

        cell_size = 320
        for idx, img_id in enumerate(sample_ids):
            row = idx // 3
            col = idx % 3
            img_data = next(
                img for img in coco_format["images"] if img["id"] == img_id
            )
            img = cv2.imread(img_data["file_name"])
            if img is None:
                continue
            img = cv2.resize(img, (cell_size, cell_size))
            mask = np.zeros_like(img)
            for ann in image_annotations[img_id]:
                category_name = ann["category"]
                color = category_colors[category_name]
                points = np.array(ann["segmentation"]).reshape((-1, 2))
                points = (
                    points
                    * cell_size
                    / np.array([img_data["width"], img_data["height"]])
                )
                points = points.astype(np.int32)
                cv2.fillPoly(mask, [points], color)
                bbox = ann["bbox"]
                x1 = int(bbox[0] * cell_size / img_data["width"])
                y1 = int(bbox[1] * cell_size / img_data["height"])
                cv2.putText(
                    img,
                    category_name,
                    (x1, max(y1 - 5, 15)),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.5,
                    color,
                    2,
                )
            img = cv2.addWeighted(img, 0.7, mask, 0.3, 0)
            y_start = row * cell_size
            x_start = col * cell_size
            sample_image[
                y_start : y_start + cell_size, x_start : x_start + cell_size
            ] = img

    return coco_format, sample_image, category_map
