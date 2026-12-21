import torch.multiprocessing as multiprocessing
import os
import json
import time
import shutil
import cv2
from .tools import convert_polygon_to_coco
from .training_config import TrainingConfig
from .dataset import Augmentation, CustomDataset
from .custom_model import CustomModel
from .visualize import visualize_training_data, draw_metrics
from .export_onnx import export_onnx
from torch.utils.data import DataLoader
from torch.optim import lr_scheduler
import torch
from .logger import Logger
import traceback
from .test import testing

from ai_src.mask_utils import (
    TOOL_MASK_FILENAME,
    cleanup_training_weights,
    find_dataset_exclusion_mask,
    hardlink_or_copy,
)
from ai_src.device_utils import (
    get_compute_device,
    get_device_label,
    configure_backend_for_device,
    detect_amp_config,
)


def _decode_shared_str(val):
    if isinstance(val, (bytes, bytearray)):
        decoded = val.decode("utf-8", errors="ignore").rstrip("\x00")
        return decoded if decoded else None
    return val if val else None


TOOL_TYPE = "Red Tool"
TRAINING_LOG_DIR = "RedToolTrainLogs"


class RedToolTrain(multiprocessing.Process):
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
        super(RedToolTrain, self).__init__()
        self.classes_map = {0: "NG", 1: "OK"}
        self.class_names = ["NG"]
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

        self.training_path = os.path.join(
            data_root, TRAINING_LOG_DIR, self.training_name
        )
        os.makedirs(self.training_path, exist_ok=True)
        self.log_dir = os.path.join(self.training_path, "logs")
        os.makedirs(self.log_dir, exist_ok=True)

        self.sample_training_path = os.path.join(
            self.training_path, "sample_training.png"
        )
        self.training_sample_epoch_path = os.path.join(
            self.training_path, "sample_training_epoch"
        )
        os.makedirs(self.training_sample_epoch_path, exist_ok=True)
        self.data_report_label_path = os.path.join(
            self.training_path, "data_report.png"
        )
        self.metric_path = os.path.join(self.training_path, "metrics.png")
        self.model_path = os.path.join(self.training_path, "weights")

        self.wrong_val_image_dir = os.path.join(self.training_path, "val_wrong_images")
        os.makedirs(self.wrong_val_image_dir, exist_ok=True)

        self.excl_mask_src = find_dataset_exclusion_mask(train_val_annotation)
        self.create_annotation_file()
        os.makedirs(self.model_path, exist_ok=True)
        self.init_config()
        try:
            self.describe_data()
        except Exception as e:
            print(f"[RedToolTrain] describe_data warning: {e}")
        # Clear unpicklable ORM objects and large dicts before Windows spawn start()
        self.train_val_annotation = None
        self.test_annotation = None
        self.train_val_coco_format = None
        self.test_coco_format = None
        self.best_val_iou = 0
        self.best_model = None
        self.metrics = []

        self.status = {
            "training_status": multiprocessing.Value("b", True),
            "finished": multiprocessing.Value("b", False),
            "progress": multiprocessing.Value("f", 0.0),
            "metric_path": self.metric_path,
            "data_report_path": self.data_report_label_path,
            "testing_report_path": multiprocessing.Array("c", 256),
            "output_training_path": multiprocessing.Array("c", 256),
            "stop_training": multiprocessing.Value("b", False),
            "chart_data_path": multiprocessing.Array("c", 256),
            "sample_training_path": self.sample_training_path,
            "best_accuracy": multiprocessing.Value("f", 0.0),
            "wrong_val_image_dir": str(self.wrong_val_image_dir),
            "heatmap_output_path": multiprocessing.Array("c", 256),
        }

    def terminate(self):
        print("Terminating training process")
        self.stop()
        super().terminate()

    def create_annotation_file(self):
        self.train_val_coco_format, sample_image_path, category_map = (
            convert_polygon_to_coco(
                self.train_val_annotation,
                classes_map=self.train_val_classes_map,
            )
        )
        if category_map:
            id_to_name = {cid: cname for cname, cid in category_map.items()}
            self.class_names = [id_to_name[i] for i in sorted(id_to_name.keys())]
        else:
            self.class_names = ["NG"]

        self.train_val_annotation_path = os.path.join(
            self.training_path, "train_val_annotation.json"
        )
        with open(self.train_val_annotation_path, "w") as f:
            json.dump(self.train_val_coco_format, f, indent=4)

        self.test_coco_format, _, _ = convert_polygon_to_coco(
            self.test_annotation,
            classes_map=self.test_classes_map,
            category_map=category_map,
        )
        self.test_annotation_path = os.path.join(
            self.training_path, "test_annotation.json"
        )
        with open(self.test_annotation_path, "w") as f:
            json.dump(self.test_coco_format, f, indent=4)
        cv2.imwrite(self.sample_training_path, sample_image_path)

    def describe_data(self):
        with open(self.train_val_annotation_path, "r") as f:
            train_data_config = json.load(f)
        with open(self.test_annotation_path, "r") as f:
            test_data_config = json.load(f)
        num_training_images = len(train_data_config["images"])
        num_testing_images = len(test_data_config["images"])

        cat_id2name = {
            cat["id"]: cat["name"] for cat in train_data_config.get("categories", [])
        }
        if not cat_id2name:
            cat_id2name = {1: "NG"}

        num_objects_classes_train = {name: 0 for name in cat_id2name.values()}
        num_objects_classes_test = {name: 0 for name in cat_id2name.values()}
        for ann in train_data_config.get("annotations", []):
            cname = cat_id2name.get(ann.get("category_id"), "NG")
            num_objects_classes_train[cname] = num_objects_classes_train.get(cname, 0) + 1
        for ann in test_data_config.get("annotations", []):
            cname = cat_id2name.get(ann.get("category_id"), "NG")
            if cname in num_objects_classes_test:
                num_objects_classes_test[cname] += 1

        visualize_training_data(
            num_training_images,
            num_testing_images,
            num_objects_classes_train,
            num_objects_classes_test,
            self.data_report_label_path,
        )

    def init_config(self):
        self.train_config = TrainingConfig(
            training_name=self.training_name,
            project_name=self.project_name,
            description=self.description,
            dataset_id=self.dataset_id,
            train_val_annotation_path=self.train_val_annotation_path,
            test_dataset_id=self.test_dataset_id,
            test_annotation_path=self.test_annotation_path,
            model_name=self.model_name,
            num_epochs=self.num_epochs,
            batch_size=self.batch_size,
            image_size=self.image_size,
            augmentation=self.augmentation,
            test_threshold=self.test_threshold,
            metric_path=self.metric_path,
            pretrained_model=self.pretrained_model,
            class_names=self.class_names,
        )
        config_training_path = os.path.join(self.training_path, "train_config.json")
        with open(config_training_path, "w") as f:
            json.dump(self.train_config.get_config_dict(), f, indent=4)
        return self.train_config

    def get_status(self):
        status = {
            "training_name": self.training_name,
            "project_name": self.project_name,
            "training_type": TOOL_TYPE,
            "detail": {
                "metric_path": (
                    self.metric_path if os.path.exists(self.metric_path) else None
                ),
                "data_report_path": self.data_report_label_path,
                "sample_training_path": self.sample_training_path,
                "wrong_val_image_dir": self.wrong_val_image_dir,
            },
        }

        with self.status["training_status"].get_lock(), self.status[
            "finished"
        ].get_lock(), self.status["progress"].get_lock(), self.status[
            "testing_report_path"
        ].get_lock(), self.status[
            "output_training_path"
        ].get_lock(), self.status[
            "chart_data_path"
        ].get_lock(), self.status[
            "best_accuracy"
        ].get_lock(), self.status[
            "heatmap_output_path"
        ].get_lock():

            status.update(
                {
                    "training_status": self.status["training_status"].value,
                    "finished": self.status["finished"].value,
                    "progress": self.status["progress"].value,
                }
            )

            chart_path = _decode_shared_str(self.status["chart_data_path"].value)
            status["detail"].update(
                {
                    "testing_report_path": _decode_shared_str(
                        self.status["testing_report_path"].value
                    ),
                    "output_training_path": _decode_shared_str(
                        self.status["output_training_path"].value
                    ),
                    "chart_data_path": (
                        chart_path if chart_path and os.path.exists(chart_path) else None
                    ),
                    "best_accuracy": round(self.status["best_accuracy"].value, 4),
                    "heatmap_output_path": _decode_shared_str(
                        self.status["heatmap_output_path"].value
                    ),
                }
            )

        return status

    def create_output_training_path(self):
        try:
            output_training_path = os.path.join(self.training_path, "output_training")
            os.makedirs(output_training_path, exist_ok=True)
            shutil.copy(
                os.path.join(self.training_path, "train_config.json"),
                output_training_path,
            )
            if os.path.exists(os.path.join(self.model_path, "model.onnx")):
                shutil.move(
                    os.path.join(self.model_path, "model.onnx"),
                    os.path.join(output_training_path, "model.onnx"),
                )
            # Exclusion mask is already baked into model.onnx by export_onnx; no PNG needed

            # Reclaim disk space: delete last.pth and shrink best.pth to FP16
            cleanup_training_weights(self.model_path, keep_best_fp16=True)

            # Avoid duplicating model.onnx into output_training.zip unless explicitly enabled
            if os.environ.get("KEEP_TRAINING_ZIP", "0").strip() == "1":
                shutil.make_archive(output_training_path, "zip", output_training_path)
                return output_training_path + ".zip"
            return output_training_path
        except Exception as e:
            print(e)
            return None

    def init_dataset(self):
        augmentations = Augmentation(
            image_size=self.image_size, augmentation_config=self.augmentation
        ).get_augmentation()
        num_defect_classes = max(1, len(self.class_names))
        train_dataset = CustomDataset(
            annotation_path=self.train_val_annotation_path,
            image_size=self.image_size,
            augmentation=augmentations["train"],
            num_defect_classes=num_defect_classes,
        )
        val_dataset = CustomDataset(
            annotation_path=self.test_annotation_path,
            image_size=self.image_size,
            augmentation=augmentations["val"],
            num_defect_classes=num_defect_classes,
        )
        if len(train_dataset) == 0:
            raise ValueError(
                "Training dataset has 0 annotated images. Please annotate at least one image in your training dataset."
            )
        if len(val_dataset) == 0:
            raise ValueError(
                "Validation/Testing dataset has 0 annotated images. Please annotate at least one image in your test dataset."
            )

        use_cuda = torch.cuda.is_available()
        import sys

        if sys.platform == "win32":
            num_workers = 0
        elif use_cuda:
            cpu_count = os.cpu_count() or 1
            num_workers = min(max(cpu_count // 2, 1), 8)
        else:
            num_workers = 0
        loader_kwargs = dict(
            num_workers=num_workers,
            pin_memory=use_cuda,
            persistent_workers=(num_workers > 0),
            prefetch_factor=2 if num_workers > 0 else None,
        )
        Logger.info(
            f"DataLoader: num_workers={num_workers}, pin_memory={use_cuda}, "
            f"persistent_workers={num_workers > 0}, prefetch_factor={'2' if num_workers > 0 else 'None'}"
        )
        train_loader = DataLoader(
            train_dataset, batch_size=self.batch_size, shuffle=True, **loader_kwargs
        )
        valid_loader = DataLoader(
            val_dataset, batch_size=self.batch_size, shuffle=False, **loader_kwargs
        )
        return train_loader, valid_loader

    def init_model(self):
        backbone_maps = {
            "small": "resnet18",
            "normal": "resnext50_32x4d",
            "large": "resnext101_32x8d",
        }
        model = CustomModel(
            encoder_name=backbone_maps[self.model_name],
            num_defect_classes=max(1, len(self.class_names)),
            training_sample_epoch_path=self.training_sample_epoch_path,
        )

        if self.pretrained_model_path:
            sd = torch.load(self.pretrained_model_path, map_location="cpu")
            sd = {
                k: (
                    v.float()
                    if isinstance(v, torch.Tensor) and v.is_floating_point()
                    else v
                )
                for k, v in sd.items()
            }
            model.load_state_dict(sd, strict=False)

        return model

    def save_model(self, model, best_model=False):
        torch.save(
            model.state_dict(),
            os.path.join(self.model_path, "best.pth" if best_model else "last.pth"),
        )

    def save_chart_data(self):
        with self.status["chart_data_path"].get_lock():
            chart_path = _decode_shared_str(self.status["chart_data_path"].value)
            if chart_path:
                with open(chart_path, "w") as f:
                    json.dump(self.chart_data, f)

    def train_model(
        self,
        model,
        optimizer,
        scheduler,
        train_loader,
        val_loader,
        num_epochs,
        device,
        scaler=None,
        amp_dtype=None,
    ):
        best_val_accuracy = 0
        best_train_accuracy = 0
        best_step = 0
        with self.status["chart_data_path"].get_lock():
            self.status["chart_data_path"].value = os.path.join(
                self.training_path, "chart_data.json"
            ).encode("utf-8")

        self.chart_data = {
            "epoch": [],
            "accuracy": {"train": [], "val": []},
            "loss": {"train": [], "val": []},
        }
        self.best_model = model
        with self.status["training_status"].get_lock():
            self.status["training_status"].value = True
        for epoch in range(num_epochs):
            Logger.info(f"Start Epoch {epoch+1}/{num_epochs}")
            with self.status["stop_training"].get_lock():
                if self.status["stop_training"].value:
                    break
            start_time_train = time.time()
            train_loss, train_accuracy, tp_train, fp_train, fn_train, tn_train = (
                model.train_one_epoch(
                    epoch,
                    train_loader,
                    optimizer,
                    scheduler,
                    device,
                    self.status["stop_training"],
                    scaler=scaler,
                    amp_dtype=amp_dtype,
                    progress_val=self.status["progress"],
                    num_epochs=num_epochs,
                )
            )

            with self.status["stop_training"].get_lock():
                if self.status["stop_training"].value:
                    break
            train_metrics = model.compute_metrics(
                tp_train, fp_train, fn_train, tn_train
            )
            time_elapsed_train = time.time() - start_time_train
            start_time_val = time.time()
            val_loss, val_accuracy, tp_val, fp_val, fn_val, tn_val = model.evaluate(
                val_loader,
                device,
                self.wrong_val_image_dir,
                epoch,
                epoch == num_epochs - 1,
                amp_dtype=amp_dtype,
            )
            val_metrics = model.compute_metrics(tp_val, fp_val, fn_val, tn_val)
            time_elapsed_val = time.time() - start_time_val
            train_iou = train_metrics["dataset_iou"]
            val_iou = val_metrics["dataset_iou"]
            self.metrics.append([train_loss, train_iou, val_loss, val_iou])
            self.chart_data["epoch"].append(epoch)
            self.chart_data["accuracy"]["train"].append(train_accuracy)
            self.chart_data["accuracy"]["val"].append(val_accuracy)
            self.chart_data["loss"]["train"].append(train_loss)
            self.chart_data["loss"]["val"].append(val_loss)
            self.save_chart_data()
            if val_accuracy > best_val_accuracy or (
                val_accuracy == best_val_accuracy
                and train_accuracy > best_train_accuracy
            ):
                with self.status["best_accuracy"].get_lock():
                    self.status["best_accuracy"].value = val_accuracy
                best_val_accuracy = val_accuracy
                best_train_accuracy = train_accuracy
                best_step = epoch
                self.best_model = model
                self.save_model(self.best_model, best_model=True)
            draw_metrics(self.metrics, self.metric_path)
            with self.status["progress"].get_lock():
                self.status["progress"].value = (epoch + 1) / num_epochs
            Logger.info(
                f"Epoch {epoch + 1}/{num_epochs} completed train accuracy: {train_accuracy:.4f} loss: {train_loss:.4f} train iou: {train_iou:.4f} taken time: {time_elapsed_train:.2f}s"
            )
            Logger.info(
                f"Epoch {epoch + 1}/{num_epochs} completed val accuracy: {val_accuracy:.4f} loss: {val_loss:.4f} val iou: {val_iou:.4f} taken time: {time_elapsed_val:.2f}s"
            )
        # Ensure best.pth exists even if accuracy never exceeded 0
        if not os.path.exists(os.path.join(self.model_path, "best.pth")):
            self.save_model(self.best_model, best_model=True)
        Logger.info(
            f"Best step: {best_step} with val accuracy: {best_val_accuracy:.4f} and train accuracy: {best_train_accuracy:.4f}"
        )

    def create_testing_folder(self):
        testing_dir = os.path.join(self.training_path, "testing_report")
        heatmap_dir = os.path.join(self.training_path, "heatmap")
        os.makedirs(testing_dir, exist_ok=True)
        os.makedirs(heatmap_dir, exist_ok=True)
        testing_report_path = os.path.join(testing_dir, "testing_report.png")
        return testing_report_path, heatmap_dir

    def run(self):
        Logger.initialize(log_dir=self.log_dir)
        try:
            Logger.info(
                f"Initializing Multi-Label RedTool model ({len(self.class_names)} defect channel(s): {self.class_names})"
            )
            model = self.init_model()
            device = get_compute_device()
            configure_backend_for_device(device)
            Logger.info(f"Training on device: {get_device_label(device)}")
            model.to(device)

            amp_dtype, scaler = detect_amp_config(device, logger=Logger)

            Logger.info("Initializing optimizer")
            optimizer = torch.optim.Adam(model.parameters(), lr=2e-4)

            Logger.info("Initializing scheduler")
            scheduler = lr_scheduler.CosineAnnealingLR(
                optimizer, T_max=max(1, self.num_epochs), eta_min=1e-5
            )

            Logger.info("Initializing dataset")
            train_loader, valid_loader = self.init_dataset()

            Logger.info("Starting training!!")
            self.train_model(
                model,
                optimizer,
                scheduler,
                train_loader,
                valid_loader,
                self.num_epochs,
                device,
                scaler=scaler,
                amp_dtype=amp_dtype,
            )

            Logger.info("Starting testing")
            testing_report_path, heatmap_dir = self.create_testing_folder()
            heatmap_output_path = testing(
                model,
                valid_loader,
                self.test_threshold,
                device,
                self.classes_map,
                testing_report_path,
                heatmap_dir,
            )

            with self.status["testing_report_path"].get_lock(), self.status[
                "heatmap_output_path"
            ].get_lock():
                self.status["testing_report_path"].value = testing_report_path.encode(
                    "utf-8"
                )
                self.status["heatmap_output_path"].value = heatmap_output_path.encode(
                    "utf-8"
                )

            Logger.info("Testing completed and heatmap saved")
            Logger.info("Exporting last-epoch model to onnx")
            # Intentionally export last-epoch in-memory model (self.best_model -> model)
            export_onnx(self.training_path, self.best_model)
            Logger.info("Exporting model to onnx completed")

            with self.status["training_status"].get_lock():
                self.status["training_status"].value = False

            Logger.info("Creating output training path")
            output_training_path = self.create_output_training_path()
            if output_training_path:
                with self.status["output_training_path"].get_lock():
                    self.status["output_training_path"].value = (
                        output_training_path.encode("utf-8")
                    )
                with self.status["finished"].get_lock():
                    self.status["finished"].value = True

            Logger.info("Training completed")
            time.sleep(2)

        except Exception as e:
            print("training error", traceback.format_exc())
            Logger.error(f"Error in training: {e}")
            Logger.error(traceback.format_exc())
            with self.status["training_status"].get_lock():
                self.status["training_status"].value = False

    def stop(self):
        with self.status["stop_training"].get_lock():
            self.status["stop_training"].value = True
