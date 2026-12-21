from enum import Enum


class PageIndex(str, Enum):
    LOGIN_PAGE = "login.html"
    HOME_PAGE = "home.html"
    PROJECT_MANAGER_PAGE = "project_manager.html"
    DATA_MANAGER_PAGE = "data_manager.html"
    DATA_MANAGER_LABEL_PAGE = "data_manager_label.html"
    AI_TRAINING_PAGE = "ai_training.html"
    AI_DEMO_PAGE = "ai_demo.html"
    MAIN_PAGE = "main.html"
    CUSTOM_WORKFLOW_PAGE = "custom_workflow.html"
    WORKFLOW_PAGE = "workflow.html"
    WORKFLOW_DEMO_PAGE = "workflow_demo.html"
    AI_WORKFLOW_PAGE = "ai_workflow.html"
    LABEL_TOOL_PAGE = "label_tool.html"

    def __str__(self):
        return self.value
