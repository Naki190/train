from fastapi import APIRouter
from fastapi.responses import RedirectResponse
from fastapi.requests import Request
from fastapi.templating import Jinja2Templates
from core.app_config import settings
from core.main_process import main_process
from routers.page_contants import PageIndex


class CompatibleJinja2Templates(Jinja2Templates):
    def TemplateResponse(self, *args, **kwargs):
        if len(args) >= 2 and isinstance(args[0], str) and isinstance(args[1], dict):
            name = args[0]
            context = args[1]
            request = context.get("request")
            new_args = (request, name, context) + args[2:]
            return super().TemplateResponse(*new_args, **kwargs)
        return super().TemplateResponse(*args, **kwargs)


router = APIRouter()
templates = CompatibleJinja2Templates(directory="app/templates")


@router.get("/", include_in_schema=False)
async def read_home(request: Request):
    return templates.TemplateResponse(
        PageIndex.HOME_PAGE.value, {"request": request}
    )


@router.get("/login", include_in_schema=False)
async def login(request: Request):
    # Login bypassed — redirect straight to home
    return RedirectResponse(url="/")


@router.post("/logout", include_in_schema=False)
async def logout(request: Request):
    return RedirectResponse(url="/")


@router.get("/project_manager", include_in_schema=False)
async def read_project_manager(request: Request):
    return templates.TemplateResponse(
        PageIndex.PROJECT_MANAGER_PAGE.value, {"request": request}
    )


@router.get("/label_tool", include_in_schema=False)
async def read_label_tool(request: Request):
    return templates.TemplateResponse(
        PageIndex.LABEL_TOOL_PAGE.value, {"request": request}
    )


@router.get("/label_tool/dataset", include_in_schema=False)
async def read_label_tool_dataset(request: Request):
    return RedirectResponse(url="/label_tool")


@router.get("/label_tool/dataset/{dataset_id}", include_in_schema=False)
async def read_dataset(dataset_id: str, request: Request):
    return templates.TemplateResponse(
        PageIndex.LABEL_TOOL_PAGE.value, {"request": request, "dataset_id": dataset_id}
    )


@router.get("/label_tool/dataset/{dataset_id}/{annotation_id}", include_in_schema=False)
async def read_dataset_annotation(dataset_id: str, annotation_id: str, request: Request):
    return templates.TemplateResponse(
        PageIndex.LABEL_TOOL_PAGE.value,
        {"request": request, "dataset_id": dataset_id, "annotation_id": annotation_id},
    )


@router.get("/data_manager", include_in_schema=False)
async def read_data_manager(request: Request):
    return templates.TemplateResponse(
        PageIndex.DATA_MANAGER_LABEL_PAGE.value, {"request": request}
    )


@router.get("/ai_training", include_in_schema=False)
async def read_ai_training(request: Request):
    return templates.TemplateResponse(
        PageIndex.AI_TRAINING_PAGE.value, {"request": request}
    )


@router.get("/ai_demo", include_in_schema=False)
async def read_ai_demo(request: Request):
    return templates.TemplateResponse(
        PageIndex.AI_DEMO_PAGE.value, {"request": request}
    )


@router.get("/main", include_in_schema=False)
async def read_main(request: Request):
    return templates.TemplateResponse(
        PageIndex.MAIN_PAGE.value, {"request": request}
    )


@router.get("/custom_workflow", include_in_schema=False)
async def read_custom_workflow(request: Request):
    return templates.TemplateResponse(
        PageIndex.CUSTOM_WORKFLOW_PAGE.value, {"request": request}
    )


@router.get("/workflow", include_in_schema=False)
async def read_workflow(request: Request):
    return templates.TemplateResponse(
        PageIndex.WORKFLOW_PAGE.value, {"request": request}
    )


@router.get("/workflow_demo", include_in_schema=False)
async def read_workflow_demo(request: Request):
    return templates.TemplateResponse(
        PageIndex.WORKFLOW_DEMO_PAGE.value, {"request": request}
    )


@router.get("/ai_workflow", include_in_schema=False)
async def read_ai_workflow(request: Request):
    return templates.TemplateResponse(
        PageIndex.AI_WORKFLOW_PAGE.value, {"request": request}
    )


@router.get("/resource_manager", include_in_schema=False)
async def read_resource_manager(request: Request):
    return {"status": True, "data": main_process.get_resource_manager()}


@router.get("/get_host", include_in_schema=False)
async def get_host():
    return {"host": settings.HOST}
