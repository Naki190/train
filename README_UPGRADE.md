# IMS AI Tool — Bản Nâng Cấp (5 Hạng Mục)

## 1. Tối ưu dung lượng (giảm ~65–80% dung lượng sau khi train nhiều tool)
- **Loại bỏ nhân bản model**: Xóa `last.pth` sau khi export ONNX, nén `best.pth` sang FP16 (giảm 50%, có thể xóa hẳn bằng biến môi trường `DELETE_PTH_AFTER_EXPORT=1`), bỏ tạo trùng `output_training.zip` (bật lại bằng `KEEP_TRAINING_ZIP=1`), và dùng hardlink khi `register_tool` sang `data/tool/<tool>/model.onnx` (tốn 0 byte thêm).
- **Dọn rác tự động**: Xóa thư mục `heatmap/` sau khi đã nén `heatmap.zip`; tự tỉa `val_wrong_images/epoch_*` chỉ giữ 2 epoch gần nhất; tự xóa file `.zip` tạm trong `data/temp/` sau khi tải xuống / upload; dùng hardlink khi merge dataset và `shutil.move` khi giải nén import zip.

## 2. Tính năng Exclusion Mask kiểu Cognex VPDL
- Lưu mask nhị phân siêu gọn (~5–15 KB/PNG) tại `data/dataset_images/<dataset_id>/_masks/` (không cần migrate DB).
- **Chặn tô tràn khi gán nhãn**: Cọ tô lỗi (`RedTool` / `segtool.tsx`) và vẽ polygon (`SegTool` / `poligon.tsx`) tự động chặn, không cho tô tràn sang vùng đã mask.
- **Training & Runtime bỏ qua vùng mask**: `CustomDataset`, `CustomModel` (masked BCE/Dice loss → gradient = 0 trong vùng mask) và `RedToolPredictor` / `SegToolPredictor` (tự nhúng `exclusion_mask.png` vào tool và xóa sạch pixel/detection trong vùng mask lúc inference).
- **Apply All / Apply Mask To Tool**: Phủ đồng nhất 1 mask duy nhất cho toàn bộ dataset (hàng nghìn ảnh, 0 sai lệch) chỉ bằng 1 nút bấm.

## 3. Thanh công cụ Mask & Vẽ nâng cao
- **Thanh công cụ trên cùng (`MaskToolbar.tsx`)**: Line, Brush, Magic Wand, Eraser, Width (5–120), Rect, Ellipse, Invert, Clear, Import/Export PNG, Undo, Apply, Apply All, Close.
- **Menu chuột phải**: `Edit Mask (Ctrl+M)`, `Apply Mask To Tool (Ctrl+Shift+M)`, `Show Mask Overlay (Alt+M)`, `Clear Mask`.
- **Giữ `Shift`**: Click để chấm điểm hoặc nối đường thẳng (cả lúc tô Mask và tô lỗi Defect).
- **Magic Wand phủ dần + chặn khung**: Giữ chuột kéo ra xa điểm click để tăng độ phủ (tolerance) dần dần; mọi nét đã tô sẵn bằng Brush đóng vai trò **tường chắn tuyệt đối** — tô 1 khung kín rồi dùng Magic Wand bên ngoài sẽ dừng ngay tại khung, không tràn vào trong.

## 4. Bỏ hoàn toàn bước đăng nhập
- Xóa nút Logout (`app/templates/base.html`) và handler chuyển về `/login` (`app/static/custom_js/base.js`). App vào thẳng giao diện làm việc.

## 5. Đóng gói Portable Windows (`ims_ai.exe`) giống thư mục `AI train`
Mở PowerShell tại môi trường Python/Conda (ví dụ `conda activate ims`) có cài PyInstaller + Node.js, rồi chạy **1 lệnh duy nhất**:

```powershell
.\apply_and_build.ps1 -TargetRepoDir "D:\path\to\ims_ai-main"
```

- Script tự backup các file gốc trước khi ghi đè, build lại React frontend `app/LabelTool/dist`, chạy PyInstaller (`main.spec`) tự nhận diện đường dẫn `onnxruntime` & CUDA DLL, loại bỏ `node_modules`, và xuất thư mục portable hoàn chỉnh tại `dist\app\` (`ims_ai.exe`, `_internal\`, `app\`, `weights\`, `data\`, `.env`).
- Nếu chỉ muốn vá source code (chưa build `.exe`), thêm cờ `-PatchOnly`.
