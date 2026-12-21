from .sqldb_models import Tool
from .sqldb import session


class ToolDB:
    def __init__(self):
        self.ignore_tool_names = ["ReaderTool", "QRTool"]
        self.session = session

    def update_tool_name(self, tool_name, new_tool_name):
        try:
            tool = self.session.query(Tool).filter(Tool.tool_name == tool_name).first()
            if not tool:
                return False, "Tool not found"
            tool.tool_name = new_tool_name
            self.session.commit()
            return True, "Success"
        except Exception as e:
            self.session.rollback()
            print(f"Error updating tool name: {e}")
            return False, f"Error updating tool name: {e}"

    def insert_tool(
        self,
        project_name,
        training_name,
        created_training,
        tool_name,
        tool_type,
        tool_path,
        pass_ignore=False,
        show_error=True,
    ):
        if tool_name in self.ignore_tool_names and not pass_ignore:
            return False, "Cannot insert this tool name"
        if self.get_tool(tool_name):
            return False, "Tool name already exists"

        try:
            tool = Tool(
                tool_name=tool_name,
                project_name=project_name,
                tool_type=tool_type,
                tool_path=tool_path,
                training_name=training_name,
                created_training=training_name,
            )
            self.session.add(tool)
            self.session.commit()
            return True, "Success"
        except Exception as e:
            self.session.rollback()
            if show_error:
                print(f"Error inserting tool: {e}")
            return False, f"Error inserting tool: {e}"

    def get_tool(self, tool_name):
        tool = self.session.query(Tool).filter(Tool.tool_name == tool_name).first()
        return tool

    def get_all_tools(self):
        return self.session.query(Tool).all()

    def get_tools_by_project(self, project_name):
        tools = self.session.query(Tool).filter(Tool.project_name == project_name).all()
        return tools

    def delete_tool(self, tool_name):
        if tool_name in self.ignore_tool_names:
            return False, "Cannot delete this tool"
        tool = self.session.query(Tool).filter(Tool.tool_name == tool_name).first()
        if not tool:
            return False, "Tool not found"
        self.session.delete(tool)
        self.session.commit()
        return True, "Success"

    def delete_tools_by_project(self, project_name):
        tools = self.session.query(Tool).filter(Tool.project_name == project_name).all()
        for tool in tools:
            self.session.delete(tool)
        self.session.commit()
        return True, "Success"


tool_db = ToolDB()
