from database import (
    dataset_manager_db,
    label_manager_db,
    annotation_manager_db,
    TaskManagerDB,
)
from src.workflow_processor import WorkflowProcessor
from src.tool_manager import tool_manager
from src.models import Dataset, DatasetLabel
from ai_src.mask_utils import (
    MASKS_SUBDIR,
    DATASET_MASK_FILENAME,
    hardlink_or_copy,
    save_exclusion_mask_base64,
    encode_mask_to_base64,
)
import glob
from core.app_config import settings
import shutil
import os
import uuid
from src.tools import (
    get_images_from_folder,
    get_child_folders,
    colors,
    kill_process,
    image_to_base64,
    smooth_polygon,
)
import random
import json
import time
import re
from typing import List
import cv2
import multiprocessing
import traceback
from core.constants import TaskStatus, DATASET_TYPE_MAPS, DATASET_TYPE_MAPS_REVERSE


class DatasetManager:
    def __init__(self):
        self.dataset_manager_db = dataset_manager_db
        self.label_manager_db = label_manager_db
        self.annotation_manager_db = annotation_manager_db
        self.task_manager_db = TaskManagerDB()

    # ------------------------------------------------------------------
    # Cognex VPDL-style Exclusion Mask management (compact PNG on disk)
    # ------------------------------------------------------------------
    def _get_dataset_mask_dir(self, dataset_id: str) -> str:
        return os.path.join(settings.DATASET_IMAGE_FOLDER, dataset_id, MASKS_SUBDIR)

    def get_exclusion_mask(self, dataset_id: str, annotation_id: str):
        """Return base64 PNG exclusion mask for an annotation (per-image override > dataset-wide mask)."""
        mask_dir = self._get_dataset_mask_dir(dataset_id)
        per_image = os.path.join(mask_dir, f"{annotation_id}.png")
        if os.path.exists(per_image):
            return {
                "mask_base64": encode_mask_to_base64(per_image),
                "scope": "image",
            }
        dataset_mask = os.path.join(mask_dir, DATASET_MASK_FILENAME)
        if os.path.exists(dataset_mask):
            return {
                "mask_base64": encode_mask_to_base64(dataset_mask),
                "scope": "dataset",
            }
        return {"mask_base64": None, "scope": "none"}

    def save_exclusion_mask(self, dataset_id: str, annotation_id: str, mask_base64: str | None):
        """Save (or clear) exclusion mask for a single image."""
        mask_dir = self._get_dataset_mask_dir(dataset_id)
        per_image = os.path.join(mask_dir, f"{annotation_id}.png")
        if not mask_base64:
            if os.path.exists(per_image):
                os.remove(per_image)
            return True, "Mask cleared"
        ok = save_exclusion_mask_base64(mask_base64, per_image)
        if not ok:
            return False, "Failed to decode mask image"
        return True, "Mask saved"

    def apply_exclusion_mask_all(self, dataset_id: str, mask_base64: str | None):
        """
        Apply one exclusion mask across ALL images in the dataset in O(1) disk space (~10KB).
        Clears per-image overrides so every sample uses the exact same mask with zero drift.
        """
        mask_dir = self._get_dataset_mask_dir(dataset_id)
        os.makedirs(mask_dir, exist_ok=True)
        dataset_mask = os.path.join(mask_dir, DATASET_MASK_FILENAME)

        # Remove individual overrides so all images inherit the dataset mask uniformly
        for fname in os.listdir(mask_dir):
            if fname.endswith(".png") and fname != DATASET_MASK_FILENAME:
                try:
                    os.remove(os.path.join(mask_dir, fname))
                except OSError:
                    pass

        if not mask_base64:
            if os.path.exists(dataset_mask):
                os.remove(dataset_mask)
            return True, "Cleared mask for all images in dataset"

        ok = save_exclusion_mask_base64(mask_base64, dataset_mask)
        if not ok:
            return False, "Failed to decode mask image"
        return True, "Applied mask to all images in dataset"

    def delete_exclusion_mask(self, dataset_id: str, annotation_id: str, scope: str = "image"):
        mask_dir = self._get_dataset_mask_dir(dataset_id)
        if scope == "all":
            if os.path.isdir(mask_dir):
                shutil.rmtree(mask_dir, ignore_errors=True)
            return True, "Cleared mask for entire dataset"
        per_image = os.path.join(mask_dir, f"{annotation_id}.png")
        if os.path.exists(per_image):
            os.remove(per_image)
        return True, "Cleared image mask"

    # ------------------------------------------------------------------
    # Standard Dataset CRUD
    # ------------------------------------------------------------------
    def create_dataset_db(self, dataset: Dataset):
        return self.dataset_manager_db.insert_dataset(dataset.model_dump())

    def get_dataset(self, dataset_id: str):
        dataset_data = self.dataset_manager_db.get_dataset(dataset_id)
        if not dataset_data:
            return None
        dataset = {
            field: getattr(dataset_data, field)
            for field in [
                "dataset_id",
                "dataset_name",
                "project_name",
                "dataset_type",
                "dataset_image_path",
                "dataset_description",
                "created_at",
            ]
        }
        if dataset["created_at"] is not None:
            dataset["created_at"] = dataset["created_at"].strftime("%Y-%m-%d %H:%M:%S")
        dataset["dataset_label"] = [
            {
                field: getattr(label, field)
                for field in ["label_id", "label_name", "label_color"]
            }
            for label in self.label_manager_db.get_labels_by_dataset(dataset_id)
        ]

        return dataset

    def get_dataset_detail_by_name(self, dataset_name: str):
        dataset = self.dataset_manager_db.get_dataset_by_name(dataset_name)
        if not dataset:
            return None
        annotations = self.annotation_manager_db.get_dataset_annotations(
            dataset.dataset_id
        )
        labels = self.label_manager_db.get_labels_by_dataset(dataset.dataset_id)
        label_maps = {label.label_id: label.label_name for label in labels}

        annotation_by_class = {}
        finished_dataset = len(annotations)

        for label_name in label_maps.values():
            annotation_by_class[label_name] = 0

        for annotation in annotations:
            if annotation.annotation_data is None:
                finished_dataset -= 1
                continue
            for annotation_data in annotation.annotation_data:
                if "label_id" in annotation_data:
                    label_id = annotation_data["label_id"]
                    if label_id in label_maps:
                        annotation_by_class[label_maps[label_id]] += 1
                    else:
                        image_name = os.path.basename(annotation.url_image)
                        print("image_name", image_name)

        return {
            "total_dataset": len(annotations),
            "finished_dataset": finished_dataset,
            "annotation_by_class": annotation_by_class,
            "dataset_name": dataset.dataset_name,
            "dataset_type": dataset.dataset_type,
            "dataset_information": dataset.dataset_description,
            "classes": list(annotation_by_class.keys()),
        }

    def get_datasets(self):
        datasets = [
            {
                field: getattr(dataset, field)
                for field in [
                    "dataset_id",
                    "dataset_name",
                    "project_name",
                    "dataset_type",
                    "dataset_image_path",
                    "dataset_description",
                    "created_at",
                ]
            }
            for dataset in self.dataset_manager_db.get_datasets()
        ]
        for dataset in datasets:
            if dataset["created_at"] is not None:
                dataset["created_at"] = dataset["created_at"].strftime(
                    "%Y-%m-%d %H:%M:%S"
                )
            dataset["dataset_type_name"] = DATASET_TYPE_MAPS[dataset["dataset_type"]]
        return datasets

    def get_all_dataset_names(self):
        return [
            dataset.dataset_name for dataset in self.dataset_manager_db.get_datasets()
        ]

    def get_dataset_names_by_project(self, project_name: str):
        return [
            dataset.dataset_name
            for dataset in self.dataset_manager_db.get_all_datasets_by_project(
                project_name
            )
        ]

    def get_dataset_names_by_project_and_type(
        self, project_name: str, dataset_type: str
    ):
        return [
            dataset.dataset_name
            for dataset in self.dataset_manager_db.get_all_datasets_by_project_and_type(
                project_name, dataset_type
            )
        ]

    def get_merge_datasets(self, dataset_id: str):
        source_dataset = self.dataset_manager_db.get_dataset(dataset_id)
        source_labels = [
            label.label_name
            for label in self.label_manager_db.get_labels_by_dataset(dataset_id)
        ]
        project_name = source_dataset.project_name
        datasets = self.dataset_manager_db.get_all_datasets_by_project(project_name)
        export_datasets = []
        for dataset in datasets:
            if (
                dataset.dataset_type == source_dataset.dataset_type
                and dataset.dataset_id != dataset_id
            ):
                dataset_labels = [
                    label.label_name
                    for label in self.label_manager_db.get_labels_by_dataset(
                        dataset.dataset_id
                    )
                ]
                is_match = True
                for source_label in source_labels:
                    if source_label not in dataset_labels:
                        is_match = False
                        break
                if is_match:
                    export_datasets.append(
                        {
                            "dataset_name": dataset.dataset_name,
                            "dataset_id": dataset.dataset_id,
                        }
                    )
        return export_datasets

    def get_random_image_from_dataset_by_name(self, dataset_name: str):
        dataset = self.dataset_manager_db.get_dataset_by_name(dataset_name)
        if not dataset:
            return None
        dataset_dir = f"{settings.DATASET_IMAGE_FOLDER}/{dataset.dataset_id}"
        image_paths = [
            p for p in glob.glob(f"{dataset_dir}/*") if os.path.isfile(p)
        ]
        if len(image_paths) == 0:
            return None
        image_path = random.choice(image_paths)
        image = cv2.imread(image_path)
        return image_to_base64(image)

    def load_annotation_by_dataset_name(self, dataset_name: str):
        dataset = self.dataset_manager_db.get_dataset_by_name(dataset_name)
        if not dataset:
            return None, None
        labels = self.label_manager_db.get_labels_by_dataset(dataset.dataset_id)
        annotations = self.annotation_manager_db.get_dataset_annotations(
            dataset.dataset_id
        )
        label_maps = {label.label_id: label.label_name for label in labels}
        return annotations, label_maps

    def get_num_datasets(self, project_name: str):
        datasets = self.dataset_manager_db.get_all_datasets_by_project(project_name)
        return len(datasets)

    def remove_image(self, dataset_id: str, annotation_id: str):
        try:
            image_paths = glob.glob(
                f"{settings.DATASET_IMAGE_FOLDER}/{dataset_id}/{annotation_id}"
            )
            if len(image_paths) == 1:
                os.remove(image_paths[0])
            mask_path = os.path.join(
                self._get_dataset_mask_dir(dataset_id), f"{annotation_id}.png"
            )
            if os.path.exists(mask_path):
                os.remove(mask_path)
        except Exception:
            traceback.print_exc()

    def clear_annotations_data(self, dataset_id: str, annotation_ids: List[str]):
        self.annotation_manager_db.clear_annotations_data(dataset_id, annotation_ids)

    def remove_images_by_annotation_ids(
        self, dataset_id: str, annotation_ids: List[str]
    ):
        self.annotation_manager_db.remove_annotations_by_ids(dataset_id, annotation_ids)
        for annotation_id in annotation_ids:
            self.remove_image(dataset_id, annotation_id)

    def remove_images_by_dataset(self, dataset_id: str):
        try:
            image_folder = f"{settings.DATASET_IMAGE_FOLDER}/{dataset_id}"
            if not os.path.exists(image_folder):
                return
            shutil.rmtree(image_folder)
        except Exception:
            traceback.print_exc()

    def remove_dataset(self, dataset_id: str):
        self.annotation_manager_db.remove_annotations_by_dataset(dataset_id)
        self.label_manager_db.remove_labels_by_dataset(dataset_id)
        self.remove_images_by_dataset(dataset_id)
        status, message = self.dataset_manager_db.remove_dataset(dataset_id)
        if not status:
            return False, message
        return True, ""

    def remove_dataset_by_name(self, dataset_name: str):
        dataset = self.dataset_manager_db.get_dataset_by_name(dataset_name)
        if not dataset:
            return False, "Dataset not found"
        self.annotation_manager_db.remove_annotations_by_dataset(dataset.dataset_id)
        self.label_manager_db.remove_labels_by_dataset(dataset.dataset_id)
        self.remove_images_by_dataset(dataset.dataset_id)
        status, message = self.dataset_manager_db.remove_dataset_by_name(dataset_name)
        if not status:
            return False, message
        return True, ""

    def remove_datasets_by_project(self, project_name: str):
        datasets = self.dataset_manager_db.get_all_datasets_by_project(project_name)
        for dataset in datasets:
            self.remove_dataset(dataset.dataset_id)
        return True, ""

    def update_dataset_labels(self, dataset_id: str, dataset_label: DatasetLabel):
        dataset = self.get_dataset(dataset_id)
        if not dataset:
            return False, "Dataset not found"
        self.label_manager_db.remove_labels_by_dataset(dataset_id)
        labels = {}
        for update_label in dataset_label.dataset_labels:
            label = {
                "label_id": update_label.label_id,
                "label_name": update_label.label_name,
                "label_color": update_label.label_color,
                "dataset_id": dataset_id,
            }
            labels[update_label.label_id] = True
            self.label_manager_db.update_label(label)

        dataset_annotations = self.annotation_manager_db.get_dataset_annotations(
            dataset_id
        )
        for annotations in dataset_annotations:
            annotation_data = annotations.annotation_data
            new_annotation_data = []
            if annotation_data is not None and len(annotation_data) > 0:
                for annotation in annotation_data:
                    if annotation["label_id"] in labels:
                        new_annotation_data.append(annotation)
                if len(new_annotation_data) == 0:
                    new_annotation_data = None
                self.annotation_manager_db.update_annotation(
                    dataset_id, annotations.annotation_id, new_annotation_data
                )
        return True, ""

    def get_dataset_labels(self, dataset_id: str):
        data_labels = [
            {
                field: getattr(label, field)
                for field in ["label_id", "label_name", "label_color"]
            }
            for label in self.label_manager_db.get_labels_by_dataset(dataset_id)
        ]
        return data_labels

    def insert_annotation(self, annotation) -> bool:
        try:
            self.annotation_manager_db.insert_annotation(annotation)
            return True
        except Exception:
            traceback.print_exc()
            return False

    def insert_annotations(self, dataset_id: str, uploaded_files):
        new_annotations = []
        for uploaded_file in uploaded_files:
            annotation = {
                "annotation_id": uploaded_file["annotation_id"],
                "url_image": uploaded_file["image_path"],
                "dataset_id": dataset_id,
            }
            if self.annotation_manager_db.insert_annotation(annotation):
                new_annotations.append(annotation)
        return new_annotations

    def get_dataset_annotations(self, dataset_id: str):
        annotations = [
            {
                "annotation_id": annotation.annotation_id,
                "url_image": annotation.url_image,
                "created_at": annotation.created_at,
                "last_updated_at": annotation.last_updated_at,
                "is_annotated": annotation.annotation_data is not None,
                "annotation_data": annotation.annotation_data,
            }
            for annotation in self.annotation_manager_db.get_dataset_annotations(
                dataset_id
            )
        ]
        return annotations

    def get_dataset_annotation(self, dataset_id: str, annotation_id: str):
        annotation = self.annotation_manager_db.get_annotation(
            dataset_id, annotation_id
        )
        if not annotation:
            return None
        is_annotated = (
            annotation.annotation_data is not None
            and len(annotation.annotation_data) > 0
        )

        return {
            "annotation_id": annotation.annotation_id,
            "url_image": annotation.url_image,
            "created_at": annotation.created_at,
            "last_updated_at": annotation.last_updated_at,
            "is_annotated": is_annotated,
            "annotation_data": annotation.annotation_data,
        }

    def remove_annotation(self, dataset_id: str, annotation_id: str):
        status, message = self.annotation_manager_db.remove_annotation(
            dataset_id, annotation_id
        )
        if status:
            self.remove_image(dataset_id, annotation_id)
        return status, message

    def remove_annotations(self, dataset_id: str, annotation_ids: List[str]):
        status, message = self.annotation_manager_db.remove_annotations_by_ids(
            dataset_id, annotation_ids
        )
        if status:
            for annotation_id in annotation_ids:
                self.remove_image(dataset_id, annotation_id)
        return status, message

    def update_annotation(self, dataset_id, annotation_id: str, data: dict):
        dataset = self.dataset_manager_db.get_dataset(dataset_id)
        if dataset.dataset_type == "green":
            if len(data) == 0:
                data = None
        return self.annotation_manager_db.update_annotation(
            dataset_id, annotation_id, data
        )

    def download_green_dataset(self, dataset, annotations, temp_dir):
        os.makedirs(temp_dir, exist_ok=True)
        labels = self.label_manager_db.get_labels_by_dataset(dataset.dataset_id)
        label_maps = {label.label_id: label.label_name for label in labels}
        for label_name in label_maps.values():
            os.makedirs(f"{temp_dir}/{label_name}", exist_ok=True)
        os.makedirs(f"{temp_dir}/raw_images", exist_ok=True)
        for annotation in annotations:
            image_path_original = annotation.url_image
            if image_path_original.startswith("/"):
                image_path_original = image_path_original[1:]
            annotation_data = annotation.annotation_data
            if annotation_data is not None and len(annotation_data) > 0:
                for item in annotation_data:
                    label_id = item["label_id"]
                    label_name = label_maps[label_id]
                    dst = f"{temp_dir}/{label_name}/{os.path.basename(image_path_original)}"
                    hardlink_or_copy(image_path_original, dst)
            else:
                dst = f"{temp_dir}/raw_images/{os.path.basename(image_path_original)}"
                hardlink_or_copy(image_path_original, dst)
        safe_name = re.sub(r'[\\/*?:"<>|]', "", dataset.dataset_name)
        output_file = f"{settings.TEMP_DIR}/{safe_name}"
        if os.path.exists(output_file + ".zip"):
            os.remove(output_file + ".zip")
        shutil.make_archive(output_file, "zip", temp_dir)
        shutil.rmtree(temp_dir, ignore_errors=True)
        return output_file + ".zip"

    def download_red_blue_dataset(self, dataset, annotations, temp_dir):
        labels = self.label_manager_db.get_labels_by_dataset(dataset.dataset_id)
        label_maps = {label.label_id: label.label_name for label in labels}
        os.makedirs(f"{temp_dir}/images", exist_ok=True)
        output_annotation = {"label_maps": label_maps, "annotations": []}
        for annotation in annotations:
            image_path_original = annotation.url_image
            if image_path_original.startswith("/"):
                image_path_original = image_path_original[1:]
            dst = f"{temp_dir}/images/{os.path.basename(image_path_original)}"
            hardlink_or_copy(image_path_original, dst)
            output_annotation["annotations"].append(
                {
                    "image_file_name": os.path.basename(image_path_original),
                    "annotation_data": annotation.annotation_data,
                }
            )
        # Also include exclusion masks if any
        mask_dir = self._get_dataset_mask_dir(dataset.dataset_id)
        if os.path.isdir(mask_dir):
            shutil.copytree(mask_dir, os.path.join(temp_dir, "images", MASKS_SUBDIR), dirs_exist_ok=True)
        with open(f"{temp_dir}/annotation.json", "w") as f:
            json.dump(output_annotation, f)

        safe_name = re.sub(r'[\\/*?:"<>|]', "", dataset.dataset_name)
        output_file = f"{settings.TEMP_DIR}/{safe_name}"
        if os.path.exists(output_file + ".zip"):
            os.remove(output_file + ".zip")
        shutil.make_archive(output_file, "zip", temp_dir)
        shutil.rmtree(temp_dir, ignore_errors=True)
        return output_file + ".zip"

    def download_raw_dataset(self, dataset, annotations, temp_dir):
        os.makedirs(f"{temp_dir}/images", exist_ok=True)
        for annotation in annotations:
            image_path_original = annotation.url_image
            if image_path_original.startswith("/"):
                image_path_original = image_path_original[1:]
            dst = f"{temp_dir}/images/{os.path.basename(image_path_original)}"
            hardlink_or_copy(image_path_original, dst)
        safe_name = re.sub(r'[\\/*?:"<>|]', "", dataset.dataset_name)
        output_file = f"{settings.TEMP_DIR}/{safe_name}"
        if os.path.exists(output_file + ".zip"):
            os.remove(output_file + ".zip")
        shutil.make_archive(output_file, "zip", temp_dir)
        shutil.rmtree(temp_dir, ignore_errors=True)
        return output_file + ".zip"

    def download_dataset(self, dataset_name: str):
        dataset = self.dataset_manager_db.get_dataset_by_name(dataset_name)
        annotations = self.annotation_manager_db.get_dataset_annotations(
            dataset.dataset_id
        )
        temp_dir = f"{settings.TEMP_DIR}/{uuid.uuid4()}"
        os.makedirs(temp_dir, exist_ok=True)
        if dataset.dataset_type == "green":
            return self.download_green_dataset(dataset, annotations, temp_dir)
        elif dataset.dataset_type in ("red", "blue", "seg"):
            return self.download_red_blue_dataset(dataset, annotations, temp_dir)
        elif dataset.dataset_type == "raw":
            return self.download_raw_dataset(dataset, annotations, temp_dir)
        return None

    def get_tasks(self):
        tasks = self.task_manager_db.get_tasks()
        for task in tasks:
            if (
                task.task_status == TaskStatus.COMPLETED
                and time.time() - task.created_at.timestamp() > 300
            ):
                self.task_manager_db.remove_task(task.task_id)
        return [
            {
                "task_id": task.task_id,
                "task_type": task.task_type,
                "from_dataset": task.from_dataset,
                "to_dataset": task.to_dataset,
                "task_status": task.task_status,
                "task_progress": task.task_progress,
                "task_message": task.task_message,
                "created_at": task.created_at.strftime("%Y-%m-%d %H:%M:%S"),
            }
            for task in tasks
        ]

    def remove_task(self, task_id: str):
        return self.task_manager_db.remove_task(task_id)

    def cancel_task(self, task_id: str):
        try:
            self.task_manager_db.update_task(
                task_id,
                task_status=TaskStatus.CANCELLED,
                task_message="Task cancelled",
            )
            task = self.task_manager_db.get_task(task_id)
            kill_process(task.process_id)
        except Exception as e:
            print(f"Error cancelling task: {e} , traceback: {traceback.format_exc()}")

    @staticmethod
    def register_green_dataset_process(task_id, dataset_name, data_path):
        from database import (
            dataset_manager_db,
            label_manager_db,
            annotation_manager_db,
            TaskManagerDB,
        )

        task_manager_db = TaskManagerDB()
        process_id = os.getpid()
        task_manager_db.update_process_id(task_id, process_id)

        task_manager_db.update_task(
            task_id=task_id,
            task_status=TaskStatus.PROCESSING,
            task_progress=0,
            task_message="Unzipping",
        )
        original_temp_dir = f"{settings.TEMP_DIR}/{uuid.uuid4()}"
        try:
            dataset = dataset_manager_db.get_dataset_by_name(dataset_name)
            temp_dir = original_temp_dir
            os.makedirs(temp_dir, exist_ok=True)
            shutil.unpack_archive(data_path, temp_dir)
            if os.path.exists(data_path):
                os.remove(data_path)
            folder_dirs = get_child_folders(temp_dir, is_check_file=True)
            if folder_dirs is None:
                task_manager_db.update_task(
                    task_id=task_id,
                    task_status=TaskStatus.FAILED,
                    task_progress=0,
                    task_message="Invalid dataset structure (file exits)",
                )
                return

            if len(folder_dirs) == 1:
                child_folders = get_child_folders(f"{temp_dir}/{folder_dirs[0]}")
                if len(child_folders) != 0:
                    temp_dir = f"{temp_dir}/{folder_dirs[0]}"

            task_manager_db.update_task(
                task_id=task_id,
                task_status=TaskStatus.PROCESSING,
                task_progress=0,
                task_message="Inserting Dataset",
            )

            data_paths_by_label = {}
            folder_names = get_child_folders(temp_dir)
            for folder_name in folder_names:
                data_paths_by_label[folder_name] = get_images_from_folder(
                    f"{temp_dir}/{folder_name}"
                )
            total_datas = sum(
                [len(data_paths) for data_paths in data_paths_by_label.values()]
            )
            class_names = [
                folder_name
                for folder_name in folder_names
                if folder_name != "raw_images"
            ]
            class_maps = {}
            for class_name in class_names:
                label = {
                    "label_id": str(uuid.uuid4()),
                    "label_name": class_name,
                    "label_color": random.choice(colors),
                    "dataset_id": dataset.dataset_id,
                }
                label_manager_db.insert_label(label)
                class_maps[class_name] = label["label_id"]

            folder_dataset_images = os.path.join(
                settings.DATASET_IMAGE_FOLDER, dataset.dataset_id
            )
            os.makedirs(folder_dataset_images, exist_ok=True)
            current_task = 0

            first_time = time.time()
            for folder_name, image_paths in data_paths_by_label.items():
                for image_path in image_paths:
                    image_path_dataset = os.path.join(
                        folder_dataset_images,
                        os.path.basename(image_path),
                    )
                    shutil.move(image_path, image_path_dataset)

                    if folder_name not in class_maps:
                        annotation = {
                            "annotation_id": os.path.basename(image_path),
                            "dataset_id": dataset.dataset_id,
                            "annotation_data": None,
                            "url_image": f"/{image_path_dataset}",
                        }
                    else:
                        label_id = class_maps[folder_name]
                        annotation = {
                            "annotation_id": os.path.basename(image_path),
                            "dataset_id": dataset.dataset_id,
                            "annotation_data": [{"label_id": label_id, "data": {}}],
                            "url_image": f"/{image_path_dataset}",
                        }
                    annotation_manager_db.insert_annotation(annotation)

                    current_task += 1
                    if time.time() - first_time > 1:
                        percentage_progress = int(current_task / max(total_datas, 1) * 100)
                        task_manager_db.update_task(
                            task_id=task_id,
                            task_progress=percentage_progress,
                            task_message="Inserting dataset",
                        )
                        first_time = time.time()

            task_manager_db.update_task(
                task_id=task_id,
                task_status=TaskStatus.COMPLETED,
                task_progress=100,
                task_message="Task completed",
            )

        except Exception as e:
            traceback.print_exc()
            task_manager_db.update_task(
                task_id=task_id,
                task_status=TaskStatus.FAILED,
                task_message=f"Error registering green dataset: {e} , traceback: {traceback.format_exc()}",
            )
        finally:
            if os.path.exists(data_path):
                os.remove(data_path)
            if os.path.exists(original_temp_dir):
                shutil.rmtree(original_temp_dir, ignore_errors=True)

    @staticmethod
    def register_red_blue_dataset_process(
        task_id, dataset_name, data_path, complete_all_tasks
    ):
        task_manager_db = TaskManagerDB()
        process_id = os.getpid()
        task_manager_db.update_process_id(task_id, process_id)
        task_manager_db.update_task(
            task_id=task_id,
            task_status=TaskStatus.PROCESSING,
            task_progress=0,
            task_message="Unzipping",
        )
        original_temp_dir = f"{settings.TEMP_DIR}/{uuid.uuid4()}"
        try:
            dataset = dataset_manager_db.get_dataset_by_name(dataset_name)
            temp_dir = original_temp_dir
            os.makedirs(temp_dir, exist_ok=True)
            shutil.unpack_archive(data_path, temp_dir)
            if os.path.exists(data_path):
                os.remove(data_path)
            folder_dirs = get_child_folders(temp_dir, is_check_file=False)
            if len(folder_dirs) != 1:
                task_manager_db.update_task(
                    task_id=task_id,
                    task_status=TaskStatus.FAILED,
                    task_message="Invalid dataset structure (file exits)",
                )
                return
            else:
                if folder_dirs[0] != "images":
                    temp_dir = f"{temp_dir}/{folder_dirs[0]}"
            image_folder = f"{temp_dir}/images"
            annotation_file = f"{temp_dir}/annotation.json"
            if not os.path.exists(image_folder):
                task_manager_db.update_task(
                    task_id=task_id,
                    task_status=TaskStatus.FAILED,
                    task_message="Invalid dataset structure (image folder not found)",
                )
                return

            images_paths = get_images_from_folder(image_folder)
            total_images = len(images_paths)
            current_task = 0
            first_time = time.time()
            folder_dataset_images = os.path.join(
                settings.DATASET_IMAGE_FOLDER, dataset.dataset_id
            )
            os.makedirs(folder_dataset_images, exist_ok=True)

            # Restore bundled exclusion masks if present
            src_masks = os.path.join(image_folder, MASKS_SUBDIR)
            if os.path.isdir(src_masks):
                shutil.move(src_masks, os.path.join(folder_dataset_images, MASKS_SUBDIR))

            if os.path.exists(annotation_file):
                with open(annotation_file, "r") as f:
                    annotation_data = json.load(f)
                label_maps = annotation_data["label_maps"]
                annotations = annotation_data["annotations"]
                for label_id, label_name in label_maps.items():
                    label = {
                        "label_id": label_id,
                        "label_name": label_name,
                        "label_color": random.choice(colors),
                        "dataset_id": dataset.dataset_id,
                    }
                    label_manager_db.insert_label(label)
                for annotation in annotations:
                    image_path = os.path.join(
                        image_folder, annotation["image_file_name"]
                    )
                    image_dataset_path = os.path.join(
                        folder_dataset_images, annotation["image_file_name"]
                    )
                    if os.path.exists(image_path):
                        shutil.move(image_path, image_dataset_path)
                    ann_payload = annotation["annotation_data"]
                    if ann_payload is None and complete_all_tasks:
                        ann_payload = []
                    new_annotation_data = {
                        "annotation_id": os.path.basename(image_path),
                        "dataset_id": dataset.dataset_id,
                        "annotation_data": ann_payload,
                        "url_image": f"/{image_dataset_path}",
                    }
                    annotation_manager_db.insert_annotation(new_annotation_data)
                    current_task += 1
                    if time.time() - first_time > 1:
                        percentage_progress = int(current_task / max(total_images, 1) * 100)
                        task_manager_db.update_task(
                            task_id=task_id,
                            task_progress=percentage_progress,
                            task_message="Inserting dataset",
                        )
                        first_time = time.time()

            else:
                for image_path in images_paths:
                    image_dataset_path = os.path.join(
                        folder_dataset_images, os.path.basename(image_path)
                    )
                    shutil.move(image_path, image_dataset_path)
                    ann_payload = [] if complete_all_tasks else None
                    annotation = {
                        "annotation_id": os.path.basename(image_path),
                        "dataset_id": dataset.dataset_id,
                        "annotation_data": ann_payload,
                        "url_image": f"/{image_dataset_path}",
                    }
                    annotation_manager_db.insert_annotation(annotation)
                    current_task += 1
                    if time.time() - first_time > 1:
                        percentage_progress = int(current_task / max(total_images, 1) * 100)
                        task_manager_db.update_task(
                            task_id=task_id,
                            task_progress=percentage_progress,
                            task_message="Inserting dataset",
                        )
                        first_time = time.time()

            task_manager_db.update_task(
                task_id=task_id,
                task_status=TaskStatus.COMPLETED,
                task_progress=100,
                task_message="Task completed",
            )

        except Exception as e:
            traceback.print_exc()
            task_manager_db.update_task(
                task_id=task_id,
                task_status=TaskStatus.FAILED,
                task_message=f"Error registering red blue dataset: {e} , traceback: {traceback.format_exc()}",
            )
        finally:
            if os.path.exists(data_path):
                os.remove(data_path)
            if os.path.exists(original_temp_dir):
                shutil.rmtree(original_temp_dir, ignore_errors=True)

    @staticmethod
    def register_raw_dataset_process(task_id, dataset_name, data_path):
        task_manager_db = TaskManagerDB()
        process_id = os.getpid()
        task_manager_db.update_process_id(task_id, process_id)

        task_manager_db.update_task(
            task_id=task_id,
            task_status=TaskStatus.PROCESSING,
            task_progress=0,
            task_message="Unzipping",
        )
        original_temp_dir = f"{settings.TEMP_DIR}/{uuid.uuid4()}"
        try:
            dataset = dataset_manager_db.get_dataset_by_name(dataset_name)
            temp_dir = original_temp_dir
            os.makedirs(temp_dir, exist_ok=True)
            shutil.unpack_archive(data_path, temp_dir)
            if os.path.exists(data_path):
                os.remove(data_path)
            folder_dirs = get_child_folders(temp_dir, is_check_file=True)
            if folder_dirs is None or len(folder_dirs) != 1:
                task_manager_db.update_task(
                    task_id=task_id,
                    task_status=TaskStatus.FAILED,
                    task_progress=0,
                    task_message="Invalid dataset structure (file exits)",
                )
                return
            temp_dir = f"{temp_dir}/{folder_dirs[0]}"
            all_images = get_images_from_folder(temp_dir)
            total_images = len(all_images)
            current_task = 0
            first_time = time.time()
            folder_dataset_images = os.path.join(
                settings.DATASET_IMAGE_FOLDER, dataset.dataset_id
            )
            os.makedirs(folder_dataset_images, exist_ok=True)
            for image_path in all_images:
                image_path_dataset = os.path.join(
                    folder_dataset_images, os.path.basename(image_path)
                )
                shutil.move(image_path, image_path_dataset)
                annotation = {
                    "annotation_id": os.path.basename(image_path),
                    "dataset_id": dataset.dataset_id,
                    "annotation_data": None,
                    "url_image": f"/{image_path_dataset}",
                }
                annotation_manager_db.insert_annotation(annotation)
                current_task += 1
                if time.time() - first_time > 1:
                    percentage_progress = int(current_task / max(total_images, 1) * 100)
                    task_manager_db.update_task(
                        task_id=task_id,
                        task_progress=percentage_progress,
                        task_message="Inserting dataset",
                    )
                    first_time = time.time()

            task_manager_db.update_task(
                task_id=task_id,
                task_status=TaskStatus.COMPLETED,
                task_progress=100,
                task_message="Task completed",
            )
        except Exception as e:
            traceback.print_exc()
            task_manager_db.update_task(
                task_id=task_id,
                task_status=TaskStatus.FAILED,
                task_message=f"Error registering raw dataset: {e} , traceback: {traceback.format_exc()}",
            )
        finally:
            if os.path.exists(data_path):
                os.remove(data_path)
            if os.path.exists(original_temp_dir):
                shutil.rmtree(original_temp_dir, ignore_errors=True)

    def register_dataset_task(
        self, dataset_name, dataset_type, data_path, complete_all_tasks
    ):
        task_id = str(uuid.uuid4())
        if dataset_type == "green":
            task_process = multiprocessing.Process(
                target=self.register_green_dataset_process,
                args=(task_id, dataset_name, data_path),
            )
        elif dataset_type in ("red", "blue", "seg"):
            task_process = multiprocessing.Process(
                target=self.register_red_blue_dataset_process,
                args=(task_id, dataset_name, data_path, complete_all_tasks),
            )
        elif dataset_type == "raw":
            task_process = multiprocessing.Process(
                target=self.register_raw_dataset_process,
                args=(task_id, dataset_name, data_path),
            )

        self.task_manager_db.insert_task(
            task_id=task_id,
            task_type="Register",
            task_status=TaskStatus.PROCESSING,
            from_dataset="",
            to_dataset=dataset_name,
            task_message="Inserting task",
        )

        task_process.daemon = True
        task_process.start()

    @staticmethod
    def register_dataset_from_workflow_process(
        task_id,
        workflow,
        dataset_name,
        dataset_type,
        project_name,
        dataset_information,
        is_raw,
        toolid_to_path,
    ):
        try:
            task_manager_db = TaskManagerDB()
            process_id = os.getpid()
            task_manager_db.update_process_id(task_id, process_id)
            workflow_processor = WorkflowProcessor(workflow, toolid_to_path)
            if not workflow_processor.check_workflow():
                task_manager_db.update_task(
                    task_id=task_id,
                    task_status="Failed",
                    task_message="Check Workflow Error",
                )
                return
            workflow_processor.init_nodes()
            source_dataset_name = workflow_processor.from_dataset

            task_manager_db.update_task(
                task_id=task_id,
                task_status=TaskStatus.PROCESSING,
                task_message="Unzipping",
            )

            source_dataset = dataset_manager_db.get_dataset_by_name(source_dataset_name)
            image_source_dataset_dir = os.path.join(
                settings.DATASET_IMAGE_FOLDER, source_dataset.dataset_id
            )
            image_paths = get_images_from_folder(image_source_dataset_dir)
            dataset = Dataset(
                dataset_name=dataset_name,
                project_name=project_name,
                dataset_type=DATASET_TYPE_MAPS_REVERSE[dataset_type],
                dataset_image_path=f"/{image_paths[0]}",
                dataset_description=dataset_information,
            )
            status, message = dataset_manager_db.insert_dataset(dataset.model_dump())
            if not status:
                task_manager_db.update_task(
                    task_id=task_id,
                    task_status=TaskStatus.FAILED,
                    task_message=message,
                )
                return
            if dataset_type == "Red Dataset":
                labels = ["NG"]
            else:
                labels = tool_manager.get_classes_from_tool(workflow_processor.tool_id)
            label_maps = {}
            label_source_maps = {}
            if not is_raw:
                for label in labels:
                    label_id = str(uuid.uuid4())
                    label_maps[label] = label_id
                    label_data = {
                        "label_id": label_id,
                        "label_name": label,
                        "label_color": random.choice(colors),
                        "dataset_id": dataset.dataset_id,
                    }
                    label_manager_db.insert_label(label_data)
            elif source_dataset.dataset_type == "green":
                source_labels = label_manager_db.get_labels_by_dataset(
                    source_dataset.dataset_id
                )
                for label in source_labels:
                    label_source_maps[label.label_id] = label.label_name
                    label_id = str(uuid.uuid4())
                    label_maps[label.label_name] = label_id
                    label_data = {
                        "label_id": label_id,
                        "label_name": label.label_name,
                        "label_color": label.label_color,
                        "dataset_id": dataset.dataset_id,
                    }
                    label_manager_db.insert_label(label_data)

            target_dataset = dataset_manager_db.get_dataset_by_name(dataset_name)
            target_dataset_dir = os.path.join(
                settings.DATASET_IMAGE_FOLDER, target_dataset.dataset_id
            )
            os.makedirs(target_dataset_dir, exist_ok=True)
            total_images = len(image_paths)
            current_task = 0
            first_time = time.time()
            for image_path in image_paths:
                image = cv2.imread(image_path)
                if image is None:
                    continue
                target_image_path = os.path.join(
                    target_dataset_dir, os.path.basename(image_path)
                )
                output, status, message, params = workflow_processor.predict_pipeline(
                    image
                )
                if not status:
                    continue
                image = None
                if is_raw:
                    if "image" in output:
                        image = output["image"]
                    elif "mask" in output:
                        image = output["mask"]
                    if image is None:
                        continue
                    annotation = {
                        "annotation_id": os.path.basename(image_path),
                        "dataset_id": target_dataset.dataset_id,
                        "annotation_data": None,
                        "url_image": f"/{target_image_path}",
                    }
                    if dataset_type == "Green Dataset":
                        source_annotation = annotation_manager_db.get_annotation(
                            source_dataset.dataset_id, os.path.basename(image_path)
                        )
                        annotation_data = source_annotation.annotation_data
                        if annotation_data is not None:
                            if "label_id" in annotation_data[0]:
                                class_name = label_source_maps[
                                    annotation_data[0]["label_id"]
                                ]
                                label_id = label_maps[class_name]
                                annotation_data = [
                                    {
                                        "label_id": label_id,
                                        "data": {},
                                    }
                                ]
                                annotation["annotation_data"] = annotation_data
                    annotation_manager_db.insert_annotation(annotation)
                    cv2.imwrite(target_image_path, image)
                else:
                    if "image" in params:
                        image = params["image"]
                    elif "mask" in params:
                        image = params["mask"]
                    if image is None:
                        continue
                    cv2.imwrite(target_image_path, image)
                    if dataset_type == "Green Dataset":
                        class_name = output["GreenToolOutput"]["class_name"]
                        label_id = label_maps[class_name]
                        annotation_data = [
                            {
                                "label_id": label_id,
                                "data": {},
                            }
                        ]
                    elif dataset_type == "Blue Dataset":
                        blue_tool_output = output["BlueToolOutput"]
                        annotation_data = []
                        for det in blue_tool_output:
                            class_name = det["class_name"]
                            label_id = label_maps[class_name]
                            box = det["box"]
                            annotation_data.append(
                                {
                                    "label_id": label_id,
                                    "data": {
                                        "x": box[0],
                                        "y": box[1],
                                        "width": box[2] - box[0],
                                        "height": box[3] - box[1],
                                    },
                                }
                            )
                    elif dataset_type == "Red Dataset":
                        if "SegToolOutput" in output:
                            tool_output = output["SegToolOutput"]
                        else:
                            tool_output = output["RedToolOutput"]["polygons"]
                        annotation_data = []
                        for polygon in tool_output:
                            class_name = polygon["class_name"]
                            label_id = label_maps[class_name]
                            polygon = polygon["polygon"]
                            smoothed_polygon = smooth_polygon(polygon)
                            if smoothed_polygon is None:
                                continue

                            annotation_data.append(
                                {
                                    "label_id": label_id,
                                    "data": {
                                        "points": [
                                            {"x": point[0], "y": point[1]}
                                            for point in smoothed_polygon
                                        ],
                                    },
                                }
                            )
                    annotation = {
                        "annotation_id": os.path.basename(image_path),
                        "dataset_id": target_dataset.dataset_id,
                        "annotation_data": annotation_data,
                        "url_image": f"/{target_image_path}",
                    }
                    annotation_manager_db.insert_annotation(annotation)
                current_task += 1
                if time.time() - first_time > 1:
                    percentage_progress = int(current_task / max(total_images, 1) * 100)
                    task_manager_db.update_task(
                        task_id=task_id,
                        task_progress=percentage_progress,
                        task_message="Registering dataset from workflow",
                    )
                    first_time = time.time()

            task_manager_db.update_task(
                task_id=task_id,
                task_status=TaskStatus.COMPLETED,
                task_progress=100,
                task_message="Task completed",
            )
        except Exception as e:
            traceback.print_exc()
            task_manager_db.update_task(
                task_id=task_id,
                task_status=TaskStatus.FAILED,
                task_message=f"Error registering dataset from workflow: {e} , traceback: {traceback.format_exc()}",
            )

    def register_dataset_from_workflow(
        self,
        workflow,
        dataset_name,
        dataset_type,
        project_name,
        dataset_information,
        is_raw,
        toolid_to_path,
    ):
        import multiprocessing

        if not hasattr(multiprocessing, "_concrete_contexts"):
            multiprocessing.set_start_method("spawn", force=True)
        task_id = str(uuid.uuid4())
        self.task_manager_db.insert_task(
            task_id=task_id,
            task_type="Register from workflow",
            task_status=TaskStatus.PROCESSING,
            from_dataset="",
            to_dataset=dataset_name,
            task_message="Inserting task",
        )

        register_process = multiprocessing.Process(
            target=self.register_dataset_from_workflow_process,
            args=(
                task_id,
                workflow,
                dataset_name,
                dataset_type,
                project_name,
                dataset_information,
                is_raw,
                toolid_to_path,
            ),
        )
        register_process.start()

    @staticmethod
    def merge_data_process(task_id, source_dataset_id, target_dataset_id):
        try:
            task_manager_db = TaskManagerDB()
            process_id = os.getpid()
            task_manager_db.update_process_id(task_id, process_id)
            source_labels = label_manager_db.get_labels_by_dataset(source_dataset_id)
            target_labels = label_manager_db.get_labels_by_dataset(target_dataset_id)
            source_label_names = [label.label_name for label in source_labels]
            source_label_maps = {
                label.label_id: label.label_name for label in source_labels
            }
            target_label_names = [label.label_name for label in target_labels]
            target_label_maps = {
                label.label_name: label.label_id for label in target_labels
            }
            for source_label_name in source_label_names:
                if source_label_name not in target_label_names:
                    task_manager_db.update_task(
                        task_id=task_id,
                        task_status=TaskStatus.FAILED,
                        task_message=f"Label {source_label_name} not found in target dataset",
                    )
                    return

            target_dataset_dir = os.path.join(
                settings.DATASET_IMAGE_FOLDER, target_dataset_id
            )
            os.makedirs(target_dataset_dir, exist_ok=True)
            source_annotations = annotation_manager_db.get_dataset_annotations(
                source_dataset_id
            )
            total_annotations = len(source_annotations)
            current_annotation = 0
            first_time = time.time()
            for annotation in source_annotations:
                current_annotation += 1
                if time.time() - first_time > 1:
                    percentage_progress = int(
                        current_annotation / max(total_annotations, 1) * 100
                    )
                    task_manager_db.update_task(
                        task_id=task_id,
                        task_progress=percentage_progress,
                        task_message="Merging data",
                    )
                    first_time = time.time()
                annotation.dataset_id = target_dataset_id
                if annotation.annotation_data is not None:
                    new_annotation_data = []
                    for annotation_data in annotation.annotation_data:
                        if "label_id" in annotation_data:
                            new_annotation_data.append(
                                {
                                    "label_id": target_label_maps[
                                        source_label_maps[annotation_data["label_id"]]
                                    ],
                                    "data": annotation_data["data"],
                                }
                            )
                        else:
                            new_annotation_data.append(annotation_data)
                    annotation.annotation_data = new_annotation_data

                source_image_path = annotation.url_image
                if source_image_path.startswith("/"):
                    source_image_path = source_image_path[1:]
                target_image_path = os.path.join(
                    target_dataset_dir, os.path.basename(source_image_path)
                )
                # Use hardlink instead of copying image bytes (0 extra disk space!)
                hardlink_or_copy(source_image_path, target_image_path)
                annotation.url_image = f"/{target_image_path}"
                if not annotation_manager_db.insert_annotation(annotation.to_dict()):
                    continue

            task_manager_db.update_task(
                task_id=task_id,
                task_status=TaskStatus.COMPLETED,
                task_progress=100,
                task_message="Task completed",
            )
        except Exception as e:
            traceback.print_exc()
            task_manager_db.update_task(
                task_id=task_id,
                task_status=TaskStatus.FAILED,
                task_message=f"Error merging datasets: {e} , traceback: {traceback.format_exc()}",
            )

    def merge_datasets(self, source_dataset_id, target_dataset_id):
        import multiprocessing

        if not hasattr(multiprocessing, "_concrete_contexts"):
            multiprocessing.set_start_method("spawn", force=True)
        task_id = str(uuid.uuid4())
        source_dataset = self.dataset_manager_db.get_dataset(source_dataset_id)
        target_dataset = self.dataset_manager_db.get_dataset(target_dataset_id)
        self.task_manager_db.insert_task(
            task_id=task_id,
            task_type="Merge datasets",
            task_status=TaskStatus.PROCESSING,
            from_dataset=source_dataset.dataset_name,
            to_dataset=target_dataset.dataset_name,
            task_message="Merging datasets",
        )
        merge_process = multiprocessing.Process(
            target=self.merge_data_process,
            args=(task_id, source_dataset_id, target_dataset_id),
        )
        merge_process.daemon = True
        merge_process.start()

    def get_tools_by_dataset(self, dataset_id):
        dataset = self.dataset_manager_db.get_dataset(dataset_id)
        if dataset is None:
            return []
        label_names = [
            label.label_name
            for label in label_manager_db.get_labels_by_dataset(dataset_id)
        ]
        tool_type_maps = {
            "green": "Green Tool",
            "blue": "Blue Tool",
            "red": "Red Tool",
            "seg": "Seg Tool",
        }
        tool_names = tool_manager.get_tools(
            tool_type=tool_type_maps[dataset.dataset_type]
        )
        tools = []
        for tool_name in tool_names:
            is_match = True
            for class_name in tool_manager.get_classes_from_tool(tool_name):
                if class_name not in label_names:
                    is_match = False
                    break
            if is_match:
                tools.append({"id": tool_name, "name": tool_name})
        return tools

    def annotate_all_with_label(self, dataset_id, annotation_ids, label_id):
        dataset = self.dataset_manager_db.get_dataset(dataset_id)
        if dataset is None:
            return False, "Dataset not found"
        if dataset.dataset_type != "green":
            return False, "Dataset not green"
        label = self.label_manager_db.get_label(label_id)
        if label is None:
            return False, "Label not found"
        for annotation_id in annotation_ids:
            annotation = self.annotation_manager_db.get_annotation(
                dataset_id, annotation_id
            )
            if annotation is None:
                return False, "Annotation not found"
            annotation_data = [
                {
                    "label_id": label_id,
                    "data": {},
                }
            ]
            annotation.annotation_data = annotation_data
            if not self.annotation_manager_db.update_annotation(
                dataset_id, annotation_id, annotation_data
            ):
                return False, "Failed to update annotation"
        return True, "Success"


dataset_manager = DatasetManager()
