from database import training_manager_db
import time
from threading import Thread, Lock
import shutil
import os
import json
from typing import Dict, Any
from .tools import is_process_running, kill_process
import glob
import traceback
from core.constants import TrainingMessage, TrainingFile


class TrainingManager:
    def __init__(
        self,
        training_data_dir: str,
        tool_manager: Any,
    ):
        self.training_thread: Dict[str, Any] = {}
        self.training_thread_lock = Lock()
        self.training_data_dir = training_data_dir
        self.tool_manager = tool_manager
        self.training_db = training_manager_db
        self._start_status_thread()

    def _start_status_thread(self):
        status_thread = Thread(target=self.update_training_status, daemon=True)
        status_thread.start()

    def insert_training_db(self, *args, **kwargs):
        return self.training_db.insert_training(*args, **kwargs)

    def update_num_classes(self, training_name: str, num_classes: int):
        return self.training_db.update_num_classes(training_name, num_classes)

    def get_num_trainings(self, project_name: str):
        trainings = self.training_db.get_trainings_by_project(project_name)
        return len(trainings) if trainings else 0

    def delete_training(self, training_name: str):
        training = self.training_db.get_training(training_name)
        if not training:
            return False, TrainingMessage.TRAINING_NOT_FOUND

        self.training_db.delete_training(training_name)
        train_path = training.training_path
        if train_path and os.path.exists(train_path):
            shutil.rmtree(train_path, ignore_errors=True)
        return True, TrainingMessage.SUCCESS

    def delete_training_by_project(self, project_name: str):
        trainings = self.training_db.get_trainings_by_project(project_name)
        if not trainings:
            return False, TrainingMessage.TRAINING_NOT_FOUND
        for training in trainings:
            self.delete_training(training.training_name)
        return True, TrainingMessage.SUCCESS

    def get_pretrained_path(
        self, training_name: str, train_val_classes_map: Dict[str, str]
    ):
        training = self.training_db.get_training(training_name)
        if not training:
            return False, TrainingMessage.PRETRAINED_MODEL_NOT_FOUND

        config_path = os.path.join(training.training_path, TrainingFile.CONFIG_FILE)
        if not os.path.exists(config_path):
            return False, TrainingMessage.CONFIG_FILE_NOT_FOUND

        with open(config_path) as f:
            config = json.load(f)
        if len(config["dataset"]["class_names"]) != len(train_val_classes_map):
            return False, TrainingMessage.CLASS_NAMES_DO_NOT_MATCH

        # Prefer best.pth (compact FP16 kept after training) with fallback to last.pth
        best_path = os.path.join(training.training_path, "weights", "best.pth")
        last_path = os.path.join(training.training_path, TrainingFile.LAST_MODEL_FILE)
        if os.path.exists(best_path):
            return True, best_path
        if os.path.exists(last_path):
            return True, last_path
        return False, TrainingMessage.PRETRAINED_MODEL_NOT_FOUND

    def _register_training(
        self,
        tool_type: str,
        params: Any,
        train_val_annotation: Any,
        test_annotation: Any,
        train_val_classes_map: Dict[str, str],
        test_classes_map: Dict[str, str],
    ):
        pretrained_model_path = ""
        if params.pretrained_model != "":
            status, pretrained_model_path = self.get_pretrained_path(
                params.pretrained_model, train_val_classes_map
            )
        # REGISTER_TRAINING_ERR_GUARD
        try:
            if tool_type == "Green":
                from ai_src.GreenTool import GreenToolTrain as training_tool_class
            elif tool_type == "Blue":
                from ai_src.BlueTool2 import BlueToolTrain as training_tool_class
            elif tool_type == "Seg":
                from ai_src.SegTool import SegToolTrain as training_tool_class
            elif tool_type == "Red":
                from ai_src.RedTool import RedToolTrain as training_tool_class
            else:
                return False, f"Unknown tool type: {tool_type}"

            training_tool = training_tool_class(
                training_name=params.training_name,
                project_name=params.project_name,
                description=params.description,
                data_root=self.training_data_dir,
                dataset_id=params.dataset_name,
                train_val_annotation=train_val_annotation,
                test_dataset_id=params.test_dataset_name,
                test_annotation=test_annotation,
                train_val_classes_map=train_val_classes_map,
                test_classes_map=test_classes_map,
                model_name=params.model_name,
                num_epochs=params.num_epochs,
                batch_size=params.batch_size,
                image_size=getattr(params, "image_size", None),
                augmentation=params.augmentation,
                test_threshold=params.test_threshold,
                pretrained_model=params.pretrained_model,
                pretrained_model_path=pretrained_model_path,
                **self._get_tool_specific_params(params, tool_type),
            )

            training_tool.start()
            with self.training_thread_lock:
                self.training_thread[training_tool.training_name] = training_tool
            self.training_db.update_training_path(
                training_tool.training_name, str(training_tool.training_path)
            )
            self.training_db.update_process_id(
                training_tool.training_name, training_tool.pid
            )
            return True, training_tool.training_name
        except Exception as e:
            err_text = traceback.format_exc()
            log_dirs = {
                "Green": "GreenToolTrainLogs",
                "Blue": "BlueToolTrainLogs",
                "Seg": "SegToolTrainLogs",
                "Red": "RedToolTrainLogs",
            }
            log_dir = os.path.join(
                self.training_data_dir,
                log_dirs.get(tool_type, "RedToolTrainLogs"),
                params.training_name,
                "logs",
            )
            try:
                os.makedirs(log_dir, exist_ok=True)
                with open(os.path.join(log_dir, "training.log"), "a", encoding="utf-8") as lf:
                    lf.write(f"[REGISTER ERROR] {e}\n{err_text}\n")
            except Exception:
                pass
            try:
                self.training_db.update_stop_training(params.training_name)
            except Exception:
                pass
            traceback.print_exc()
            return False, str(e)

    def _get_tool_specific_params(self, params: Any, tool_type: str):
        if tool_type == "Green":
            return {
                "optimizer_name": params.optimizer_name,
                "split_ratio": params.split_ratio,
            }
        return {}

    def update_training_status(self):
        while True:
            try:
                with self.training_thread_lock:
                    trains = list(self.training_thread.values())
                for train in trains:
                    try:
                        status = train.get_status()
                        detail = status["detail"]

                        def _norm_path(v):
                            if isinstance(v, (bytes, bytearray)):
                                v = v.decode("utf-8", errors="ignore").rstrip("\x00")
                            return v if v else ""

                        try:
                            prog_val = float(status.get("progress", 0) or 0.0)
                        except (TypeError, ValueError):
                            prog_val = 0.0
                        try:
                            best_acc_val = float(detail.get("best_accuracy", 0) or 0.0)
                        except (TypeError, ValueError):
                            best_acc_val = 0.0

                        self.training_db.update_training(
                            training_name=status["training_name"],
                            training_progress=prog_val,
                            training_status=bool(status.get("training_status", True)),
                            training_finished=bool(status.get("finished", False)),
                            chart_data_path=_norm_path(detail.get("chart_data_path", "")),
                            data_report_path=_norm_path(detail.get("data_report_path", "")),
                            sample_training_path=_norm_path(detail.get("sample_training_path", "")),
                            metric_path=_norm_path(detail.get("metric_path", "")),
                            testing_report_path=_norm_path(detail.get("testing_report_path", "")),
                            heatmap_output_path=_norm_path(detail.get("heatmap_output_path", "")),
                            output_training_path=_norm_path(detail.get("output_training_path", "")),
                            wrong_val_image_dir=_norm_path(detail.get("wrong_val_image_dir", "")),
                            wrong_test_image_dir=_norm_path(detail.get("wrong_test_image_dir", "")),
                            best_accuracy=best_acc_val,
                        )
                    except Exception:
                        traceback.print_exc()
            except Exception:
                traceback.print_exc()
            time.sleep(1)

    def export_model(self, training_path: str, tool_type: str):
        if tool_type == "Blue Tool":
            from ai_src.BlueTool2.export_onnx import export_onnx as export_function
        elif tool_type == "Green Tool":
            from ai_src.GreenTool.export_onnx import export_onnx as export_function
        elif tool_type == "Red Tool":
            from ai_src.RedTool.export_onnx import export_onnx as export_function
        elif tool_type == "Seg Tool":
            from ai_src.SegTool.export_onnx import export_onnx as export_function
        else:
            return False, TrainingMessage.TOOL_NOT_FOUND

        return export_function(training_path)

    def get_training_status(self):
        training_statuses = []
        for status in self.training_db.get_all_trainings():
            training_name = status.training_name
            training_status = status.training_status
            finished = status.training_finished
            training_type = status.training_type
            recheck_finish = status.recheck_finish
            is_start = status.is_start
            if not any(
                [
                    recheck_finish,
                    training_status,
                    finished,
                    is_process_running(status.process_id),
                ]
            ):
                training_path = status.training_path
                if self.export_model(training_path, training_type):
                    self.training_db.update_finish_training(training_name)
                self.training_db.update_recheck_finish_training(training_name)
            with self.training_thread_lock:
                thread = self.training_thread.get(training_name)
                if thread:
                    if not thread.is_alive() or finished:
                        training_status = False
                        self.training_thread.pop(training_name)
                else:
                    if (
                        not is_process_running(status.process_id)
                        and not finished
                        and training_status
                        and is_start
                    ):
                        self.training_db.update_stop_training(training_name)
                        training_status = False

            created_training = status.created_at
            training_statuses.append(
                {
                    "training_name": training_name,
                    "project_name": status.project_name,
                    "description": status.training_description,
                    "dataset_name": status.dataset_name,
                    "test_dataset_name": status.test_dataset_name,
                    "training_type": status.training_type,
                    "progress": status.training_progress,
                    "status": training_status,
                    "finished": finished,
                    "best_accuracy": status.best_accuracy,
                    "created_at": created_training.strftime("%Y-%m-%d %H:%M:%S"),
                    "created_tool": self.tool_manager.check_created_tool(
                        training_name, created_training
                    ),
                }
            )
        return training_statuses

    def get_pretrained_model(self, training_type: str, model_name: str):
        trainings = self.training_db.get_trainings_by_model_and_type(
            model_name, training_type
        )
        if not trainings:
            return False, TrainingMessage.TRAINING_NOT_FOUND
        output_trainings = [training.training_name for training in trainings]
        return True, output_trainings

    def get_chart_data(self, training_name: str):
        training = self.training_db.get_training(training_name)
        if not training:
            return False, TrainingMessage.TRAINING_NOT_FOUND

        chart_path = training.chart_data_path
        if not chart_path or not os.path.exists(chart_path):
            return False, TrainingMessage.CHART_DATA_NOT_FOUND

        try:
            with open(chart_path) as f:
                return True, json.load(f)
        except Exception as e:
            traceback.print_exc()
            return (
                False,
                f"Error loading chart data: {e} , traceback: {traceback.format_exc()}",
            )

    def get_top_5_chart_data(self):
        chart_data_list = []
        for training in self.training_db.get_top_5_trainings():
            chart_path = training.chart_data_path
            if chart_path and os.path.exists(chart_path):
                try:
                    with open(chart_path) as f:
                        chart_data_list.append(
                            {
                                "data": json.load(f),
                                "training_name": training.training_name,
                            }
                        )
                except Exception:
                    traceback.print_exc()
                    continue
        return True, chart_data_list

    def get_log_training(self, training_name: str):
        training = self.training_db.get_training(training_name)
        if not training:
            return False, TrainingMessage.TRAINING_NOT_FOUND

        log_path = os.path.join(training.training_path, TrainingFile.LOG_FILE)
        if not os.path.exists(log_path):
            return False, TrainingMessage.LOG_FILE_NOT_FOUND

        log_file_url = "/" + log_path.replace("\\", "/").replace("//", "/")
        return True, log_file_url

    def get_training_config_url(self, training_name: str):
        training = self.training_db.get_training(training_name)
        if not training:
            return False, TrainingMessage.TRAINING_NOT_FOUND
        config_path = os.path.join(training.training_path, TrainingFile.CONFIG_FILE)
        if not os.path.exists(config_path):
            return False, TrainingMessage.CONFIG_FILE_NOT_FOUND
        config_file_url = "/" + config_path.replace("\\", "/")
        return True, config_file_url

    def stop_training(self, training_name: str):
        training = self.training_db.get_training(training_name)
        if not training:
            return False, TrainingMessage.TRAINING_NOT_FOUND
        process_id = training.process_id
        try:
            if is_process_running(process_id):
                kill_process(process_id)
        except Exception:
            traceback.print_exc()
        self.training_db.update_stop_training(training_name)
        return True, TrainingMessage.SUCCESS

    def get_training(self, training_name: str):
        if not (training := self.training_db.get_training(training_name)):
            return False, TrainingMessage.TRAINING_NOT_FOUND
        return True, {
            "training_name": training.training_name,
            "project_name": training.project_name,
            "training_type": training.training_type,
            "training_finished": training.training_finished,
            "training_status": training.training_status,
            "training_path": training.training_path,
            "best_accuracy": training.best_accuracy,
            "created_training": training.created_at,
        }

    def get_training_detail(self, training_name: str):
        if not (training := self.training_db.get_training(training_name)):
            return False, TrainingMessage.TRAINING_NOT_FOUND
        training_type = training.training_type
        wrong_val_image_dir = training.wrong_val_image_dir
        wrong_test_image_dir = training.wrong_test_image_dir
        epochs = []
        images = {}
        if wrong_val_image_dir and os.path.isdir(wrong_val_image_dir):
            epochs = sorted(
                int(x.split("_")[1])
                for x in os.listdir(wrong_val_image_dir)
                if x.startswith("epoch_") and os.path.isdir(os.path.join(wrong_val_image_dir, x))
            )
            def _to_url_path(p: str) -> str:
                return "/" + p.replace("\\", "/").lstrip("/")

            for epoch in epochs:
                image_paths = glob.glob(
                    os.path.join(wrong_val_image_dir, f"epoch_{epoch}/*")
                )
                sorted_paths = sorted(
                    image_paths, key=lambda x: os.path.getctime(x), reverse=True
                )
                images[epoch] = [_to_url_path(p) for p in sorted_paths]

        if wrong_test_image_dir and os.path.isdir(wrong_test_image_dir):
            wrong_test_image_paths = glob.glob(os.path.join(wrong_test_image_dir, "*"))
            images["Test"] = [
                "/" + p.replace("\\", "/").lstrip("/") for p in wrong_test_image_paths
            ]
            epochs.append("Test")

        response = {
            "training_name": training.training_name,
            "training_type": training_type,
            "training_path": training.training_path,
            "data_report_path": training.data_report_path,
            "sample_training_path": training.sample_training_path,
            "metric_path": training.metric_path,
            "testing_report_path": training.testing_report_path,
            "output_training_path": training.output_training_path,
            "best_accuracy": training.best_accuracy,
            "image_training": {"epochs": epochs, "images": images},
        }
        if training_type == "Green Tool" or training_type == "Red Tool":
            response["heatmap_output_path"] = training.heatmap_output_path
        return True, response

    def get_training_config(self, training_name: str):
        training = self.training_db.get_training(training_name)
        if not training:
            return False, TrainingMessage.TRAINING_NOT_FOUND

        config_path = os.path.join(training.training_path, TrainingFile.CONFIG_FILE)
        if not os.path.exists(config_path):
            return False, TrainingMessage.CONFIG_FILE_NOT_FOUND

        try:
            with open(config_path) as f:
                return True, json.load(f)
        except Exception as e:
            traceback.print_exc()
            return (
                False,
                f"Error loading config file: {e} , traceback: {traceback.format_exc()}",
            )

    def register_green_training(self, *args, **kwargs):
        return self._register_training("Green", *args, **kwargs)

    def register_blue_training(self, *args, **kwargs):
        return self._register_training("Blue", *args, **kwargs)

    def register_red_training(self, *args, **kwargs):
        return self._register_training("Red", *args, **kwargs)

    def register_seg_training(self, *args, **kwargs):
        return self._register_training("Seg", *args, **kwargs)
