from database import (
    task_manager_db,
    project_manager_db,
    annotation_manager_db,
    label_manager_db,
)
from core.dataset_manager import dataset_manager
from core.app_config import settings
import os
from src.models import GreenParams, BlueParams, SegParams, RedParams
from src import (
    TrainingManager,
    tool_manager,
    WorkflowManager,
    ResourceManager,
    tool_manager,
)
from src.tools import (
    base64_to_image,
    image_to_base64,
    convert_polygon_to_mask,
)
import threading
import cv2
from core.constants import LogToolPaths
import uuid

class MainProcess:
    __instance = None

    def __new__(cls):
        if cls.__instance is None:
            cls.__instance = super(MainProcess, cls).__new__(cls)

        return cls.__instance

    def __init__(self):
        if not hasattr(self, "_initialized"):
            self._initialized = True
            self.worker_running = True
            self.data_manager = dataset_manager
            self.create_folder()
            self.init_database()
            self.training_thread = {}
            self.resource_manager = ResourceManager()
            self.resource_manager_thread = threading.Thread(
                target=self.resource_manager.run, daemon=True
            )
            self.resource_manager_thread.start()
        else:
            print("Class already initialized")

    def shutdown(self):
        self.worker_running = False

    def create_folder(self):
        os.makedirs(settings.DATA_DIR, exist_ok=True)
        self.dataset_dir = os.path.join(settings.DATA_DIR, "dataset")
        os.makedirs(self.dataset_dir, exist_ok=True)
        self.custom_dataset_dir = os.path.join(settings.DATA_DIR, "custom_dataset")
        os.makedirs(self.custom_dataset_dir, exist_ok=True)
        self.visualize_dir = os.path.join(settings.DATA_DIR, "visualize")
        os.makedirs(self.visualize_dir, exist_ok=True)
        self.workflow_dir = os.path.join(settings.DATA_DIR, "workflow")
        os.makedirs(self.workflow_dir, exist_ok=True)

    def init_database(self):
        self.project_manager_db = project_manager_db
        self.task_manager_db = task_manager_db
        self.tool_manager = tool_manager
        self.training_manager = TrainingManager(
            settings.DATA_DIR,
            self.tool_manager,
        )
        self.workflow_manager = WorkflowManager(self.workflow_dir)

    def get_resource_manager(self):
        return self.resource_manager.get()

    def get_all_projects(self, get_detail=False):
        projects = []
        for project in self.project_manager_db.get_all_projects():
            if get_detail:
                num_trainings = self.training_manager.get_num_trainings(
                    project.project_name
                )
                num_datasets = self.data_manager.get_num_datasets(project.project_name)

            else:
                num_datasets = 0
                num_trainings = 0
            projects.append(
                {
                    "project_name": project.project_name,
                    "project_image_url": project.project_image_url,
                    "project_description": project.project_description,
                    "created_at": project.created_at,
                    "num_datasets": num_datasets,
                    "num_trainings": num_trainings,
                }
            )
        return projects

    def insert_project(self, project_name, project_image_url, project_description):
        return self.project_manager_db.insert_project(
            project_name, project_image_url, project_description
        )

    def get_project_by_name(self, project_name):
        return self.project_manager_db.get_project_by_name(project_name)

    def get_image_by_project_name(self, project_name):
        project = self.get_project_by_name(project_name)
        return project.project_image_url if project else None

    def delete_project(self, project_name):
        status, message = self.project_manager_db.delete_project(project_name)
        if status:
            self.data_manager.remove_datasets_by_project(project_name)
            self.training_manager.delete_training_by_project(project_name)
            self.tool_manager.delete_tools_by_project(project_name)
        return status, message

    def load_annotation(self, params, skip_class_match=False):
        train_val_dataset_name = params.dataset_name
        test_dataset_name = params.test_dataset_name
        train_val_annotation, train_val_classes_map = (
            self.data_manager.load_annotation_by_dataset_name(train_val_dataset_name)
        )
        if train_val_annotation is None or train_val_classes_map is None:
            return None, f"Train dataset '{train_val_dataset_name}' not found or empty"
        test_annotation, test_classes_map = (
            self.data_manager.load_annotation_by_dataset_name(test_dataset_name)
        )
        if test_annotation is None or test_classes_map is None:
            return None, f"Test dataset '{test_dataset_name}' not found or empty"
        if not skip_class_match:
            train_val_class_names = list(train_val_classes_map.values())
            for class_name in test_classes_map.values():
                if class_name not in train_val_class_names:
                    return None, "Classes of train and test dataset are not the same"
        return (
            train_val_annotation,
            test_annotation,
            train_val_classes_map,
            test_classes_map,
        ), None

    def insert_training_db(
        self,
        training_name,
        project_name,
        description,
        dataset_name,
        test_dataset_name,
        tool_type,
        model_name,
    ):
        tool_type_to_path = {
            "Green Tool": LogToolPaths.GREEN_TOOL,
            "Blue Tool": LogToolPaths.BLUE_TOOL,
            "Seg Tool": LogToolPaths.SEG_TOOL,
            "Red Tool": LogToolPaths.RED_TOOL,
        }
        training_path = os.path.join(
            settings.DATA_DIR, tool_type_to_path.get(tool_type, ""), training_name
        )
        return self.training_manager.insert_training_db(
            training_name,
            project_name,
            description,
            dataset_name,
            test_dataset_name,
            tool_type,
            model_name,
            training_path,
        )

    def make_log_file(self, training_type, training_name, message):
        tool_type_to_log_dir = {
            "green": LogToolPaths.GREEN_TOOL,
            "blue": LogToolPaths.BLUE_TOOL,
            "seg": LogToolPaths.SEG_TOOL,
            "red": LogToolPaths.RED_TOOL,
        }
        training_path = os.path.join(
            settings.DATA_DIR,
            tool_type_to_log_dir.get(training_type, "SegToolTrainLogs"),
            training_name,
        )
        os.makedirs(training_path, exist_ok=True)
        log_dir = os.path.join(training_path, "logs")
        os.makedirs(log_dir, exist_ok=True)
        log_file_path = os.path.join(log_dir, "training.log")
        with open(log_file_path, "a") as f:
            f.write(message + "\n")

    def register_green_training(self, params: GreenParams):
        data, message = self.load_annotation(params)
        if message is not None:
            self.make_log_file("green", params.training_name, message)
            try:
                self.training_manager.training_db.update_stop_training(params.training_name)
            except Exception:
                pass
            return False, message
        (
            train_val_annotation,
            test_annotation,
            train_val_classes_map,
            test_classes_map,
        ) = data
        n_classes = len(train_val_classes_map)
        self.training_manager.update_num_classes(params.training_name, n_classes)
        return self.training_manager.register_green_training(
            params,
            train_val_annotation,
            test_annotation,
            train_val_classes_map,
            test_classes_map,
        )

    def register_blue_training(self, params: BlueParams):
        data, message = self.load_annotation(params)
        if message is not None:
            self.make_log_file("blue", params.training_name, message)
            try:
                self.training_manager.training_db.update_stop_training(params.training_name)
            except Exception:
                pass
            return False, message
        (
            train_val_annotation,
            test_annotation,
            train_val_classes_map,
            test_classes_map,
        ) = data
        n_classes = len(train_val_classes_map)
        self.training_manager.update_num_classes(params.training_name, n_classes)
        return self.training_manager.register_blue_training(
            params,
            train_val_annotation,
            test_annotation,
            train_val_classes_map,
            test_classes_map,
        )

    def register_red_training(self, params: RedParams):
        data, message = self.load_annotation(params, skip_class_match=True)
        if message is not None:
            self.make_log_file("red", params.training_name, message)
            try:
                self.training_manager.training_db.update_stop_training(params.training_name)
            except Exception:
                pass
            return False, message
        (
            train_val_annotation,
            test_annotation,
            train_val_classes_map,
            test_classes_map,
        ) = data
        n_classes = len(train_val_classes_map)
        self.training_manager.update_num_classes(params.training_name, n_classes)
        return self.training_manager.register_red_training(
            params,
            train_val_annotation,
            test_annotation,
            train_val_classes_map,
            test_classes_map,
        )

    def register_seg_training(self, params: SegParams):
        data, message = self.load_annotation(params)
        if message is not None:
            self.make_log_file("seg", params.training_name, message)
            try:
                self.training_manager.training_db.update_stop_training(params.training_name)
            except Exception:
                pass
            return False, message
        (
            train_val_annotation,
            test_annotation,
            train_val_classes_map,
            test_classes_map,
        ) = data
        n_classes = len(train_val_classes_map)
        self.training_manager.update_num_classes(params.training_name, n_classes)
        return self.training_manager.register_seg_training(
            params,
            train_val_annotation,
            test_annotation,
            train_val_classes_map,
            test_classes_map,
        )

    def get_pretrained_model(self, training_type, model_name):
        return self.training_manager.get_pretrained_model(training_type, model_name)

    def get_training_status(self):
        return self.training_manager.get_training_status()

    def get_training_config(self, training_name):
        return self.training_manager.get_training_config(training_name)

    def get_training_detail(self, training_name):
        return self.training_manager.get_training_detail(training_name)

    def stop_training(self, training_name):
        return self.training_manager.stop_training(training_name)

    def delete_training(self, training_name):
        status, message = self.training_manager.delete_training(training_name)
        if status:
            self.tool_manager.delete_tool(training_name)
        return status, message

    def get_chart_data(self, training_name):
        return self.training_manager.get_chart_data(training_name)

    def get_top_5_chart_data(self):
        return self.training_manager.get_top_5_chart_data()

    def get_log_training(self, training_name):
        return self.training_manager.get_log_training(training_name)

    def get_training_config_url(self, training_name):
        return self.training_manager.get_training_config_url(training_name)

    def register_tool(self, training_name):
        status, training = self.training_manager.get_training(training_name)
        if not status:
            return False, "Training not found"
        training_finished = training["training_finished"]
        training_type = training["training_type"]
        training_project_name = training["project_name"]
        training_path = training["training_path"]
        created_training = training["created_training"]
        if not training_finished:
            return False, "Training not finished"
        return self.tool_manager.register_tool(
            training_project_name,
            training_name,
            created_training,
            training_type,
            training_path,
        )

    def check_created_tool(self, training_name, created_training):
        return self.tool_manager.check_created_tool(training_name, created_training)

    def get_all_tools(self):
        return self.tool_manager.get_all_tools()

    def get_class_names_from_tool(self, tool_name):
        return self.tool_manager.get_class_names_from_tool(tool_name)

    def open_tool(self, tool_name):
        return self.tool_manager.open_tool(tool_name)

    def stop_tool(self, tool_name):
        return self.tool_manager.stop_tool(tool_name)

    def delete_tool(self, tool_name):
        return self.tool_manager.delete_tool(tool_name)

    def demo_tool(self, tool_name, image_base64):
        image = base64_to_image(image_base64)
        status, result_text, image = self.tool_manager.demo_tool(tool_name, image)
        if status:
            return status, result_text, image_to_base64(image)
        else:
            return status, result_text, None

    def get_opened_tools(self, tool_type):
        return self.tool_manager.get_opened_tools(tool_type)

    def get_tools(self, tool_type):
        return self.tool_manager.get_tools(tool_type)

    def predict_tool(self, tool_name, image_base64, data=None):
        image = base64_to_image(image_base64)
        status, data = self.tool_manager.predict_tool(tool_name, image, data)
        return status, data

    def predict_cv_tool(self, tool_name, image_base64, data):
        image = base64_to_image(image_base64)
        status, data = self.tool_manager.predict_cv_tool(tool_name, image, data)
        return status, data

    def annotate(self, tool_name, dataset_id, annotation_id):
        annotation = annotation_manager_db.get_annotation(dataset_id, annotation_id)
        if not annotation:
            return False, None
        labels = label_manager_db.get_labels_by_dataset(dataset_id)
        label_maps = {label.label_name: label.label_id for label in labels}
        label_colors = {label.label_name: label.label_color for label in labels}
        image_path = annotation.url_image
        if image_path.startswith("/"):
            image_path = image_path[1:]
        if not os.path.exists(image_path):
            return False, None
        image = cv2.imread(image_path)
        status, annotation_data = self.tool_manager.annotate(
            tool_name, image, data=None
        )
        if not status:
            return False, None
        output_annotations = None
        if "green_output" in annotation_data:
            annotation_data = annotation_data["green_output"]
            output_annotations = [
                {
                    "label_id": label_maps[annotation_data["class_name"]],
                    "data": {},
                }
            ]
        elif "blue_output" in annotation_data:
            annotation_data_list = annotation_data["blue_output"]
            output_annotations = [
                {
                    "label_id": label_maps[annotation_data["class_name"]],
                    "data": {
                        "x": annotation_data["box"][0],
                        "y": annotation_data["box"][1],
                        "width": annotation_data["box"][2] - annotation_data["box"][0],
                        "height": annotation_data["box"][3] - annotation_data["box"][1],
                    },
                }
                for annotation_data in annotation_data_list
            ]
        elif "red_output" in annotation_data:
            annotation_data_list = annotation_data["red_output"]
            output_annotations = []           
            if "polygons" in annotation_data_list:
                for annotation_data in annotation_data_list["polygons"]:
                    if len(annotation_data["polygon"]) == 0:
                        continue
                    mask = convert_polygon_to_mask(
                        annotation_data["polygon"], image.shape
                    )
                    
                    label = annotation_data["class_name"]
                    width = 1
                    height = 1
                    id_label = label_maps[label]
                    for i in range(mask.shape[0]):
                        for j in range(mask.shape[1]):
                            if mask[i, j] > 0:
                                output_annotations.append(
                                    {
                                        "x": j,
                                        "y": i,
                                        "width": width,
                                        "height": height,
                                        "id": str(uuid.uuid4()),
                                        "mode": "draw",
                                        "tag": {
                                            "id": id_label,
                                            "name": label,
                                            "color": label_colors[label],
                                        },
                                    }
                                )                   
            output_annotations = {"mask": output_annotations}

        return True, output_annotations

    def annotate_all(self, tool_name, dataset_id, annotation_ids):
        for annotation_id in annotation_ids:
            status, annotation = self.annotate(tool_name, dataset_id, annotation_id)
            if status:
                annotation_manager_db.update_annotation(
                    dataset_id, annotation_id, annotation
                )
        return True, None

    def draw_result(self, image_base64, data):
        image = base64_to_image(image_base64)
        status, image = self.tool_manager.draw_result(image, data)
        if status:
            return status, image_to_base64(image)
        else:
            return status, None

    def filter_output(self, image_base64, input_filter, data):
        if image_base64 != "":
            image = base64_to_image(image_base64)
        else:
            image = None
        image, output_filter, status = self.tool_manager.filter_output(
            image, input_filter, data
        )
        if image is None:
            return None, output_filter, status
        if output_filter is not None:
            return image_to_base64(image), output_filter, status
        else:
            return None, None, status

    def update_tool_name(self, tool_name, new_tool_name):
        return self.tool_manager.update_tool_name(tool_name, new_tool_name)

    def save_workflow(self, workflow, save_name, project_name):
        return self.workflow_manager.save_workflow(workflow, save_name, project_name)

    def load_workflow(self, workflow_name):
        return self.workflow_manager.load_workflow(workflow_name)

    def get_all_workflows(self):
        return self.workflow_manager.get_all_workflows()

    def remove_workflow(self, workflow_name):
        return self.workflow_manager.remove_workflow(workflow_name)

    def get_all_workflow_names_with_project_name(self, project_name):
        return self.workflow_manager.get_all_workflow_names_with_project_name(
            project_name
        )

    def export_workflow(self, workflow_name):
        return self.workflow_manager.export_workflow(
            workflow_name, self.get_tool_id_to_path()
        )

    def download_workflow(self, workflow_name):
        return self.workflow_manager.download_workflow(workflow_name)

    def import_workflow(self, workflow, project_name, workflow_name):
        return self.workflow_manager.import_workflow(
            workflow, project_name, workflow_name
        )

    def insert_task(self, task_id, task_type, from_dataset, to_dataset):
        return self.task_manager_db.insert_task(
            task_id, task_type, from_dataset, to_dataset
        )

    def get_all_tasks(self):
        tasks = self.task_manager_db.get_all_tasks()
        return [
            {
                "task_id": task.task_id,
                "task_type": task.task_type,
                "from_dataset": task.from_dataset,
                "to_dataset": task.to_dataset,
                "progress": task.task_progress,
                "status": task.task_status,
                "message": task.task_message,
                "created_at": task.created_at,
            }
            for task in tasks
        ]

    def merge_dataset(self, task_id, from_dataset, to_dataset):
        return self.data_manager.merge_dataset(
            self.stop_flags,
            self.update_dataset_task_queue,
            task_id,
            from_dataset,
            to_dataset,
        )

    def check_register_dataset_from_workflow(self, workflow):
        return self.workflow_manager.check_register_dataset_from_workflow(
            workflow, self.tool_manager.get_tool_id_to_path()
        )

    def get_tool_id_to_path(self):
        return self.tool_manager.get_tool_id_to_path()

    def register_dataset_from_workflow(
        self,
        workflow,
        dataset_name,
        dataset_type,
        project_name,
        dataset_information,
        is_raw,
    ):

        return self.data_manager.register_dataset_from_workflow(
            workflow,
            dataset_name,
            dataset_type,
            project_name,
            dataset_information,
            is_raw,
            self.get_tool_id_to_path(),
        )

    def demo_workflow(self, workflow_name, image_base64):
        image = base64_to_image(image_base64)
        status, result_text, image = self.workflow_manager.demo_workflow(
            workflow_name, image, self.get_tool_id_to_path()
        )
        if image is not None:
            base64_image = image_to_base64(image)
        else:
            base64_image = None

        return status, result_text, base64_image

    def download_tool(self, tool_name):
        return self.tool_manager.download_tool(tool_name)

    def upload_tool(self, project_name, tool_name, file_save_path):
        return self.tool_manager.upload_tool(project_name, tool_name, file_save_path)


main_process = MainProcess()
