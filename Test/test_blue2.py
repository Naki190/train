from ai_src.BlueTool2.train import BlueToolTrain
if __name__ == "__main__":
    custom_config = {
        "training_name": "test_name",
        "project_name": "test_project",
        "description": "test_description",
        "data_root": "output",
        "dataset_id": "test_dataset_id",
        "dataset_path": "data_sample/blue_dataset/train",
        "test_dataset_id": "test_test_dataset_id",
        "test_dataset_path": "data_sample/blue_dataset/val",
        "class_names": ["123","conical hat"],
        "model_name": "normal",
        "num_epochs": 300,
        "batch_size": 16,
        "image_size": 640,
        "test_threshold": 0.5,
        "augmentation": {
            "mosaic": 1.0,
            "mixup": 1.0,
            "flip": 0.5,
            "degree": 10.0,
            "translate": 0.1,
            "shear": 2.0,
        },
    }

    process = BlueToolTrain(**custom_config)
    process.start()
    process.join()
