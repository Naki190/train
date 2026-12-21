class TrainingConfig:
    """
    augmentation:
        Flip: Probability of flipping the image horizontally
        Blur: Probability of blurring the image
        GaussNoise: Probability of adding noise to the image
        Contrast: Probability of changing the contrast of the image
        Brightness: Probability of changing the brightness of the image
        Rotate: Probability of rotating the image
        Scale: Probability of scaling the image
        RandomCrop: Probability of cropping the image
        CenterCrop: Probability of center cropping the image
        Normalize: Probability of normalizing the image
    """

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
        optimizer_name,
        augmentation,
        split_ratio,
        test_threshold=0.5,
        pretrained_model="",
        num_workers=1,
        image_size=(224, 224),
        input_mean=[0.485, 0.456, 0.406],
        input_std=[0.229, 0.224, 0.225],
        lr=0.001,
        momentum=0.9,
        weight_decay=0.0001,
    ):
        self.training_name = training_name
        self.project_name = project_name
        self.description = description
        self.dataset_id = dataset_id
        self.train_val_annotation_path = train_val_annotation_path
        self.test_dataset_id = test_dataset_id
        self.test_annotation_path = test_annotation_path
        self.model_name = model_name
        self.num_epochs = num_epochs
        self.batch_size = batch_size
        self.optimizer_name = optimizer_name
        self.augmentation = augmentation
        self.split_ratio = split_ratio
        self.test_threshold = test_threshold
        self.pretrained_model = pretrained_model
        import sys
        self.num_workers = 0 if sys.platform == "win32" else num_workers
        self.image_size = image_size
        self.input_mean = input_mean
        self.input_std = input_std
        self.lr = lr
        self.momentum = momentum
        self.weight_decay = weight_decay
        self.class_map = {}
        self.class_map_reverse = {}
        self.class_names = []

    def update_class_map(self, class_map):
        self.class_map = class_map
        self.class_map_reverse = {v: k for k, v in self.class_map.items()}
        self.class_names = [
            self.class_map_reverse[i] for i in range(len(self.class_map_reverse))
        ]

    def get_config_dict(self):
        """
        Returns a dictionary containing the configuration parameters for training.

        Returns:
            dict: A dictionary containing the following configuration parameters:
                - dataset_id (str): The ID of the dataset.
                - dataset_path (str): The path to the dataset.
                - model_name (str): The name of the model.
                - num_epochs (int): The number of epochs for training.
                - batch_size (int): The batch size for training.
                - optimizer_name (str): The name of the optimizer.
                - augmentation (bool): Whether to apply data augmentation.
                - split_ratio (float): The ratio for train-validation split.
                - num_workers (int): The number of workers for data loading.
                - image_size (int): The size of the input images.
                - input_mean (float): The mean value for input normalization.
                - input_std (float): The standard deviation value for input normalization.
                - lr (float): The learning rate for training.
                - momentum (float): The momentum value for the optimizer.
                - weight_decay (float): The weight decay value for the optimizer.
                - test_threshold (float): The threshold for testing.
        """
        return {
            "dataset": {
                "dataset_id": self.dataset_id,
                "train_val_annotation_path": self.train_val_annotation_path,
                "test_dataset_id": self.test_dataset_id,
                "test_annotation_path": self.test_annotation_path,
                "class_map": self.class_map,
                "class_names": self.class_names,
                "image_size": self.image_size,
                "input_mean": self.input_mean,
                "input_std": self.input_std,
                "augmentation": self.augmentation,
            },
            "model": {
                "model_name": self.model_name,
            },
            "training": {
                "training_name": self.training_name,
                "project_name": self.project_name,
                "description": self.description,
                "num_epochs": self.num_epochs,
                "training_type": "Green Tool",
                "batch_size": self.batch_size,
                "optimizer_name": self.optimizer_name,
                "split_ratio": self.split_ratio,
                "num_workers": self.num_workers,
                "lr": self.lr,
                "momentum": self.momentum,
                "weight_decay": self.weight_decay,
                "pretrained_model": self.pretrained_model,
            },
            "test": {
                "test_threshold": self.test_threshold,
            },
        }
