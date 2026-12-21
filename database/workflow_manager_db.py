from .sqldb_models import Workflow
from .sqldb import session
import traceback

class WorkflowManagerDB:
    def __init__(self):
        self.session = session

    def insert_workflow(self, workflow_name, project_name, workflow_path):
        try:
            workflow = self.get_workflow(workflow_name)
            if workflow:
                if workflow.workflow_path == workflow_path:
                    return True, "Workflow saved successfully"
                else:
                    return False, "Workflow already exists"
            workflow = Workflow(
                workflow_name=workflow_name,
                project_name=project_name,
                workflow_path=workflow_path,
            )
            self.session.add(workflow)
            self.session.commit()
            return True, "Workflow saved successfully"
        except Exception as e:
            traceback.print_exc()
            return False, str(e)

    def get_all_workflows(self):
        return self.session.query(Workflow).all()

    def get_all_workflows_by_project_name(self, project_name):
        return (
            self.session.query(Workflow)
            .filter(Workflow.project_name == project_name)
            .all()
        )

    def delete_workflow(self, workflow_name):
        try:
            workflow = self.get_workflow(workflow_name)
            self.session.delete(workflow)
            self.session.commit()
            return True, "Workflow deleted successfully"
        except Exception as e:
            traceback.print_exc()
            return False, str(e)

    def get_workflow(self, workflow_name):
        return (
            self.session.query(Workflow)
            .filter(Workflow.workflow_name == workflow_name)
            .first()
        )


workflow_manager_db = WorkflowManagerDB()
