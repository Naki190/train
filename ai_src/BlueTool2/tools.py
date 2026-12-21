import cv2
import numpy as np
import random
import os
from PIL import Image


def get_image_size(image_path):
    try:
        image = Image.open(image_path)
        return image.height, image.width
    except Exception as e:
        print(f"Error getting image size: {e}")
        return 0, 0


def convert_to_coco_format(annotations, class_maps, category_map=None):
    coco_format = {"images": [], "annotations": [], "categories": []}
    if category_map is None:
        category_map = {}
        for index, (id, class_name) in enumerate(class_maps.items()):
            coco_format["categories"].append({"id": index, "name": class_name})
            category_map[class_name] = index
    else:
        for category in category_map:
            coco_format["categories"].append(
                {"id": category_map[category], "name": category}
            )
    annotation_id = 1
    image_id = 1
    image_annotations = {}
    file_to_image_id = {}
    for annotation in annotations:
        file_path = annotation.url_image[1:]
        if file_path.startswith("/"):
            file_path = file_path[1:]

        annotation_data = annotation.annotation_data
        if annotation_data is None:
            continue
        if file_path not in file_to_image_id:
            height, width = get_image_size(file_path)
            if height == 0 or width == 0:
                continue
            image = {
                "id": image_id,
                "file_name": file_path,
                "width": width,
                "height": height,
            }
            coco_format["images"].append(image)
            file_to_image_id[file_path] = image_id
            image_annotations[image_id] = []
            image_id += 1
        for annotation in annotation_data:
            curr_image_id = file_to_image_id[file_path]
            if "label_id" not in annotation:
                continue
            category_name = class_maps[annotation["label_id"]]
            if category_name not in category_map:
                category_id = len(category_map)
                category_map[category_name] = category_id
                coco_format["categories"].append(
                    {"id": category_id, "name": category_name}
                )
            box = annotation["data"]
            x1, y1, w, h = box["x"], box["y"], box["width"], box["height"]
            x2 = x1 + w
            y2 = y1 + h
            if x1 > x2:
                x1, x2 = x2, x1
            if y1 > y2:
                y1, y2 = y2, y1
            bbox = [x1, y1, x2 - x1, y2 - y1]
            annotation = {
                "id": annotation_id,
                "image_id": curr_image_id,
                "category_id": category_map[category_name],
                "bbox": bbox,
                "area": bbox[2] * bbox[3],
                "iscrowd": 0,
            }
            coco_format["annotations"].append(annotation)
            image_annotations[curr_image_id].append(
                {
                    "bbox": {"x1": x1, "y1": y1, "x2": x2, "y2": y2},
                    "category": category_name,
                }
            )
            annotation_id += 1

    sample_image = np.zeros((960, 960, 3), dtype=np.uint8)
    if len(image_annotations) > 0:
        category_colors = {}
        for category in category_map:
            color = (
                random.randint(0, 255),
                random.randint(0, 255),
                random.randint(0, 255),
            )
            category_colors[category] = color
        sample_ids = random.sample(
            list(image_annotations.keys()), min(9, len(image_annotations))
        )
        cell_size = 320
        for idx, img_id in enumerate(sample_ids):
            row = idx // 3
            col = idx % 3
            img = cv2.imread(coco_format["images"][img_id - 1]["file_name"])
            img = cv2.resize(img, (cell_size, cell_size))
            for ann in image_annotations[img_id]:
                bbox = ann["bbox"]
                category = ann["category"]
                color = category_colors[category]
                x1 = int(
                    bbox["x1"] * cell_size / coco_format["images"][img_id - 1]["width"]
                )
                y1 = int(
                    bbox["y1"] * cell_size / coco_format["images"][img_id - 1]["height"]
                )
                x2 = int(
                    bbox["x2"] * cell_size / coco_format["images"][img_id - 1]["width"]
                )
                y2 = int(
                    bbox["y2"] * cell_size / coco_format["images"][img_id - 1]["height"]
                )
                cv2.rectangle(img, (x1, y1), (x2, y2), color, 2)
                cv2.putText(
                    img, category, (x1, y1 - 5), cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 1
                )
            y_start = row * cell_size
            x_start = col * cell_size
            sample_image[
                y_start : y_start + cell_size, x_start : x_start + cell_size
            ] = img
    return coco_format, sample_image, category_map
