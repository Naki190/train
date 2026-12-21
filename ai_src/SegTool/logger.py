import logging
import os
from datetime import datetime

class Logger:
    _logger = None

    @staticmethod
    def initialize(name: str = "TrainingLogger", log_dir: str = "logs", level: int = logging.DEBUG):
        os.makedirs(log_dir, exist_ok=True)
        log_filename = os.path.join(log_dir, "training.log")

        Logger._logger = logging.getLogger(name)
        Logger._logger.setLevel(level)

        if not Logger._logger.handlers:
            file_handler = logging.FileHandler(log_filename)
            file_handler = logging.FileHandler(log_filename)
            file_handler.setLevel(level)

            formatter = logging.Formatter(
                "[%(asctime)s] [%(name)s] [%(levelname)s] - %(message)s"
            )
            file_handler.setFormatter(formatter)

            Logger._logger.addHandler(file_handler)

        root_logger = logging.getLogger()
        for handler in root_logger.handlers[:]:
            root_logger.removeHandler(handler)
        root_logger.setLevel(logging.CRITICAL)

    @staticmethod
    def debug(message: str):
        if Logger._logger:
            Logger._logger.debug(message)

    @staticmethod
    def info(message: str):
        if Logger._logger:
            Logger._logger.info(message)

    @staticmethod
    def warning(message: str):
        if Logger._logger:
            Logger._logger.warning(message)

    @staticmethod
    def error(message: str):
        if Logger._logger:
            Logger._logger.error(message)

    @staticmethod
    def critical(message: str):
        if Logger._logger:
            Logger._logger.critical(message)

    @staticmethod
    def exception(message: str):
        if Logger._logger:
            Logger._logger.exception(message)