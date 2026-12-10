# FE-04.3 — Mục tiêu theo ngày và Dashboard

Trang `/goals` đọc và ghi mục tiêu của tài khoản hiện tại qua API Django. Trang kế thừa phiên/CSRF từ Vocabulary và dùng URL để giữ phân trang. Khi mở lại Dashboard, giao diện tải thống kê mới. Django xác định ngày theo múi giờ hồ sơ và dùng mục tiêu mặc định nếu ngày đó chưa có mục tiêu riêng.

## Kết quả kiểm thử ngày 08/12/2026

| Bộ kiểm tra | Kết quả |
|---|---|
| FE-04.3 trên Chrome 158 và Edge 158 | 4 nhóm PASS trên mỗi trình duyệt. Kiểm tra 5–480 phút, ngày trùng, giữ bản nháp, F5, xác nhận xóa, phân trang và cách ly hai tài khoản. |
| Dashboard | Với 25 phút đã học, các mục tiêu 30, 40 và 50 cho kết quả tương ứng 83,3%, 62,5% và 50%. Sửa ngày cũ không đổi số liệu hôm nay. Xóa mục tiêu hôm nay quay về 30 phút. Đã kiểm tra khi đặt múi giờ trình duyệt khác múi giờ hồ sơ. |
| Mạng và phiên | Django tạo mục tiêu thành công nhưng phản hồi bị giữ. Giao diện gửi một POST và tải lại để tìm mục tiêu đã lưu. Ca mất phiên trước khi gửi trả về Login và không phát sinh POST. |
| Hồi quy trên Chrome 158 | 5 nhóm FE-04.1 và 6 nhóm FE-04.2 PASS, gồm tải dữ liệu, phân trang, làm mới Dashboard và các thao tác ghi từ vựng. |
| Kiểm tra dự án | 248/248 test Django, coverage 96%, lint/build và 12/12 kiểm tra API PASS. |

Các ca trình duyệt chạy trên bản build phục vụ local với SQLite QA riêng. Chưa thử trên thiết bị thật hoặc môi trường triển khai.

## Chạy double-check trong PowerShell

Chạy từ thư mục gốc dự án. Dùng `fe043-review` cho cả ba cửa sổ.

**Cửa sổ 1 — Django và database QA riêng**

```powershell
.\.venv\Scripts\python.exe frontend/scripts/run-auth-qa.py --instance fe043-review --init --port 8132 --frontend-origin http://127.0.0.1:5202
```

**Cửa sổ 2 — build và phục vụ frontend**

```powershell
$env:DEV_API_TARGET = 'http://127.0.0.1:8132'
npm.cmd --prefix frontend run build
npm.cmd --prefix frontend run preview -- --host 127.0.0.1 --port 5202 --strictPort
```

**Cửa sổ 3 — kiểm thử tự động**

```powershell
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files/Google/Chrome/Application/chrome.exe' http://127.0.0.1:5202 fe043-review
```

Mỗi lượt tạo hai tài khoản QA riêng. Thay đường dẫn Chrome bằng `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe` để chạy Edge. Có thể thêm `--reads` để kiểm hồi quy FE-04.1 hoặc `--writes` để kiểm FE-04.2 trên cùng server QA.

```powershell
.\.venv\Scripts\python.exe scripts/verify.py
npm.cmd --prefix frontend run lint
$env:API_VERIFY_BASE_URL = 'http://127.0.0.1:5202/api/v1/'
npm.cmd --prefix frontend run check:api
```

**Kiểm tra thủ công**

```powershell
.\.venv\Scripts\python.exe frontend/scripts/seed-learning-qa.py --instance fe043-review
```

Mở `http://127.0.0.1:5202/goals`, đăng nhập bằng `emailA` và `password` mà lệnh in ra. Lệnh chạy thử tay dùng giới hạn phiên mặc định, 30 phút không hoạt động nếu bỏ chọn Remember me.

1. Bên Dashboard, kiểm tra **Đã học 25 phút**, **Mục tiêu 30 phút**. Dữ liệu tạo cho lượt thử hiện tại có ngày `dateA`.
2. Trong Goals, tạo mục tiêu **40 phút** cho `dateA`. Quay lại Dashboard, kiểm tra **còn 15 phút, đạt 62,5%**. Tạo thêm một mục tiêu cho cùng ngày phải báo trùng và giữ nội dung form.
3. Sửa mục tiêu hôm nay thành **50 phút**, F5 để kiểm tra đã lưu, rồi quay về Dashboard. Kết quả là **còn 25 phút, đạt 50%**. Sửa một mục tiêu ngày cũ và kiểm tra Dashboard vẫn giữ 50 phút.
4. Xóa mục tiêu của hôm nay và kiểm tra Dashboard quay về **30 phút**. Đăng xuất rồi đăng nhập `emailB` để xác nhận danh sách riêng ban đầu trống.

## Kiểm lại phiên khi nhập ghi chú

Trước bản sửa, Chrome tái hiện việc chuyển về `/login` giữa lúc đang gõ khi QA đặt giới hạn không hoạt động 12 giây. Form chỉ thay đổi ở trình duyệt, nên Django chưa nhận được hoạt động nào trước lúc lưu. Sau bản sửa, Chrome và Edge đều lưu trọn ghi chú khi gõ qua mốc 12 giây và vẫn chuyển về Login nếu mở form rồi để yên. Bộ kiểm tra backend mới đạt 251/251, gồm CSRF, đối chiếu tài khoản và không khôi phục phiên đã hết hạn.

Tùy chọn 12 giây dành cho kiểm thử tự động hết phiên. Để kiểm tra riêng lỗi khi nhập ghi chú, dừng Django ở cửa sổ 1 và khởi động lại bằng lệnh dưới đây. Dùng lại bản build và Vite ở cửa sổ 2.

```powershell
.\.venv\Scripts\python.exe frontend/scripts/run-auth-qa.py --instance fe043-review --init --port 8132 --frontend-origin http://127.0.0.1:5202 --session-idle-seconds 12
```

```powershell
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files/Google/Chrome/Application/chrome.exe' http://127.0.0.1:5202 fe043-review --draft
```

Bộ kiểm thử nhập ghi chú qua mốc 12 giây khi bỏ chọn Remember me, rồi lưu và đối chiếu toàn bộ nội dung. Sau đó mở lại form và để yên để xác nhận phiên vẫn hết hạn. Khi thử tay, hãy khởi động lại Django bằng lệnh có giới hạn mặc định ở trên.
