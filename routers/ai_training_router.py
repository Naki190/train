from core.main_process import main_process
from fastapi import APIRouter
from src.models import (
    TrainingRequest,
    GreenParams,
    BlueParams,
    SegParams,
    RedParams,
    PretrainedModelRequest,
)
from threading import Thread
from core.constants import DatasetType
import time
router = APIRouter(prefix="/ai_training")


@router.post("/get_training_config")
async def get_training_config(training: TrainingRequest):
    status, data = main_process.get_training_config(training.training_name)
    if not status:
        return {"status": status, "message": data}
    else:
        return {"status": status, "message": "Success", "training_config": data}


@router.post("/green_register")
async def green_register(params: GreenParams):
    status, message = main_process.insert_training_db(
        params.training_name,
        params.project_name,
        params.description,
        params.dataset_name,
        params.test_dataset_name,
        DatasetType.GREEN_TOOL,
        params.model_name,
    )
    if not status:
        return False, message

    thread = Thread(target=main_process.register_green_training, args=(params,), daemon=True)
    thread.start()
    return {"status": True, "message": "Training started"}


@router.post("/blue_register")
async def blue_register(params: BlueParams):
    status, message = main_process.insert_training_db(
        params.training_name,
        params.project_name,
        params.description,
        params.dataset_name,
        params.test_dataset_name,
        DatasetType.BLUE_TOOL,
        params.model_name,
    )
    if not status:
        return False, message

    thread = Thread(target=main_process.register_blue_training, args=(params,), daemon=True)
    thread.start()
    return {"status": True, "message": "Training started"}


@router.post("/red_register")
async def red_register(params: RedParams):
    status, message = main_process.insert_training_db(
        params.training_name,
        params.project_name,
        params.description,
        params.dataset_name,
        params.test_dataset_name,
        DatasetType.RED_TOOL,
        params.model_name,
    )
    if not status:
        return False, message

    thread = Thread(target=main_process.register_red_training, args=(params,), daemon=True)
    thread.start()
    return {"status": True, "message": "Training started"}


@router.post("/seg_register")
async def seg_register(params: SegParams):
    status, message = main_process.insert_training_db(
        params.training_name,
        params.project_name,
        params.description,
        params.dataset_name,
        params.test_dataset_name,
        DatasetType.SEG_TOOL,
        params.model_name,
    )
    if not status:
        return False, message

    thread = Thread(target=main_process.register_seg_training, args=(params,), daemon=True)
    thread.start()
    return {"status": True, "message": "Training started"}


@router.post("/get_pretrained_model")
async def get_pretrained_model(params: PretrainedModelRequest):
    status, data = main_process.get_pretrained_model(
        params.training_type, params.model_name
    )
    if not status:
        return {"status": status, "message": data, "data": []}
    else:
        return {"status": status, "message": "Success", "data": data}


@router.get("/training_status")
async def training_status():
    return {"training_statuses": main_process.get_training_status()}


@router.post("/training_detail")
async def training_detail(training: TrainingRequest):
    status, data = main_process.get_training_detail(training.training_name)
    if not status:
        return {"status": status, "message": data}
    else:
        return {
            "status": status,
            "message": "Success",
            "training_detail": data,
        }


@router.post("/stop_training")
async def stop_training(training: TrainingRequest):
    status, message = main_process.stop_training(training.training_name)
    return {"status": status, "message": message}


@router.post("/delete_training")
async def delete_training(training: TrainingRequest):
    status, message = main_process.delete_training(training.training_name)
    return {"status": status, "message": message}


@router.get("/chart_data/{training_name}")
async def get_chart_data(training_name: str):
    status, data = main_process.get_chart_data(training_name)
    if not status:
        return {"status": status, "message": data}
    else:
        return {"status": status, "message": "Success", "chart_data": data}


@router.get("/top_5_chart_data")
async def top_5_chart_data():
    status, data = main_process.get_top_5_chart_data()
    if not status:
        return {"status": status, "message": data}
    else:
        return {"status": status, "message": "Success", "chart_datas": data}


@router.get("/log_training/{training_name}")
async def log_training(training_name: str):
    status, data = main_process.get_log_training(training_name)
    if not status:
        return {"status": status, "message": data, "log_training": ""}
    else:
        return {"status": status, "message": "Success", "log_training": data}


@router.get("/get_training_config/{training_name}")
async def get_training_config(training_name: str):
    status, data = main_process.get_training_config_url(training_name)
    return {"status": status, "message": "Success", "training_config": data}
