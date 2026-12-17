# FE-05.6 — Flashcard & Active Recall

**REVIEW · 13/12/2026 · `feat/fe-05.2-quiz`**

Người học mở **Flashcard** ở thanh bên hoặc **Ôn tập với Flashcard** trên trang Từ vựng. Trang `/vocabulary/review` yêu cầu đăng nhập. Từ thêm hôm nay đến hạn vào ngày mai theo múi giờ hồ sơ. Từ quá hạn vẫn chờ ôn.

## Trải nghiệm và bằng chứng

| Màn hình | Desktop | Mobile |
| --- | --- | --- |
| Tổng quan số từ đến hạn, quá hạn và đã ôn | [1440 px](screenshots/overview-1440.png) | [390 px](screenshots/overview-390.png) |
| Mặt trước chỉ có từ và từ loại | [1440 px](screenshots/front-1440.png) | [390 px](screenshots/front-390.png) |
| Mặt sau gồm nghĩa và các trường có dữ liệu | [1440 px](screenshots/answer-1440.png) | [390 px](screenshots/answer-390.png) |
| Hoàn thành và ngày hẹn sớm nhất của các thẻ vừa ôn | [1440 px](screenshots/complete-1440.png) | [390 px](screenshots/complete-390.png) |

Bấm thẻ hoặc nhấn **Space** hay **Enter** khi thẻ có tiêu điểm. Sau khi xem đáp án, chọn mức ghi nhớ bằng nút hoặc phím **1** Again, **2** Hard, **3** Good, **4** Easy. Phím số chỉ áp dụng khi tiêu điểm nằm trong vùng thẻ. Dùng Tab để chuyển qua các nút. Chuyển động lật, trượt, thanh tiến độ và dấu kiểm dùng thời lượng của UI-01, bao gồm chế độ giảm chuyển động.

**Tạm dừng** trở về tổng quan. Khi bắt đầu lại, tiến độ của lượt mới tính từ các từ còn đến hạn. Kết quả từng thẻ đã lưu vẫn nằm trong lịch sử. Ảnh minh chứng bắt đầu với 24 từ. Người kiểm thử đã chấm một từ trước khi tạm dừng và chấm một từ ở tab khác. Màn hình hoàn thành vì vậy tổng kết 22 thẻ trong lượt cuối, còn tổng cả ngày là 24.

## Tích hợp và dữ liệu

| API | Cách dùng |
| --- | --- |
| `GET /api/v1/vocabulary/review/summary/` | Đọc ngày, thời gian máy chủ, mốc chuyển ngày và bộ đếm. Tổng quan đọc lại lúc sang ngày hoặc khi tab hiển thị trở lại. |
| `GET /api/v1/vocabulary/review/due/?page_size=20` | Lấy thẻ cũ nhất trước. Khi ôn xong nhóm đang hiển thị, luôn lấy trang đầu vì mỗi lần lưu làm danh sách thu ngắn. Chỉ thông báo hoàn thành sau khi API trả về danh sách trống. |
| `POST /api/v1/vocabulary/{id}/review/` | Gửi `{"rating":"good","schedule_version":0}` với session, CSRF và `Idempotency-Key` UUID. Đối chiếu từ, mức đánh giá, phiên bản mới và ngày hẹn trước khi chuyển thẻ. |
| `GET /api/v1/vocabulary/review/history/` | Bộ kiểm thử đối chiếu số lượt đã ghi. Trang ôn không tải lịch sử để tính tiến độ. |

- Chặn bấm lặp và tạm dừng khi đang ghi. Nếu mất phản hồi thì **Thử lưu lại** gửi lại cùng khóa, nội dung và phiên bản. Giữ khóa trong bộ nhớ của thẻ hiện tại. Khi tải lại trang, Django vẫn bảo vệ từng phiên bản lịch. Nếu thẻ bị xóa hoặc tab khác đã chấm, **Tải lại danh sách** lấy hàng đợi hiện tại.
- Component theo mã tài khoản. Khi rời trang, hủy lần đọc và bỏ qua kết quả cũ. Yêu cầu ghi đã đến máy chủ vẫn có thể hoàn tất. Kiểm tra hàng đợi khi mở lại trang. Web không lưu thẻ vào Web Storage.
- Dùng [API FE-05.4](../../API.md#vocabulary-review) và [lịch FE-05.5](../fe-05.5/REPORT.md). FE-05.6 không thêm schema, migration hoặc thư viện. Giữ nguyên mức mastery và thời lượng học. Không chạy migration trên dữ liệu học thật.

## Các tệp chính

- [Tính năng React](../../../frontend/src/features/vocabulary-review/) gồm API, trang tổng quan, phiên ôn, thẻ, điều khiển đánh giá, hiệu ứng và bố cục.
- [Router và điều hướng](../../../frontend/src/app/), [đường dẫn cần đăng nhập](../../../frontend/src/features/auth/protected-routes.ts), [biểu tượng thẻ](../../../frontend/src/assets/layout/review.svg) và [trang Từ vựng](../../../frontend/src/features/vocabulary/VocabularyPage.tsx) mở cùng một trang ôn.
- [Bộ kiểm thử](../../../frontend/scripts/check-review-browser.mjs) dùng [trình chạy trình duyệt](../../../frontend/scripts/check-auth-browser.mjs) và [script tạo dữ liệu QA](../../../frontend/scripts/seed-learning-qa.py) giới hạn trong SQLite QA riêng.

## Kết quả kiểm thử

| Kiểm tra | Kết quả |
| --- | --- |
| Chrome 158 và Edge 159 | **PASS 7/7 nhóm mỗi trình duyệt** trên production build qua Vite và Django. Đăng nhập, điều hướng, hai mặt thẻ, phím tắt, giảm chuyển động, tạm dừng và tiếp tục sau reload. |
| Kích thước và tương tác | **PASS** 320, 390, 768, 1024, 1440 px. Kiểm tra từ 148 ký tự, ghi chú dài, chiều cao nút tối thiểu 44 px và thao tác chạm mô phỏng ở 390 × 740 px. |
| Mạng và cạnh tranh | **PASS**. Giữ phản hồi `201` rồi ngắt kết nối, tiến độ vẫn bằng 0. Thử lại nhận `200` và chỉ có một lượt trong lịch sử. Hai tab chấm cùng phiên bản chỉ ghi một lần. Mất kết nối khi kiểm tra thẻ cuối chỉ cần thử lại GET. |
| Phân trang và tài khoản | **PASS**. 21 từ đến hạn hôm nay và 3 từ quá hạn, 1 từ mai mới đến hạn. Sau khi ôn có 24 lượt, 0 từ còn đến hạn. Đăng xuất ẩn thẻ ở tab còn lại. Tài khoản B không có lịch sử của A. |
| Hồi quy và build | **PASS** 5/5 nhóm FE-04 trên Edge, 12/12 kiểm tra API, 282/282 bài Django, Ruff, lint và build. |
| Thiết bị thật, trình đọc màn hình, Safari, Firefox và PostgreSQL | **NOT RUN**. Giới hạn nghiệm thu ở hai trình duyệt Chromium và SQLite local. |

## Lệnh double-check

Chạy từ thư mục gốc repo. Dùng ba cửa sổ PowerShell nếu muốn thử ngay với thẻ đến hạn. Instance QA tách khỏi tài khoản học và tắt OpenAI.

**Cửa sổ 1 · Backend QA**

```powershell
.\.venv\Scripts\python.exe -B frontend/scripts/run-auth-qa.py --instance fe056-review-qa --init --port 8187 --frontend-origin http://127.0.0.1:5257
```

**Cửa sổ 2 · Frontend**

```powershell
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
$env:DEV_API_TARGET = 'http://127.0.0.1:8187'
npm.cmd --prefix frontend run preview -- --host 127.0.0.1 --port 5257 --strictPort
```

**Cửa sổ 3 · Thử bằng tay**

```powershell
.\.venv\Scripts\python.exe -B frontend/scripts/seed-learning-qa.py --instance fe056-review-qa
```

Mở [Flashcard QA](http://127.0.0.1:5257/vocabulary/review) và dùng `emailA` cùng `password` vừa tạo. Thẻ đầu là `accomplish`, thẻ thứ hai cố tình dùng chuỗi dài để kiểm tra xuống dòng. Dùng `emailB` để kiểm tra trạng thái trống. Mỗi lần chạy seed tạo một cặp tài khoản QA mới. Chỉ chạy lệnh này khi cần dữ liệu kiểm thử.

**Cửa sổ 3 · Kiểm thử tự động**

```powershell
$env:API_VERIFY_BASE_URL = 'http://127.0.0.1:5257/api/v1/'
npm.cmd --prefix frontend run check:api
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files/Google/Chrome/Application/chrome.exe' http://127.0.0.1:5257 fe056-review-qa --review
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' http://127.0.0.1:5257 fe056-review-qa --review
.\.venv\Scripts\python.exe -B scripts/verify.py
git diff --check
git status --short --branch
```

## Kết luận

Đủ điều kiện review local. Có thể gỡ riêng route, điều hướng và module Flashcard để quay lại UI trước đó, giữ nguyên lịch và lịch sử phía Django. Tiếp theo là **FE-05.7 — Smart Reminder & Notification**. Cần thống nhất giờ nhắc mặc định và cách ghi nhận đã đọc trước khi bổ sung dữ liệu lưu riêng.
