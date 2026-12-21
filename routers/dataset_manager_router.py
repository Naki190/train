from fastapi import APIRouter
from fastapi import Form, UploadFile, File
from core.dataset_manager import dataset_manager
from core.main_process import main_process
from core.app_config import settings
from fastapi.responses import StreamingResponse
from src.models import (
    CommonResponse,
    Dataset,
    DatasetLabel,
    AnnotationIds,
    AnnotateClassnameRequest,
)
from uuid import uuid4
import os
from typing import List, Optional
from PIL import Image
import aiofiles
import traceback
import io
import zipfile
from src.tools import get_images_from_folder
import shutil
import re

router = APIRouter(prefix="/datasets")
DEFAULT_IMAGE_PATH = "app/assets/images/project.png"


@router.get("/", tags=["dataset_manager"], response_model=CommonResponse)
async def get_datasets():
    datasets = dataset_manager.get_datasets()
    return CommonResponse(
        status=True,
        message="Datasets found",
        data={"datasets": datasets},
        code=200,
    )


@router.get("/{dataset_name}/detail")
async def get_dataset_detail(dataset_name: str):
    dataset = dataset_manager.get_dataset_detail_by_name(dataset_name)
    return CommonResponse(
        status=True,
        message="Dataset found",
        data={"dataset": dataset},
        code=200,
    )


@router.get("/projects/dataset_names")
async def get_all_dataset_names():
    dataset_names = dataset_manager.get_all_dataset_names()
    return CommonResponse(
        status=True,
        message="Dataset names found",
        data={"dataset_names": dataset_names},
        code=200,
    )


@router.get("/projects/{project_name}/dataset_names")
async def get_dataset_names(project_name: str):
    dataset_names = dataset_manager.get_dataset_names_by_project(project_name)
    return CommonResponse(
        status=True,
        message="Dataset names found",
        data={"dataset_names": dataset_names},
        code=200,
    )


@router.get("/projects/{project_name}/dataset_names/type/{dataset_type}")
async def get_dataset_names_by_project_and_type(project_name: str, dataset_type: str):
    dataset_names = dataset_manager.get_dataset_names_by_project_and_type(
        project_name, dataset_type
    )
    return CommonResponse(
        status=True,
        message="Dataset names found",
        data={"dataset_names": dataset_names},
        code=200,
    )


@router.get("/{dataset_id}/merge_datasets")
async def get_merge_datasets(dataset_id: str):
    datasets = dataset_manager.get_merge_datasets(dataset_id)
    return CommonResponse(
        status=True,
        message="Dataset names found",
        data={"datasets": datasets},
        code=200,
    )


@router.post("/{source_dataset_id}/merge_datasets/{target_dataset_id}")
async def merge_datasets(source_dataset_id: str, target_dataset_id: str):
    dataset_manager.merge_datasets(source_dataset_id, target_dataset_id)
    return CommonResponse(status=True, message="Datasets merged", code=200)


@router.get("/{dataset_id}/tools")
async def get_tools_by_dataset(dataset_id: str):
    tools = dataset_manager.get_tools_by_dataset(dataset_id)
    return CommonResponse(
        status=True,
        message="Tools found",
        data={"tools": tools},
        code=200,
    )


@router.get("/{dataset_name}/random_image")
async def get_random_image_from_dataset(dataset_name: str):
    image_base64 = dataset_manager.get_random_image_from_dataset_by_name(dataset_name)
    return CommonResponse(
        status=True,
        message="Image found",
        data={"image_base64": image_base64},
        code=200,
    )


# ------------------------------------------------------------------
# Cognex VPDL-style Exclusion Mask API Endpoints
# ------------------------------------------------------------------
@router.get("/{dataset_id}/mask/{annotation_id}")
async def get_exclusion_mask(dataset_id: str, annotation_id: str):
    data = dataset_manager.get_exclusion_mask(dataset_id, annotation_id)
    return CommonResponse(
        status=True,
        message="Mask retrieved",
        data=data,
        code=200,
    )


@router.put("/{dataset_id}/mask/{annotation_id}")
async def save_exclusion_mask(dataset_id: str, annotation_id: str, payload: dict):
    mask_base64 = payload.get("mask_base64")
    status, message = dataset_manager.save_exclusion_mask(
        dataset_id, annotation_id, mask_base64
    )
    return CommonResponse(status=status, message=message, code=200 if status else 400)


@router.post("/{dataset_id}/mask/apply_all")
async def apply_exclusion_mask_all(dataset_id: str, payload: dict):
    mask_base64 = payload.get("mask_base64")
    status, message = dataset_manager.apply_exclusion_mask_all(dataset_id, mask_base64)
    return CommonResponse(status=status, message=message, code=200 if status else 400)


@router.delete("/{dataset_id}/mask/{annotation_id}")
async def delete_exclusion_mask(
    dataset_id: str, annotation_id: str, scope: Optional[str] = "image"
):
    status, message = dataset_manager.delete_exclusion_mask(
        dataset_id, annotation_id, scope or "image"
    )
    return CommonResponse(status=status, message=message, code=200 if status else 400)


@router.post("/", tags=["dataset_manager"], response_model=CommonResponse)
async def create_dataset(
    dataset_name: str = Form(...),
    project_name: str = Form(...),
    dataset_image: UploadFile = File(None),
    dataset_type: str = Form(...),
    dataset_description: str = Form(""),
    dataset_file: UploadFile = File(None),
    complete_all_tasks: bool = Form(False),
):
    pattern = r"^[a-zA-Z0-9_\-\sàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ]+$"
    if not re.match(pattern, dataset_name):
        return CommonResponse(
            status=False,
            message="Dataset name cannot contain special characters. Only alphanumeric, space, dash, and underscore are allowed.",
            code=400,
        )

    image_path = f"{settings.DATASET_MAIN_IMAGE_FOLDER}/{uuid4()}.jpg"
    try:
        if dataset_image:
            content = await dataset_image.read()
            image = Image.open(io.BytesIO(content))
        else:
            image_project = main_process.get_image_by_project_name(project_name)
            if image_project:
                image = Image.open(image_project)
            else:
                image = Image.open(DEFAULT_IMAGE_PATH)

        image = image.convert("RGB").resize(settings.MAIN_IMAGE_SIZE)
        image.save(image_path, format="JPEG")
    except Exception as e:
        traceback.print_exc()
        return CommonResponse(
            status=False,
            message=f"Error creating dataset: {e} , traceback: {traceback.format_exc()}",
            code=400,
        )
    dataset = Dataset(
        dataset_name=dataset_name,
        project_name=project_name,
        dataset_type=dataset_type,
        dataset_image_path=f"/{image_path}",
        dataset_description=dataset_description,
    )
    status, message = dataset_manager.create_dataset_db(dataset)
    if status:
        data_path = (
            ""
            if dataset_file is None
            else os.path.join(settings.TEMP_DIR, f"{uuid4()}.zip")
        )
        if dataset_file is not None:
            async with aiofiles.open(data_path, "wb") as buffer:
                while chunk := await dataset_file.read(1024 * 1024):
                    await buffer.write(chunk)
            dataset_manager.register_dataset_task(
                dataset_name,
                dataset_type,
                data_path,
                complete_all_tasks,
            )

        return CommonResponse(status=True, message=message, code=200)
    else:
        return CommonResponse(status=False, message=message, code=400)


@router.get("/{dataset_id}")
async def get_dataset(dataset_id: str):
    dataset = dataset_manager.get_dataset(dataset_id)
    if dataset:
        return CommonResponse(
            status=True, message="Dataset found", data={"dataset": dataset}, code=200
        )
    else:
        return CommonResponse(status=False, message="Dataset not found", code=404)


@router.get("/{dataset_id}/labels")
async def get_dataset_labels(dataset_id: str):
    labels = dataset_manager.get_dataset_labels(dataset_id)
    return CommonResponse(
        status=True, message="Labels found", data={"labels": labels}, code=200
    )


@router.delete("/{dataset_id}")
async def delete_dataset(dataset_id: str):
    status, message = dataset_manager.remove_dataset(dataset_id)
    if status:
        return CommonResponse(status=True, message=message, code=200)
    else:
        return CommonResponse(status=False, message=message, code=400)


@router.post("/{dataset_id}/labels")
async def update_dataset_labels(dataset_id: str, dataset_label: DatasetLabel):
    status, message = dataset_manager.update_dataset_labels(dataset_id, dataset_label)
    if status:
        return CommonResponse(status=True, message=message, code=200)
    else:
        return CommonResponse(status=False, message=message, code=400)


@router.post("/{dataset_id}/annotations/upload_images")
async def upload_dataset_images(dataset_id: str, images: List[UploadFile] = File(...)):
    upload_dir = os.path.join(settings.DATASET_IMAGE_FOLDER, dataset_id)
    os.makedirs(upload_dir, exist_ok=True)
    failed_files = []
    for image in images:
        file_path = os.path.join(upload_dir, image.filename).replace("\\", "/")
        annotation_id = file_path.split("/")[-1]
        async with aiofiles.open(file_path, "wb") as out_file:
            while content := await image.read(1024 * 256):
                await out_file.write(content)

        annotation_data = {
            "dataset_id": dataset_id,
            "annotation_id": annotation_id,
            "url_image": f"/{file_path}",
        }
        if not dataset_manager.insert_annotation(annotation_data):
            failed_files.append(image.filename)

    return CommonResponse(
        status=True,
        message="Images uploaded successfully",
        data={
            "failed_files": failed_files,
        },
        code=200,
    )


@router.post("/{dataset_id}/annotations/upload_image_zip")
async def upload_dataset_images_zip(dataset_id: str, zip_files: List[UploadFile] = File(...)):
    failed_files = []
    upload_dir = os.path.join(settings.DATASET_IMAGE_FOLDER, dataset_id)
    os.makedirs(upload_dir, exist_ok=True)
    for zip_file in zip_files:
        data_path = os.path.join(settings.TEMP_DIR, f"{uuid4()}.zip")
        folder_path = os.path.join(settings.TEMP_DIR, f"{uuid4()}")
        try:
            async with aiofiles.open(data_path, "wb") as buffer:
                while chunk := await zip_file.read(1024 * 1024):
                    await buffer.write(chunk)
            with zipfile.ZipFile(data_path, "r") as zip_ref:
                zip_ref.extractall(folder_path)
            if os.path.exists(data_path):
                os.remove(data_path)
            image_paths = get_images_from_folder(folder_path)
            for image_path in image_paths:
                file_path = os.path.join(upload_dir, os.path.basename(image_path)).replace(
                    "\\", "/"
                )
                shutil.move(image_path, file_path)
                annotation_id = os.path.basename(image_path)
                annotation_data = {
                    "dataset_id": dataset_id,
                    "annotation_id": annotation_id,
                    "url_image": f"/{file_path}",
                }
                if not dataset_manager.insert_annotation(annotation_data):
                    failed_files.append(image_path)
        finally:
            if os.path.exists(folder_path):
                shutil.rmtree(folder_path, ignore_errors=True)
            if os.path.exists(data_path):
                os.remove(data_path)
    return CommonResponse(
        status=True,
        message="Images uploaded successfully",
        data={
            "failed_files": failed_files,
        },
        code=200,
    )


@router.get("/{dataset_id}/annotations")
async def get_dataset_annotations(dataset_id: str):
    annotations = dataset_manager.get_dataset_annotations(dataset_id)
    return CommonResponse(
        status=True,
        message="Annotations found",
        data={"annotations": annotations},
        code=200,
    )


@router.get("/{dataset_id}/annotations/{annotation_id}")
async def get_dataset_annotation(dataset_id: str, annotation_id: str):
    annotation = dataset_manager.get_dataset_annotation(dataset_id, annotation_id)
    return CommonResponse(
        status=True,
        message="Annotation found",
        data={"annotation": annotation},
        code=200,
    )


@router.put("/{dataset_id}/annotations/{annotation_id}")
async def update_dataset_annotation(
    dataset_id: str,
    annotation_id: str,
    annotation_data: dict,
):
    status, message = dataset_manager.update_annotation(
        dataset_id, annotation_id, annotation_data["annotation_data"]
    )
    return CommonResponse(status=status, message=message, code=200)


@router.delete("/{dataset_id}/annotations")
async def remove_dataset_annotations(dataset_id: str, annotation_ids: AnnotationIds):
    dataset_manager.remove_images_by_annotation_ids(
        dataset_id, annotation_ids.annotation_ids
    )
    return CommonResponse(
        status=True, message="Annotations removed successfully", code=200
    )


@router.delete("/{dataset_id}/annotations/{annotation_id}")
async def remove_dataset_annotation(dataset_id: str, annotation_id: str):
    status, message = dataset_manager.remove_annotation(dataset_id, annotation_id)
    return CommonResponse(status=status, message=message, code=200)


@router.post("/{dataset_id}/annotations/clear_data")
async def clear_dataset_annotations(dataset_id: str, annotation_ids: AnnotationIds):
    dataset_manager.clear_annotations_data(dataset_id, annotation_ids.annotation_ids)
    return CommonResponse(
        status=True, message="Annotations removed successfully", code=200
    )


@router.get(
    "/{dataset_name}/download",
    tags=["dataset_manager"],
    response_model=CommonResponse,
)
async def download_dataset(dataset_name: str):
    file_path = dataset_manager.download_dataset(dataset_name)
    if file_path is not None and os.path.exists(file_path):

        def iter_file():
            chunk_size = 1024 * 1024
            try:
                with open(file_path, "rb") as file:
                    while True:
                        chunk = file.read(chunk_size)
                        if not chunk:
                            break
                        yield chunk
            finally:
                # Auto-clean temp zip after streaming to save disk space
                if os.path.exists(file_path):
                    try:
                        os.remove(file_path)
                    except OSError:
                        pass

        file_size = os.path.getsize(file_path)
        return StreamingResponse(
            iter_file(),
            media_type="application/octet-stream",
            headers={
                "Content-Disposition": f"attachment; filename={os.path.basename(file_path)}",
                "Content-Length": str(file_size),
            },
        )
    else:
        return CommonResponse(
            status=False,
            message="Failed to download dataset",
            code=404,
            error=True,
        )


@router.post(
    "/annotate/{dataset_id}/annotations",
    response_model=CommonResponse,
    tags=["tool_manager"],
)
async def annotate_all(annotate: AnnotateClassnameRequest):
    status, message = dataset_manager.annotate_all_with_label(
        annotate.dataset_id, annotate.annotation_ids, annotate.label_id
    )
    return CommonResponse(
        status=status,
        message=message,
        code=200,
        error=False,
    )
