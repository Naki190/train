# IMS AI Tool — Final v2 (Universal: NVIDIA CUDA + AMD RX 7600 ROCm/DirectML)

Một bản vá hợp nhất duy nhất chạy tối ưu trên **cả card NVIDIA (RTX 4060...)** lẫn **AMD Radeon (RX 7600 `gfx1102`...)** và CPU.

## Tất cả cải tiến trong bản Final v2
1. **Universal GPU & ONNX Engine (`ai_src/device_utils.py`)**:
   - Tự nhận diện **NVIDIA CUDA** (bật BF16 + `cudnn.benchmark=True` trên RTX 30/40/50xx), **AMD ROCm Windows/Linux** (bật FP16 + `GradScaler`, tự tắt `cudnn.benchmark` để tránh MIOpen khựng epoch 1; đặt `AMD_DISABLE_AMP=1` nếu muốn ép FP32), **`torch-directml`**, hoặc **CPU**.
   - ONNX Runtime cho cả **Red / Green / Seg Tool** tự chọn provider tốt nhất theo thứ tự: `ROCM` → `MIGraphX` → `DirectML` → `CUDA` → `CPU`.
2. **Xuất Tool gọn nhẹ (chỉ 1 file `<tool_name>.onnx`)**:
   - Bỏ copy file thừa `exclusion_mask.png` ở Red Tool và Seg Tool (mask đã nhúng thẳng trong `model.onnx`).
   - Bấm **Download** trong Tool Manager tải thẳng 1 file `<tool_name>.onnx`, không nén `.zip` kèm `train_config.json`.
3. **Sửa triệt để Red Tool & Green Tool**:
   - Fix lỗi Green Tool báo dừng 1% / Accuracy 0 / Done ❌ (`training_status=True`, ép kiểu `bool`/`float`, bỏ `stop_training` khỏi decode, luôn export ONNX khi không có tập test).
   - Load đúng `best.pth` trước khi test & export ONNX; `scheduler.step()` theo epoch; AMP chuẩn; sửa đảo `pred`/`label`; fix `roc_auc_score` đa lớp; đồng bộ `image_size`; fix `resolve_exclusion_mask_path` cho Green dataset; hỗ trợ `small-2` (EfficientNet-B0).
4. **Nâng cấp toàn diện Seg Tool (Backend + Frontend Tô tự do)**:
   - Backend: fix lỗi thiếu `class_names` khi khởi tạo `SegToolTrain`, fix double-softmax (`activation=None` + softmax ở cuối ONNX sau exclusion bias), bỏ `GaussianBlur` & dùng `INTER_NEAREST` tránh nhầm class ở viền, load đúng `best.pth`.
   - Frontend (`LabelTool/`): thêm chế độ **Polygon / Brush / Erase**, chỉnh cỡ cọ (`Alt + Cuộn chuột`), giữ `Shift` vẽ/tẩy đường thẳng, tự cắt theo Exclusion Mask và tự gộp vùng cùng nhãn.

## Hướng dẫn áp dụng
1. Giải nén đè toàn bộ vào thư mục gốc `ims_ai-main`.
2. Build lại Frontend React (để cập nhật cọ tô tự do cho Seg Tool):
   ```bash
   cd LabelTool
   npm run build
   ```
3. Build lại PyInstaller nếu ông chạy từ bản đóng gói `dist\app`.
4. **Môi trường trên máy AMD RX 7600 (Windows)**:
   - *Cách 1 (nhanh nhất)*: Cài PyTorch ROCm for Windows + `pip install onnxruntime-directml`.
   - *Cách 2 (dễ cài nhất)*: `pip install torch-directml onnxruntime-directml`.
   - **Trên máy NVIDIA (RTX 4060)**: giữ nguyên môi trường PyTorch CUDA + `onnxruntime-gpu` hiện tại, không cần cài thêm gì.
