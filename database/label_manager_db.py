from typing import Dict, Any, List
from .sqldb_models import Label
from .sqldb import session


class LabelManagerDB:
    def __init__(self):
        self.session = session

    def insert_label(self, data: Dict[str, Any]) -> bool:
        try:
            label = Label(**data)
            self.session.add(label)
            self.session.commit()
            return True, ""
        except Exception as e:
            self.session.rollback()
            print(f"Error inserting label: {e}")
            return False, f"Error inserting label: {e}"

    def get_label(self, label_id: str):
        label = self.session.query(Label).filter(Label.label_id == label_id).first()
        return label

    def get_labels_by_dataset(self, dataset_id: str):
        labels = self.session.query(Label).filter(Label.dataset_id == dataset_id).all()
        return labels

    def remove_label(self, label_id: str):
        label = self.session.query(Label).filter(Label.label_id == label_id).first()
        if not label:
            return False
        self.session.delete(label)
        self.session.commit()
        return True

    def remove_labels_by_dataset(self, dataset_id: str):
        labels = self.session.query(Label).filter(Label.dataset_id == dataset_id).all()
        for label in labels:
            self.session.delete(label)
        self.session.commit()
        return True

    def update_label(self, data: Dict[str, Any]) -> bool:
        label = (
            self.session.query(Label).filter(Label.label_id == data["label_id"]).first()
        )
        if not label:
            self.insert_label(data)
            return True
        label.label_name = data["label_name"]
        label.label_color = data["label_color"]
        self.session.commit()
        return True


label_manager_db = LabelManagerDB()
