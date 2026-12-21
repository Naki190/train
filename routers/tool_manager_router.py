from core.main_process import main_process
from fastapi import APIRouter, Form, UploadFile, File
from src.models import (
    TrainingRequest,
    CommonResponse,
    DemoRequest,
    PredictRequest,
    DrawRequest,
    FilterRequest,
    PredictCVToolRequest,
    UpdateToolNameRequest,
    AnnotateRequest,
)
from fastapi.responses import StreamingResponse
import os
import shutil
from core.app_config import settings
import traceback

router = APIRouter(prefix="/tool_manager")


@router.post("/register_tool", response_model=CommonResponse, tags=["tool_manager"])
async def register_tool(tool: TrainingRequest):
    status, message = main_process.register_tool(tool.training_name)
    return CommonResponse(status=status, message=message, code=200, error=False)


@router.get("/get_all_tools", response_model=CommonResponse, tags=["tool_manager"])
async def get_all_tools():
    tools = main_process.get_all_tools()
    return CommonResponse(
        status=True, message="Success", code=200, error=False, data={"tools": tools}
    )


@router.post("/open_tool", response_model=CommonResponse, tags=["tool_manager"])
async def open_tool(tool: TrainingRequest):
    status, message = main_process.open_tool(tool.training_name)
    return CommonResponse(status=status, message=message, code=200, error=False)


@router.get(
    "/get_class_names_from_tool", response_model=CommonResponse, tags=["tool_manager"]
)
async def get_class_names_from_tool(tool_name: str):
    class_names = main_process.get_class_names_from_tool(tool_name)
    if class_names is not None:
        return CommonResponse(
            status=True,
            message="Success",
            code=200,
            error=False,
            data={"class_names": class_names},
        )
    else:
        return CommonResponse(status=False, message="Failed", code=200, error=True)


@router.post("/stop_tool", response_model=CommonResponse, tags=["tool_manager"])
async def stop_tool(tool: TrainingRequest):
    status, message = main_process.stop_tool(tool.training_name)
    return CommonResponse(status=status, message=message, code=200, error=False)


@router.post("/delete_tool", response_model=CommonResponse, tags=["tool_manager"])
async def delete_tool(tool: TrainingRequest):
    status, message = main_process.delete_tool(tool.training_name)
    return CommonResponse(status=status, message=message, code=200, error=False)


@router.post("/demo", response_model=CommonResponse, tags=["tool_manager"])
async def demo(demo: DemoRequest):
    status, result_text, image_base64 = main_process.demo_tool(
        demo.tool_name, demo.image_base64
    )
    message = "Success" if status else "Failed"
    return CommonResponse(
        status=status,
        message=message,
        code=200,
        error=False,
        data={"image_base64": image_base64, "result_text": result_text},
    )


@router.get("/get_opened_tools", response_model=CommonResponse, tags=["tool_manager"])
async def get_opened_tools(tool_type: str):
    tools = main_process.get_opened_tools(tool_type)
    return CommonResponse(
        status=True, message="Success", code=200, error=False, data={"tools": tools}
    )


@router.get("/get_tools", response_model=CommonResponse, tags=["tool_manager"])
async def get_tools(tool_type: str):
    tools = main_process.get_tools(tool_type)
    return CommonResponse(
        status=True, message="Success", code=200, error=False, data={"tools": tools}
    )


@router.post(
    "/predict", response_model=CommonResponse, tags=["tool_manager", "workflow"]
)
async def predict(predict: PredictRequest):
    status, data = main_process.predict_tool(
        predict.tool_name, predict.image_base64, predict.data
    )
    message = "Success" if status else "Failed"
    return CommonResponse(
        status=status, message=message, code=200, error=False, data={"result": data}
    )


@router.post(
    "/predict_cv_tool",
    response_model=CommonResponse,
    tags=["tool_manager", "workflow"],
)
async def predict_cv_tool(predict: PredictCVToolRequest):
    status, data = main_process.predict_cv_tool(
        predict.tool_name, predict.image_base64, predict.data
    )
    message = "Success" if status else "Failed"
    return CommonResponse(
        status=status, message=message, code=200, error=False, data={"result": data}
    )


@router.post(
    "/draw_result", response_model=CommonResponse, tags=["tool_manager", "workflow"]
)
async def draw_result(draw: DrawRequest):
    status, data = main_process.draw_result(draw.image_base64, draw.data)
    message = "Success" if status else "Failed"
    return CommonResponse(
        status=status, message=message, code=200, error=False, data={"result": data}
    )


@router.post(
    "/filter_output_tool",
    response_model=CommonResponse,
    tags=["tool_manager", "workflow"],
)
async def filter_output(filter: FilterRequest):
    image, data, status = main_process.filter_output(
        filter.image_base64, filter.input_filter, filter.data
    )
    return CommonResponse(
        status=True,
        message="Success",
        code=200,
        error=False,
        data={"image_base64": image, "output_filter": data, "status": status},
    )


@router.post("/update_tool_name", response_model=CommonResponse, tags=["tool_manager"])
async def update_tool_name(tool: UpdateToolNameRequest):
    status, message = main_process.update_tool_name(tool.tool_name, tool.new_tool_name)
    return CommonResponse(status=status, message=message, code=200, error=False)


@router.get(
    "/annotate/{tool_name}/{dataset_id}/annotations/{annotation_id}",
    response_model=CommonResponse,
    tags=["tool_manager"],
)
async def annotate(tool_name: str, dataset_id: str, annotation_id: str):
    status, annotation = main_process.annotate(tool_name, dataset_id, annotation_id)
    return CommonResponse(
        status=status,
        message="Success",
        code=200,
        error=False,
        data={"annotation": annotation},
    )


@router.post(
    "/annotate/{tool_name}/{dataset_id}/annotations",
    response_model=CommonResponse,
    tags=["tool_manager"],
)
async def annotate_all(annotate: AnnotateRequest):
    main_process.annotate_all(
        annotate.tool_name, annotate.dataset_id, annotate.annotation_ids
    )
    return CommonResponse(
        status=True,
        message="Success",
        code=200,
        error=False,
    )


@router.get(
    "/{tool_name}/download", response_model=CommonResponse, tags=["tool_manager"]
)
async def download_tool(tool_name: str):
    file_path = main_process.download_tool(tool_name)
    if file_path is not None and os.path.exists(file_path):

        def iter_file():
            chunk_size = 1024 * 1024  # 1MB chunks
            try:
                with open(file_path, "rb") as file:
                    while True:
                        chunk = file.read(chunk_size)
                        if not chunk:
                            break
                        yield chunk
            finally:
                # Auto-delete temporary zip in data/temp after streaming
                if os.path.exists(file_path) and os.path.abspath(file_path).startswith(
                    os.path.abspath(settings.TEMP_DIR)
                ):
                    try:
                        os.remove(file_path)
                    except OSError:
                        pass

        file_size = os.path.getsize(file_path)
        download_filename = (
            f"{tool_name}.onnx"
            if file_path.lower().endswith(".onnx")
            else os.path.basename(file_path)
        )
        return StreamingResponse(
            iter_file(),
            media_type="application/octet-stream",
            headers={
                "Content-Disposition": f'attachment; filename="{download_filename}"',
                "Access-Control-Expose-Headers": "Content-Disposition",
                "Content-Length": str(file_size),
            },
        )
    else:
        return CommonResponse(
            status=False, message="Failed to download tool", code=404, error=True
        )


@router.post("/upload_tool", response_model=CommonResponse, tags=["tool_manager"])
async def upload_tool(
    project_name: str = Form(...),
    tool_name: str = Form(...),
    tool_file: UploadFile = File(...),
):
    file_name = os.path.basename(tool_file.filename)
    file_save_path = os.path.join(settings.TEMP_DIR, file_name)
    if os.path.exists(file_save_path):
        os.remove(file_save_path)
    with open(file_save_path, "wb") as f:
        shutil.copyfileobj(tool_file.file, f)
    try:
        status, message = main_process.upload_tool(
            project_name, tool_name, file_save_path
        )
        return CommonResponse(status=status, message=message, code=200, error=False)
    except Exception as e:
        traceback.print_exc()
        return CommonResponse(
            status=False,
            message=f"Error uploading tool: {e} , traceback: {traceback.format_exc()}",
            code=500,
            error=True,
        )
    finally:
        if os.path.exists(file_save_path):
            try:
                os.remove(file_save_path)
            except OSError:
                pass
