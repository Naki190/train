from typing import List, Optional
from datetime import datetime
from pydantic import BaseModel, Field
import uuid


class CommonResponse(BaseModel):
    status: bool
    message: str
    code: int
    error: Optional[bool] = None
    data: Optional[dict] = None


class TrainingRequest(BaseModel):
    training_name: str


class DemoRequest(BaseModel):
    tool_name: str
    image_base64: str


class DrawRequest(BaseModel):
    image_base64: str
    data: str


class PredictRequest(BaseModel):
    tool_name: str
    image_base64: str
    data: Optional[dict] = None


class PredictCVToolRequest(BaseModel):
    tool_name: str
    image_base64: str
    data: dict


class BaseLabel(BaseModel):
    label_id: Optional[str] = None
    label_color: str
    label_name: str


class BaseDataset(BaseModel):
    dataset_name: str
    project_name: str
    dataset_type: str
    dataset_image_path: str
    dataset_description: str


class Dataset(BaseDataset):
    dataset_id: str = Field(default_factory=lambda: str(uuid.uuid4()))


class DatasetLabel(BaseModel):
    dataset_labels: List[BaseLabel]


class BaseAnnotation(BaseModel):
    annotation_id: str
    url_image: str
    dataset_id: str
    created_at: datetime
    last_updated_at: Optional[datetime] = None
    annotation_data: Optional[dict] = None


class AnnotationIds(BaseModel):
    annotation_ids: List[str]


class MergeDataRequest(BaseModel):
    from_dataset: str
    to_dataset: str


class Project(BaseModel):
    project_name: str
    project_info: str


class GreenParams(BaseModel):
    training_name: str
    project_name: str
    description: str
    dataset_name: str
    test_dataset_name: str
    model_name: str
    pretrained_model: str
    num_epochs: int
    batch_size: int
    optimizer_name: str
    test_threshold: float
    augmentation: dict
    split_ratio: list

    class Config:
        protected_namespaces = ()


class BlueParams(BaseModel):
    training_name: str
    project_name: str
    description: str
    dataset_name: str
    test_dataset_name: str
    model_name: str
    pretrained_model: str
    num_epochs: int
    batch_size: int
    image_size: int
    test_threshold: float
    augmentation: dict

    class Config:
        protected_namespaces = ()


class RedParams(BaseModel):
    training_name: str
    project_name: str
    description: str
    dataset_name: str
    test_dataset_name: str
    model_name: str
    pretrained_model: str
    num_epochs: int
    batch_size: int
    image_size: int
    test_threshold: float
    augmentation: dict

    class Config:
        protected_namespaces = ()


class SegParams(BaseModel):
    training_name: str
    project_name: str
    description: str
    dataset_name: str
    test_dataset_name: str
    model_name: str
    pretrained_model: str
    num_epochs: int
    batch_size: int
    image_size: int
    test_threshold: float
    augmentation: dict

    class Config:
        protected_namespaces = ()


class FilterRequest(BaseModel):
    input_filter: str
    data: dict
    image_base64: str


class PretrainedModelRequest(BaseModel):
    training_type: str
    model_name: str

    class Config:
        protected_namespaces = ()


class TaskID(BaseModel):
    id: str


class WorkflowRequest(BaseModel):
    workflow_name: str
    image_base64: str


class DownloadWorkflowRequest(BaseModel):
    workflow_name: str


class UpdateToolNameRequest(BaseModel):
    tool_name: str
    new_tool_name: str


class AnnotateRequest(BaseModel):
    tool_name: str
    dataset_id: str
    annotation_ids: List[str]


class AnnotateClassnameRequest(BaseModel):
    dataset_id: str
    annotation_ids: List[str]
    label_id: str
