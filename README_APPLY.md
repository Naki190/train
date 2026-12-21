# IMS AI Tool — Bản vá 3 lỗi (Label Toolbar, Annotations, AI Training)

## Cách áp dụng
1. Giải nén file `ims_ai_bugfixes.zip` và copy đè toàn bộ các thư mục (`app/`, `ai_src/`, `core/`, `src/`) vào thư mục gốc dự án `ims_ai-main/`.
2. **Build lại giao diện React LabelTool** (bắt buộc để áp dụng sửa lỗi 1 & 2):
   ```powershell
   cd app\LabelTool
   npm run build
   ```
   *(Hoặc chạy lại script `apply_and_build.ps1` nếu bạn đang dùng quy trình build portable.)*
3. Khởi động lại server Python (`python main.py` / `app.py`) và bấm **Ctrl + F5** trên trình duyệt để xóa cache file `ai_training.js`.

## Danh sách file đã sửa (16 file)
- **Lỗi 1 (Thanh công cụ Label & Edit Mask)**:
  - `app/LabelTool/src/components/view/tool_label/MaskToolbar.tsx`
  - `app/LabelTool/src/components/view/tool_label/segtool.tsx`
  - `app/LabelTool/src/components/view/tool_label/poligon.tsx`
- **Lỗi 2 (1 pixel = 1 annotation -> gộp theo từng nét vẽ)**:
  - `app/LabelTool/src/components/store/seg-store.ts`
  - `app/LabelTool/src/components/view/tool_label/segtool.tsx`
  - `app/LabelTool/src/components/view/label_annotation/layout-right.tsx`
- **Lỗi 3 (AI Training không chạy / Config Training trống)**:
  - `ai_src/RedTool/visualize.py`, `ai_src/SegTool/visualize.py`, `ai_src/BlueTool2/visualize.py`
  - `ai_src/RedTool/tools.py`
  - `ai_src/RedTool/train.py`, `ai_src/SegTool/train.py`, `ai_src/BlueTool2/train.py`, `ai_src/GreenTool/train.py`
  - `src/training_manager.py`
  - `core/main_process.py`
  - `app/static/custom_js/ai_training.js`
