import numpy as np
from torch.utils.data import Dataset
from torchvision import transforms
import cv2
import torch
import random
import albumentations as A
from PIL import Image
from ai_src.mask_utils import resolve_exclusion_mask_path, load_exclusion_mask

np.random.seed(0)


class ImageDataset(Dataset):
    """
    ImageDataset class for loading images and labels
    mode: str - train or val
    classes: dict - dictionary of classes {"class_name": class_id}, class_id should be int
    image_paths: list - list of absolute paths to images in dataset
    image_size: tuple - size of image (height, width)
    input_mean: float - mean value for normalization
    input_std: float - std value for normalization
    augmentation: dict - dictionary of augmentations with probability
    """

    def __init__(
        self,
        annotations,
        mode="train",
        image_size=(224, 224),
        input_mean=[0.485, 0.456, 0.406],
        input_std=[0.229, 0.224, 0.225],
        augmentation={
            "Flip": 0.05,
            "Blur": 0.05,
            "GaussNoise": 0.05,
            "Defocus": 0.05,
            "MotionBlur": 0.05,
            "RandomBrightness": 0.05,
            "RandomBrightnessContrast": 0.05,
            "Downscale": 0.05,
            "Rotate": 0.05,
        },
    ):
        self.image_size = image_size
        self.input_mean = input_mean
        self.input_std = input_std
        self.mode = mode
        self.augumentation = augmentation
        self.annotations = annotations
        if self.mode == "train":
            self.init_augmentation()
        self.init_tranform()
        self.init_dataset()

    def init_augmentation(self):
        aug = self.augumentation or {}
        p_brightness = float(aug.get("Brightness", aug.get("RandomBrightness", 0.05)))
        p_bc = float(
            aug.get("BrightnessContrast", aug.get("RandomBrightnessContrast", 0.05))
        )
        ops = [
            A.Flip(p=float(aug.get("Flip", 0.05))),
            A.Blur(blur_limit=(5, 10), p=float(aug.get("Blur", 0.05))),
            A.GaussNoise(p=float(aug.get("GaussNoise", 0.05))),
            A.Defocus(
                radius=(2, 3),
                alias_blur=(0.03, 0.26),
                p=float(aug.get("Defocus", 0.05)),
            ),
            A.MotionBlur(blur_limit=(3, 9), p=float(aug.get("MotionBlur", 0.05))),
            A.RandomBrightnessContrast(
                brightness_limit=(-0.21, 0.25),
                contrast_limit=(0.0, 0.0),
                p=p_brightness,
            ),
            A.Sharpen(p=0.01, alpha=(0.4, 0.5), lightness=(0.5, 1.0)),
            A.RandomBrightnessContrast(
                brightness_limit=(-0.16, 0.09),
                contrast_limit=(-0.2, 0.34),
                p=p_bc,
            ),
            A.Rotate(
                limit=(-5, 5),
                border_mode=cv2.BORDER_CONSTANT,
                p=float(aug.get("Rotate", 0.05)),
            ),
        ]
        self.aug_transform = A.OneOf(ops, p=0.3)

    def init_tranform(self):
        self.transform = transforms.Compose(
            [
                transforms.Resize(self.image_size),
                transforms.ToTensor(),
                transforms.Normalize(mean=self.input_mean, std=self.input_std),
            ]
        )

    def init_dataset(self, shuffle=True):
        if shuffle:
            random.shuffle(self.annotations)

    def __len__(self):
        return len(self.annotations)

    def __getitem__(self, idx, _retries=0):
        image_path = self.annotations[idx]["image_path"]
        try:
            image = cv2.imread(image_path)
            if image is None:
                raise ValueError(f"Failed to read image: {image_path}")
            if self.augumentation and self.mode == "train":
                image = self.aug_transform(image=image)["image"]
            label = self.annotations[idx]["class"]
            rgb_image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
            pil_image = Image.fromarray(rgb_image)
            data = self.transform(pil_image)

            excl_path = resolve_exclusion_mask_path(image_path)
            if excl_path:
                excl_mask = load_exclusion_mask(
                    excl_path, (self.image_size[0], self.image_size[1])
                )
                if np.any(excl_mask):
                    valid_t = torch.from_numpy(
                        (1.0 - excl_mask.astype(np.float32))
                    ).unsqueeze(0)
                    data = data * valid_t

            label = torch.tensor(label)
            return data, label, image_path
        except Exception as e:
            print(f"Error loading image {image_path}: {e}")
            if _retries >= len(self.annotations):
                raise RuntimeError("No readable images found in GreenTool dataset") from e
            return self.__getitem__((idx + 1) % len(self.annotations), _retries + 1)
