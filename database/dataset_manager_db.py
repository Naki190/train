from typing import Dict, Any, List
from .sqldb_models import Dataset, Label
from .sqldb import session


class DatasetManagerDB:
    def __init__(self):
        self.session = session

    def insert_dataset(self, data: Dict[str, Any]) -> bool:
        try:
            dataset = Dataset(**data)
            self.session.add(dataset)
            self.session.commit()
            return True, ""
        except Exception as e:
            self.session.rollback()
            print(f"Error inserting dataset: {e}")
            return False, f"Error inserting dataset: {e}"

    def get_dataset(self, dataset_id: str):
        dataset = (
            self.session.query(Dataset).filter(Dataset.dataset_id == dataset_id).first()
        )
        return dataset

    def get_dataset_by_name(self, dataset_name: str):
        dataset = (
            self.session.query(Dataset)
            .filter(Dataset.dataset_name == dataset_name)
            .first()
        )
        return dataset

    def get_datasets(self):
        datasets = self.session.query(Dataset).order_by(Dataset.created_at.desc()).all()
        return datasets

    def get_all_datasets_by_project(self, project_name: str):
        datasets = (
            self.session.query(Dataset)
            .filter(Dataset.project_name == project_name)
            .all()
        )
        return datasets

    def get_all_datasets_by_project_and_type(
        self, project_name: str, dataset_type: str
    ):
        datasets = (
            self.session.query(Dataset)
            .filter(Dataset.project_name == project_name)
            .filter(Dataset.dataset_type == dataset_type)
            .all()
        )
        return datasets

    def remove_dataset(self, dataset_id: str):
        try:
            dataset = (
                self.session.query(Dataset).filter(Dataset.dataset_id == dataset_id).first()
            )
            if not dataset:
                return False, "Dataset not found"
            self.session.delete(dataset)
            self.session.commit()
            return True, ""
        except Exception as e:
            self.session.rollback()
            return False, f"Database error during deletion: {e}"

    def remove_dataset_by_name(self, dataset_name: str):
        try:
            dataset = (
                self.session.query(Dataset)
                .filter(Dataset.dataset_name == dataset_name)
                .first()
            )
            if not dataset:
                return False, "Dataset not found"
            self.session.delete(dataset)
            self.session.commit()
            return True, ""
        except Exception as e:
            self.session.rollback()
            return False, f"Database error during deletion: {e}"


dataset_manager_db = DatasetManagerDB()
