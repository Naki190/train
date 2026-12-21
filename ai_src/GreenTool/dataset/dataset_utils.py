from typing import List, Dict
import json
import numpy as np
import cv2
import os
import random


def create_annotation_file(
    dataset_save_path: str,
    train_val_annotation: List[Dict],
    test_annotation: List[Dict],
    train_val_classes_map: Dict[str, str],
    test_classes_map: Dict[str, str],
):

    def process_annotations(
        annotations: List[Dict], class_map: Dict[str, str]
    ) -> List[Dict]:
        processed = []
        for annotation in annotations:
            annotation_data = annotation.annotation_data
            if annotation_data is None:
                continue
            file_path = annotation.url_image[1:]
            if file_path.startswith("/"):
                file_path = file_path[1:]
            label_id = annotation_data[0]["label_id"]
            label_name = class_map[label_id]
            processed.append({"image_path": file_path, "class": label_name})
        return processed
    train_val_annotations = process_annotations(
        train_val_annotation, train_val_classes_map
    )
    train_val_annotation_path = os.path.join(
        dataset_save_path, "train_val_annotation.json"
    )
    test_annotations = process_annotations(test_annotation, test_classes_map)
    test_annotation_path = os.path.join(dataset_save_path, "test_annotation.json")
    for path, data in [
        (train_val_annotation_path, train_val_annotations),
        (test_annotation_path, test_annotations),
    ]:
        with open(path, "w") as f:
            json.dump(data, f)
    n_classes = len(train_val_classes_map)
    images_per_class = 5
    cell_size = 192
    margin = 10
    text_height = 30

    grid_width = (images_per_class * cell_size) + ((images_per_class - 1) * margin)
    grid_height = (n_classes * (cell_size + text_height)) + ((n_classes - 1) * margin)
    grid_image = np.zeros((grid_height, grid_width, 3), dtype=np.uint8)

    class_images = {class_name: [] for class_name in train_val_classes_map.values()}
    for anno in train_val_annotations:
        class_images[anno["class"]].append(anno["image_path"])

    for row, class_name in enumerate(train_val_classes_map.values()):
        images = class_images[class_name]
        random.shuffle(images)
        row_y = row * (cell_size + text_height + margin)
        for col in range(images_per_class):
            if col < len(images):
                img = cv2.imread(images[col])
                if img is not None:
                    h, w = img.shape[:2]
                    aspect = w / h
                    if aspect > 1:  # wider than tall
                        new_w = cell_size
                        new_h = int(cell_size / aspect)
                        pad_top = (cell_size - new_h) // 2
                        pad_bottom = cell_size - new_h - pad_top
                        pad_left = 0
                        pad_right = 0
                    else:
                        new_h = cell_size
                        new_w = int(cell_size * aspect)
                        pad_left = (cell_size - new_w) // 2
                        pad_right = cell_size - new_w - pad_left
                        pad_top = 0
                        pad_bottom = 0

                    img = cv2.resize(img, (new_w, new_h))
                    img = cv2.copyMakeBorder(
                        img,
                        pad_top,
                        pad_bottom,
                        pad_left,
                        pad_right,
                        cv2.BORDER_CONSTANT,
                        value=[0, 0, 0],
                    )
                else:
                    img = np.zeros((cell_size, cell_size, 3), dtype=np.uint8)
            else:
                img = np.zeros((cell_size, cell_size, 3), dtype=np.uint8)

            x1 = col * (cell_size + margin)
            x2 = x1 + cell_size
            y1 = row_y
            y2 = y1 + cell_size
            grid_image[y1:y2, x1:x2] = img

        text_size = cv2.getTextSize(class_name, cv2.FONT_HERSHEY_SIMPLEX, 0.8, 2)[0]
        text_x = (grid_width - text_size[0]) // 2
        text_y = row_y + cell_size + text_height - 10

        text_bg_y1 = row_y + cell_size
        text_bg_y2 = text_bg_y1 + text_height
        grid_image[text_bg_y1:text_bg_y2, :] = [40, 40, 40]

        cv2.putText(
            grid_image,
            class_name,
            (text_x, text_y),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.8,
            (255, 255, 255),
            2,
        )

    sample_path = os.path.join(dataset_save_path, "sample_training.jpg")
    cv2.imwrite(sample_path, grid_image)
    return train_val_annotation_path, test_annotation_path, sample_path
