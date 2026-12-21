import json
from torch.utils.data import Dataset as BaseDataset
import os
import cv2
import numpy as np

from ai_src.mask_utils import resolve_exclusion_mask_path, load_exclusion_mask


class CustomDataset(BaseDataset):
    def __init__(self, annotation_path, augmentation=None):
        self.annotation_path = annotation_path
        with open(self.annotation_path, "r") as f:
            self.coco_data = json.load(f)
        self.class_map = {
            cls["id"] + 1: cls["name"] for cls in self.coco_data["categories"]
        }
        self.image_ids = [img["id"] for img in self.coco_data["images"]]
        self.augmentation = augmentation
        self.annotations = {}
        for ann in self.coco_data["annotations"]:
            if ann["image_id"] not in self.annotations:
                self.annotations[ann["image_id"]] = []
            self.annotations[ann["image_id"]].append(ann)

    def __getitem__(self, i):
        img_info = self.coco_data["images"][i]
        anns = self.annotations.get(img_info["id"], [])
        image_path = img_info["file_name"].replace("\\", "/")
        image = cv2.imread(image_path)
        if image is None:
            try:
                image = cv2.imdecode(
                    np.fromfile(image_path, dtype=np.uint8), cv2.IMREAD_COLOR
                )
            except Exception:
                image = None

        if image is None:
            try:
                from PIL import Image, ImageFile

                ImageFile.LOAD_TRUNCATED_IMAGES = True
                with Image.open(image_path) as pil_img:
                    image = cv2.cvtColor(
                        np.array(pil_img.convert("RGB")), cv2.COLOR_RGB2BGR
                    )
            except Exception:
                image = None

        if image is None:
            raise FileNotFoundError(
                f"Cannot load image at path: '{image_path}'. "
                f"Please check if the image file exists on this machine or if the dataset path is valid."
            )

        mask = np.zeros(image.shape[:2], dtype=np.uint8)
        for ann in anns:
            if "segmentation" in ann:
                segmentation = ann["segmentation"]
                if isinstance(segmentation, list):
                    for segment in segmentation:
                        polygon = np.array(segment).reshape((-1, 2))
                        cv2.fillPoly(mask, [np.int32(polygon)], ann["category_id"])

        excl_path = resolve_exclusion_mask_path(image_path)
        excl_mask = load_exclusion_mask(excl_path, image.shape[:2])
        if np.any(excl_mask):
            mask[excl_mask > 0] = 0

        if self.augmentation:
            sample = self.augmentation(image=image, masks=[mask, excl_mask])
            image = sample["image"]
            mask, excl_mask = sample["masks"][0], sample["masks"][1]

        excl_mask = (excl_mask > 0).astype(np.uint8)
        if np.any(excl_mask):
            image = image.copy()
            image[excl_mask > 0] = 0
            mask = mask.copy()
            mask[excl_mask > 0] = 0

        image = image.transpose(2, 0, 1)
        return image, mask, excl_mask

    def __len__(self):
        return len(self.image_ids)
