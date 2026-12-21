# -*- mode: python ; coding: utf-8 -*-
import os
import sys
import glob
from PyInstaller.utils.hooks import (
    collect_submodules,
    collect_data_files,
    collect_dynamic_libs,
    copy_metadata,
)

sys.path.insert(0, os.path.abspath("."))

files = []
extra_binaries = []
for _pkg in ["torchvision", "torch"]:
    try:
        extra_binaries += collect_dynamic_libs(_pkg)
    except Exception:
        pass
# Ensure torchvision native extensions (_C.pyd, image.pyd) live in _internal/torchvision/
try:
    import torchvision as _tv
    _tv_dir = os.path.dirname(_tv.__file__)
    for _pat in ("*.pyd", "*.dll"):
        for _bin in glob.glob(os.path.join(_tv_dir, _pat)):
            extra_binaries.append((_bin, "torchvision"))
except Exception:
    pass
try:
    import onnxruntime
    ort_capi_dir = os.path.join(os.path.dirname(onnxruntime.__file__), "capi")
    if os.path.isdir(ort_capi_dir):
        for dll in glob.glob(os.path.join(ort_capi_dir, "*.dll")):
            files.append((dll, "onnxruntime/capi"))
except Exception:
    pass

# Copy package metadata (.dist-info) so importlib.metadata.version() works in frozen exe
meta_pkgs = [
    "albumentations",
    "timm",
    "huggingface_hub",
    "safetensors",
    "scikit-image",
    "scikit-learn",
    "scipy",
    "tqdm",
    "torch",
    "torchvision",
    "onnx",
    "onnxruntime",
    "onnxruntime-gpu",
    "numpy",
    "matplotlib",
    "seaborn",
    "pandas",
    "Pillow",
    "PyYAML",
    "pycocotools",
    "pretrainedmodels",
    "qudida",
    "lazy_loader",
]
for pkg in meta_pkgs:
    try:
        files += copy_metadata(pkg)
    except Exception:
        pass

# Collect data files (.pyi stubs for skimage lazy_loader, mpl-data, etc.)
for pkg in ["skimage", "albumentations", "timm", "matplotlib"]:
    try:
        files += collect_data_files(pkg)
    except Exception:
        pass

ai_hidden = []
for pkg in [
    "ai_src.RedTool",
    "ai_src.SegTool",
    "ai_src.GreenTool",
    "ai_src.BlueTool2",
    "ai_src.mask_utils",
    "torchvision",
    "albumentations",
    "skimage",
    "pretrainedmodels",
]:
    try:
        mods = collect_submodules(pkg)
        ai_hidden += mods
        print(f"[main.spec] {pkg}: collected {len(mods)} submodules")
    except Exception as e:
        print(f"[main.spec] WARNING failed collect_submodules({pkg}): {e}")
        ai_hidden.append(pkg)

a = Analysis(
    ['main.py'],
    pathex=['.'],
    binaries=extra_binaries,
    datas=files,
    hiddenimports=[
        'torch',
        'torch._C',
        'torchvision',
        'torchvision._C',
        'torchvision.extension',
        'torchvision.ops',
        'passlib.handlers.bcrypt',
        'multiprocessing',
        'multiprocessing.pool',
        'multiprocessing.managers',
        'multiprocessing.shared_memory',
        'multiprocessing.resource_tracker',
        'PIL._tkinter_finder',
        'onnxruntime',
        'onnx',
        'albumentations',
        'timm',
        'scipy',
        'seaborn',
        'skimage',
        'sklearn',
        'sklearn.metrics',
        'sklearn.utils._typedefs',
        'sklearn.neighbors._partition_nodes',
        'pandas',
        'tqdm',
        'matplotlib',
        'matplotlib.backends.backend_agg',
        'yaml',
        'lazy_loader',
        'qudida',
        'ai_src.mask_utils',
    ] + ai_hidden,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    noarchive=False,
    optimize=0,
)

# CRITICAL: Never bundle system GPU driver DLLs (e.g. Cognex's nvcuda.dll from PATH)
blocked_dlls = ("nvcuda.dll", "nvml.dll")
a.binaries = [
    b for b in a.binaries
    if not os.path.basename(b[0]).lower() in blocked_dlls
    and "cognex" not in str(b[1]).lower()
]

pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name='ims_ai',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    console=False,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
    icon=['app\\assets\\images\\ims_logo.png'],
    datas=[],
)
coll = COLLECT(
    exe,
    a.binaries,
    a.datas,
    strip=False,
    upx=False,
    upx_exclude=[],
    name='app',
)
