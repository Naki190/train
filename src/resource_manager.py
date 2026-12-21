import psutil
from src import GPUtil
import time
import threading


class ResourceManager:
    def __init__(
        self,
    ):
        self.ram_usage = 0
        self.ram_total = 0
        self.disk_usage = 0
        self.disk_total = 0
        self.gpu_usage = 0
        self.gpu_total = 0
        self.cpu_usage = 0
        self.cpu_total = 0
        self.lock = threading.Lock()

    def run(self):
        while True:
            ram_info = psutil.virtual_memory()
            ram_usage = ram_info.used / (1024**3)
            ram_total = ram_info.total / (1024**3)
            disk_info = psutil.disk_usage("/")
            disk_usage = disk_info.used / (1024**3)
            disk_total = disk_info.total / (1024**3)
            gpus = GPUtil.getGPUs()
            gpu_usage = 0
            gpu_total = 0
            if gpus:
                gpu_usage = sum([gpu.memoryUsed for gpu in gpus]) / 1024
                gpu_total = sum([gpu.memoryTotal for gpu in gpus]) / 1024
            total_core = psutil.cpu_count(logical=False)
            cpu_usage = psutil.cpu_percent(interval=1)
            cpu_total = total_core

            with self.lock:
                self.ram_usage = ram_usage
                self.ram_total = ram_total
                self.disk_usage = disk_usage
                self.disk_total = disk_total
                self.gpu_usage = gpu_usage
                self.gpu_total = gpu_total
                self.cpu_usage = cpu_usage
                self.cpu_total = cpu_total

            time.sleep(1)

    def get(self):
        with self.lock:
            return {
                "ram_usage": round(self.ram_usage, 2),
                "ram_total": round(self.ram_total, 2),
                "disk_usage": round(self.disk_usage, 2),
                "disk_total": round(self.disk_total, 2),
                "gpu_usage": round(self.gpu_usage, 2),
                "gpu_total": round(self.gpu_total, 2),
                "cpu_usage": round(self.cpu_usage, 2),
                "cpu_total": self.cpu_total,
            }
