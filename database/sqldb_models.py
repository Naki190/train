from sqlalchemy import (
    Column,
    String,
    ForeignKey,
    Index,
    DateTime,
    JSON,
    PrimaryKeyConstraint,
    Integer,
    Float,
    Boolean,
)
from .sqldb import Base, engine
from datetime import datetime
from sqlalchemy import UniqueConstraint


class Project(Base):
    __tablename__ = "project"
    project_name = Column(String, primary_key=True, index=True)
    project_image_url = Column(String)
    project_description = Column(String)
    created_at = Column(DateTime, default=datetime.now())
    __table_args__ = (Index("idx_project_name", project_name, unique=True),)


class Dataset(Base):
    __tablename__ = "dataset"
    dataset_id = Column(String, primary_key=True, index=True)
    dataset_name = Column(String, unique=True)
    project_name = Column(String, ForeignKey("project.project_name"))
    dataset_image_path = Column(String)
    dataset_type = Column(String)
    dataset_description = Column(String)
    created_at = Column(DateTime, default=datetime.now())
    __table_args__ = (
        Index("idx_dataset_name", dataset_name, unique=True),
        PrimaryKeyConstraint("dataset_id", name="pk_dataset"),
    )


class Label(Base):
    __tablename__ = "label"
    label_id = Column(String, index=True)
    label_color = Column(String)
    label_name = Column(String)
    dataset_id = Column(String, ForeignKey("dataset.dataset_id"))
    created_at = Column(DateTime, default=datetime.now)
    __table_args__ = (
        PrimaryKeyConstraint("label_id", "dataset_id", name="pk_label"),
        Index("idx_label_id", "label_id"),
    )


class Annotation(Base):
    __tablename__ = "annotation"
    annotation_id = Column(String, nullable=False)
    dataset_id = Column(String, ForeignKey("dataset.dataset_id"), nullable=False)
    annotation_data = Column(JSON, default=None)
    url_image = Column(String)
    created_at = Column(DateTime, default=datetime.now)
    last_updated_at = Column(DateTime, default=None)
    __table_args__ = (
        PrimaryKeyConstraint("annotation_id", "dataset_id", name="pk_annotation"),
        Index("idx_annotation_id", "annotation_id"),
    )

    def to_dict(self):
        return {
            "annotation_id": self.annotation_id,
            "dataset_id": self.dataset_id,
            "annotation_data": self.annotation_data,
            "url_image": self.url_image,
        }


class Tool(Base):
    __tablename__ = "tool"
    tool_name = Column(String, primary_key=True)
    project_name = Column(String, ForeignKey("project.project_name"), nullable=False)
    tool_type = Column(String, nullable=False)
    tool_path = Column(String, nullable=False)
    training_name = Column(String, nullable=False)
    created_training = Column(String, nullable=False)
    created_at = Column(DateTime, default=datetime.now)
    __table_args__ = (UniqueConstraint("training_name", "created_training"),)


class Workflow(Base):
    __tablename__ = "workflow"
    workflow_name = Column(String, primary_key=True, index=True)
    project_name = Column(String, ForeignKey("project.project_name"))
    workflow_path = Column(String)
    created_at = Column(DateTime, default=datetime.now)
    __table_args__ = (Index("idx_workflow_name", workflow_name, unique=True),)


class Training(Base):
    __tablename__ = "training"
    training_name = Column(String, primary_key=True, index=True)
    project_name = Column(String, ForeignKey("project.project_name"))
    training_description = Column(String)
    dataset_name = Column(String, ForeignKey("dataset.dataset_name"))
    test_dataset_name = Column(String, ForeignKey("dataset.dataset_name"))
    training_type = Column(String)
    model_name = Column(String)
    num_classes = Column(Integer)
    training_progress = Column(Float)
    training_status = Column(Boolean)
    training_finished = Column(Boolean)
    training_path = Column(String)
    chart_data_path = Column(String)
    data_report_path = Column(String)
    sample_training_path = Column(String)
    metric_path = Column(String)
    testing_report_path = Column(String)
    heatmap_output_path = Column(String)
    output_training_path = Column(String)
    best_accuracy = Column(Float)
    wrong_val_image_dir = Column(String)
    wrong_test_image_dir = Column(String)
    recheck_finish = Column(Boolean)
    created_at = Column(DateTime, default=datetime.now)
    process_id = Column(Integer)
    is_start = Column(Boolean)
    __table_args__ = (Index("idx_training_name", training_name, unique=True),)


class Task(Base):
    __tablename__ = "task"
    task_id = Column(String, primary_key=True, index=True)
    process_id = Column(Integer, nullable=True)
    task_type = Column(String)
    from_dataset = Column(String)
    to_dataset = Column(String)
    task_progress = Column(Integer)
    task_status = Column(String)
    task_message = Column(String)
    created_at = Column(DateTime, default=datetime.now)
    __table_args__ = (Index("idx_task_id", task_id, unique=True),)


Base.metadata.create_all(bind=engine)
