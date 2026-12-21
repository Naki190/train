from fastapi import APIRouter
from core.dataset_manager import dataset_manager
from src.models import CommonResponse

router = APIRouter(
    prefix="/tasks",
    tags=["tasks"],
)


@router.get("/")
async def get_tasks():
    tasks = dataset_manager.get_tasks()
    tasks = sorted(tasks, key=lambda x: x["created_at"], reverse=True)
    return CommonResponse(
        status=True, message="Tasks found", data={"tasks": tasks}, code=200
    )


@router.post("/{task_id}/cancel")
async def cancel_task(task_id: str):
    dataset_manager.cancel_task(task_id)
    return CommonResponse(status=True, message="Task cancelled", code=200)


@router.delete("/{task_id}/remove")
async def remove_task(task_id: str):
    status, message = dataset_manager.remove_task(task_id)
    return CommonResponse(status=status, message=message, code=200)