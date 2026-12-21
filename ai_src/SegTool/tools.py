import cv2
import os
import numpy as np
import random
from PIL import Image


def get_image_size(image_path):
    try:
        image = Image.open(image_path)
        return image.height, image.width
    except Exception as e:
        print(f"Error getting image size: {e}")
        return 0, 0


def convert_polygon_to_coco(annotations, classes_map, category_map=None):
    coco_format = {"images": [], "annotations": [], "categories": []}
    if category_map is None:
        category_map = {}
    else:
        for category in category_map:
            coco_format["categories"].append(
                {"id": category_map[category], "name": category}
            )
    file_to_image_id = {}
    image_annotations = {}
    annotation_id = 1
    image_id = 1

    for annotation in annotations:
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
        for annotation in annotation_data:
            if "label_id" not in annotation:
                continue
            category_name = classes_map[annotation["label_id"]]
            points = annotation["data"]["points"]

            if category_name not in category_map:
                category_id = len(category_map) + 1
                category_map[category_name] = category_id
                coco_format["categories"].append(
                    {"id": category_id, "name": category_name}
                )
            else:
                category_id = category_map[category_name]

            segmentation = [[p["x"], p["y"]] for p in points]
            x_coords = [p["x"] for p in points]
            y_coords = [p["y"] for p in points]

            x_min = min(x_coords)
            y_min = min(y_coords)
            bbox_width = max(x_coords) - x_min
            bbox_height = max(y_coords) - y_min
            bbox = [x_min, y_min, bbox_width, bbox_height]

            annotation = {
                "id": annotation_id,
                "image_id": file_to_image_id[file_path],
                "category_id": category_id,
                "segmentation": [segmentation],
                "bbox": bbox,
                "area": bbox_width * bbox_height,
                "iscrowd": 0,
            }
            coco_format["annotations"].append(annotation)
            image_annotations[file_to_image_id[file_path]].append(
                {
                    "category": category_name,
                    "bbox": bbox,
                    "segmentation": segmentation,
                }
            )
            annotation_id += 1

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
            img_data = next(img for img in coco_format["images"] if img["id"] == img_id)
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
