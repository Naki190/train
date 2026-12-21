TOOL_TYPE = "Red Tool"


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
        model_name,
        num_epochs,
        batch_size,
        image_size,
        augmentation,
        test_threshold,
        metric_path,
        pretrained_model,
        class_names=None,
    ):
        self.training_name = training_name
        self.project_name = project_name
        self.description = description
        self.dataset_id = dataset_id
        self.train_val_annotation_path = train_val_annotation_path
        self.test_dataset_id = test_dataset_id
        self.test_annotation_path = test_annotation_path
        self.class_names = list(class_names) if class_names else ["NG"]
        self.num_classes = len(self.class_names)
        self.model_name = model_name
        self.max_epoch = num_epochs
        self.batch_size = batch_size
        self.image_size = image_size
        self.augmentation = augmentation
        self.test_conf = test_threshold
        self.metric_path = metric_path
        self.pretrained_model = pretrained_model

    def get_config_dict(self):
        return {
            "training": {
                "training_name": self.training_name,
                "project_name": self.project_name,
                "training_type": TOOL_TYPE,
                "description": self.description,
                "num_epochs": self.max_epoch,
                "batch_size": self.batch_size,
                "test_threshold": self.test_conf,
                "pretrained_model": self.pretrained_model,
            },
            "model": {
                "model_name": self.model_name,
                "image_size": self.image_size,
                "num_defect_classes": self.num_classes,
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
