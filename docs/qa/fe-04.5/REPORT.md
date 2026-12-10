# FE-04.5 — Lịch sử buổi học

`/study-sessions` đọc lịch sử từ Django, lọc theo sáu kỹ năng và khoảng ngày, phân trang 20 mục và giữ tiêu chí trên URL. Giao diện hỗ trợ thêm, sửa, xóa. Thời lượng từ 1–720 phút, điểm trống hoặc là số nguyên từ 0–100. Ngày giờ nhập và hiển thị dùng múi giờ hồ sơ. Ở Django, thời điểm được lưu dưới dạng UTC. Dashboard lấy số liệu mới khi mở lại.

## Kết quả kiểm thử ngày 09/12/2026

| Nhóm | Kết quả |
|---|---|
| Danh sách | 23 buổi học từ Django, phân trang 20 + 3, F5 giữ trang. |
| Ghi và xác thực dữ liệu | Form có đủ sáu kỹ năng, điểm tùy chọn, ghi chú và ngày giờ. Nhập 721 phút hoặc điểm 101 báo lỗi. Form vừa màn hình 320 px. |
| Múi giờ, lọc và lưu | Với trình duyệt ở `Pacific/Honolulu` và hồ sơ ở `Asia/Ho_Chi_Minh`, giờ nhập 00:15 được lưu thành 17:15 UTC ngày trước và hiển thị lại 00:15. Lọc theo ngày hồ sơ, sửa giờ và F5 đều PASS. Django test truy vấn trực tiếp bản ghi và xác nhận không lưu giờ bị lặp/không tồn tại khi đổi giờ theo mùa. |
| Đối chiếu dữ liệu | Đọc trực tiếp SQLite QA theo ID của bản ghi tạo từ giao diện. Khi thêm, xác nhận chủ sở hữu, kỹ năng Viết, 15 phút, điểm trống, ghi chú và giờ UTC. Sau khi sửa, cùng ID có 27 phút, điểm 0, ghi chú và giờ mới. Sau khi xóa, ID đó không còn trong SQLite. |
| Quyền và xóa | B không thấy lịch sử của A. Django trả `404` cho GET, PATCH và DELETE vào bản ghi của A khi đăng nhập B. A hủy xóa thì bản ghi còn, xác nhận xóa thì bản ghi biến mất và API trả `404` khi đọc lại. |
| Dashboard | Tổng hôm nay từ 25 lên 52 phút sau khi sửa thêm buổi 27 phút, rồi về 25 sau khi xóa. |

Chrome 158 và Edge 158 đều PASS 6 nhóm trên bundle local với Django QA, gồm ca hồi quy phản hồi thiếu múi giờ. Hồi quy FE-04.1 trên Chrome PASS. Lint/build, 12/12 kiểm tra API và 254/254 kiểm thử backend đều PASS. Dữ liệu kiểm thử chỉ có trong SQLite QA riêng.

### Hồi quy danh sách thiếu múi giờ

Trước sửa, nút **Áp dụng** báo lỗi định dạng khi API trả đúng danh sách nhưng thiếu `timezone`. Ca kiểm thử dùng dữ liệu Django thật và bỏ riêng trường `timezone` ở lớp kiểm thử để tái tạo dạng phản hồi của backend cũ. Sau sửa, Chrome và Edge đều hiện đúng buổi **Viết** trong khoảng ngày, lấy múi giờ hồ sơ từ Dashboard và hiển thị trạng thái không có kết quả khi lọc sang kỹ năng khác.

Django cũ có thể bỏ qua ngày giờ nhập theo múi giờ hồ sơ. Giao diện cho phép xem và lọc, đồng thời tắt nút ghi và sửa cho đến khi khởi động lại Django với mã mới. Khi khởi động lại, giữ nguyên `--instance` và các cổng đang dùng để tiếp tục mở cùng dữ liệu QA. Có thể thêm `--legacy-list` vào lệnh kiểm tra trình duyệt bên dưới để chạy ca hồi quy này.

## Chạy double-check trong PowerShell

Chạy lần lượt ở ba cửa sổ tại thư mục gốc dự án.

```powershell
.\.venv\Scripts\python.exe frontend/scripts/run-auth-qa.py --instance fe045-review --init --port 8138 --frontend-origin http://127.0.0.1:5208
```

```powershell
$env:DEV_API_TARGET = 'http://127.0.0.1:8138'
npm.cmd --prefix frontend run build
npm.cmd --prefix frontend run preview -- --host 127.0.0.1 --port 5208 --strictPort
```

```powershell
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files/Google/Chrome/Application/chrome.exe' http://127.0.0.1:5208 fe045-review
```

Dùng `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe` để kiểm lại trên Edge. Dữ liệu và tài khoản QA được tạo trong SQLite riêng.

## Checklist thử tay

```powershell
.\.venv\Scripts\python.exe frontend/scripts/seed-learning-qa.py --instance fe045-review
```

1. Đăng nhập bằng `emailA` và `password` vừa được in ở `http://127.0.0.1:5208/study-sessions`. Xem 23 buổi học ở hai trang.
2. Ghi buổi **Viết** 15 phút vào ngày `dateA` lúc 00:15, để trống điểm và nhập ghi chú riêng. Thử 721 phút hoặc điểm 101 để kiểm tra lỗi. Khi nhập đúng, bấm lưu và kiểm tra thời gian trên danh sách.
3. Lọc **Viết** với `dateA` ở cả hai ô ngày. Sửa buổi học thành 27 phút, điểm 0 và giờ 00:45, rồi F5. Danh sách giữ bộ lọc và giá trị đã sửa. Dashboard hôm nay có 52 phút.
4. Đăng xuất, dùng `emailB` và kiểm tra lịch sử trống. Đăng nhập lại A, lọc buổi vừa tạo, thử hủy rồi xác nhận xóa. Danh sách lọc về 0 và Dashboard trở lại 25 phút.

Kiểm tra Django riêng hoặc chạy bộ kiểm tra toàn dự án.

```powershell
.\.venv\Scripts\python.exe manage.py test tests.test_learning tests.test_list_filters --settings=config.settings.test
.\.venv\Scripts\python.exe scripts/verify.py
```
