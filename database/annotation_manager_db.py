from .sqldb import session
from .sqldb_models import Annotation
from typing import Optional, Dict, List, Any
from datetime import datetime
from database.sqldb import ScopedSession
from contextlib import contextmanager


class AnnotationManagerDB:
    @contextmanager
    def get_session(self):
        session = ScopedSession()
        try:
            yield session
        finally:
            session.close()

    def insert_annotation(self, data: Dict[str, Any]) -> bool:
        with self.get_session() as session:
            try:
                annotation = Annotation(**data)
                session.add(annotation)
                session.commit()
                return True
            except Exception as e:
                print(f"Error inserting annotation: {e}")
                session.rollback()
                return False

    def get_annotation(
        self, dataset_id: str, annotation_id: str
    ) -> Optional[Annotation]:
        with self.get_session() as session:
            annotation = (
                session.query(Annotation)
                .filter(
                    Annotation.dataset_id == dataset_id,
                    Annotation.annotation_id == annotation_id,
                )
                .first()
            )
            return annotation

    def get_dataset_annotations(self, dataset_id: str) -> List[Annotation]:
        with self.get_session() as session:
            annotations = (
                session.query(Annotation)
                .filter(Annotation.dataset_id == dataset_id)
                .all()
            )
            return annotations

    def remove_annotation(
        self, dataset_id: str, annotation_id: str
    ) -> tuple[bool, str]:
        with self.get_session() as session:
            annotation = (
                session.query(Annotation)
                .filter(
                    Annotation.dataset_id == dataset_id,
                    Annotation.annotation_id == annotation_id,
                )
                .first()
            )
            if not annotation:
                return False, "Annotation not found"
            session.delete(annotation)
            session.commit()
            return True, "Annotation removed successfully"

    def clear_annotations_data(
        self, dataset_id: str, annotation_ids: List[str]
    ) -> tuple[bool, str]:
        with self.get_session() as session:
            for annotation_id in annotation_ids:
                annotation = (
                    session.query(Annotation)
                    .filter(
                        Annotation.dataset_id == dataset_id,
                        Annotation.annotation_id == annotation_id,
                    )
                    .first()
                )
                annotation.annotation_data = None
            session.commit()
            return True, "Annotations removed successfully"

    def remove_annotations_by_ids(
        self, dataset_id: str, annotation_ids: List[str]
    ) -> tuple[bool, str]:
        with self.get_session() as session:
            for annotation_id in annotation_ids:
                annotation = (
                    session.query(Annotation)
                    .filter(
                        Annotation.dataset_id == dataset_id,
                        Annotation.annotation_id == annotation_id,
                    )
                    .first()
                )
                session.delete(annotation)
            session.commit()
            return True, "Annotations removed successfully"

    def remove_annotations_by_dataset(self, dataset_id: str) -> tuple[bool, str]:
        with self.get_session() as session:
            annotations = (
                session.query(Annotation)
                .filter(Annotation.dataset_id == dataset_id)
                .all()
            )
            for annotation in annotations:
                session.delete(annotation)
            session.commit()
            return True, "Annotations removed successfully"

    def update_annotation(
        self, dataset_id: str, annotation_id: str, data: Dict[str, Any]
    ) -> tuple[bool, str]:
        with self.get_session() as session:
            annotation = (
                session.query(Annotation)
                .filter(
                    Annotation.dataset_id == dataset_id,
                    Annotation.annotation_id == annotation_id,
                )
                .first()
            )
            if not annotation:
                return False, "Annotation not found"
            annotation.annotation_data = data
            annotation.last_updated_at = datetime.now()
            session.commit()
            return True, "Annotation updated successfully"


annotation_manager_db = AnnotationManagerDB()
