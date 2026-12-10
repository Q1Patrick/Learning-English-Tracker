# FE-04.1 — Vocabulary và Dashboard

Hai màn hình đọc dữ liệu thật qua phiên Django. Vocabulary phân trang theo URL với 20 mục trên mỗi trang. Dashboard dùng ngày, múi giờ, mục tiêu và số liệu do Django trả về. Hai màn hình xử lý tải, lỗi mạng và hết phiên. Phạm vi FE-04.1 chỉ gồm các thao tác đọc.

## Kết quả kiểm thử ngày 03/12/2026

| Bộ kiểm tra | Kết quả |
|---|---|
| FE-04.1 trên Chrome 158 và Edge 158 | 5 nhóm PASS trên mỗi trình duyệt. Dashboard khớp dữ liệu Django. Vocabulary hiển thị 20 + 1 mục, giữ Page 2 khi F5/Back/Forward, dùng được bằng bàn phím và phục hồi sau URL sai hoặc trang không tồn tại. Cả hai màn hình vừa viewport 320 px. |
| Phục hồi và phiên | Timeout Dashboard và lỗi mạng Vocabulary có thể thử lại. Logout ẩn dữ liệu ở hai tab, kể cả phản hồi Dashboard cũ đang chờ. Tài khoản B thấy danh sách trống và mục tiêu mặc định. GET nhận `401` thật khi cookie phiên bị xóa và app về Login. |
| Hồi quy FE-03 trên Chrome 158 | 8 nhóm PASS, gồm đăng ký, đăng nhập, trang riêng, F5, Profile, thử lại, hết phiên và Logout giữa hai tab. |
| `scripts/verify.py` | 248/248 test backend PASS, coverage 96%. Migration trên SQLite tạm và kiểm tra cấu hình production PASS. |
| Frontend lint, build và `check:api` | PASS. API client đạt 12/12 trên Vite preview và Django QA. |

Kiểm thử trên bản build phục vụ local. Firefox, Safari, thiết bị thật và môi trường triển khai chưa được kiểm trong lượt này. Các tình huống API trả `403`, `5xx` hoặc sai schema có nhánh xử lý riêng trong mã nguồn. Lượt QA trình duyệt tập trung vào dữ liệu thật, `401`, `404`, mạng bị ngắt và request quá thời gian chờ.

## Chạy double-check trong PowerShell

Chạy các lệnh tại thư mục gốc của repo. Dùng cùng `fe041-review` và các cổng bên dưới trong cả ba cửa sổ.

**Cửa sổ 1 — Django và SQLite QA riêng**

```powershell
.\.venv\Scripts\python.exe frontend/scripts/run-auth-qa.py --instance fe041-review --init --port 8128 --frontend-origin http://127.0.0.1:5198 --session-idle-seconds 12
```

**Cửa sổ 2 — build và phục vụ frontend**

```powershell
$env:DEV_API_TARGET = 'http://127.0.0.1:8128'
npm.cmd --prefix frontend run build
npm.cmd --prefix frontend run preview -- --host 127.0.0.1 --port 5198 --strictPort
```

**Cửa sổ 3 — kiểm tra tự động**

```powershell
npm.cmd --prefix frontend run lint
.\.venv\Scripts\python.exe scripts/verify.py
$env:API_VERIFY_BASE_URL = 'http://127.0.0.1:5198/api/v1/'
npm.cmd --prefix frontend run check:api
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files/Google/Chrome/Application/chrome.exe' http://127.0.0.1:5198 fe041-review
```

Để chạy Edge, dùng `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe` thay cho đường dẫn Chrome. Để chạy lại bộ hồi quy FE-03, bỏ đối số cuối `fe041-review` khỏi lệnh browser. Mỗi lượt FE-04.1 tự tạo hai tài khoản QA mới trong database đã khởi tạo.

**Kiểm tra thủ công**

```powershell
.\.venv\Scripts\python.exe frontend/scripts/seed-learning-qa.py --instance fe041-review
```

Lệnh in `emailA`, `emailB`, `password` và số phút tuần mong đợi (`weekMinutes`) cho chính lượt tạo dữ liệu đó. Mở `http://127.0.0.1:5198/login` và chọn Remember me để phiên thử tay kéo dài hơn 12 giây.

1. Đăng nhập bằng `emailA`. Dashboard hiển thị **25 phút đã học**, **40 phút mục tiêu**, **15 phút còn lại**, **62,5%**, **1 phiên** và tổng tuần bằng `weekMinutes`.
2. Sang Vocabulary. Trang đầu có **20 từ**, gồm `sample-21`, và trang 2 có `sample-01`. Dùng Tab rồi Enter để chuyển trang. Dùng F5, Back và Forward để kiểm URL `?page=2`. Với `/vocabulary?page=99`, nút **Về trang 1** đưa về danh sách đầu.
3. Trong DevTools bật Offline rồi dùng menu trong ứng dụng để chuyển màn hình. Khi hiện lỗi, tắt Offline và bấm **Thử lại**. Dữ liệu thật xuất hiện lại sau khi kết nối trở lại.
4. Đăng xuất rồi dùng `emailB`. Vocabulary báo chưa có từ. Dashboard có **0 phút** và mục tiêu **30 phút**. Nếu đăng nhập với Remember me bỏ chọn, để tab yên 12 giây. Phiên tự hết hạn và giao diện về Login.
