import os
from typing import Any, Dict, Tuple
from pydantic import Field
from pydantic_settings import BaseSettings
from core.constants import Environment


class AppConfig(BaseSettings):
    ENVIRONMENT: Environment = Field(Environment.PRODUCTION, env="ENVIRONMENT")
    CORS_ORIGINS: str = Field("*", env="CORS_ORIGINS")
    CORS_HEADERS: str = Field("*", env="CORS_HEADERS")
    APP_VERSION: str = Field("1", env="APP_VERSION")
    DATA_DIR: str = Field("data", env="DATA_DIR")
    DATABASE_DIR: str = Field("database", env="DATABASE_DIR")
    SQLITE_DATABASE_PATH: str = "sqlite.db"
    TASK_DATABASE_PATH: str = "task.db"
    UPLOAD_FOLDER: str = "uploads"
    DATASET_MAIN_IMAGE_FOLDER: str = "dataset_main_images"
    DATASET_IMAGE_FOLDER: str = "uploads/dataset_images"
    

    HOST: str = Field(env="HOST")
    PORT: int = Field(8005, env="PORT")
    WORKERS: int = Field(1, env="WORKERS")

    MAIN_IMAGE_SIZE: Tuple[int, int] = (320, 320)
    TEMP_DIR: str = "temp_dir"
    TOOL_DIR: str = "tool"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"

    def InitFolder(self):
        self.UPLOAD_FOLDER = os.path.join(self.DATA_DIR, self.UPLOAD_FOLDER)
        self.DATASET_MAIN_IMAGE_FOLDER = os.path.join(
            self.UPLOAD_FOLDER, self.DATASET_MAIN_IMAGE_FOLDER
        )
        self.DATASET_IMAGE_FOLDER = os.path.join(
            self.UPLOAD_FOLDER, self.DATASET_IMAGE_FOLDER
        )
        self.TEMP_DIR = os.path.join(self.DATA_DIR, self.TEMP_DIR)
        self.DATABASE_DIR = os.path.join(self.DATA_DIR, self.DATABASE_DIR)
        self.SQLITE_DATABASE_PATH = os.path.join(
            self.DATABASE_DIR, self.SQLITE_DATABASE_PATH
        )
        self.TASK_DATABASE_PATH = os.path.join(
            self.DATABASE_DIR, self.TASK_DATABASE_PATH
        )
        self.TOOL_DIR = os.path.join(self.DATA_DIR, self.TOOL_DIR)
       
        os.makedirs(self.DATA_DIR, exist_ok=True)
        os.makedirs(self.UPLOAD_FOLDER, exist_ok=True)
        os.makedirs(self.DATASET_MAIN_IMAGE_FOLDER, exist_ok=True)
        os.makedirs(self.DATASET_IMAGE_FOLDER, exist_ok=True)
        os.makedirs(self.DATABASE_DIR, exist_ok=True)
        os.makedirs(self.TEMP_DIR, exist_ok=True)
        os.makedirs(self.TOOL_DIR, exist_ok=True)


settings = AppConfig()
settings.InitFolder()
app_configs: Dict[str, Any] = {"title": "App API"}
if settings.ENVIRONMENT.is_deployed:
    app_configs["root_path"] = f"/v{settings.APP_VERSION}"
if not settings.ENVIRONMENT.is_debug:
    app_configs["openapi_url"] = None
