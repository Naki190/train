import json


class TrainingConfig:
    def __init__(
        self,
        training_name,
        project_name,
        description,
        dataset_id,
        train_val_annotation_path,
        test_dataset_id,
        test_annotation_path,
        class_names,
        model_name,
        num_epochs,
        batch_size,
        image_size,
        augmentation,
        test_threshold,
        pretrained_model,
    ):
        self.training_name = training_name
        self.project_name = project_name
        self.description = description
        self.dataset_id = dataset_id
        self.train_val_annotation_path = train_val_annotation_path
        self.test_dataset_id = test_dataset_id
        self.test_annotation_path = test_annotation_path
        self.class_names = class_names
        self.num_classes = len(class_names)
        self.model_name = model_name
        self.max_epoch = num_epochs
        self.batch_size = batch_size
        self.image_size = image_size
        self.input_size = (image_size, image_size)
        self.augmentation = augmentation
        self.test_size = self.input_size
        self.test_threshold = test_threshold
        self.pretrained_model = pretrained_model

    def get_config_dict(self):
        return {
            "training": {
                "training_name": self.training_name,
                "project_name": self.project_name,
                "training_type": "Blue Tool",
                "description": self.description,
                "num_epochs": self.max_epoch,
                "batch_size": self.batch_size,
                "test_threshold": self.test_threshold,
                "pretrained_model": self.pretrained_model,
            },
            "model": {
                "model_name": self.model_name,
                "image_size": self.image_size,
            },
            "dataset": {
                "dataset_id": self.dataset_id,
                "train_val_annotation_path": self.train_val_annotation_path,
                "test_dataset_id": self.test_dataset_id,
                "test_annotation_path": self.test_annotation_path,
                "class_names": self.class_names,
                "augmentation": self.augmentation,
            },
        }
