from .sqldb_models import Task
from database.sqldb import ScopedSession
from contextlib import contextmanager


class TaskManagerDB:
    @contextmanager
    def get_session(self):
        """Create a new session for each process"""
        session = ScopedSession()
        try:
            yield session
        finally:
            session.close()

    def get_task(self, task_id):
        with self.get_session() as session:
            return session.query(Task).filter(Task.task_id == task_id).first()

    def get_tasks(self):
        with self.get_session() as session:
            return session.query(Task).all()

    def insert_task(
        self,
        task_id,
        task_type,
        from_dataset,
        to_dataset,
        task_status="Processing",
        task_progress=0,
        task_message="",
    ):
        with self.get_session() as session:
            try:
                task = Task(
                    task_id=task_id,
                    task_type=task_type,
                    from_dataset=from_dataset,
                    to_dataset=to_dataset,
                    task_status=task_status,
                    task_progress=task_progress,
                    task_message=task_message,
                )
                session.add(task)
                session.commit()
                return True, "Success"
            except Exception as e:
                session.rollback()
                return False, str(e)

    def update_process_id(self, task_id, process_id):
        with self.get_session() as session:
            session.query(Task).filter(Task.task_id == task_id).update(
                {"process_id": process_id}
            )
            session.commit()

    def update_task(
        self, task_id, task_progress=None, task_status=None, task_message=None
    ):
        with self.get_session() as session:
            try:
                task = session.query(Task).filter(Task.task_id == task_id).first()
                if task:
                    if task_progress is not None:
                        task.task_progress = task_progress
                    if task_status is not None:
                        task.task_status = task_status
                    if task_message is not None:
                        task.task_message = task_message
                    session.commit()
                    return True, "Success"
                return False, "Task not found"
            except Exception as e:
                session.rollback()
                return False, str(e)

    def remove_task(self, task_id):
        with self.get_session() as session:
            try:
                task = session.query(Task).filter(Task.task_id == task_id).first()
                if task:
                    session.delete(task)
                    session.commit()
                    return True, "Success"
                return False, "Task not found"
            except Exception as e:
                session.rollback()
                return False, str(e)
