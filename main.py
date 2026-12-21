import os
import sys

def _register_frozen_dll_dirs():
    if not getattr(sys, "frozen", False):
        return
    base = getattr(sys, "_MEIPASS", os.path.dirname(sys.executable))
    dll_dirs = [
        base,
        os.path.join(base, "torch", "lib"),
        os.path.join(base, "torchvision"),
        os.path.join(base, "onnxruntime", "capi"),
    ]
    path_entries = []
    for d in dll_dirs:
        if os.path.isdir(d):
            path_entries.append(d)
            if hasattr(os, "add_dll_directory"):
                try:
                    os.add_dll_directory(d)
                except OSError:
                    pass
    if path_entries:
        os.environ["PATH"] = os.pathsep.join(path_entries) + os.pathsep + os.environ.get("PATH", "")

_register_frozen_dll_dirs()

import time
import warnings
import logging
import traceback
import threading
import requests
import webview
import sys
from multiprocessing import set_start_method
import multiprocessing


def handle_exception(exc_type, exc_value, exc_traceback):
    if issubclass(exc_type, KeyboardInterrupt):
        sys.__excepthook__(exc_type, exc_value, exc_traceback)
        return
    if "main thread is not in main loop" in str(exc_value):
        return
    logging.error("Uncaught exception", exc_info=(exc_type, exc_value, exc_traceback))


def main():
    from app import start_server
    from core.app_config import settings
    warnings.filterwarnings("ignore")
    set_start_method("spawn")
    multiprocessing.freeze_support()

    sys.excepthook = handle_exception

    print(f"Running on {settings.HOST}:{settings.PORT}")

    server_thread = threading.Thread(target=start_server, daemon=True)
    server_thread.start()

    for i in range(100):
        try:
            response = requests.get(
                f"http://localhost:{settings.PORT}/ping", timeout=1
            )
            if response.status_code == 200:
                break
        except Exception as e:
            print(f"Server not ready yet, retrying... ({i+1}/100)")
            time.sleep(0.5)

    response = requests.get(f"http://localhost:{settings.PORT}/ping", timeout=2)
    if response.status_code == 200:
        webview.create_window("IMS AI TOOL", f"http://localhost:{settings.PORT}", maximized=True)
        webview.settings = {
            "ALLOW_DOWNLOADS": True,
            "ALLOW_FILE_URLS": True,
            "OPEN_EXTERNAL_LINKS_IN_BROWSER": True,
            "OPEN_DEVTOOLS_IN_DEBUG": True,
        }
        webview.start(debug=False)


if __name__ == "__main__":
    multiprocessing.freeze_support()
    main()
