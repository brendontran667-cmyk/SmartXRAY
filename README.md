# SmartXRAY

[Trải nghiệm trên GitHub Pages](https://brendontran667-cmyk.github.io/SmartXRAY/)

Trình xem giải phẫu đầu 3D bằng Three.js và WebGL 2. Có chế độ X-Ray và khối đặc, chưa tích hợp webcam. Chỉ dùng cho học tập.

## Chạy và cập nhật

Dùng Node.js 22 trở lên. Dữ liệu đã được đóng gói trong data.js.

    npm ci
    node build.cjs
    python -m http.server 3000 -d docs

Mở http://localhost:3000. Khi thay đổi mã nguồn, chạy lại bước build và commit cả docs/index.html. GitHub Pages dùng nhánh gh-pages, với nội dung của docs ở thư mục gốc.

## Nguồn

Mô hình chọn lọc từ Z-Anatomy và BodyParts3D. Xem [ghi công và giấy phép](License.txt). Mã ứng dụng và mô hình đã chuyển đổi dùng CC BY-SA 4.0.

## Tạo lại dữ liệu 3D

Giải nén Startup.blend từ Z-Anatomy.zip ở phiên bản ghi trong License.txt vào /tmp/z.blend. Dùng Blender 4.3 và Python với numpy, scipy, embreex.

    blender -b -Y -P extract.py
    python pack.py
    node build.cjs

pack.py kiểm tra chiều mặt tam giác bằng thể tích có dấu, làm mịn xương và cơ bằng phép chia nhỏ bề mặt, rồi tính bóng môi trường cho xương. Chế độ đặc hiển thị riêng sọ hoặc não. Đây là mô hình minh họa, chưa được kiểm định lâm sàng.
