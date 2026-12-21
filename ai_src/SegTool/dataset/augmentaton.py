import albumentations as A


class Augmentation:
    def __init__(self, image_size, augmentation_config):
        self.image_size = image_size
        self.flip = augmentation_config["flip"]
        self.shift_rotate = augmentation_config["shift_rotate"]
        self.perspective = augmentation_config["perspective"]
        self.blur = augmentation_config["blur"]
        self.gauss_noise = augmentation_config["gauss_noise"]
        self.random_brightness_contrast = augmentation_config[
            "brightness_contrast"
        ]

    def get_training_augmentation(self):
        train_transform = [
            A.HorizontalFlip(p=self.flip),
            A.ShiftScaleRotate(
                scale_limit=0.5,
                rotate_limit=0,
                shift_limit=0.1,
                p=self.shift_rotate,
                border_mode=0,
            ),
            A.PadIfNeeded(min_height=320, min_width=320, always_apply=True),
            # A.RandomCrop(height=320, width=320, always_apply=True),
            A.GaussNoise(p=self.gauss_noise),
            A.Perspective(p=self.perspective),
            A.OneOf(
                [
                    A.CLAHE(p=1),
                    A.RandomBrightnessContrast(p=1),
                    A.RandomGamma(p=1),
                    A.RandomBrightnessContrast(p=1),
                    A.HueSaturationValue(p=1),
                ],
                p=self.random_brightness_contrast,
            ),
            A.OneOf(
                [
                    A.Sharpen(p=1),
                    A.Blur(blur_limit=3, p=1),
                    A.MotionBlur(blur_limit=3, p=1),
                ],
                p=self.blur,
            ),
            A.Resize(height=self.image_size, width=self.image_size),
        ]
        return A.Compose(train_transform)

    def get_validation_augmentation(self):
        test_transform = [
            A.Resize(height=self.image_size, width=self.image_size),
        ]
        return A.Compose(test_transform)

    def get_augmentation(self):
        return {
            "train": self.get_training_augmentation(),
            "val": self.get_validation_augmentation(),
        }
