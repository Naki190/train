import torch.multiprocessing as multiprocessing
import torch.nn as nn
import torch.optim as optim
import torch
from .dataset import CustomDataset, create_annotation_file
from .models import CustomModel
from .test import testing
from .tools import Reporter, GradCAM
from .export_onnx import export_onnx
from .train_config import TrainingConfig
import tqdm
import time
import shutil
import json
from pathlib import Path
from typing import Dict, List
from torch.cuda.amp import GradScaler
from .logger import Logger
import os
import traceback
import shutil
from .utils import get_heatmap
import random
from pathlib import Path
import cv2
import torch.nn.functional as F
from ai_src.mask_utils import prune_old_epoch_dirs
from ai_src.device_utils import (
    get_compute_device,
    get_device_label,
    configure_backend_for_device,
)


TRAINING_TYPE = "Green Tool"
BEST_MODEL_FILE = "best.pth"
LAST_MODEL_FILE = "last.pth"
TRAINING_LOG_DIR = "GreenToolTrainLogs"
SKIP_SAVE_WRONG_VAL = 5


class GreenToolTrain(multiprocessing.Process):
    def __init__(
        self,
        training_name: str,
        project_name: str,
        description: str,
        data_root: str,
        dataset_id: str,
        train_val_annotation: List[Dict],
        test_dataset_id: str,
        test_annotation: List[Dict],
        train_val_classes_map: Dict[str, str],
        test_classes_map: Dict[str, str],
        model_name: str,
        num_epochs: int,
        batch_size: int,
        image_size: int,
        optimizer_name: str,
        augmentation: Dict,
        split_ratio: List[float],
        test_threshold: float,
        pretrained_model: str,
        pretrained_model_path: str,
    ):
        super().__init__()
        self.device = get_compute_device()
        self.data_root = Path(data_root)
        self.training_name = training_name
        self.project_name = project_name
        self.description = description
        self.dataset_id = dataset_id
        self.train_val_annotation = train_val_annotation
        self.test_dataset_id = test_dataset_id
        self.test_annotation = test_annotation
        self.train_val_classes_map = train_val_classes_map
        self.test_classes_map = test_classes_map
        self.class_names = list(train_val_classes_map.values())
        self.model_name = model_name
        self.num_epochs = num_epochs
        self.batch_size = batch_size
        self.optimizer_name = optimizer_name
        self.augmentation = augmentation
        self.split_ratio = split_ratio
        self.test_threshold = test_threshold
        self.pretrained_model = pretrained_model
        self.pretrained_model_path = pretrained_model_path

        self.training_path = self.data_root / TRAINING_LOG_DIR / self.training_name
        if self.training_path.exists():
            shutil.rmtree(self.training_path)

        self.wrong_val_image_dir = os.path.join(self.training_path, "val_wrong_images")
        os.makedirs(self.wrong_val_image_dir, exist_ok=True)

        self.training_path.mkdir(parents=True, exist_ok=True)
        self.dataset_save_path = os.path.join(self.training_path, "dataset")
        os.makedirs(self.dataset_save_path, exist_ok=True)

        self.train_val_annotation_path, self.test_annotation_path, self.sample_path = (
            create_annotation_file(
                self.dataset_save_path,
                self.train_val_annotation,
                self.test_annotation,
                self.train_val_classes_map,
                self.test_classes_map,
            )
        )
        # Clear unpicklable SQLAlchemy ORM objects before Windows spawn start()
        self.train_val_annotation = None
        self.test_annotation = None
        self.log_dir = os.path.join(self.training_path, "logs")
        os.makedirs(self.log_dir, exist_ok=True)

        self.train_config = TrainingConfig(
            training_name=training_name,
            project_name=project_name,
            description=description,
            dataset_id=dataset_id,
            train_val_annotation_path=self.train_val_annotation_path,
            test_dataset_id=test_dataset_id,
            test_annotation_path=self.test_annotation_path,
            model_name=model_name,
            num_epochs=num_epochs,
            batch_size=batch_size,
            optimizer_name=optimizer_name,
            augmentation=augmentation,
            split_ratio=split_ratio,
            test_threshold=test_threshold,
            pretrained_model=pretrained_model,
        )
        # Write initial train_config.json immediately so Config Training modal works right away
        try:
            config_training_path = os.path.join(self.training_path, "train_config.json")
            with open(config_training_path, "w", encoding="utf-8") as cf:
                json.dump(self.train_config.get_config_dict(), cf, indent=4)
        except Exception as e:
            print(f"[GreenToolTrain] initial config write warning: {e}")

        self.status_config = {
            "chart_data_path": multiprocessing.Array("c", 256),
            "sample_training_path": str(self.sample_path),
            "training_status": multiprocessing.Value("b", True),
            "training_finished": multiprocessing.Value("b", False),
            "training_progress": multiprocessing.Value("f", 0.0),
            "stop_training": multiprocessing.Value("b", False),
            "best_accuracy": multiprocessing.Value("f", 0.0),
            "data_report_path": multiprocessing.Array("c", 256),
            "metric_path": multiprocessing.Array("c", 256),
            "testing_report_path": multiprocessing.Array("c", 256),
            "output_training_path": multiprocessing.Array("c", 256),
            "heatmap_output_path": multiprocessing.Array("c", 256),
            "wrong_val_image_dir": str(self.wrong_val_image_dir),
            "wrong_test_image_dir": multiprocessing.Array("c", 256),
        }

    def init_dataset(self):
        custom_dataset = CustomDataset(
            self.train_config.train_val_annotation_path,
            self.train_config.test_annotation_path,
            self.class_names,
            self.train_config.image_size,
            self.train_config.input_mean,
            self.train_config.input_std,
            self.train_config.augmentation,
            self.train_config.batch_size,
            num_workers=self.train_config.num_workers,
            split_ratio=self.train_config.split_ratio,
        )
        self.dataloaders_dict = custom_dataset.get_dataloaders()
        self.classes_map = custom_dataset.get_classes_map()
        self.data_counters = custom_dataset.get_data_counters()

    def init_model(self):
        self.custom_model = CustomModel(
            self.train_config.model_name, len(self.classes_map)
        )
        self.model_ft = self.custom_model.get_model(
            self.pretrained_model_path if self.pretrained_model_path != "" else None
        )
        self.params_to_update = self.model_ft.parameters()
        self.model_ft.to(self.device)

    def init_training_params(self):
        if self.train_config.optimizer_name == "SGD":
            self.optimizer_ft = optim.SGD(
                self.params_to_update,
                lr=self.train_config.lr,
                momentum=self.train_config.momentum,
                weight_decay=self.train_config.weight_decay,
            )
        else:
            self.optimizer_ft = optim.Adam(
                self.params_to_update,
                lr=self.train_config.lr,
                weight_decay=self.train_config.weight_decay,
            )
        self.exp_lr_scheduler = optim.lr_scheduler.CosineAnnealingWarmRestarts(
            self.optimizer_ft, T_0=10, T_mult=2, eta_min=0.0001, last_epoch=-1
        )
        self.criterion = nn.CrossEntropyLoss()

    def init_reporter(self):
        self.reporter = Reporter(self.training_path)
        self.reporter.log_config(train_config=self.train_config)
        self.reporter.report_data(self.data_counters)

        with self.status_config["data_report_path"].get_lock():
            self.status_config["data_report_path"].value = (
                self.reporter.data_report_path.encode("utf-8")
            )
        self.output_dir = self.reporter.log_dir

    def training(
        self,
        model: nn.Module,
        dataloaders: Dict,
        criterion: nn.Module,
        optimizer: optim.Optimizer,
        scheduler: optim.lr_scheduler._LRScheduler,
        device: torch.device,
        num_epochs: int,
        reporter: Reporter,
    ):
        configure_backend_for_device(device)
        Logger.info(f"Training on device: {get_device_label(device)}")
        scaler = GradScaler(enabled=(device.type == "cuda"))
        reporter.log_text("Start Training!")
        with self.status_config["training_status"].get_lock():
            self.status_config["training_status"].value = True

        since = time.time()
        best_acc = -1
        best_acc_train = 0
        epoch_model_best = 0
        default_gradcam_config = {
            "type": "resnet",
            "layer_name": "layer4",
            "input_size": (224, 224),
        }

        for epoch in tqdm.tqdm(range(1, num_epochs + 1)):
            Logger.info(f"Start Epoch {epoch}/{num_epochs}")

            self.chart_data["epoch"].append(epoch - 1)
            if self.status_config["stop_training"].value:
                break

            reporter.log_text(f"Epoch {epoch}/{num_epochs}\n{'-' * 10}")
            samples = {
                type_sample: {
                    "inputs": [],
                    "labels": [],
                    "predicts": [],
                    "outputs": [],
                    "image_paths": [],
                }
                for type_sample in ["right", "wrong"]
            }
            for phase in ["train", "val"]:
                first_time_epoch = time.time()
                model.train() if phase == "train" else model.eval()
                running_loss = 0.0
                running_corrects = 0

                for inputs, labels, image_paths in dataloaders[phase]:
                    if self.status_config["stop_training"].value:
                        break
                    inputs, labels = inputs.to(device), labels.to(device)
                    with torch.set_grad_enabled(phase == "train"):
                        outputs = model(inputs, False)
                        _, predicts = torch.max(outputs, 1)
                        loss = criterion(outputs, labels)

                        if phase == "train":
                            optimizer.zero_grad()
                            scaler.scale(loss).backward()
                            scaler.step(optimizer)
                            scaler.update()
                            scheduler.step()

                    running_loss += loss.item() * inputs.size(0)
                    running_corrects += torch.sum(predicts == labels.data)
                    if phase == "val" and epoch % SKIP_SAVE_WRONG_VAL == 0:
                        mask = predicts == labels
                        correct_indices = mask.nonzero(as_tuple=True)[0]
                        wrong_indices = (~mask).nonzero(as_tuple=True)[0]

                        def add_samples(sample_type, indices, num_samples):
                            if num_samples <= 0:
                                return

                            sampled_idx = indices[
                                torch.randperm(len(indices))[:num_samples]
                            ]
                            tensors = {
                                "inputs": inputs,
                                "labels": labels,
                                "predicts": predicts,
                                "outputs": outputs,
                            }

                            for key, tensor in tensors.items():
                                samples[sample_type][key].extend(
                                    tensor.index_select(0, sampled_idx)
                                )
                            samples[sample_type]["image_paths"].extend(
                                [image_paths[i] for i in sampled_idx]
                            )

                        add_samples(
                            "right",
                            correct_indices,
                            min(
                                15 - len(samples["right"]["inputs"]),
                                len(correct_indices),
                            ),
                        )
                        add_samples(
                            "wrong",
                            wrong_indices,
                            min(
                                15 - len(samples["wrong"]["inputs"]), len(wrong_indices)
                            ),
                        )

                if phase == "val" and epoch % SKIP_SAVE_WRONG_VAL == 0:
                    gradcam = GradCAM(
                        default_gradcam_config,
                        model.base_model,
                        True,
                    )
                    combined_samples = {
                        key: samples["right"][key] + samples["wrong"][key]
                        for key in [
                            "inputs",
                            "labels",
                            "predicts",
                            "outputs",
                            "image_paths",
                        ]
                    }

                    self._save_wrong_predictions(
                        combined_samples["inputs"],
                        combined_samples["labels"],
                        combined_samples["predicts"],
                        combined_samples["outputs"],
                        combined_samples["image_paths"],
                        epoch,
                        gradcam,
                        device,
                    )

                epoch_loss = running_loss / len(dataloaders[phase].dataset)
                epoch_acc = running_corrects.double() / len(dataloaders[phase].dataset)

                self._update_metrics(phase, epoch, epoch_acc, epoch_loss, reporter)

                if phase == "val":
                    best_acc, best_acc_train, epoch_model_best = (
                        self._update_best_model(
                            epoch_acc,
                            best_acc,
                            best_acc_train,
                            model,
                            reporter,
                            epoch_model_best,
                            epoch,
                        )
                    )
                else:
                    pass

                time_elapsed = time.time() - first_time_epoch

                Logger.info(
                    f"Epoch {epoch}/{num_epochs} completed {phase} accuracy: {epoch_acc:.4f} loss : {epoch_loss:.4f} time taken: {time_elapsed:.2f}s"
                )

            self._update_progress(epoch, num_epochs, reporter)

        self._finalize_training(
            since, best_acc, best_acc_train, epoch_model_best, reporter
        )
        return model

    def _save_wrong_predictions(
        self, inputs, labels, predicts, outputs, image_paths, epoch, gradcam, device
    ):
        inputs = torch.stack(inputs)
        labels = torch.stack(labels)
        predicts = torch.stack(predicts)
        outputs = torch.stack(outputs)
        save_dir = os.path.join(self.wrong_val_image_dir, f"epoch_{epoch}")
        os.makedirs(save_dir, exist_ok=True)
        class_map_reverse = {v: k for k, v in self.classes_map.items()}
        for i, (input_tensor, label, predict, img_path) in enumerate(
            zip(inputs, labels, predicts, image_paths)
        ):

            predict = int(predict.item())
            label = int(label.item())
            pred_class = class_map_reverse[predict]
            true_class = class_map_reverse[label]
            score = F.softmax(outputs[i], dim=0)[predict].item()
            heatmap = get_heatmap(img_path, input_tensor, predict, gradcam, device)
            text = f"Pred: {pred_class}, True: {true_class}, Score: {score:.2f}"
            if pred_class != true_class:
                color = (0, 0, 255)
            else:
                color = (0, 255, 0)
            cv2.putText(
                heatmap,
                text,
                (10, 50),
                cv2.FONT_HERSHEY_SIMPLEX,
                1.5,
                color,
                3,
            )
            image_name = os.path.basename(img_path).replace(".png", ".jpg")
            save_path = os.path.join(save_dir, f"{image_name}")
            height, width = heatmap.shape[:2]
            heatmap = cv2.resize(heatmap, (int(width * 640 / height), 640))
            cv2.imwrite(save_path, heatmap, [cv2.IMWRITE_JPEG_QUALITY, 85])
        prune_old_epoch_dirs(self.wrong_val_image_dir, keep_last=2)

    def _update_metrics(self, phase, epoch, epoch_acc, epoch_loss, reporter):
        self.chart_data["accuracy"][phase].append(float(epoch_acc))
        self.chart_data["loss"][phase].append(float(epoch_loss))
        reporter.log_metric(f"{phase}_acc", float(epoch_acc), epoch)
        reporter.log_metric(f"{phase}_loss", float(epoch_loss), epoch)
        reporter.log_text(f"{phase} Loss: {epoch_loss:.4f} Acc: {epoch_acc:.4f}")

        with self.status_config["chart_data_path"].get_lock():
            with open(self.status_config["chart_data_path"].value, "w") as f:
                json.dump(self.chart_data, f)

    def _update_best_model(
        self,
        epoch_acc,
        best_acc,
        best_acc_train,
        model,
        reporter,
        epoch_model_best,
        epoch,
    ):
        if epoch_acc > best_acc or (
            epoch_acc == best_acc
            and best_acc_train <= self.chart_data["accuracy"]["train"][-1]
        ):
            best_acc = epoch_acc
            reporter.save_checkpoint(
                model.state_dict(), BEST_MODEL_FILE, epoch_model_best
            )
            best_acc_train = self.chart_data["accuracy"]["train"][-1]
            epoch_model_best = epoch
            with self.status_config["best_accuracy"].get_lock():
                self.status_config["best_accuracy"].value = best_acc
        reporter.report_metric()
        return best_acc, best_acc_train, epoch_model_best

    def _update_progress(self, epoch, num_epochs, reporter):
        with self.status_config["training_progress"].get_lock():
            self.status_config["training_progress"].value = epoch / num_epochs
        with self.status_config["metric_path"].get_lock():
            self.status_config["metric_path"].value = reporter.metric_path.encode(
                "utf-8"
            )

    def _finalize_training(
        self, since, best_acc, best_acc_train, epoch_model_best, reporter
    ):
        time_elapsed = time.time() - since
        reporter.log_text(
            f"Training complete in {time_elapsed // 60:.0f}m {time_elapsed % 60:.0f}s"
        )
        Logger.info(f"Best val Acc: {best_acc:6f}")
        Logger.info(f"Best train Acc: {best_acc_train:6f}")
        Logger.info(f"Best step {epoch_model_best}")
        reporter.log_text(f"Best val Acc: {best_acc:6f}")
        reporter.log_text(f"Best step {epoch_model_best}")

    def get_status(self):
        status = {
            "training_name": self.train_config.training_name,
            "project_name": self.train_config.project_name,
            "training_type": TRAINING_TYPE,
            "training_status": bool(self.status_config["training_status"].value),
            "finished": bool(self.status_config["training_finished"].value),
            "progress": 0.0,
            "detail": {},
        }

        excluded_keys = {
            "best_accuracy",
            "training_status",
            "training_finished",
            "training_progress",
            "stop_training",
            "wrong_val_image_dir",
            "sample_training_path",
        }

        for key in self.status_config:
            if key not in excluded_keys:
                with self.status_config[key].get_lock():
                    value = self.status_config[key].value
                    if isinstance(value, (bytes, bytearray)):
                        status["detail"][key] = value.decode("utf-8", errors="ignore").rstrip("\x00") or None
                    else:
                        status["detail"][key] = value or None

        with self.status_config["training_progress"].get_lock():
            status["progress"] = round(float(self.status_config["training_progress"].value), 4)
        with self.status_config["best_accuracy"].get_lock():
            status["detail"]["best_accuracy"] = round(
                self.status_config["best_accuracy"].value, 6
            )
        status["detail"]["wrong_val_image_dir"] = self.status_config[
            "wrong_val_image_dir"
        ]
        status["detail"]["sample_training_path"] = self.status_config[
            "sample_training_path"
        ]
        return status

    def run(self):
        Logger.initialize(log_dir=self.log_dir)
        try:
            Logger.info("Initializing dataset")
            self.init_dataset()
            self.train_config.update_class_map(self.classes_map)
            Logger.info("Initializing model")
            self.init_model()
            Logger.info("Initializing training parameters")
            self.init_training_params()
            Logger.info("Initializing reporter")
            self.init_reporter()

            self.chart_data = {
                "epoch": [],
                "accuracy": {"train": [], "val": []},
                "loss": {"train": [], "val": []},
            }

            with self.status_config["chart_data_path"].get_lock():
                self.status_config["chart_data_path"].value = str(
                    self.data_root
                    / TRAINING_LOG_DIR
                    / self.training_name
                    / "chart_data.json"
                ).encode("utf-8")
                with open(
                    self.status_config["chart_data_path"].value.decode("utf-8"), "w"
                ) as f:
                    json.dump(self.chart_data, f)

            Logger.info("Starting training!!")
            best_model = self.training(
                self.model_ft,
                self.dataloaders_dict,
                self.criterion,
                self.optimizer_ft,
                self.exp_lr_scheduler,
                self.device,
                self.num_epochs,
                self.reporter,
            )

            status_updates = {}
            if self.dataloaders_dict["test"]:
                Logger.info("Running testing")
                testing_output_image = testing(
                    model=best_model,
                    test_loader=self.dataloaders_dict["test"],
                    threshold=self.test_threshold,
                    reporter=self.reporter,
                    device=self.device,
                    classes_map=self.classes_map,
                )
                Logger.info("Testing completed")
                status_updates["wrong_test_image_dir"] = testing_output_image
                status_updates["heatmap_output_path"] = (
                    self.reporter.create_heatmap_output_path() + ".zip"
                )
                status_updates["testing_report_path"] = self.reporter.testing_report_path

            export_onnx(self.training_path, best_model)
            Logger.info("Exporting ONNX model success!")
            status_updates["output_training_path"] = (
                self.reporter.export_output_training()
            )
            status_updates["training_finished"] = True

            for key, value in status_updates.items():
                with self.status_config[key].get_lock():
                    if isinstance(value, str):
                        self.status_config[key].value = value.encode("utf-8")
                    else:
                        self.status_config[key].value = value

            with self.status_config["training_status"].get_lock():
                self.status_config["training_status"].value = False

            Logger.info("Training completed")
            time.sleep(3)
        except Exception as e:
            with self.status_config["training_status"].get_lock():
                self.status_config["training_status"].value = False
            print(traceback.format_exc())
            Logger.error(f"Training failed: {traceback.format_exc()}")
            print(e)

    def stop(self):
        with self.status_config["stop_training"].get_lock():
            self.status_config["stop_training"].value = True
