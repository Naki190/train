from database.tool_db import tool_db
import os

from .tools import draw_result_image, filter_output, image_to_base64
from ai_src.mask_utils import hardlink_or_copy
import json
import uuid
import shutil
from core.app_config import settings
import ast
import traceback

DEFAULT = "Default"


class ToolManager:
    def __init__(self):
        self.tool_db = tool_db
        self.tool_dir = settings.TOOL_DIR
        self.all_tools = {}
        self.running_tools = {}
        self.init_reader_tool()
        self.init_qr_tool()
        self.get_all_tools()

    def init_reader_tool(self):
        self.all_tools["ReaderTool"] = {
            "tool_name": "ReaderTool",
            "project_name": DEFAULT,
            "tool_type": "Reader Tool",
            "tool_path": "weights/reader_tool",
            "training_name": DEFAULT,
            "created_training": "",
        }
        self.tool_db.insert_tool(
            self.all_tools["ReaderTool"]["project_name"],
            self.all_tools["ReaderTool"]["training_name"],
            self.all_tools["ReaderTool"]["created_training"],
            self.all_tools["ReaderTool"]["tool_name"],
            self.all_tools["ReaderTool"]["tool_type"],
            self.all_tools["ReaderTool"]["tool_path"],
            pass_ignore=True,
            show_error=False,
        )

    def get_tool_id_to_path(self):
        self.get_all_tools()
        return {tool_id: tool["tool_path"] for tool_id, tool in self.all_tools.items()}

    def init_qr_tool(self):
        qr_tool_path = ""
        self.all_tools["QR Tool"] = {
            "tool_name": "QRTool",
            "project_name": DEFAULT,
            "tool_type": "QR Tool",
            "tool_path": qr_tool_path,
            "training_name": DEFAULT,
            "created_training": "",
        }
        self.tool_db.insert_tool(
            self.all_tools["QR Tool"]["project_name"],
            self.all_tools["QR Tool"]["training_name"],
            self.all_tools["QR Tool"]["created_training"],
            self.all_tools["QR Tool"]["tool_name"],
            self.all_tools["QR Tool"]["tool_type"],
            self.all_tools["QR Tool"]["tool_path"],
            pass_ignore=True,
            show_error=False,
        )

    def check_tool_path(self, training_path):
        if not os.path.exists(training_path):
            return False, "Training path not found"
        tool_path = os.path.join(training_path, "output_training")
        if not os.path.exists(tool_path):
            return False, "Tool path not found"
        if not os.path.exists(os.path.join(tool_path, "model.onnx")):
            return False, "model.onnx not found"
        if not os.path.exists(os.path.join(tool_path, "train_config.json")):
            return False, "train_config.json not found"
        return True, tool_path

    def check_created_tool(self, training_name, created_training):
        return any(
            self.all_tools[tool]["training_name"] == training_name
            and self.all_tools[tool]["created_training"] == created_training
            for tool in self.all_tools
        )

    def check_running_tool(self, name):
        return name in self.running_tools

    def _try_export_missing_onnx(self, training_path, tool_type):
        best_pth = os.path.join(training_path, "weights", "best.pth")
        if not os.path.exists(best_pth):
            return False
        try:
            if tool_type == "Red Tool":
                from ai_src.RedTool.export_onnx import export_onnx
                return bool(export_onnx(training_path))
            elif tool_type == "Seg Tool":
                from ai_src.SegTool.export_onnx import export_onnx
                return bool(export_onnx(training_path))
            elif tool_type == "Green Tool":
                from ai_src.GreenTool.export_onnx import export_onnx
                return bool(export_onnx(training_path))
            elif tool_type == "Blue Tool":
                from ai_src.BlueTool2.export_onnx import export_onnx
                return bool(export_onnx(training_path))
        except Exception:
            traceback.print_exc()
        return False

    def register_tool(
        self, project_name, training_name, created_training, tool_type, training_path
    ):
        try:
            status, data = self.check_tool_path(training_path)
            if not status and data in ("model.onnx not found", "Tool path not found"):
                if self._try_export_missing_onnx(training_path, tool_type):
                    status, data = self.check_tool_path(training_path)
            if not status:
                return False, data
            training_path = data
            tool_name = f"{training_name}_{uuid.uuid4().hex[:6]}"
            tool_path = os.path.join(self.tool_dir, tool_name)
            os.makedirs(tool_path, exist_ok=True)
            status, message = self.tool_db.insert_tool(
                project_name,
                training_name,
                created_training,
                tool_name,
                tool_type,
                tool_path,
            )
            if status:
                for file in os.listdir(training_path):
                    src_file = os.path.join(training_path, file)
                    dst_file = os.path.join(tool_path, file)
                    if os.path.isfile(src_file):
                        # Hardlink model.onnx & configs to avoid duplicating hundreds of MB on disk
                        hardlink_or_copy(src_file, dst_file)
                self.all_tools[tool_name] = {
                    "tool_name": tool_name,
                    "project_name": project_name,
                    "tool_type": tool_type,
                    "tool_path": tool_path,
                    "training_name": training_name,
                    "created_training": created_training,
                }
            return status, message
        except Exception as e:
            traceback.print_exc()
            return (
                False,
                f"Error registering tool: {e} , traceback: {traceback.format_exc()}",
            )

    def open_tool(self, tool_name):
        try:
            if tool_name not in self.all_tools:
                return False, "Tool not found"
            if tool_name in self.running_tools:
                return True, "Tool already opened"
            tool_type = self.all_tools[tool_name]["tool_type"]
            tool_path = self.all_tools[tool_name]["tool_path"]
            if tool_type == "Green Tool":
                from ai_src.GreenTool import GreenToolPredictor as predictor_class
            elif tool_type == "Seg Tool":
                from ai_src.SegTool import SegToolPredictor as predictor_class
            elif tool_type == "Blue Tool":
                from ai_src.BlueTool2 import BlueToolPredictor as predictor_class
            elif tool_type == "Reader Tool":
                from ai_src.ReaderTool import ReaderToolPredictor as predictor_class
            elif tool_type == "QR Tool":
                from ai_src.QRTool import QRToolPredictor as predictor_class
            elif tool_type == "Red Tool":
                from ai_src.RedTool import RedToolPredictor as predictor_class
            else:
                return False, f"Unknown tool type: {tool_type}"

            self.running_tools[tool_name] = (
                predictor_class(tool_path)
                if tool_type != "QR Tool"
                else predictor_class()
            )
            return True, "Tool opened"
        except Exception as e:
            traceback.print_exc()
            return (
                False,
                f"Error opening tool: {e} , traceback: {traceback.format_exc()}",
            )

    def stop_tool(self, name):
        if name in self.running_tools:
            self.running_tools[name].close()
            del self.running_tools[name]
            return True, "Tool stopped"
        else:
            return False, "Tool not running"

    def get_all_tools(self):
        tools = []
        self.all_tools = {}
        for tool in self.tool_db.get_all_tools():
            tools.append(
                {
                    "tool_name": tool.tool_name,
                    "project_name": tool.project_name,
                    "tool_type": tool.tool_type,
                    "tool_path": tool.tool_path,
                    "status": self.check_running_tool(tool.tool_name),
                    "created_at": tool.created_at.strftime("%Y-%m-%d %H:%M:%S"),
                    "training_name": tool.training_name,
                    "created_training": tool.created_training,
                }
            )
            self.all_tools[tool.tool_name] = tools[-1]
        return tools

    def get_class_names_from_tool(self, tool_name):
        tool = self.get_tool_by_name(tool_name)
        if tool is None:
            return None
        tool_path = tool["tool_path"]
        config_path = os.path.join(tool_path, "train_config.json")
        if not os.path.exists(config_path):
            return None
        with open(config_path, "r") as f:
            config = json.load(f)
        return config["dataset"]["class_names"]

    def get_tool_by_name(self, name):
        tool = self.tool_db.get_tool(name)
        if tool is None:
            return None
        return {
            "tool_name": tool.tool_name,
            "project_name": tool.project_name,
            "tool_type": tool.tool_type,
            "tool_path": tool.tool_path,
            "training_name": tool.training_name,
            "created_training": tool.created_training,
        }

    def delete_tool(self, name):
        status, message = self.tool_db.delete_tool(name)
        if status and name in self.all_tools:
            tool_path = self.all_tools[name]["tool_path"]
            if os.path.exists(tool_path):
                shutil.rmtree(tool_path, ignore_errors=True)
            del self.all_tools[name]
        return status, message

    def delete_tools_by_project(self, project_name):
        status, message = self.tool_db.delete_tools_by_project(project_name)
        if status:
            delete_tools = [
                tool
                for tool in self.all_tools
                if self.all_tools[tool]["project_name"] == project_name
            ]
            for tool in delete_tools:
                tool_path = self.all_tools[tool]["tool_path"]
                if os.path.exists(tool_path):
                    shutil.rmtree(tool_path, ignore_errors=True)
                del self.all_tools[tool]
        return status, message

    def demo_tool(self, tool_name, image):
        if tool_name in self.running_tools:
            result_text, image = self.running_tools[tool_name].demo_image(image)
            return True, result_text, image
        else:
            return False, "Tool not found", None

    def get_opened_tools(self, tool_type):
        return [
            tool
            for tool in self.running_tools
            if self.running_tools[tool].tool_type == tool_type
        ]

    def get_tools(self, tool_type):
        return [
            tool
            for tool in self.all_tools
            if self.all_tools[tool]["tool_type"] == tool_type
        ]

    def predict_tool(self, tool_name, image, data=None):
        if tool_name in self.running_tools:
            data = self.running_tools[tool_name].predict_image(image, data)
            return True, data
        else:
            return False, "Tool not found"

    def predict_cv_tool(self, tool_name, image, data):
        if tool_name == "FindContourTool":
            from ai_src.CVTool import FindContourTool
            return True, FindContourTool.predict_image(image, **data)
        elif tool_name == "AlignTool":
            from ai_src.CVTool import AlignTool
            image, _ = AlignTool.predict_image(image, **data)
            if image is None:
                return False, None
            base64_image = image_to_base64(image)
            return True, {"image": base64_image}
        else:
            return False, None

    def draw_result(self, image, data):
        return draw_result_image(image, data)

    def filter_output(self, image, input_filter, data):
        return filter_output(image, input_filter, data)

    def update_tool_name(self, tool_name, new_tool_name):
        status, message = self.tool_db.update_tool_name(tool_name, new_tool_name)
        if status and tool_name in self.all_tools:
            self.all_tools[new_tool_name] = self.all_tools[tool_name]
            del self.all_tools[tool_name]
        return status, message

    def get_classes_from_tool(self, tool_name):
        tool = self.get_tool_by_name(tool_name)
        if tool is None:
            return None
        config_path = os.path.join(tool["tool_path"], "train_config.json")
        if not os.path.exists(config_path):
            return None
        with open(config_path, "r") as f:
            config = json.load(f)
        return config["dataset"]["class_names"]

    def annotate(self, tool_name, image, data=None):
        status, message = self.open_tool(tool_name)
        if not status:
            return False, message
        output_tool = self.running_tools[tool_name].predict_image(image)
        output_tool = ast.literal_eval(output_tool)
        return True, output_tool

    def download_tool(self, tool_name):
        tool = self.get_tool_by_name(tool_name)
        if tool is None:
            return None
        tool_path = tool["tool_path"]
        onnx_path = os.path.join(tool_path, "model.onnx")
        if os.path.exists(onnx_path):
            return onnx_path
        file_temp = os.path.join(settings.TEMP_DIR, f"{tool_name}")
        if os.path.exists(file_temp + ".zip"):
            os.remove(file_temp + ".zip")
        shutil.make_archive(file_temp, "zip", tool_path)
        return file_temp + ".zip"

    def upload_tool(self, project_name, tool_name, file_save_path):
        file_name = os.path.basename(file_save_path)
        file_name = file_name.split(".")[0]
        new_tool_name = f"{file_name}_{uuid.uuid4().hex[:6]}"
        tool_path = os.path.join(self.tool_dir, new_tool_name)
        os.makedirs(tool_path, exist_ok=True)
        shutil.unpack_archive(file_save_path, tool_path)
        if os.path.exists(file_save_path):
            os.remove(file_save_path)
        model_path = os.path.join(tool_path, "model.onnx")
        if not os.path.exists(model_path):
            return False, "model.onnx not found"
        train_config_path = os.path.join(tool_path, "train_config.json")
        if not os.path.exists(train_config_path):
            return False, "train_config.json not found"
        with open(train_config_path, "r") as f:
            config = json.load(f)
        training_type = config["training"]["training_type"]
        training_name = config["training"]["training_name"]
        created_training = str(uuid.uuid4().hex[:6])
        status, message = self.tool_db.insert_tool(
            project_name,
            training_name,
            created_training,
            tool_name,
            training_type,
            tool_path,
            pass_ignore=True,
            show_error=False,
        )
        if status:
            return True, "Tool uploaded"
        else:
            shutil.rmtree(tool_path, ignore_errors=True)
            return False, message


tool_manager = ToolManager()
