Dưới đây là tổng hợp chi tiết về các kiến trúc vượt trội hơn U-Net nguyên bản trong dự án, được chia thành 3 nhóm trạng thái thực tế:

🟢 1. ĐÃ ĐƯỢC ÁP DỤNG TRỰC TIẾP (Đang hoạt động trong Training & Inference)
Các cải tiến này đã được viết thành logic chạy mặc định:

Dual Attention U-Net (Attention-based):
Nơi áp dụng: 

RedTool ->
custom_model.py
Chi tiết: Thay vì dùng U-Net thuần, dự án đã gắn thêm hai module Channel Attention và Spatial Attention (tương tự cơ chế CBAM) vào sau Encoder để lọc nhiễu vân nền công nghiệp và tập trung vùng lỗi.
Nâng cấp Backbone hiện đại (ResNeXt & EfficientNet):
Nơi áp dụng: Cả 

SegTool
 và 

RedTool
Chi tiết: U-Net nguyên bản (2015) dùng mạng tích chập VGG đơn giản. Dự án đã nâng cấp lên ResNeXt-50 (32x4d) và ResNeXt-101 (32x8d) (Grouped Convolution + Residual connections) giúp mô hình trích xuất đặc trưng sâu và phân tách biên tốt hơn rất nhiều.
RT-DETR (Real-Time Detection Transformer):
Nơi áp dụng: 

BlueTool2
Chi tiết: Áp dụng kiến trúc Transformer mới nhất cho bài toán phát hiện đối tượng thay thế cho các thuật toán CNN cũ.
DBNet (Differentiable Binarization):
Nơi áp dụng: 

ReaderTool
Chi tiết: Phân đoạn vùng chứa ký tự bằng hàm nhị phân hóa vi phân cho độ chính xác biên chữ cực cao.
🟡 2. ĐÃ CÓ MÃ NGUỒN TRONG DỰ ÁN NHƯNG CHƯA ĐƯỢC BẬT (Sẵn sàng kích hoạt)
Trong thư viện 

SegTool/segmentation_models/decoders
 và 

RedTool/segmentation_models/decoders
, tác giả dự án đã tích hợp đầy đủ mã nguồn của các kiến trúc SOTA sau nhưng hiện đang tạm thời comment:



UnetPlusPlus (U-Net++)
: Mạng lồng nhau giúp bắt lỗi siêu nhỏ cực tốt.


DeepLabV3 & DeepLabV3Plus
: Mạng với ASPP trích xuất đặc trưng đa tỉ lệ kích thước lỗi.


MAnet
: Multi-scale Attention Network.


FPN
 & 

PAN
: Feature / Pyramid Attention Network.


PSPNet
 & 

UPerNet
: Mạng phân đoạn ngữ cảnh phân cấp.
(Hiện tại trong file 

SegTool/segmentation_models/__init__.py
 và file 

SegTool/train.py
, cấu hình kiến trúc đang để cố định arch = "Unet").

🔴 3. CHƯA ĐƯỢC ÁP DỤNG (Chưa có trong mã nguồn dự án)
Những công nghệ mới hơn hẳn chưa xuất hiện trong codebase:

SegFormer (NVIDIA):
Kiến trúc Vision Transformer (MiT) + All-MLP Decoder. Đây là ứng viên sáng giá nhất nếu muốn tối ưu hóa tốc độ và độ chính xác toàn cục cho các dây chuyền AOI công nghiệp tốc độ cao.
TransUNet / Swin-Unet:
Mạng kết hợp giữa CNN và Swin Transformer để giải quyết bài toán tầm nhìn hẹp của U-Net.
Mask2Former (Meta AI):
Chuẩn SOTA hiện tại trên tập dữ liệu chuẩn thế giới (Cityscapes, ADE20K, COCO).
SAM / SAM 2 & MobileSAM (Segment Anything Model):
Chưa được tích hợp vào công cụ 

LabelTool
 để hỗ trợ tính năng Auto Click-to-Segment (chấm 1 điểm tự động nhận diện và vẽ vùng bao quanh sản phẩm).