from ai_src import Classifier
import torch
import time

if __name__ == "__main__":

    torch.multiprocessing.set_start_method("spawn")

    data_root ="app/ai_data"
    dataset_id = "1"
    data_path = "/home/haobk/Desktop/Mydata/ims_tool/Training/ai_src/GreenTool/data_sample/TrainVal"
    test_dataset_id = "1"
    test_dataset_path = (
        "/home/haobk/Desktop/Mydata/ims_tool/Training/ai_src/GreenTool/data_sample/Test"
    )
    model_name = "small"
    num_epochs = 2
    batch_size = 32
    optimizer_name = "SGD"  # SGD or Adam
    augmentation = {
        "Flip": 0.05,
        "Blur": 0.05,
        "GaussNoise": 0.05,
        "Defocus": 0.05,
        "MotionBlur": 0.05,
        "RandomBrightness": 0.05,
        "RandomBrightnessContrast": 0.05,
        "Downscale": 0.05,
        "Rotate": 0.05,
    }
    split_ratio = [0.7, 0.2]
    test_threshold = 0.8

    classifier = Classifier(
        data_root=data_root,
        dataset_id=dataset_id,
        dataset_path=data_path,
        test_dataset_id=test_dataset_id,
        test_dataset_path=test_dataset_path,
        model_name=model_name,
        num_epochs=num_epochs,
        batch_size=batch_size,
        optimizer_name=optimizer_name,
        augmentation=augmentation,
        split_ratio=split_ratio,
        test_threshold=test_threshold,
    )

    classifier.start()

    for i in range(100):
        print(classifier.get_status())
        time.sleep(1)
