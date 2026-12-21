# IMS AI Tool — Final Consolidated Source Patch

Giải nén đè toàn bộ thư mục này vào gốc source `ims_ai-main` để có bản source chuẩn đã gộp đầy đủ các bản sửa lỗi (v1 → v7).

## Danh sách hạng mục đã xử lý
1. **Label Dataset UI (`app/LabelTool/`)**:
   - Thanh công cụ hiển thị ngay khi chọn Label Tool hoặc Edit Mask.
   - Gộp nét vẽ Red Tool thành 1 annotation/nét thay vì tạo 1 annotation/pixel.
2. **AI Training & Config (`ai_src/`, `core/`, `src/`, `app/static/custom_js/ai_training.js`)**:
   - Khắc phục lỗi Matplotlib `seaborn`, Windows `multiprocessing spawn` pickling ORM, và hiển thị JSON Config Training.
   - Tự động tải/cache trọng số ImageNet chuẩn khi thiếu file pretrained cục bộ cho RedTool, SegTool, GreenTool, BlueTool2 (`ai_src/GreenTool/models/models.py`, `ai_src/SegTool/segmentation_models/decoders/unet/model.py`, `ai_src/BlueTool2/train.py`).
3. **ONNX Export & Nhúng cứng Exclusion Mask (`ai_src/*/export_onnx.py`, `ai_src/RedTool/custom_model.py`, `ai_src/mask_utils.py`, `src/tool_manager.py`)**:
   - Sửa lỗi `SymbolicValueError` (`adaptive_avg_pool2d` -> `F.interpolate`) trong RedTool.
   - Ép legacy exporter (`dynamo=False`) + FP32 upcast, tự export ONNX khi bấm Create Tool nếu thiếu.
   - **Nhúng cứng `exclusion_mask` trực tiếp vào đồ thị `model.onnx`** (RedTool, SegTool, GreenTool) để chạy độc lập trên app bên ngoài chỉ với 1 file `.onnx`.
4. **Build Portable GPU Windows (`main.py`, `main.spec`, `build_portable.ps1`)**:
   - Đóng gói đầy đủ `torchvision` `_C.pyd` (`torchvision::nms`).
   - Tự kiểm tra trạng thái CUDA GPU trước khi build và chỉ chép NVIDIA DLL sang `onnxruntime/capi` (tránh xung đột `WinError 127` với `torch/lib`).

## Hướng dẫn cài môi trường & Build bản Portable chuẩn (GPU NVIDIA)
```powershell
# 1. Cài PyTorch bản CUDA 12.4 + NumPy 1.26.4 (tương thích scipy/matplotlib/albumentations)
pip install --force-reinstall torch torchvision --index-url https://download.pytorch.org/whl/cu124
pip install "numpy==1.26.4"

# 2. Xóa file thừa (nếu từng giải nén bản vá v3 cũ)
if (Test-Path "ai_src\GreenTool\models.py") { Remove-Item "ai_src\GreenTool\models.py" -Force }

# 3. Build đầy đủ (bao gồm React frontend LabelTool)
powershell -ExecutionPolicy Bypass -File .\build_portable.ps1

# (Hoặc bỏ qua build frontend nếu app/LabelTool/dist đã build sẵn)
powershell -ExecutionPolicy Bypass -File .\build_portable.ps1 -SkipFrontendBuild
```
