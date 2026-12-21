from .sqldb_models import Project
from .sqldb import session


class ProjectManagerDB:
    def __init__(self):
        self.session = session

    def get_all_projects(self):
        return self.session.query(Project).all()



    def get_project_by_name(self, project_name):
        return (
            self.session.query(Project)
            .filter(Project.project_name == project_name)
            .first()
        )

    def insert_project(self, project_name, project_image_url, project_description):
        try:
            project = Project(
                project_name=project_name,
                project_image_url=project_image_url,
                project_description=project_description,
            )
            self.session.add(project)
            self.session.commit()
            return True, "Success"
        except Exception as e:
            self.session.rollback()
            print(f"Error inserting project: {e}")
            return False, "Project name already exists"

    def delete_project(self, project_name):
        try:
            self.session.query(Project).filter(
                Project.project_name == project_name
            ).delete()
            self.session.commit()
            return True, "Success"
        except Exception as e:
            self.session.rollback()
            print(f"Error deleting project: {e}")
            return False, f"Error deleting project: {e}"


project_manager_db = ProjectManagerDB()
