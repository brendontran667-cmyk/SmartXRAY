# SmartXRAY

[Trải nghiệm trên GitHub Pages](https://brendontran667-cmyk.github.io/SmartXRAY/)

Trình xem giải phẫu đầu 3D bằng Three.js và WebGL 2. Có chế độ X-Ray và khối đặc, chưa tích hợp webcam. Chỉ dùng cho học tập.

## Chạy và cập nhật

Dùng Node.js 22 trở lên. Dữ liệu đã được đóng gói trong data.js.

    npm ci
    node build.cjs
    python -m http.server 3000 -d docs

Mở http://localhost:3000. Khi thay đổi mã nguồn, chạy lại bước build và commit cả docs/index.html. GitHub Pages dùng nhánh main, thư mục /docs.

## Nguồn

Mô hình chọn lọc từ Z-Anatomy và BodyParts3D. Xem [ghi công và giấy phép](License.txt). Mã ứng dụng và mô hình đã chuyển đổi dùng CC BY-SA 4.0.
