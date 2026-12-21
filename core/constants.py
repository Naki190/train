from enum import Enum


class Environment(str, Enum):
    LOCAL = "LOCAL"
    STAGING = "STAGING"
    TESTING = "TESTING"
    PRODUCTION = "PRODUCTION"

    @property
    def is_debug(self):
        return self in (self.LOCAL, self.STAGING, self.TESTING)

    @property
    def is_testing(self):
        return self == self.TESTING

    @property
    def is_deployed(self) -> bool:
        return self in (self.STAGING, self.PRODUCTION)

DATASET_TYPE_MAPS = {
    "raw": "Raw Dataset",
    "green": "Green Dataset",
    "blue": "Blue Dataset",
    "red": "Red Dataset",
    "seg": "Seg Dataset",
}

DATASET_TYPE_MAPS_REVERSE = {
    "Raw Dataset": "raw",
    "Green Dataset": "green",
    "Blue Dataset": "blue",
    "Red Dataset": "red",
    "Seg Dataset": "seg",
}

class TrainingFile(str, Enum):
    LAST_MODEL_FILE = "weights/best.pth"
    CONFIG_FILE = "train_config.json"
    LOG_FILE = "logs/training.log"

    def __str__(self):
        return self.value


class TaskStatus(str, Enum):
    PROCESSING = "Processing"
    COMPLETED = "Completed"
    FAILED = "Failed"
    CANCELLED = "Cancelled"

    def __str__(self):
        return self.value


class DatasetType(str, Enum):
    GREEN_TOOL = "Green Tool"
    BLUE_TOOL = "Blue Tool"
    RED_TOOL = "Red Tool"
    SEG_TOOL = "Seg Tool"

    def __str__(self):
        return self.value


class WorkflowMessage(str, Enum):
    WORKFLOW_ERROR = "Workflow error"
    WORKFLOW_NOT_FOUND = "Workflow not found"
    WORKFLOW_ALREADY_EXISTS = "Workflow already exists"
    WORKFLOW_INVALID = "Workflow is invalid"
    WORKFLOW_VALID = "Workflow is valid"
    WORKFLOW_FAILED = "Workflow failed"
    WORKFLOW_COMPLETED = "Workflow completed"
    WORKFLOW_SAVE_FAILED = "Workflow save failed"
    WORKFLOW_SAVE_SUCCESS = "Workflow save success"
    WORKFLOW_LOAD_NODE_FAILED = "Workflow load node failed"

    def __str__(self):
        return self.value


class LogToolPaths(str, Enum):
    GREEN_TOOL = "GreenToolTrainLogs"
    BLUE_TOOL = "BlueToolTrainLogs"
    RED_TOOL = "RedToolTrainLogs"
    SEG_TOOL = "SegToolTrainLogs"

    def __str__(self):
        return self.value


class TrainingMessage(str, Enum):
    SUCCESS = "Success"
    TRAINING_NOT_FOUND = "Training not found"
    PRETRAINED_MODEL_NOT_FOUND = "Pretrained model not found"
    CONFIG_FILE_NOT_FOUND = "Config file not found"
    CLASS_NAMES_DO_NOT_MATCH = "Class names do not match"
    TOOL_NOT_FOUND = "Tool not found"
    CHART_DATA_NOT_FOUND = "Chart data not found"
    LOG_FILE_NOT_FOUND = "Log file not found"

    def __str__(self):
        return self.value


