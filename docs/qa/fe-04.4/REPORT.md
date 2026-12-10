# FE-04.4 — Tìm kiếm, lọc và phân trang từ vựng

Tìm kiếm và các bộ lọc gọi API Django với `search`, `mastery_level`, `part_of_speech`, `page` và `page_size=20`. Danh sách lấy tổng số mục từ `count`, dùng phân trang của backend và giữ tiêu chí trong URL khi tải lại hoặc dùng Back/Forward. Từ khóa chờ 300 ms sau khi gõ. Đổi tiêu chí đưa về trang 1 và hủy yêu cầu danh sách trước đó. UI phân biệt chưa có từ vựng, không có kết quả phù hợp và lỗi tải.

## Kết quả kiểm thử ngày 09/12/2026

Chrome 158 và Edge 158 đều PASS 5 nhóm, sử dụng bundle và Django thật với database QA riêng.

| Nhóm | Kết quả thực tế |
|---|---|
| Danh sách và debounce | Tài khoản A có 35 từ, trang đầu hiện 20. Gõ nhanh `study` gửi một yêu cầu danh sách và trả 31 kết quả. Giao diện vừa chiều rộng 320 px. |
| Kết hợp và phân trang | Thêm **Đang học** còn 26, thêm **Danh từ** còn 22. Hai trang hiện 20 + 2 mục khác nhau. F5/Back/Forward giữ tiêu chí và trang. Đổi loại từ đưa về trang 1. |
| Tìm theo nội dung và bộ lọc riêng | Tìm `café & trà` khớp bản dịch. Lọc riêng từng tiêu chí trả đúng số mục. Trường hợp không khớp hiện 0 kết quả và thông báo phù hợp. |
| Yêu cầu cũ và lỗi tải | Giữ phản hồi `study` rồi đổi sang `review`. Giao diện chỉ hiện kết quả mới. Khi yêu cầu bị lỗi mạng, nút Thử lại tải đúng tiêu chí hiện tại. |
| Quyền truy cập | Cùng một bộ từ khóa và bộ lọc, mỗi tài khoản chỉ thấy dữ liệu của mình. |

Lint, build, 12/12 kiểm tra API và 251/251 kiểm thử backend PASS. Hồi quy trên Chrome đạt 5 nhóm FE-04.1 và 6 nhóm FE-04.2, gồm tài khoản chưa có từ vựng, phân trang, Dashboard và thao tác thêm/sửa/xóa. Kết quả giao diện được xác nhận trên Chrome và Edge ở môi trường local.

## Chạy double-check bằng PowerShell

Chạy từ thư mục gốc. Dùng ba cửa sổ riêng.

```powershell
.\.venv\Scripts\python.exe frontend/scripts/run-auth-qa.py --instance fe044-review --init --port 8136 --frontend-origin http://127.0.0.1:5206
```

```powershell
$env:DEV_API_TARGET = 'http://127.0.0.1:8136'
npm.cmd --prefix frontend run build
npm.cmd --prefix frontend run preview -- --host 127.0.0.1 --port 5206 --strictPort
```

```powershell
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files/Google/Chrome/Application/chrome.exe' http://127.0.0.1:5206 fe044-review
```

Để kiểm thử thủ công, chạy lệnh dưới đây rồi đăng nhập bằng email và mật khẩu QA vừa được in tại `http://127.0.0.1:5206/vocabulary`.

```powershell
.\.venv\Scripts\python.exe frontend/scripts/seed-learning-qa.py --instance fe044-review
```

1. Tài khoản `emailA` có 35 từ. Gõ `study` thấy 31 kết quả. Chọn **Đang học** thấy 26. Chọn thêm **Danh từ** thấy 22.
2. Mở trang 2 để xem hai từ `study-02`, `study-01`. F5 vẫn ở trang 2 với cả ba tiêu chí. Đổi **Danh từ** thành **Động từ** đưa về trang 1 với 4 kết quả. Back và Forward khôi phục trạng thái tương ứng.
3. Bấm **Xóa bộ lọc** rồi tìm `café & trà`, kết quả là `study-22`. Tìm `study-b-only`, tài khoản A thấy 0 kết quả và thông báo không có từ phù hợp.
4. Đăng xuất, dùng `emailB` rồi tìm `study` cùng hai bộ lọc **Đang học** và **Danh từ**. Danh sách chỉ có `study-b-only`.

Các tài khoản và dữ liệu mẫu chỉ được tạo trong database QA. Có thể thêm `--reads` hoặc `--writes` vào lệnh trình duyệt để chạy lại FE-04.1 hoặc FE-04.2 trên cùng server.
