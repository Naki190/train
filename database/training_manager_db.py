from .sqldb_models import Training
from database.sqldb import ScopedSession
from contextlib import contextmanager


class TrainingManagerDB:
    @contextmanager
    def get_session(self):
        session = ScopedSession()
        try:
            yield session
        finally:
            session.close()

    def insert_training(
        self,
        training_name,
        project_name,
        training_description,
        dataset_name,
        test_dataset_name,
        training_type,
        model_name,
        training_path,
        num_classes=0,
        training_progress=0,
        training_status=True,
        training_finished=False,
        chart_data_path="",
        data_report_path="",
        sample_training_path="",
        metric_path="",
        testing_report_path="",
        heatmap_output_path="",
        output_training_path="",
        wrong_val_image_dir="",
        wrong_test_image_dir="",
        best_accuracy=0,
        recheck_finish=False,
        process_id=0,
        is_start=False,
    ):
        with self.get_session() as session:
            try:
                training = Training(
                    training_name=training_name,
                    project_name=project_name,
                    training_description=training_description,
                    dataset_name=dataset_name,
                    test_dataset_name=test_dataset_name,
                    training_type=training_type,
                    model_name=model_name,
                    training_path=training_path,
                    num_classes=num_classes,
                    training_progress=training_progress,
                    training_status=training_status,
                    training_finished=training_finished,
                    chart_data_path=chart_data_path,
                    data_report_path=data_report_path,
                    sample_training_path=sample_training_path,
                    metric_path=metric_path,
                    testing_report_path=testing_report_path,
                    heatmap_output_path=heatmap_output_path,
                    output_training_path=output_training_path,
                    wrong_val_image_dir=wrong_val_image_dir,
                    wrong_test_image_dir=wrong_test_image_dir,
                    best_accuracy=best_accuracy,
                    recheck_finish=recheck_finish,
                    process_id=process_id,
                    is_start=is_start,
                )
                session.add(training)
                session.commit()
                return True, "Success"
            except Exception as e:
                session.rollback()
                print(f"Error inserting training: {e}")
                return False, "Training name already exists"

    def update_num_classes(self, training_name, num_classes):
        with self.get_session() as session:
            try:
                session.query(Training).filter(
                    Training.training_name == training_name
                ).update({"num_classes": num_classes})
                session.commit()
                return True, "Success"
            except Exception as e:
                session.rollback()
                print(f"Error updating num classes: {e}")
                return False, f"Error updating num classes: {e}"

    def get_training(self, training_name):
        with self.get_session() as session:
            try:
                return (
                    session.query(Training)
                    .filter(Training.training_name == training_name)
                    .first()
                )
            except Exception as e:
                print(f"Error getting training: {str(e)}")
                return None

    def get_trainings_by_model_and_type(self, model_name, training_type):
        with self.get_session() as session:
            try:
                return (
                    session.query(Training)
                    .filter(
                        Training.model_name == model_name,
                        Training.training_type == training_type,
                    )
                    .all()
                )
            except Exception as e:
                print(f"Error getting trainings by model and type: {str(e)}")
                return []

    def update_training(
        self,
        training_name,
        training_progress,
        training_status,
        training_finished,
        chart_data_path,
        data_report_path,
        sample_training_path,
        metric_path,
        testing_report_path,
        heatmap_output_path,
        output_training_path,
        wrong_val_image_dir,
        wrong_test_image_dir,
        best_accuracy,
    ):
        with self.get_session() as session:
            try:
                session.query(Training).filter(
                    Training.training_name == training_name
                ).update(
                    {
                        "training_progress": training_progress,
                        "training_status": training_status,
                        "training_finished": training_finished,
                        "chart_data_path": chart_data_path,
                        "data_report_path": data_report_path,
                        "sample_training_path": sample_training_path,
                        "metric_path": metric_path,
                        "testing_report_path": testing_report_path,
                        "heatmap_output_path": heatmap_output_path,
                        "output_training_path": output_training_path,
                        "best_accuracy": best_accuracy,
                        "wrong_val_image_dir": wrong_val_image_dir,
                        "wrong_test_image_dir": wrong_test_image_dir,
                    }
                )
                session.commit()
                return True, "Success"
            except Exception as e:
                session.rollback()
                print(f"Error updating training: {e}")
                return False, f"Error updating training: {e}"

    def update_training_path(self, training_name, training_path):
        with self.get_session() as session:
            try:
                session.query(Training).filter(
                    Training.training_name == training_name
                ).update({"training_path": training_path})
                session.commit()
                return True, "Success"
            except Exception as e:
                session.rollback()
                print(f"Error updating training path: {e}")
                return False, f"Error updating training path: {e}"

    def update_process_id(self, training_name, process_id):
        with self.get_session() as session:
            try:
                session.query(Training).filter(
                    Training.training_name == training_name
                ).update({"process_id": process_id, "is_start": True})
                session.commit()
                return True, "Success"
            except Exception as e:
                session.rollback()
                print(f"Error updating process id: {e}")
                return False, f"Error updating process id: {e}"

    def delete_training(self, training_name):
        with self.get_session() as session:
            try:
                session.query(Training).filter(
                    Training.training_name == training_name
                ).delete()
                session.commit()
                return True, "Success"
            except Exception as e:
                session.rollback()
                print(f"Error deleting training: {e}")
                return False, f"Error deleting training: {e}"

    def get_all_trainings(self):
        with self.get_session() as session:
            try:
                return session.query(Training).all()
            except Exception as e:
                print(f"Error getting all trainings: {e}")
                return []

    def get_top_5_trainings(self):
        with self.get_session() as session:
            try:
                return (
                    session.query(Training)
                    .order_by(Training.created_at.desc())
                    .limit(5)
                    .all()
                )
            except Exception as e:
                print(f"Error getting top 5 trainings: {e}")
                return []

    def get_trainings_by_project(self, project_name):
        with self.get_session() as session:
            try:
                return (
                    session.query(Training)
                    .filter(Training.project_name == project_name)
                    .all()
                )
            except Exception as e:
                print(f"Error getting trainings by project: {e}")
                return []

    def update_stop_training(self, training_name):
        with self.get_session() as session:
            try:
                session.query(Training).filter(
                    Training.training_name == training_name
                ).update({"training_status": False})
                session.commit()
                return True, "Success"
            except Exception as e:
                session.rollback()
                print(f"Error updating stop training: {e}")
                return False, f"Error updating stop training: {e}"

    def update_finish_training(self, training_name):
        with self.get_session() as session:
            try:
                session.query(Training).filter(
                    Training.training_name == training_name
                ).update({"training_finished": True})
                session.commit()
                return True, "Success"
            except Exception as e:
                session.rollback()
                print(f"Error updating finish training: {e}")
                return False, f"Error updating finish training: {e}"

    def update_recheck_finish_training(self, training_name, recheck_finish=True):
        with self.get_session() as session:
            try:
                session.query(Training).filter(
                    Training.training_name == training_name
                ).update({"recheck_finish": recheck_finish, "training_status": False})
                session.commit()
                return True, "Success"
            except Exception as e:
                session.rollback()
                print(f"Error updating recheck finish: {e}")
                return False, f"Error updating recheck finish: {e}"


training_manager_db = TrainingManagerDB()
