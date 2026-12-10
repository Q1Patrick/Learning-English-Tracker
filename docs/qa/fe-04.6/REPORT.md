# FE-04.6 — Thống kê Dashboard

**Đạt kiểm thử cục bộ ngày 09/12/2026.** Dashboard giữ luồng mục tiêu của FE-04.3 và đọc lịch sử do FE-04.5 ghi thông qua API thống kê hiện có. Mở lại `/dashboard` hoặc F5 tải một phản hồi mới từ Django.

## Đối chiếu giao diện với API

`GET /api/v1/statistic/dashboard/` trả `{ success, data }`. Trình duyệt định dạng các giá trị trong `data` để hiển thị.

| Giao diện | Trường API | Phạm vi |
| --- | --- | --- |
| Đã học | `studied_minutes` | Tổng phút trong ngày hồ sơ |
| Mục tiêu | `target_minutes` | Mục tiêu của ngày, hoặc mặc định của hồ sơ/hệ thống khi chưa đặt |
| Còn lại | `remaining_minutes` | Số phút còn lại, bằng 0 khi đạt hoặc vượt mục tiêu |
| Hoàn thành mục tiêu | `progress_percent` | Phần trăm Django đã tính và giới hạn 0–100 |
| Số phiên học | `sessions_count` | Số buổi trong ngày hồ sơ |
| Tổng thời gian tuần này | `week_minutes` | Từ thứ Hai đến hết ngày hiện tại theo múi giờ hồ sơ |
| Hoạt động hôm nay | `activity_breakdown[].activity_type`, `.minutes`, `.sessions` | Phút và số buổi theo từng kỹ năng trong ngày. Danh sách rỗng hiện thông báo trong khối hoạt động. |
| Ngày và múi giờ | `date`, `timezone` | Ngày lịch và tên múi giờ do Django trả về |

## Kết quả trên dữ liệu Django QA

Tài khoản A dùng `Asia/Ho_Chi_Minh`, có mục tiêu ngày 40 phút và một buổi Đọc 25 phút. Buổi Nghe 10 phút vào 23:59 của ngày trước chỉ thuộc tổng tuần nếu ngày trước nằm trong tuần hiện tại. Tổng tuần ban đầu ký hiệu **W**, bằng 25 phút vào thứ Hai và 35 phút vào những ngày khác.

| Thao tác | Đã học / mục tiêu / còn lại | Tiến độ | Số buổi | Tuần | Hoạt động hôm nay |
| --- | --- | --- | --- | --- | --- |
| Mở Dashboard A | 25 / 40 / 15 phút | 62,5% | 1 | W | Đọc 25 phút, 1 buổi |
| Tạo buổi Viết 20 phút lúc 00:15 theo giờ hồ sơ, mở lại Dashboard | 45 / 40 / 0 phút | 100% | 2 | W + 20 | Đọc 25 phút, 1 buổi. Viết 20 phút, 1 buổi. |
| Sửa buổi thành Đọc 10 phút, mở lại Dashboard rồi F5 | 35 / 40 / 5 phút | 87,5% | 2 | W + 10 | Đọc 35 phút, 2 buổi |
| Xóa buổi vừa tạo, mở lại Dashboard | 25 / 40 / 15 phút | 62,5% | 1 | W | Đọc 25 phút, 1 buổi |
| Đăng xuất và mở Dashboard của B (`America/Los_Angeles`) | 0 / 30 / 30 phút | 0% | 0 | 0 | “Bạn chưa có buổi học nào hôm nay.” |

- Chrome 158 và Edge 158 đều đạt 5 nhóm kiểm thử. Trình duyệt chạy với múi giờ `Pacific/Honolulu` để kiểm tra ngày hiển thị theo hồ sơ. Bố cục được kiểm ở 1440 px và 320 px.
- Trạng thái tải hiển thị khi yêu cầu đang chờ. Khi mất kết nối, Dashboard hiện lỗi và tải lại đúng số liệu khi bấm **Thử lại**.
- Hồi quy FE-04.3 đạt trên Chrome, gồm tạo, sửa, xóa mục tiêu và đọc lại chỉ số Dashboard. Hồi quy FE-04.5 đạt trên Chrome, gồm CRUD, đối chiếu SQLite và lọc khi phản hồi danh sách thiếu `timezone`.
- `scripts/verify.py` đạt 254/254 bài Django. Lint, build và kiểm tra API 12/12 đều đạt. Hai tài khoản và các buổi kiểm thử được tạo trong SQLite QA riêng.

## Đối chiếu với Figma

Đã xem frame Dashboard desktop. Thẻ **Today's Goal** có dữ liệu thật cho mục tiêu, phút đã học và phần trăm hoàn thành. **Study Time** có tổng phút tuần. Các phần dưới đây cần dữ liệu bổ sung để hiển thị như thiết kế. [Frame Dashboard `32:157`](https://www.figma.com/design/7Z0gBaqUE3W6tWMFcRgnUP/Learning-English-Tracker?node-id=32-157)

| Thành phần trong Figma | Dữ liệu cần bổ sung |
| --- | --- |
| Study Time, “+12% from last week” | Tổng tuần trước và quy ước so sánh theo kỳ |
| Biểu đồ Study Time từng ngày và bộ chọn khoảng thời gian | Chuỗi tổng phút theo ngày. `week_minutes` chỉ có một tổng. |
| Vocabulary Learned và số từ tăng hôm nay | Định nghĩa từ đã học và lịch sử ghi nhận theo ngày. Danh sách từ vựng hiện có không cung cấp chỉ số này. |
| Study Streak | Quy tắc tính chuỗi và số ngày liên tiếp theo múi giờ hồ sơ |
| Overall Progress hướng tới trình độ tiếp theo | Thước đo tiến độ theo trình độ. `progress_percent` hiện đo mục tiêu phút của hôm nay. |
| Today's Goals dưới dạng checklist | Danh sách nhiệm vụ trong ngày và trạng thái hoàn thành từng mục. Daily Goals hiện lưu mục tiêu phút và ghi chú của ngày. |
| Recent Activity gồm từ vựng, buổi học và mục tiêu | Dòng thời gian hợp nhất các sự kiện của ba nguồn |

## Chạy double-check trong PowerShell

Mở ba cửa sổ ở thư mục gốc dự án. Giữ hai cửa sổ đầu chạy khi kiểm thử.

```powershell
.\.venv\Scripts\python.exe frontend/scripts/run-auth-qa.py --instance fe046-review --init --port 8146 --frontend-origin http://127.0.0.1:5216
```

```powershell
$env:DEV_API_TARGET = 'http://127.0.0.1:8146'
npm.cmd --prefix frontend run build
npm.cmd --prefix frontend run preview -- --host 127.0.0.1 --port 5216 --strictPort
```

```powershell
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files/Google/Chrome/Application/chrome.exe' http://127.0.0.1:5216 fe046-review
```

Lệnh in 5 dòng `PASS`. Để chạy trên Edge, thay đường dẫn executable bằng `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`.

Để thử tay, chạy lệnh sau và dùng tài khoản được in ra để đăng nhập ở `http://127.0.0.1:5216/dashboard`. Có thể xem JSON tại `/api/v1/statistic/dashboard/` trên cùng origin sau khi đăng nhập hoặc trong tab Network. Tạo, sửa và xóa buổi học theo bảng kiểm thử ở trên, sau đó mở lại Dashboard để đối chiếu. Đăng nhập B để kiểm trạng thái trống.

```powershell
.\.venv\Scripts\python.exe frontend/scripts/seed-learning-qa.py --instance fe046-review
```
