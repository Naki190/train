import os
from database import workflow_manager_db
import json
from src.workflow_processor import WorkflowProcessor
import shutil
import traceback
from core.constants import WorkflowMessage


class WorkflowManager:
    def __init__(self, save_dir):
        self.save_dir = save_dir
        self.temp_dir = os.path.join(save_dir, "temp")
        os.makedirs(self.temp_dir, exist_ok=True)
        self.workflow_db = workflow_manager_db

    def save_workflow(self, workflow, save_name, project_name):
        if isinstance(workflow, str):
            workflow = json.loads(workflow)
        workflow_path = os.path.join(self.save_dir, save_name + ".json")
        status, message = self.workflow_db.insert_workflow(
            save_name, project_name, workflow_path
        )
        if not status:
            return False, message
        with open(workflow_path, "w") as json_file:
            json.dump(workflow, json_file, indent=4)
        return True, WorkflowMessage.WORKFLOW_SAVE_SUCCESS

    def load_workflow(self, workflow_name):
        workflow_path = os.path.join(self.save_dir, workflow_name + ".json")
        if not os.path.exists(workflow_path):
            return False, WorkflowMessage.WORKFLOW_NOT_FOUND
        with open(workflow_path, "r") as json_file:
            workflow = json.load(json_file)
        return True, workflow

    def get_all_workflows(self):
        workflows = self.workflow_db.get_all_workflows()
        return workflows

    def remove_workflow(self, workflow_name):
        status, message = self.workflow_db.delete_workflow(workflow_name)
        return status, message

    def get_all_workflow_names_with_project_name(self, project_name):
        workflows = self.workflow_db.get_all_workflows_by_project_name(project_name)
        return [workflow.workflow_name for workflow in workflows]

    def check_register_dataset_from_workflow(self, workflow, tool_id_to_path):
        workflow_processor = WorkflowProcessor(workflow, tool_id_to_path)
        status, data_type = workflow_processor.check_register_dataset()
        return status, data_type

    def demo_workflow(self, workflow_name, image, tool_id_to_path):
        try:
            status, workflow = self.load_workflow(workflow_name)
            if not status:
                return False, WorkflowMessage.WORKFLOW_NOT_FOUND, None
            workflow_processor = WorkflowProcessor(workflow, tool_id_to_path)
            status = workflow_processor.check_workflow()
            if not status:
                return False, WorkflowMessage.WORKFLOW_ERROR, None
            status = workflow_processor.init_nodes()
            if not status:
                return False, WorkflowMessage.WORKFLOW_LOAD_NODE_FAILED, None
            result, status, message, params = workflow_processor.predict_pipeline(image)
            image = None
            if result is not None:
                if "image" in result:
                    image = result["image"]
                elif "mask" in result:
                    image = result["mask"]
            text = {"status": status, "message": message}
            return True, str(text), image

        except Exception as e:
            traceback.print_exc()
            return (
                False,
                f"Error in demo workflow: {e} , traceback: {traceback.format_exc()}",
                None,
            )

    def export_workflow(self, workflow_name, tool_id_to_path):
        status, workflow = self.load_workflow(workflow_name)
        if not status:
            return None, WorkflowMessage.WORKFLOW_NOT_FOUND
        workflow_processor = WorkflowProcessor(workflow, tool_id_to_path)
        status = workflow_processor.check_workflow()
        if not status:
            return None, WorkflowMessage.WORKFLOW_ERROR
        folder_save = os.path.join(self.save_dir, "export", workflow_name)
        if os.path.exists(folder_save):
            shutil.rmtree(folder_save)
        os.makedirs(folder_save, exist_ok=True)
        with open(os.path.join(folder_save, "workflow.json"), "w") as json_file:
            json.dump(workflow, json_file, indent=4)
        with open(os.path.join(folder_save, "tool_id_to_path.json"), "w") as json_file:
            json.dump(tool_id_to_path, json_file, indent=4)
        all_ai_tools = workflow_processor.all_ai_tools
        for tool in all_ai_tools:
            tool_path = tool["tool_path"]
            if os.path.isdir(tool_path):
                dst_path = os.path.join(folder_save, os.path.basename(tool_path))
                shutil.copytree(tool_path, dst_path, dirs_exist_ok=True)
            else:
                shutil.copy2(
                    tool_path, os.path.join(folder_save, os.path.basename(tool_path))
                )
        zip_path = os.path.join(self.temp_dir, f"{workflow_name}")
        if os.path.exists(zip_path):
            os.remove(zip_path)
        shutil.make_archive(zip_path, "zip", folder_save)
        return f"{zip_path}.zip", WorkflowMessage.WORKFLOW_VALID

    def download_workflow(self, workflow_name):
        status, workflow = self.load_workflow(workflow_name)
        if not status:
            return None, WorkflowMessage.WORKFLOW_NOT_FOUND
        workflow_temp_path = os.path.join(self.temp_dir, f"{workflow_name}.json")
        with open(workflow_temp_path, "w") as json_file:
            json.dump(workflow, json_file, indent=4)
        return workflow_temp_path, WorkflowMessage.WORKFLOW_VALID

    def import_workflow(self, workflow, project_name, workflow_name):
        return self.save_workflow(workflow, workflow_name, project_name)
