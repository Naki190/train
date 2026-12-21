import random
from .dataset import ImageDataset
import torch
import json


class CustomDataset:
    def __init__(
        self,
        train_val_annotation_path,
        test_annotation_path,
        class_names,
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
        batch_size=32,
        num_workers=4,
        split_ratio=[0.7, 0.3],
    ):
        self.train_val_annotation_path = train_val_annotation_path
        self.test_annotation_path = test_annotation_path
        self.class_names = class_names
        self.class_names = list(self.class_names)
        self.class_names.sort()
        self.classes_map = {
            class_name: i for i, class_name in enumerate(self.class_names)
        }
        self.classes_map_reverse = {
            i: class_name for i, class_name in enumerate(self.class_names)
        }

        self.image_size = image_size
        self.input_mean = input_mean
        self.input_std = input_std
        self.augmentation = augmentation
        self.batch_size = batch_size
        self.num_workers = num_workers
        self.split_ratio = split_ratio
        self.init_data_paths()
        self.train_loader, self.val_loader, self.test_loader = self.init_dataloader()

    def init_data_paths(self):
        self.data_counters = {"train": {}, "val": {}, "test": {}}
        with open(self.train_val_annotation_path, "r") as f:
            self.train_val_annotations = json.load(f)
        with open(self.test_annotation_path, "r") as f:
            self.test_annotations = json.load(f)
        for annotation in self.train_val_annotations:
            annotation["class"] = self.classes_map[annotation["class"]]

        for annotation in self.test_annotations:
            self.data_counters["test"][annotation["class"]] = (
                self.data_counters["test"].get(annotation["class"], 0) + 1
            )
            annotation["class"] = self.classes_map[annotation["class"]]

        self.train_annotations = []
        self.val_annotations = []
        split_train = self.split_ratio[0] / (self.split_ratio[0] + self.split_ratio[1])
        train_val_annotation_with_classes = {}
        for class_name in self.classes_map.values():
            train_val_annotation_with_classes[class_name] = []

        for annotation in self.train_val_annotations:
            class_name = annotation["class"]
            train_val_annotation_with_classes[class_name].append(annotation)

        for class_name in self.classes_map.values():
            cls_str = self.classes_map_reverse[class_name]
            if cls_str not in self.data_counters["test"]:
                self.data_counters["test"][cls_str] = 0
            self.data_counters["train"][self.classes_map_reverse[class_name]] = 0
            self.data_counters["val"][self.classes_map_reverse[class_name]] = 0
            for annotation in train_val_annotation_with_classes[class_name]:
                if random.random() > split_train:
                    self.val_annotations.append(annotation)
                    self.data_counters["val"][self.classes_map_reverse[class_name]] = (
                        self.data_counters["val"].get(
                            self.classes_map_reverse[class_name], 0
                        )
                        + 1
                    )
                else:
                    self.train_annotations.append(annotation)
                    self.data_counters["train"][
                        self.classes_map_reverse[class_name]
                    ] = (
                        self.data_counters["train"].get(
                            self.classes_map_reverse[class_name], 0
                        )
                        + 1
                    )
            if len(self.val_annotations) == 0:
                if len(self.train_annotations) == 0:
                    continue
                self.val_annotations.append(self.train_annotations[0])
                self.train_annotations.remove(self.train_annotations[0])
                self.data_counters["val"][self.classes_map_reverse[class_name]] = (
                    self.data_counters["val"].get(
                        self.classes_map_reverse[class_name], 0
                    )
                    + 1
                )
                self.data_counters["train"][self.classes_map_reverse[class_name]] = (
                    self.data_counters["train"].get(
                        self.classes_map_reverse[class_name], 0
                    )
                    - 1
                )
            if len(self.train_annotations) == 0:
                assert False, "No training data"

    def init_dataloader(self):
        train_dataset = ImageDataset(
            self.train_annotations,
            "train",
            self.image_size,
            self.input_mean,
            self.input_std,
            self.augmentation,
        )
        val_dataset = ImageDataset(
            self.val_annotations,
            "val",
            self.image_size,
            self.input_mean,
            self.input_std,
        )
        test_dataset = ImageDataset(
            self.test_annotations,
            "test",
            self.image_size,
            self.input_mean,
            self.input_std,
        )
        train_loader = torch.utils.data.DataLoader(
            train_dataset,
            batch_size=self.batch_size,
            shuffle=True,
            num_workers=self.num_workers,
        )
        val_loader = torch.utils.data.DataLoader(
            val_dataset,
            batch_size=self.batch_size,
            shuffle=False,
            num_workers=self.num_workers,
        )
        if len(test_dataset) == 0:
            test_loader = None
        else:
            test_loader = torch.utils.data.DataLoader(
                test_dataset,
                batch_size=self.batch_size,
                shuffle=False,
                num_workers=self.num_workers,
            )
        return train_loader, val_loader, test_loader

    def get_dataloaders(self):
        return {
            "train": self.train_loader,
            "val": self.val_loader,
            "test": self.test_loader,
        }

    def get_classes_map(self):
        return self.classes_map

    def get_data_counters(self):
        return self.data_counters
