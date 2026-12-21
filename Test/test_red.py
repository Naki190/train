from ai_src import RedToolTrain

if __name__ == "__main__":
    custom_config = {
        "training_name": "test_name",
        "project_name": "test_project",
        "description": "test_description",
        "data_root": "output",
        "dataset_id": "test_dataset_id",
        "dataset_path": "data_sample/coco_seg",
        "test_dataset_id": "test_test_dataset_id",
        "test_dataset_path": "data_sample/coco_seg",
        "class_names": ["obj", "obj1"],
        "model_name": "small",
        "num_epochs": 300,
        "batch_size": 16,
        "image_size": 640,
        "test_threshold": 0.5,
        "augmentation": {
            "flip": 1.0,
            "shift_rotate": 1.0,
            "perspective": 1.0,
            "blur": 1.0,
            "gauss_noise": 1.0,
            "random_brightness_contrast": 1.0,
        },
    }

    process = RedToolTrain(**custom_config)
    process.start()
    process.join()
