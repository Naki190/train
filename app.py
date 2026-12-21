import os
import logging
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from starlette.middleware.cors import CORSMiddleware
from auth import router as auth_router
from core.app_config import app_configs, settings
from core.main_process import main_process
from routers import (
    project_manager_router,
    dataset_manager_router,
    ai_training_router,
    tool_manager_router,
    workflow_manager_router,
    main_router,
    task_manager_router,
)
from database import engine, sqldb_models
import matplotlib

matplotlib.use('Agg')

os.environ['PYTHONHASHSEED'] = str(1)

app = FastAPI(**app_configs)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_credentials=True,
    allow_methods=["*"],  
    allow_headers=["*"],  
)


@app.on_event("startup")
async def startup_event():
    sqldb_models.Base.metadata.create_all(bind=engine)


@app.on_event("shutdown")
async def shutdown_event():
    if main_process is not None:
        main_process.shutdown()


app.mount("/static", StaticFiles(directory="app/static"), name="static")
app.mount(
    f"/{settings.DATA_DIR}", StaticFiles(directory=settings.DATA_DIR), name="data"
)
app.mount(
    "/workflow_assets",
    StaticFiles(directory="app/ImageProcessorWorkflow/dist/workflow_assets"),
    name="workflow_assets",
)
app.mount(
    "/label_tool_assets",
    StaticFiles(directory="app/LabelTool/dist/label_tool_assets"),
    name="label_tool_assets",
)
app.mount("/assets", StaticFiles(directory="app/assets"), name="assets")

app.mount(
    "/custom_workflow",
    StaticFiles(directory="app/ImageProcessorWorkflow/dist"),
    name="custom_workflow",
)


app.include_router(auth_router, tags=["auth"])
app.include_router(project_manager_router, tags=["project_manager"])
app.include_router(dataset_manager_router, tags=["dataset_manager"])
app.include_router(ai_training_router, tags=["ai_training"])
app.include_router(tool_manager_router, tags=["tool_manager"])
app.include_router(workflow_manager_router, tags=["workflow_manager"])
app.include_router(task_manager_router, tags=["task_manager"])
app.include_router(main_router, tags=["page"])


@app.get("/ping")
async def ping():
    return {"message": "pong"}


class SkipEndpointFilter(logging.Filter):
    list_ignore_endpoint = [
        "/top_5_chart_data",
        "/resource_manager",
        "/ai_training/training_status",
        "/datasets",
        "/tasks",
    ]

    def filter(self, record):
        return all(
            endpoint not in record.getMessage()
            for endpoint in self.list_ignore_endpoint
        )


access_logger = logging.getLogger("uvicorn.access")
access_logger.addFilter(SkipEndpointFilter())


def start_server():
    import uvicorn
    uvicorn.run(
        "app:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=False,
        log_level="info",
    )
