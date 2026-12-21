from core.main_process import main_process
from src.workflow_processor import WorkflowProcessor
from fastapi import APIRouter, Request, BackgroundTasks
import uuid
import json
import os
from fastapi.responses import StreamingResponse
from src.models import CommonResponse, WorkflowRequest, DownloadWorkflowRequest
from fastapi import HTTPException, File, UploadFile, Form

router = APIRouter(prefix="/workflow_manager")


@router.get("/workflows", tags=["workflow_manager"])
async def workflows():
    workflows = main_process.get_all_workflows()
    workflows = [
        {
            "workflow_name": workflow.workflow_name,
            "project_name": workflow.project_name,
            "created_at": workflow.created_at,
        }
        for workflow in workflows
    ]
    return {"status": True, "data": {"workflows": workflows}}


@router.delete("/workflows/{workflow_name}", tags=["workflow_manager"])
async def delete_workflow(workflow_name: str):
    status, message = main_process.remove_workflow(workflow_name)
    return {"status": status, "message": message}


@router.post("/workflows", tags=["workflow_manager"])
async def save_workflow(request: Request):
    json_data = await request.json()
    save_name = json_data.get("save_name")
    project_name = json_data.get("project_name")
    workflow = json_data.get("workflow")
    status, message = main_process.save_workflow(workflow, save_name, project_name)
    return {"status": status, "message": message}


@router.get("/workflows/{workflow_name}", tags=["workflow_manager"])
async def load_workflow(workflow_name: str):
    status, message = main_process.load_workflow(workflow_name)
    if status:
        return {"status": "success", "data": {"workflow": message}}
    else:
        return {"status": "error", "message": message}


@router.get("/workflow_names/{project_name}", tags=["workflow_manager"])
async def workflow_names(project_name: str):
    workflow_names = main_process.get_all_workflow_names_with_project_name(project_name)
    return {"status": "success", "data": {"workflow_names": workflow_names}}


@router.post("/check_register_dataset_from_workflow", tags=["workflow_manager"])
async def check_register_dataset_from_workflow(request: Request):
    json_data = await request.json()
    workflow = json_data.get("json_data")
    workflow = json.loads(workflow)
    status, data_type = main_process.check_register_dataset_from_workflow(workflow)
    return {"status": status, "data_type": data_type}


@router.post("/register_dataset_from_workflow", tags=["workflow_manager"])
async def register_dataset_from_workflow(request: Request):
    json_data = await request.json()
    workflow = json_data.get("json_data")
    workflow = json.loads(workflow)
    dataset_name = json_data.get("dataset_name")
    dataset_type = json_data.get("dataset_type")
    project_name = json_data.get("project_name")
    dataset_information = json_data.get("dataset_information")
    is_raw = "Raw" in dataset_type
    if is_raw:
        dataset_type = dataset_type.split("_")[1]
    main_process.register_dataset_from_workflow(
        workflow,
        dataset_name,
        dataset_type,
        project_name,
        dataset_information,
        is_raw,
    )
    return {"status": True, "message": "Dataset registered successfully"}


@router.post("/demo_workflow", response_model=CommonResponse, tags=["workflow_manager"])
async def demo_workflow(workflow: WorkflowRequest):
    status, result_text, image_base64 = main_process.demo_workflow(
        workflow.workflow_name, workflow.image_base64
    )
    message = "Success" if status else "Failed"
    return CommonResponse(
        status=status,
        message=message,
        code=200,
        error=False,
        data={"image_base64": image_base64, "result_text": result_text},
    )


@router.post("/export_workflow/{workflow_name}", tags=["workflow_manager"])
async def export_workflow(workflow_name: str):
    file_path, message = main_process.export_workflow(workflow_name)
    if file_path is not None and os.path.exists(file_path):

        def iter_file():
            chunk_size = 1024 * 1024  # 1MB chunks
            with open(file_path, "rb") as file:
                while True:
                    chunk = file.read(chunk_size)
                    if not chunk:
                        break
                    yield chunk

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
        if file_path is not None:
            message = "Workflow can not be exported"
        raise HTTPException(
            status_code=404, detail=message, headers={"X-Error": message}
        )


@router.get("/download_workflow/{workflow_name}", tags=["workflow_manager"])
async def download_workflow(workflow_name: str):
    file_path, message = main_process.download_workflow(workflow_name)
    if file_path is not None and os.path.exists(file_path):

        def iter_file():
            chunk_size = 1024 * 1024  # 1MB chunks
            with open(file_path, "rb") as file:
                while True:
                    chunk = file.read(chunk_size)
                    if not chunk:
                        break
                    yield chunk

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
        if file_path is not None:
            message = "Workflow not found"
        raise HTTPException(
            status_code=404, detail=message, headers={"X-Error": message}
        )


@router.post("/upload_workflow", tags=["workflow_manager"])
async def upload_workflow(
    workflow_file: UploadFile = File(...),
    project_name: str = Form(...),
    workflow_name: str = Form(...),
):
    workflow = json.load(workflow_file.file)
    status, message = main_process.import_workflow(
        workflow, project_name, workflow_name
    )
    return {"status": status, "message": message}
