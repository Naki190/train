import json
from torch.utils.data import Dataset
import os
import cv2
import numpy as np

from ai_src.mask_utils import resolve_exclusion_mask_path, load_exclusion_mask


class CustomDataset(Dataset):
    def __init__(self, annotation_path, image_size=224, augmentation=None, num_defect_classes=None):
        with open(annotation_path, "r") as f:
            self.coco_data = json.load(f)
        self.image_ids = [img["id"] for img in self.coco_data["images"]]
        self.annotations = self._group_annotations()
        self.image_size = image_size
        self.augmentation = augmentation

        categories = sorted(
            self.coco_data.get("categories", []),
            key=lambda c: int(c.get("id", 1)),
        )
        self.cat_id_to_ch = {
            int(cat["id"]): idx for idx, cat in enumerate(categories)
        }
        inferred_classes = max(1, len(categories))
        self.num_defect_classes = (
            max(1, int(num_defect_classes))
            if num_defect_classes is not None
            else inferred_classes
        )

    def _group_annotations(self):
        annotations = {}
        for ann in self.coco_data["annotations"]:
            annotations.setdefault(ann["image_id"], []).append(ann)
        return annotations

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

        h, w = image.shape[:2]
        masks_list = [
            np.zeros((h, w), dtype=np.uint8) for _ in range(self.num_defect_classes)
        ]
        for ann in anns:
            if "segmentation" in ann:
                cat_id = int(ann.get("category_id", 1))
                ch_idx = self.cat_id_to_ch.get(cat_id, 0)
                if 0 <= ch_idx < self.num_defect_classes:
                    segmentation = ann["segmentation"]
                    if isinstance(segmentation, list):
                        for segment in segmentation:
                            polygon = np.array(segment).reshape((-1, 2))
                            cv2.fillPoly(masks_list[ch_idx], [np.int32(polygon)], 1)

        excl_path = resolve_exclusion_mask_path(image_path)
        excl_mask = load_exclusion_mask(excl_path, (h, w))

        # Enforce exclusion mask: defects inside masked zone are ignored on all channels
        if np.any(excl_mask):
            for ch_idx in range(self.num_defect_classes):
                masks_list[ch_idx][excl_mask > 0] = 0

        if self.augmentation:
            sample = self.augmentation(image=image, masks=masks_list + [excl_mask])
            image = sample["image"]
            aug_masks = sample["masks"]
            masks_list = aug_masks[: self.num_defect_classes]
            excl_mask = aug_masks[self.num_defect_classes]
        else:
            image = cv2.resize(image, (self.image_size, self.image_size))
            masks_list = [
                cv2.resize(
                    m,
                    (self.image_size, self.image_size),
                    interpolation=cv2.INTER_NEAREST,
                )
                for m in masks_list
            ]
            excl_mask = cv2.resize(
                excl_mask,
                (self.image_size, self.image_size),
                interpolation=cv2.INTER_NEAREST,
            )

        excl_mask = (excl_mask > 0).astype(np.uint8)
        masks_arr = np.stack([(m > 0).astype(np.uint8) for m in masks_list], axis=0)

        if np.any(excl_mask):
            image = image.copy()
            image[excl_mask > 0] = 0
            masks_arr[:, excl_mask > 0] = 0

        # Global image label: 1 = OK (all defect channels empty), 0 = NG (any channel has defect)
        label = 1 if (not anns or np.count_nonzero(masks_arr) == 0) else 0

        return (
            image.transpose(2, 0, 1),
            label,
            masks_arr,
            np.expand_dims(excl_mask, 0),
            image_path,
        )

    def __len__(self):
        return len(self.image_ids)
