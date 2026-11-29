# VIEGREEN – mã nguồn các app Google Apps Script

Bản sao mã nguồn để lưu trữ và theo dõi thay đổi. App thật vẫn chạy trên Google Apps Script; sửa ở đây **không** tự cập nhật lên app.

| Thư mục | Dự án Apps Script | Gồm |
|---|---|---|
| `app-bao-gia/` | VIEGREEN Báo giá - kho Google | `Mã.gs` (máy chủ), `trang.html` (công cụ báo giá, kho, vệ sinh QR), `quanly.html` (trang quản lý), `nhanvien.html` (app nhân viên thị trường + đi công trình), `yeucau.html` (trang khách tự xem giá) |
| `app-dang-bai/` | VIEGREEN Dang bai | `Code.gs`, `trang.html` (gửi ảnh, duyệt bài Fanpage) |
| `website/` | (trang tĩnh) | `index.html` trang giới thiệu công ty, nút "Báo giá trong 30 giây" dẫn sang trang khách tự xem giá (`app-bao-gia/yeucau.html`) |

## Không có trong kho này
- Khoá, mật khẩu, mã API: cất trong **Cài đặt dự án › Thuộc tính tập lệnh** của từng dự án Apps Script, không ghi trong mã.
- Dữ liệu khách hàng, báo giá, ảnh: nằm trong Google Sheets / Drive của công ty.

## Cập nhật bản sao
Tải lại mã mới nhất từ Apps Script (ví dụ `clasp pull` trong từng thư mục), rồi commit và push.
