import os
from .src import DetSolver
import torch.multiprocessing as multiprocessing
from .src.core import YAMLConfig
from .export_onnx import export_onnx
from .tools import convert_to_coco_format
from .visualize import visualize_training_data
from .training_config import TrainingConfig
import json
import time
import cv2
import shutil
from .src.logger import Logger
import traceback
from ai_src.mask_utils import cleanup_training_weights

def _decode_shared_str(val):
    if isinstance(val, (bytes, bytearray)):
        decoded = val.decode("utf-8", errors="ignore").rstrip("\x00")
        return decoded if decoded else None
    return val if val else None


TRAINING_TYPE = "Blue Tool"


class BlueToolTrain(multiprocessing.Process):
    def __init__(
        self,
        training_name,
        project_name,
        description,
        data_root,
        dataset_id,
        train_val_annotation,
        test_dataset_id,
        test_annotation,
        train_val_classes_map,
        test_classes_map,
        model_name,
        num_epochs,
        batch_size,
        image_size,
        augmentation,
        test_threshold,
        pretrained_model,
        pretrained_model_path,
    ):
        super(BlueToolTrain, self).__init__()
        self.training_name = training_name
        self.project_name = project_name
        self.description = description
        self.data_root = data_root
        self.dataset_id = dataset_id
        self.train_val_annotation = train_val_annotation
        self.test_dataset_id = test_dataset_id
        self.test_annotation = test_annotation
        self.train_val_classes_map = train_val_classes_map
        self.test_classes_map = test_classes_map
        self.model_name = model_name
        self.num_epochs = num_epochs
        self.batch_size = batch_size
        self.image_size = image_size
        self.augmentation = augmentation
        self.test_threshold = test_threshold
        self.pretrained_model = pretrained_model
        self.pretrained_model_path = pretrained_model_path
        self.init_path()
        self.create_annotation_file()
        self.init_config()
        try:
            self.describe_data()
        except Exception as e:
            print(f"[BlueToolTrain] describe_data warning: {e}")
        # Clear unpicklable ORM objects and large dicts before Windows spawn start()
        self.train_val_annotation = None
        self.test_annotation = None
        self.train_val_coco_format = None
        self.test_coco_format = None
      

    def init_path(self):
        self.training_path = os.path.join(
            self.data_root, "BlueToolTrainLogs", self.training_name
        )
        if os.path.exists(self.training_path):
            shutil.rmtree(self.training_path)
        self.log_dir = os.path.join(self.training_path, "logs")
        os.makedirs(self.log_dir, exist_ok=True)
        os.makedirs(self.training_path, exist_ok=True)
        self.dataset_save_path = os.path.join(self.training_path, "dataset")
        os.makedirs(self.dataset_save_path, exist_ok=True)
        self.data_report_label_path = os.path.join(
            self.dataset_save_path, "data_report.png"
        )
        self.metric_path = os.path.join(self.training_path, "metrics.png")
        self.sample_training_path = os.path.join(
            self.dataset_save_path, "train_sample_image.png"
        )
        self.wrong_val_image_dir = os.path.join(self.training_path, "val_wrong_images")
        os.makedirs(self.wrong_val_image_dir, exist_ok=True)
        self.status = {
            "sample_training_path": self.sample_training_path,
            "training_status": multiprocessing.Value("b", False),
            "finished": multiprocessing.Value("b", False),
            "progress": multiprocessing.Value("f", 0.0),
            "metric_path": self.metric_path,
            "data_report_path": self.data_report_label_path,
            "testing_report_path": multiprocessing.Array("c", 256),
            "output_training_path": multiprocessing.Array("c", 256),
            "stop_training": multiprocessing.Value("b", False),
            "best_accuracy": multiprocessing.Value("f", 0.0),
            "chart_data_path": multiprocessing.Array("c", 256),
            "wrong_val_image_dir": self.wrong_val_image_dir,
            "wrong_test_image_dir": multiprocessing.Array("c", 256),
        }

    def init_config(self):
        self.train_config = TrainingConfig(
            training_name=self.training_name,
            project_name=self.project_name,
            description=self.description,
            dataset_id=self.dataset_id,
            train_val_annotation_path=self.train_val_annotation_path,
            test_dataset_id=self.test_dataset_id,
            test_annotation_path=self.test_annotation_path,
            class_names=self.class_names,
            model_name=self.model_name,
            num_epochs=self.num_epochs,
            batch_size=self.batch_size,
            image_size=self.image_size,
            augmentation=self.augmentation,
            test_threshold=self.test_threshold,
            pretrained_model=self.pretrained_model,
        )
        config_training_path = os.path.join(self.training_path, "train_config.json")
        with open(config_training_path, "w") as f:
            json.dump(self.train_config.get_config_dict(), f, indent=4)
        return self.train_config

    def create_annotation_file(self):
        self.train_val_coco_format, train_val_sample_image, category_map = (
            convert_to_coco_format(
                self.train_val_annotation, self.train_val_classes_map
            )
        )
        category_map_reverse = {v: k for k, v in category_map.items()}
        self.class_names = [
            category_map_reverse[i] for i in sorted(category_map_reverse.keys())
        ]
        self.train_val_annotation_path = os.path.join(
            self.dataset_save_path, "train_val_annotation.json"
        )
        with open(self.train_val_annotation_path, "w") as f:
            json.dump(self.train_val_coco_format, f, indent=4)

        self.test_coco_format, _, category_map = convert_to_coco_format(
            self.test_annotation, self.test_classes_map, category_map
        )
        self.test_annotation_path = os.path.join(
            self.dataset_save_path, "test_annotation.json"
        )
        cv2.imwrite(self.sample_training_path, train_val_sample_image)
        with open(self.test_annotation_path, "w") as f:
            json.dump(self.test_coco_format, f, indent=4)

    def describe_data(self):
        with open(self.train_val_annotation_path, "r") as f:
            train_data_config = json.load(f)
        with open(self.test_annotation_path, "r") as f:
            test_data_config = json.load(f)
        num_training_images = len(train_data_config["images"])
        num_testing_images = len(test_data_config["images"])
        num_objects_classes_train = {}
        num_objects_classes_test = {}
        for class_name in self.class_names:
            num_objects_classes_train[class_name] = 0
            num_objects_classes_test[class_name] = 0

        category_id2class_name = {}
        for category in self.train_val_coco_format["categories"]:
            category_id2class_name[category["id"]] = category["name"]

        for obj in self.train_val_coco_format["annotations"]:
            num_objects_classes_train[category_id2class_name[obj["category_id"]]] += 1

        for obj in self.test_coco_format["annotations"]:
            num_objects_classes_test[category_id2class_name[obj["category_id"]]] += 1
        visualize_training_data(
            num_training_images,
            num_testing_images,
            num_objects_classes_train,
            num_objects_classes_test,
            self.data_report_label_path,
        )

    def setup(self):
        model_maps = {
            model: {
                "config": f"weights/training_configs/rtdetrv2/{model}.yml",
                "pretrained": f"weights/blue_tool/blue_{model}.pth",
                "postprocessor": "RTDETRPostProcessor",
            }
            for model in ["small", "normal", "large"]
        }

        self.cfg = YAMLConfig(model_maps[self.model_name]["config"])
        self.cfg.output_dir = self.training_path
        self.cfg.yaml_cfg["postprocessor"] = model_maps[self.model_name][
            "postprocessor"
        ]
        if self.pretrained_model != "" and os.path.exists(self.pretrained_model_path):
            self.cfg.tuning = self.pretrained_model_path
        else:
            default_pre = model_maps[self.model_name]["pretrained"]
            self.cfg.tuning = default_pre if os.path.exists(default_pre) else "" 
        self.cfg.yaml_cfg["train_dataloader"]["dataset"]["img_folder"] = "./"
        self.cfg.yaml_cfg["train_dataloader"]["dataset"][
            "ann_file"
        ] = self.train_val_annotation_path
        self.cfg.yaml_cfg["val_dataloader"]["dataset"]["img_folder"] = "./"
        self.cfg.yaml_cfg["val_dataloader"]["dataset"][
            "ann_file"
        ] = self.test_annotation_path
        self.cfg.yaml_cfg["num_classes"] = len(self.class_names)
        self.cfg.epoches = self.num_epochs
        self.cfg.yaml_cfg["batch_size"] = self.batch_size
        self.cfg.yaml_cfg["train_dataloader"]["dataset"]["transforms"]["ops"][5][
            "size"
        ] = [self.image_size, self.image_size]
        self.cfg.yaml_cfg["val_dataloader"]["dataset"]["transforms"]["ops"][0][
            "size"
        ] = [self.image_size, self.image_size]
        self.cfg.yaml_cfg["eval_spatial_size"] = [self.image_size, self.image_size]
        self.solver = DetSolver(self.cfg)

    def get_status(self):
        status = {
            "training_name": self.training_name,
            "project_name": self.project_name, 
            "training_type": TRAINING_TYPE,
            "detail": {
                "wrong_val_image_dir": self.status["wrong_val_image_dir"],
                "metric_path": self.metric_path if os.path.exists(self.metric_path) else None,
                "data_report_path": self.data_report_label_path if os.path.exists(self.data_report_label_path) else None,
                "sample_training_path": self.status["sample_training_path"]
            }
        }
        with self.status["testing_report_path"].get_lock(), \
             self.status["output_training_path"].get_lock(), \
             self.status["training_status"].get_lock(), \
             self.status["finished"].get_lock(), \
             self.status["progress"].get_lock(), \
             self.status["chart_data_path"].get_lock(), \
             self.status["best_accuracy"].get_lock():

            status["detail"].update({
                "testing_report_path": _decode_shared_str(self.status["testing_report_path"].value),
                "output_training_path": _decode_shared_str(self.status["output_training_path"].value),
                "chart_data_path": _decode_shared_str(self.status["chart_data_path"].value),
                "best_accuracy": round(self.status["best_accuracy"].value, 4)
            })
            
            status.update({
                "training_status": self.status["training_status"].value,
                "finished": self.status["finished"].value,
                "progress": self.status["progress"].value
            })

        return status

    def create_output_training_path(self):
        try:
            output_training_path = os.path.join(self.training_path, "output_training")
            os.makedirs(output_training_path, exist_ok=True)
            shutil.copy(
                os.path.join(self.training_path, "train_config.json"),
                output_training_path,
            )
            if os.path.exists(
                os.path.join(self.training_path, "weights", "model.onnx")
            ):
                shutil.move(
                    os.path.join(self.training_path, "weights", "model.onnx"),
                    os.path.join(output_training_path, "model.onnx"),
                )
            weights_dir = os.path.join(self.training_path, "weights")
            cleanup_training_weights(weights_dir, keep_best_fp16=True)
            if os.path.isdir(weights_dir):
                for fname in os.listdir(weights_dir):
                    if fname.endswith(".pth") and fname != "best.pth":
                        try:
                            os.remove(os.path.join(weights_dir, fname))
                        except OSError:
                            pass
            if os.environ.get("KEEP_TRAINING_ZIP", "0").strip() == "1":
                shutil.make_archive(output_training_path, "zip", output_training_path)
                return output_training_path + ".zip"
            return output_training_path
        except Exception as e:
            traceback.print_exc()
            return None

    def run(self):
        Logger.initialize(log_dir=self.log_dir)
        Logger.info("Initializing model")
        self.setup()
        Logger.info("Initializing config")
        self.init_config()
        Logger.info("Starting training")
        try:
            with self.status["training_status"].get_lock():
                self.status["training_status"].value = True
            self.solver.fit(self.status)
            Logger.info("Exporting model to onnx")
            export_onnx(self.training_path, self.cfg, self.solver)
            Logger.info("Creating output training path")
            output_training_path = self.create_output_training_path()
            if output_training_path is not None:
                with self.status["output_training_path"].get_lock():
                    self.status["output_training_path"].value = (
                        output_training_path.encode("utf-8")
                    )
                with self.status["training_status"].get_lock():
                    self.status["training_status"].value = False
                with self.status["finished"].get_lock():
                    self.status["finished"].value = True
            Logger.info("Training completed")
            time.sleep(2)
        except Exception as e:
            with self.status["training_status"].get_lock():
                self.status["training_status"].value = False
            print(traceback.format_exc())
            Logger.error(f"Exception in BlueToolTrain: {traceback.format_exc()}")

    def stop(self):
        with self.status["stop_training"].get_lock():
            self.status["stop_training"].value = True
