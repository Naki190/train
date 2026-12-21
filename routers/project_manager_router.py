from core.main_process import main_process
from fastapi import APIRouter, Form, File, UploadFile
from src.models import CommonResponse
from uuid import uuid4
from core.app_config import settings
from PIL import Image
import traceback

router = APIRouter(prefix="/project_manager")


@router.get("/projects", tags=["project_manager"], response_model=CommonResponse)
async def get_all_projects():
    projects = main_process.get_all_projects(get_detail=True)
    return CommonResponse(
        status=True,
        message="Get all projects successfully",
        code=200,
        error=False,
        data={"projects": projects},
    )


@router.get(
    "/projects/project_names", tags=["project_manager"], response_model=CommonResponse
)
async def get_project_names():
    projects = main_process.get_all_projects(get_detail=False)
    project_names = [project["project_name"] for project in projects]
    return CommonResponse(
        status=True,
        message="Get all projects successfully",
        code=200,
        error=False,
        data={"project_names": project_names},
    )


@router.post("/projects", tags=["project_manager"], response_model=CommonResponse)
async def create_project(
    project_name: str = Form(...),
    project_image: UploadFile = File(...),
    project_description: str = Form(...),
):
    project_image_url = f"{settings.DATASET_MAIN_IMAGE_FOLDER}/{uuid4()}.jpg"
    try:
        with open(project_image_url, "wb") as buffer:
            content = await project_image.read()
            buffer.write(content)
        image = Image.open(project_image_url)
        if image.mode == "RGBA":
            image = image.convert("RGB")
        image = image.resize(settings.MAIN_IMAGE_SIZE)
        image.save(project_image_url)
    except Exception as e:
        traceback.print_exc()
        return CommonResponse(
            status=False,
            message=f"Failed to upload project image: {e} , traceback: {traceback.format_exc()}",
            code=500,
            error=True,
        )
    status, message = main_process.insert_project(
        project_name, project_image_url, project_description
    )
    return CommonResponse(
        status=status,
        message=message,
        code=200,
        error=False,
    )


@router.delete(
    "/projects/{project_name}",
    tags=["project_manager"],
    response_model=CommonResponse,
)
async def delete_project(project_name: str):
    status, message = main_process.delete_project(project_name)
    return CommonResponse(
        status=status,
        message=message,
        code=200,
        error=False,
    )
