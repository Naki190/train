# AI Train

**AI Train** là bộ công cụ AI thị giác máy tính công nghiệp (AOI — Automated Optical Inspection) tích hợp trọn gói quy trình từ quản lý dự án, gán nhãn dữ liệu, huấn luyện đa bài toán AI, xuất mô hình ONNX gọn nhẹ cho đến xây dựng pipeline xử lý ảnh. Ứng dụng được xây dựng trên nền tảng **FastAPI + PyTorch + ONNX Runtime** kết hợp giao diện gán nhãn **React/TypeScript**, hỗ trợ chạy dưới dạng phần mềm Desktop độc lập (`pywebview` / PyInstaller) hoặc triển khai qua Docker.

---

## 1. Tính năng chi tiết

### 1.1. Hệ sinh thái 7 công cụ AI & Thị giác máy tính (`ai_src/`)

AI Train tổ chức các bài toán kiểm tra ngoại quan công nghiệp thành từng module chuyên biệt:

| Công cụ | Bài toán | Kiến trúc / Công nghệ cốt lõi | Ứng dụng thực tế |
| :--- | :--- | :--- | :--- |
| **RedTool** | Phân đoạn lỗi & bất thường (Defect Segmentation) | **Dual Attention U-Net** (tích hợp Channel Attention & Spatial Attention tương tự CBAM sau Encoder); backbone ResNeXt-50 (32x4d), ResNeXt-101 (32x8d), `small-2` (EfficientNet-B0) | Lọc nhiễu vân nền công nghiệp, khoanh vùng vết xước, dị vật, lỗi bề mặt |
| **SegTool** | Phân đoạn ngữ nghĩa (Semantic Segmentation) | U-Net với backbone ResNeXt-50 / ResNeXt-101 *(mã nguồn đã tích hợp sẵn các decoder U-Net++, DeepLabV3, DeepLabV3+, MAnet, FPN, PAN, PSPNet, UPerNet đang ở trạng thái tùy chọn)* | Tách vùng linh kiện, phân đoạn nhiều lớp đối tượng chi tiết |
| **BlueTool2** | Phát hiện đối tượng (Object Detection) | **RT-DETR** (Real-Time Detection Transformer) | Định vị, đếm linh kiện, phát hiện thiếu/lệch chi tiết theo thời gian thực |
| **GreenTool** | Phân loại ảnh (Classification) | Mạng phân loại tối ưu hỗ trợ backbone nhẹ như `small-2` (EfficientNet-B0) và hệ sinh thái `timm` | Phân loại OK/NG, phân nhóm chủng loại sản phẩm |
| **ReaderTool** | Đọc ký tự (OCR / Text Detection) | **DBNet** (Differentiable Binarization) | Phát hiện và tách vùng ký tự in trên bao bì, bo mạch, linh kiện |
| **QRTool** | Đọc mã vạch / QR | `pyzbar` | Truy xuất mã QR, mã vạch trên dây chuyền sản xuất |
| **CVTool** | Thị giác máy tính truyền thống | OpenCV (`opencv-python`) | Tiền xử lý ảnh, kiểm tra hình học, kết hợp cùng mô hình Deep Learning |

### 1.2. Công cụ gán nhãn trực quan (`LabelTool`)

Giao diện gán nhãn bằng React + TypeScript được thiết kế tối ưu tốc độ thao tác cho kỹ sư QC/AOI:

- **Bộ công cụ vẽ & tinh chỉnh chính xác:** Hỗ trợ **Polygon**, **Brush** độ phân giải cao (`1280px`, vẽ lại theo vùng dirty-rect giữ 60 FPS, nội suy cong Quadratic Bezier, tùy chọn bật/tắt **`Stabilizer`** chống rung tay trên thanh công cụ và vòng ngắm khớp tâm 1:1), **Magic Wand** (chọn nhanh vùng lỗi theo độ tương đồng màu/sáng giống Masking), và **Eraser** (tẩy chính xác tại điểm đặt chuột, không lệch tâm).
- **Tự động gộp vùng lỗi liền kề (Connected-Component Merging):** Các nét vẽ đè nhau hoặc nằm liền kề cùng một loại lỗi được tự động gộp thành **1 annotation duy nhất** (hỗ trợ cả đa nhãn trên RedTool và xử lý `MORPH_CLOSE` + `RETR_EXTERNAL` khi sinh mask huấn luyện), tránh tình trạng model runtime bị vỡ thành nhiều khung detect nhỏ sát nhau.
- **Khung lọc mẫu (`Sample Filter`) ẩn/hiện & thống kê live:** Hiển thị số lượng ảnh theo thời gian thực cho **All**, **Labeled**, **Unlabeled**, **OK (0)** và **từng loại lỗi**; click vào từng mục để lọc nhanh danh sách ảnh bên trái mà không cần cuộn tìm, hỗ trợ ẩn/hiện gọn ngang hàng thanh Save/Delete.
- **Phím tắt tăng tốc thao tác:** Thay đổi kích thước cọ nhanh bằng `Alt + Cuộn chuột`; giữ `Shift` để vẽ hoặc tẩy theo đường thẳng chính xác trên các cạnh linh kiện; nhấn `0` để đánh dấu ảnh OK.
- **Exclusion Mask (Mặt nạ loại trừ):** Cho phép đánh dấu vùng bỏ qua không kiểm tra; hệ thống tự động cắt nhãn theo Exclusion Mask và gộp các vùng cùng nhãn.
- **Tự động gán nhãn (Auto-Annotate):** Hỗ trợ chạy `annotate` / `annotate_all` từ mô hình đã huấn luyện sẵn để sinh nhãn nháp hàng loạt cho tập dữ liệu mới.

### 1.3. Xuất mô hình ONNX gọn nhẹ cho sản xuất

- **Nhúng trực tiếp Exclusion Mask vào đồ thị ONNX:** Mặt nạ loại trừ vùng không kiểm tra được tích hợp thẳng vào trong `model.onnx`, đảm bảo kết quả inference nhất quán với lúc gán nhãn mà không cần xử lý mask rời bên ngoài.
- **Tải xuống 1 tệp duy nhất:** Khi nhấn tải mô hình trong Tool Manager, hệ thống xuất trực tiếp một tệp `<tool_name>.onnx` thay vì nén `.zip` kèm nhiều tệp cấu hình, giúp dễ dàng nạp trực tiếp vào các phần mềm chạy máy (inference runtime) bên thứ ba.

### 1.4. Quản lý dự án, Workflow & Tài nguyên hệ thống

- **Quản lý tập trung:** Hệ thống backend FastAPI kết hợp SQLite (`sqlite.db`, `task.db`) quản lý trọn vẹn Dự án (Project), Tập dữ liệu (Dataset), Nhãn (Annotation), Hàng đợi huấn luyện (`TrainingManager`) và Giám sát tài nguyên GPU/CPU (`ResourceManager`).
- **Xây dựng luồng xử lý ảnh (`ImageProcessorWorkflow`):** Cung cấp giao diện tại `/custom_workflow` để ghép nối nhiều bước xử lý ảnh và mô hình AI thành pipeline hoàn chỉnh.
- **Chạy thử & Kiểm chứng nhanh (`AI Tool`):** Hỗ trợ mở/dừng tool inference (`open_tool`, `stop_tool`), lọc danh sách tool theo **Project** ngay trong Tool Manager, và chạy **Tool Demo** theo lô ảnh (kéo thả nhiều ảnh hoặc cả thư mục, chuyển ảnh nhanh bằng nút **Prev/Next** hoặc phím `←`/`→`, đo thời gian suy luận `ms` và tự động chạy lại khi đổi tool).

### 1.5. Tương thích phần cứng đa nền tảng GPU (`ai_src/device_utils.py`)

Hệ thống tự động phát hiện thiết bị và cấu hình chế độ tính toán phù hợp:

- **NVIDIA CUDA:** Tự động bật `BF16` và `cudnn.benchmark = True` trên các dòng card RTX 30/40/50 series.
- **AMD ROCm:** Tự động chuyển sang `FP16` + `GradScaler`, tắt `cudnn.benchmark` (hỗ trợ biến môi trường `AMD_DISABLE_AMP=1` để ép chạy `FP32` nếu cần ổn định tuyệt đối).
- **AMD trên Windows (DirectML):** Hỗ trợ chạy qua `torch-directml` và `onnxruntime-directml` (đã tối ưu cho các dòng như RX 7600).
- **CPU Fallback:** Tự động chuyển về CPU khi không có GPU rời.
- **Thứ tự ưu tiên ONNX Runtime Execution Provider:** `ROCM → MIGraphX → DirectML → CUDA → CPU`.

---

## 2. Ưu và Nhược điểm so với các giải pháp khác

### 2.1. Bảng so sánh tổng quan

| Tiêu chí | AI Train (`Naki190/train`) | Phần mềm AOI thương mại (Cognex VPDL, Halcon, Keyence) | Hệ sinh thái mã nguồn mở / Cloud (Roboflow, CVAT + Ultralytics) |
| :--- | :--- | :--- | :--- |
| **Chi phí bản quyền** | Miễn phí, mã nguồn mở, tự chủ hoàn toàn | Rất cao (license theo dongle/máy và theo từng tool) | Miễn phí gói cơ bản; tốn phí định kỳ cho gói team/cloud/tính năng nâng cao |
| **Tích hợp quy trình AOI** | Tích hợp tất cả trong 1 (Label → Train → Export ONNX → Workflow) | Tích hợp rất sâu, ổn định cao, tối ưu sẵn cho phần cứng công nghiệp | Rời rạc, thường phải tự ghép công cụ gán nhãn với script train |
| **Định dạng xuất mô hình** | Xuất thẳng 1 file `.onnx` chuẩn (nhúng sẵn Exclusion Mask), dễ nhúng vào app ngoài | Khóa chặt trong hệ sinh thái hãng (`.vrws`, runtime độc quyền) | Hỗ trợ ONNX/TensorRT tốt nhưng phải tự xử lý logic Exclusion Mask |
| **Hỗ trợ GPU** | Linh hoạt cả NVIDIA CUDA, AMD ROCm/DirectML và CPU | Chủ yếu chỉ hỗ trợ NVIDIA CUDA | Chủ yếu tối ưu NVIDIA CUDA / Cloud GPU |
| **Tính năng AI hỗ trợ gán nhãn** | Hỗ trợ Auto-Annotate từ model đã train; chưa có SAM/SAM 2 | Có các công cụ hỗ trợ chọn vùng, tinh chỉnh bề mặt rất mượt | Nhiều nền tảng (Roboflow, CVAT) đã tích hợp sẵn SAM / Smart Polygon |
| **Triển khai Offline & Bảo mật dữ liệu** | 100% nội bộ (Local / Portable `.exe` / Docker), không gửi ảnh lên cloud | 100% nội bộ, đáp ứng tiêu chuẩn nhà máy | Các giải pháp SaaS (như Roboflow) phụ thuộc cloud trừ gói Enterprise |

### 2.2. Ưu điểm nổi bật

- **Tự chủ và tiết kiệm chi phí:** Cung cấp tư duy phân chia công cụ trực quan giống các bộ AOI công nghiệp hàng đầu (Red/Green/Blue/Seg/Reader) nhưng không bị ràng buộc chi phí license hay khóa cứng runtime độc quyền.
- **Tối ưu cho triển khai thực tế tại nhà máy:** Chạy hoàn toàn offline, đóng gói được thành bản Portable Windows (`ims_ai.exe`) không cần cài đặt phức tạp trên máy trạm; xuất trực tiếp 1 file `.onnx` duy nhất đã nhúng Exclusion Mask giúp tích hợp gọn vào phần mềm kiểm tra sẵn có.
- **Không kén phần cứng GPU:** Cơ chế tự nhận diện trong `device_utils.py` giúp tận dụng được cả GPU NVIDIA lẫn GPU AMD (ROCm/DirectML), giảm chi phí đầu tư phần cứng máy trạm huấn luyện.
- **Dễ tùy biến mã nguồn:** Kiến trúc tách bạch rõ giữa `ai_src/`, `routers/`, `core/`, `database/` và frontend `LabelTool`, thuận tiện cho đội ngũ nội bộ chỉnh sửa loss, backbone hoặc luồng xử lý.

### 2.3. Nhược điểm và hạn chế hiện tại

- **Chưa có các mô hình phân đoạn thế hệ mới (Foundation / Vision Transformer):** Hiện chưa tích hợp `SAM` / `SAM 2` / `MobileSAM` để hỗ trợ chấm-chọn gán nhãn tự động, và chưa có các kiến trúc như `SegFormer`, `TransUNet`, `Swin-Unet` hay `Mask2Former`.
- **Một số decoder nâng cao chưa mở cấu hình sẵn trên UI:** Trong `SegTool` và `RedTool` đã có mã nguồn của `UnetPlusPlus`, `DeepLabV3Plus`, `FPN`, `UPerNet`,... nhưng hiện đang cố định mặc định `arch = "Unet"` (cần mở khóa thủ công trong mã nguồn nếu muốn thử nghiệm).
- **Quy mô lưu trữ hướng tới máy trạm đơn lẻ:** Sử dụng cơ sở dữ liệu SQLite nội bộ (`sqlite.db`, `task.db`) rất gọn nhẹ cho cá nhân hoặc từng trạm QC, nhưng không phù hợp cho kịch bản hàng chục người dùng cùng gán nhãn và huấn luyện đồng thời trên quy mô doanh nghiệp lớn.
- **Cài đặt từ mã nguồn đòi hỏi cấu hình môi trường GPU cẩn thận:** Cần chọn đúng phiên bản PyTorch tương thích CUDA/ROCm/DirectML và xử lý đúng vị trí DLL CUDA/cuDNN khi tự đóng gói PyInstaller trên Windows.

---

## 3. Hướng dẫn chi tiết cài đặt

### 3.1. Yêu cầu hệ thống

- **Hệ điều hành:** Windows 10/11 (khuyến nghị cho bản Desktop/Portable) hoặc Linux (khuyến nghị cho triển khai Docker).
- **Python:** 3.10 trở lên (khuyến nghị quản lý bằng Conda hoặc `venv`).
- **Node.js & npm:** Cần thiết nếu build lại giao diện `LabelTool` từ mã nguồn.
- **Phần cứng (GPU):**
  - **NVIDIA:** Hỗ trợ CUDA 12.4 (khuyến nghị dòng RTX 30/40/50 series).
  - **AMD (Windows):** Hỗ trợ ROCm for Windows hoặc DirectML (ví dụ RX 7600).
  - **CPU:** Có thể chạy được nhưng tốc độ huấn luyện sẽ chậm hơn đáng kể.

---

### 3.2. Cách 1: Cài đặt và chạy trực tiếp từ mã nguồn (Local / Development)

#### Bước 1: Tải mã nguồn

```bash
git clone https://github.com/Naki190/train.git
cd train
```

#### Bước 2: Tạo và kích hoạt môi trường ảo Python

Sử dụng Conda (khuyến nghị, script build cũng tự động nhận diện môi trường tên `ims`):

```bash
conda create -n ims python=3.10 -y
conda activate ims
```

Hoặc sử dụng `venv`:

```bash
python -m venv .venv
# Trên Windows (PowerShell):
.\.venv\Scripts\Activate.ps1
# Trên Linux/macOS:
source .venv/bin/activate
```

#### Bước 3: Cài đặt PyTorch theo loại GPU

**Trường hợp dùng GPU NVIDIA (CUDA 12.4 — khuyến nghị):**

```bash
python -m pip install --force-reinstall torch torchvision --index-url https://download.pytorch.org/whl/cu124
```

**Trường hợp dùng GPU AMD trên Windows (ví dụ RX 7600):**

- Lựa chọn A (ROCm for Windows + DirectML cho ONNX): cài đặt PyTorch ROCm for Windows tương ứng, sau đó cài:
  ```bash
  pip install onnxruntime-directml
  ```
- Lựa chọn B (DirectML thuần):
  ```bash
  pip install torch-directml onnxruntime-directml
  ```

#### Bước 4: Cài đặt các thư viện phụ thuộc Python

```bash
pip install -r requirements.txt
```

#### Bước 5: Build giao diện gán nhãn (`LabelTool`)

```bash
cd app/LabelTool
npm install
npm run build
cd ../..
```

#### Bước 6: Tạo tệp cấu hình `.env`

Tạo tệp `.env` tại thư mục gốc của dự án (biến `HOST` là bắt buộc theo `core/app_config.py`):

```env
ENVIRONMENT=PRODUCTION
APP_VERSION=1
HOST=localhost
PORT=8005
WORKERS=1
DATA_DIR=data
DATABASE_DIR=database
CORS_ORIGINS=*
CORS_HEADERS=*
```

#### Bước 7: Khởi chạy ứng dụng

Chạy ứng dụng dưới dạng cửa sổ Desktop (`pywebview` sẽ tự khởi động FastAPI server trên cổng `8005` và mở giao diện **AI Train**):

```bash
python main.py
```

Hoặc truy cập trực tiếp bằng trình duyệt sau khi server khởi động tại `http://localhost:8005` (kiểm tra trạng thái server qua `http://localhost:8005/ping`).

---

### 3.3. Cách 2: Đóng gói bản Portable cho Windows (`ims_ai.exe`)

Dự án cung cấp sẵn kịch bản đóng gói tự động bằng PyInstaller (`main.spec`, `build_portable.ps1`, `REBUILD_FINAL.bat`).

1. Đảm bảo môi trường Python đang kích hoạt đã cài đủ `pyinstaller`, `pywebview`, PyTorch (đúng phiên bản CUDA/AMD) và `requirements.txt`.
2. **Đóng gói đầy đủ (bao gồm build lại frontend `LabelTool` + đóng gói Python/EXE):**
   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File build_portable.ps1
   ```
3. **Chỉ đóng gói lại phần Python/EXE (bỏ qua bước build frontend cho nhanh):**
   Chạy trực tiếp tệp `REBUILD_FINAL.bat` (hoặc gọi `build_portable.ps1 -SkipFrontendBuild`).
4. **Kết quả đầu ra:** Thư mục `dist/app/` chứa tệp thực thi chính **`dist/app/ims_ai.exe`**. Có thể nén toàn bộ thư mục `dist/app/` để mang sang máy Windows khác chạy trực tiếp, hoặc dùng **Inno Setup** với tệp `setup_script.iss` để tạo bộ cài đặt `.exe`.

> **Lưu ý kỹ thuật khi đóng gói:** `main.spec` tự động loại bỏ `nvcuda.dll`, `nvml.dll` và các DLL chứa từ khóa `"cognex"` để tránh xung đột driver máy đích. `build_portable.ps1` tự động sao chép các CUDA/cuDNN DLL từ `site-packages/nvidia` vào `dist/app/_internal/onnxruntime/capi` (không chép vào `torch/lib`) để tránh lỗi `WinError 127`.

---

### 3.4. Cách 3: Triển khai bằng Docker (Linux / Server GPU)

Yêu cầu máy chủ đã cài đặt **Docker** và **NVIDIA Container Toolkit**.

#### Bước 1: Build Base Image

Base image sử dụng `pytorch/pytorch:2.4.1-cuda12.4-cudnn9-devel` cùng `requirements_docker.txt` và các thư viện hệ thống (`ffmpeg`, `libzbar-dev`, `cudnn9-cuda-12`,...):

```bash
docker build -f docker/Dockerfile.base -t ims_ai_tool_base .
```

#### Bước 2: Build Deploy Image

```bash
docker build -f docker/Dockerfile.deploy -t ims_ai_tool:deploy .
```

#### Bước 3: Chạy Container

Mount thư mục lưu dữ liệu `./data` vào `/data` và mở cổng `8005` (AI Train) cùng `8080`:

```bash
docker run --gpus all -d -v ./data:/data -p 8080:8080 -p 8005:8005 ims_ai_tool:deploy
```

---

### 3.5. Xử lý một số sự cố thường gặp

- **Lỗi khởi động do thiếu cấu hình `HOST`:** Kiểm tra lại tệp `.env` ở thư mục gốc và đảm bảo có dòng `HOST=localhost` (hoặc `0.0.0.0` nếu muốn truy cập qua mạng LAN).
- **Huấn luyện trên GPU AMD gặp lỗi bất ổn định / NaN loss với FP16:** Thiết lập biến môi trường `AMD_DISABLE_AMP=1` trước khi chạy `python main.py` để ép toàn bộ quá trình huấn luyện sang `FP32`.
- **Lỗi `WinError 127` khi chạy bản Portable Windows:** Không sao chép đè các tệp DLL CUDA/cuDNN vào thư mục `torch/lib`; hãy sử dụng đúng kịch bản `build_portable.ps1` để DLL chỉ được đặt trong `_internal/onnxruntime/capi`.
