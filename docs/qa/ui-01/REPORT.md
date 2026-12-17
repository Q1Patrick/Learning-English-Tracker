# UI-01 · Báo cáo bàn giao

Nhánh `feat/ui-01-motion-redesign` dựa trên `6ef56bc`, commit chứa FE-04. Phạm vi triển khai bao gồm giao diện, các truy vấn chỉ đọc được duyệt và kiểm thử trên hai SQLite QA riêng trong Temp. Trạng thái bàn giao là **REVIEW**.

| Task | Kết quả | Mã nguồn chính |
| --- | --- | --- |
| UI-01.2 | Tokens, banner, thanh/vòng tiến độ, skeleton, quy tắc chuyển động và reduced motion | `frontend/src/shared/styles/` và `frontend/src/shared/ui/` |
| UI-01.3 | Sidebar navy, nhãn tiếng Việt, nhóm tính năng tương lai, Header và popup tìm trang | `frontend/src/app/layouts/` |
| UI-01.4 | Home có hero, CTA theo phiên, bốn công cụ, phần cách hoạt động và footer | `frontend/src/features/home/` |
| UI-01.5 | Dashboard dùng dữ liệu hôm nay, tổng tuần và bảng hoạt động. Số liệu đếm tăng và vòng tiến độ dùng giá trị Django. | `frontend/src/features/dashboard/` |
| UI-01.6 | Vocabulary có banner, badge ghi nhớ, hàng desktop và card hẹp. Các thao tác thêm, sửa và xóa dùng editor hiện có. | `frontend/src/features/vocabulary/` |
| UI-01.7 | Goals dùng tiến độ hôm nay từ Dashboard, truy vấn khoảng ngày và phản hồi hoàn thành sau kết quả thật. Lịch sử hiển thị các mục tiêu đã đặt. | `frontend/src/features/goals/` |
| UI-01.8 | Study Sessions có hàng desktop, badge kỹ năng và tìm nội dung ghi chú trên Django kèm bộ lọc hiện có. | `frontend/src/features/study-sessions/` |
| UI-01.9 | Profile ở chế độ xem. Statistics, Quiz và AI Feedback có bản thiết kế HTML riêng. | `frontend/src/features/profile/` và [bản xem trước](../../design/ui-01-previews.html) |
| UI-01.10 | Chạy kiểm tra build, API, Django và trình duyệt trên môi trường QA. | `frontend/scripts/check-redesign-browser.mjs` và bộ FE-03/FE-04 có sẵn |

Đối chiếu ảnh tham chiếu, Home giữ bố cục công khai. Dashboard giữ chỉ số theo phút và phân bổ hoạt động trong ngày. Goals hiển thị tiến độ theo phút cùng danh sách mục tiêu đã đặt. Nghiên cứu streak, biểu đồ phút qua nhiều kỳ, lịch sử hoàn thành, phát âm và thông báo cần nguồn dữ liệu hoặc tích hợp riêng. Màn hình xem trước chỉ mô tả các khu vực dự kiến. Dialog giữ cách đóng native để bàn phím nhận lại focus ngay.

| Kiểm tra | Kết quả |
| --- | --- |
| Build production, Oxlint, `git diff --check` | PASS |
| `scripts/verify.py` | PASS 254 bài Django, kiểm tra migration trên SQLite dùng một lần và import production |
| `check:api` | PASS 12/12 qua Vite và Django loopback |
| FE-03 | PASS 8 nhóm trên Chrome 158. Có đăng ký, xác thực, khôi phục phiên, hết phiên, Profile và Logout nhiều tab. |
| FE-04 `--ui`, đồng bộ và `--security` | PASS 15 nhóm trên Edge 158. Có 27 lần Escape và 9 lần Hủy trong ba editor, trạng thái tải/lỗi/trống, hủy request cũ, quyền sở hữu và CSRF. |
| `--redesign` | PASS 6 nhóm trên Edge 158. Kiểm 36 cặp trang và chiều rộng, CTA theo phiên, số cuối khi reduced motion, lọc ngày và tìm ghi chú sau reload, hoàn thành mục tiêu sau khi lưu và ba bản xem trước. |
| Hiệu năng khi tải Home | Tổng layout shift ngoài tương tác là 0,000 ở 1440 và 390px trong lượt đo Edge loopback. Đây là số đo tải trang trong môi trường QA. |
| Thiết bị cảm ứng thật, Safari/Firefox, trình đọc màn hình thật và staging | NOT RUN |

Các mốc responsive là 375, 390, 768, 1024, 1440 và 1920px. Bundle JavaScript gzip tăng từ 112,37 kB lên 115,43 kB và CSS gzip tăng từ 6,08 kB lên 8,79 kB. Minh họa Home được tải riêng, 49,69 kB. Báo cáo FE-04.9 về cache dữ liệu riêng tiếp tục áp dụng khi triển khai.

Minh chứng gồm [Home trước](screenshots/home-before-1440.png), [Home sau trên desktop](screenshots/home-after-1440.png), [Home sau trên mobile](screenshots/home-after-390.png), [Dashboard sau](screenshots/dashboard-after-1440.png) và [preview](screenshots/future-previews-1440.png). Ảnh Dashboard thay email QA bằng nhãn «Tài khoản QA» lúc chụp.

## Chạy lại tại gốc repository

```powershell
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
git status --short --branch
git diff --check
.\.venv\Scripts\python.exe scripts/verify.py
```

Mở hai terminal cho Django QA và Vite preview. Dùng tên instance riêng nếu muốn tạo SQLite QA mới.

```powershell
.\.venv\Scripts\python.exe frontend/scripts/run-auth-qa.py --instance fe047-ui01 --init --port 8159 --frontend-origin http://127.0.0.1:5229
```

```powershell
$env:DEV_API_TARGET = 'http://127.0.0.1:8159'
npm.cmd --prefix frontend run preview -- --host 127.0.0.1 --port 5229 --strictPort
```

Khi cả hai server chạy, dùng terminal thứ ba.

```powershell
$env:API_VERIFY_BASE_URL = 'http://127.0.0.1:5229/api/v1/'
npm.cmd --prefix frontend run check:api
$browserPath = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
node frontend/scripts/check-auth-browser.mjs $browserPath http://127.0.0.1:5229 fe047-ui01 --redesign
node frontend/scripts/check-auth-browser.mjs $browserPath http://127.0.0.1:5229 fe047-ui01 --ui
node frontend/scripts/check-auth-browser.mjs $browserPath http://127.0.0.1:5229 fe047-ui01
node frontend/scripts/check-auth-browser.mjs $browserPath http://127.0.0.1:5229 fe047-ui01 --security
```

Lượt FE-03 dùng Django QA đặt `--session-idle-seconds 12` và một instance riêng. Khi chạy bộ FE-03, truyền đường dẫn trình duyệt và URL Vite của instance này, bỏ hai đối số cuối dùng để chọn bộ FE-04.
