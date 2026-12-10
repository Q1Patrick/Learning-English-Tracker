# FE-04.7 — Đồng bộ dữ liệu giữa các màn hình

**Đạt kiểm thử cục bộ.** Phạm vi triển khai gồm tải và làm mới dữ liệu trong Dashboard, Vocabulary, Study Sessions và Daily Goals trên nhánh `feat/fe-04.1-vocabulary-dashboard`.

## Luồng dữ liệu và quy tắc làm mới

| Khi nào | Cách xử lý |
| --- | --- |
| Mở trang, đổi bộ lọc, phân trang hoặc F5 | React tạo phiên tải cho tài khoản và truy vấn hiện tại. GET dùng API client hiện có với `cache: no-store`. Bộ lọc và trang được đọc từ URL. |
| Ghi Vocabulary, Daily Goals hoặc Study Sessions thành công | Tải một GET cho danh sách đang xem. Nếu thao tác cần chuyển trang, danh sách mới tự tải với URL mới. Dashboard lấy chỉ số mới từ Django khi quay lại Dashboard hoặc F5. |
| GET tải lại chậm hoặc thất bại | Giữ bản đọc gần nhất cùng tài khoản và truy vấn. Trong lúc cập nhật hoặc sau lỗi mạng, phản hồi sai định dạng hay HTTP 5xx, tạm khóa thao tác ghi. Hiện kết quả của thao tác đã xác nhận và cho **Thử lại** GET. |
| GET đầu tiên lỗi hoặc truy cập bị từ chối | Hiện trạng thái lỗi. `401` kiểm tra lại phiên qua AuthProvider. `403` và `404` bỏ bản đọc cũ. |
| Nhiều lần bấm **Thử lại** khi GET đang chạy | Dùng một yêu cầu đang thực hiện trong mỗi màn hình. Chỉ thao tác của người dùng hoặc thay đổi màn hình/truy vấn mới khởi động lần tải tiếp theo. |
| Rời màn hình, đổi truy vấn hoặc đăng xuất | Hủy GET đang chạy bằng `AbortController`. Kết quả thuộc request đã hủy bị bỏ qua. React tháo bản đọc của truy vấn hoặc tài khoản vừa rời. |
| Kết quả thao tác ghi chưa rõ | Luồng hiện có hỏi người dùng kiểm tra lại danh sách. Yêu cầu xác minh là GET. |

Bản đọc chỉ nằm trong state của màn hình đang mở. Điều này cho phép giữ dữ liệu trong lần làm mới cùng truy vấn và luôn đọc lại từ Django khi quay lại một màn hình. Ngay sau khi ghi, các dòng đang giữ có thể vẫn chứa giá trị trước thao tác đến khi GET thành công. Giao diện đánh dấu trạng thái đó và chặn chỉnh sửa các dòng đang chờ xác nhận.

## Kết quả kiểm thử

| Ca | Kết quả thực tế |
| --- | --- |
| Đồng bộ sau lỗi tải lại | POST Vocabulary được Django xác nhận. GET kế tiếp mô phỏng mất kết nối ở trình duyệt. Danh sách cũ và thông báo đã lưu vẫn hiển thị. Hai lần bấm thử lại gửi đúng một GET và trả về từ mới. |
| Vocabulary CRUD | Thêm, sửa, xóa trên giao diện. Chuyển sang Dashboard và quay lại, rồi F5. Danh sách và kết quả khớp backend. |
| Phản hồi sai thứ tự | Giữ phản hồi thật cho `sample-21`, đổi sang `sample-20`. DevTools ghi nhận hủy yêu cầu cũ. Danh sách chỉ có kết quả truy vấn mới. |
| Goal và Session lên Dashboard | Đổi mục tiêu từ 40 lên 50 phút. Thêm 15 phút học cho tổng 40 phút. Dashboard hiển thị 80% và giữ đúng số liệu sau F5. |
| Logout khi có GET đang chờ | Giữ phản hồi Dashboard của A rồi đăng xuất. DevTools ghi nhận hủy GET. B đăng nhập và thấy mục tiêu 30 phút, tiến độ 0% và Vocabulary trống. |

Chrome 158 và Edge 158 đều đạt 5 nhóm trên SQLite QA riêng, không có ngoại lệ JavaScript chưa xử lý trong các ca trên. Chrome đạt hồi quy Dashboard/Vocabulary, Daily Goals và Study Sessions, gồm ca phản hồi danh sách cũ thiếu `timezone`. Frontend lint, production build, 12/12 kiểm tra API, 254/254 bài Django và `git diff --check` đều đạt.

## Chạy double-check trong PowerShell

Chạy tại thư mục gốc dự án trong ba cửa sổ. Giữ hai cửa sổ đầu chạy.

```powershell
.\.venv\Scripts\python.exe frontend/scripts/run-auth-qa.py --instance fe047-review --port 8150 --frontend-origin http://127.0.0.1:5220 --init
```

```powershell
$env:DEV_API_TARGET = 'http://127.0.0.1:8150'
npm.cmd --prefix frontend run build
npm.cmd --prefix frontend run preview -- --host 127.0.0.1 --port 5220 --strictPort
```

```powershell
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files/Google/Chrome/Application/chrome.exe' http://127.0.0.1:5220 fe047-review
```

Kết quả mong đợi là 5 dòng `PASS`. Để chạy Edge, thay đường dẫn trình duyệt bằng `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`.
