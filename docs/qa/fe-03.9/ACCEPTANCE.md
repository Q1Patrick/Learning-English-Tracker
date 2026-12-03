# Nghiệm thu kỹ thuật FE-03 — 03/12/2026

**FE-03 đạt nghiệm thu kỹ thuật local.** Bản build trên `feat/UI/UX` vượt qua kiểm thử với Django và database QA riêng. Hai lỗi mở từ [checklist FE-03.9](TEST-CHECKLIST.md) đã được xử lý. Việc phát hành cần kiểm thử trên môi trường triển khai.

| Hạng mục | Kiểm tra và kết quả |
|---|---|
| `COMP-01` · Thiếu API trình duyệt | Chrome và Edge tải lại trang `/profile` với cả `AbortSignal.any()` và `AbortSignal.timeout()` bị vô hiệu hóa. Phiên và hồ sơ vẫn tải đúng. |
| `OUT-03` · Django đã hủy phiên nhưng phản hồi bị giữ | Browser ngừng chờ POST sau 8 giây. GET xác nhận phiên đã hủy và cả hai tab về Login. Ghi nhận đúng một POST. |
| `OUT-02/03` · POST chưa đến Django | GET xác nhận phiên còn hiệu lực, giao diện hiển thị lại đúng hồ sơ và cho phép chủ động Logout lần nữa. Mỗi lần bấm gửi một POST. |
| `OUT-02` · Lỗi mạng khi chuẩn bị Logout | Giao diện ẩn hồ sơ và hiển thị **Kiểm tra phiên**. Nút khôi phục hồ sơ sau khi có kết nối. Không có POST nếu GET chuẩn bị thất bại. |
| `REG-01–04`, `LOG-01–03`, `RT-01–03` | Đăng ký thật, lỗi bắt buộc, email trùng, đăng nhập sai mật khẩu, bảo vệ năm route, giữ query/hash và trang công khai. Backend xác nhận dữ liệu không hợp lệ, tài khoản inactive và bảo toàn mật khẩu có khoảng trắng. |
| `SES-01–04`, `SEC-01`, `JWT-01/02` | Hai kiểu cookie, F5, tự hết phiên, timeout và retry GET. Backend xác nhận CSRF, thời hạn, mất hiệu lực và tương thích JWT. Các kiểm tra Chrome về JWT và cookie chi tiết nằm trong vòng QA trước. |
| `PRO-01–03`, `UI-01` | Đúng dữ liệu hai tài khoản, hồ sơ tải lại sau GET quá hạn và Profile ở 320 px. Các ca đổi trang khi GET chưa hoàn thành và Login/Register nhiều kích thước có bằng chứng vòng QA trước. |

Phạm vi hỗ trợ của bundle là Chrome 111+, Edge 111+, Firefox 114+, Safari 16.4+ và iOS Safari 16.4+. Lượt kiểm thử thực tế dùng Chrome 158 và Edge 158 trên Windows. Phiên bản tối thiểu, Firefox/Safari thực tế, khởi động lại trình duyệt, thiết bị cảm ứng, screen reader và HTTPS/proxy/cache/rate limit trên môi trường triển khai chưa chạy trong lượt này.

`PRO-04` có bằng chứng UI từ FE-03.8. `FE4-01`, kiểm tra bàn phím và các tình huống chi tiết của vòng trước được giữ trong [báo cáo gốc](REPORT.md). FE-04 vẫn cần kiểm thử từng giao diện khi tích hợp.

| Lệnh | Kết quả ngày 03/12/2026 |
|---|---|
| `scripts/verify.py` | PASS. 248/248 test Django, coverage 96%, migration trên SQLite tạm và kiểm tra cấu hình production. |
| `npm.cmd --prefix frontend run lint` và `build` | PASS. TypeScript và Vite tạo bundle với mục tiêu tương thích đã khai báo. |
| `npm.cmd --prefix frontend run check:api` | 12/12 PASS qua Vite preview và Django QA. |
| `check-auth-browser.mjs` | 8 nhóm PASS trên Chrome `158.0.8127.38` và 8 nhóm PASS trên Edge `158.0.4370.45`. |

## Chạy lại

Từ thư mục gốc, chạy Django với database QA mới trong terminal thứ nhất.

```powershell
.\.venv\Scripts\python.exe frontend/scripts/run-auth-qa.py --instance fe03-final-local --init --port 8126 --frontend-origin http://127.0.0.1:5196 --session-idle-seconds 12
```

Trong terminal thứ hai, build và phục vụ bundle qua Vite preview.

```powershell
$env:DEV_API_TARGET = 'http://127.0.0.1:8126'
npm.cmd --prefix frontend run build
npm.cmd --prefix frontend run preview -- --host 127.0.0.1 --port 5196 --strictPort
```

Trong terminal thứ ba, chạy kiểm tra backend, API client và trình duyệt. Script tạo hai tài khoản QA riêng cho mỗi lượt và chạy Chrome hoặc Edge với profile mới trong Temp.

```powershell
.\.venv\Scripts\python.exe scripts/verify.py
npm.cmd --prefix frontend run lint
$env:API_VERIFY_BASE_URL = 'http://127.0.0.1:5196/api/v1/'
npm.cmd --prefix frontend run check:api
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files/Google/Chrome/Application/chrome.exe'
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
```
