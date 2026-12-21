# IMS AI Tool — Final v2 (Bỏ mục 4 — Universal NVIDIA + AMD RX 7600)

Bản này **giữ nguyên 100% thuật toán train/loss/scheduler/predict gốc của repo** (bỏ toàn bộ chỉnh sửa ở mục 4), chỉ áp dụng:
1. **Universal GPU & ONNX (`ai_src/device_utils.py`)**: tự chạy trên cả **NVIDIA CUDA** (RTX 4060...) lẫn **AMD RX 7600** (ROCm Windows/Linux hoặc DirectML) và CPU cho cả Red / Green / Seg Tool.
2. **Xuất Tool gọn 1 file `<tool_name>.onnx`**: bỏ copy `exclusion_mask.png` thừa (Red & Seg), bấm Download tải thẳng `<tool_name>.onnx` thay vì `.zip`.
3. **Sửa lỗi vận hành bắt buộc**:
   - Green Tool: sửa lỗi báo dừng 1% / Accuracy 0 / Done ❌ khi bấm Train.
   - Seg Tool: sửa lỗi crash `AttributeError: 'SegToolTrain' object has no attribute 'class_names'` và thêm công cụ **tô tự do Brush / Erase** trên `LabelTool`.

Giải nén đè vào `ims_ai-main`, chạy `npm run build` trong `LabelTool` (nếu cần cập nhật cọ Brush cho Seg Tool), rồi build lại PyInstaller.
