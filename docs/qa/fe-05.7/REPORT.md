# FE-05.7 — Smart Reminder & Notification

**REVIEW** · `feat/fe-05.2-quiz` · 13/12/2026 · Kiểm tra local trên SQLite QA riêng

## 1. Mục tiêu

Người học thấy số từ cần ôn ngay sau đăng nhập và có thể mở Flashcard từ chuông. Web nhắc lúc 21:00 theo múi giờ trong hồ sơ nếu vẫn còn từ cần ôn.

## 2. Công việc đã thực hiện

- Chuông hiển thị tổng số từ đến hạn. Mở chuông để xem chi tiết, sau đó bấm **Ôn tập ngay** để tới trang ôn. Trên trang này, chọn **Bắt đầu ôn tập**.
- Khi mở chuông, nhãn đổi thành **Đã đọc** và số từ vẫn giữ nguyên. Khi đánh giá thẻ hoặc xóa từ, web đọc lại số liệu từ Django. Sau lượt cuối, chuông bỏ số đếm và báo hoàn thành.
- Web tải lại lịch khi quay lại tab, có mạng trở lại, đến giờ nhắc hoặc qua nửa đêm. Nếu tab bị ẩn lúc 21:00, lời nhắc chờ tới khi người dùng quay lại. Trên trang ôn, web không bật thêm hộp nhắc.
- Lời nhắc buổi tối độc lập với việc đọc thông báo ban ngày. Khi tải lại hoặc mở nhiều tab, chỉ tab nhận được quyền hiển thị mới bật hộp nhắc. Khi thoát phiên, web hủy yêu cầu đang chờ và tháo giao diện của tài khoản cũ.
- Giao diện hỗ trợ bàn phím, màn hình nhỏ và tùy chọn giảm chuyển động. Khi mất kết nối, web cảnh báo số liệu cũ và cho thử lại.

## 3. Tệp thay đổi

| Phạm vi | Tệp và vai trò |
|---|---|
| `apps/vocabulary/` | `review_services.py`, `review_serializers.py`, `review_views.py`, `urls.py` tính giờ, xác thực và xử lý cờ đã đọc |
| `frontend/src/app/layouts/` | `Header.tsx`, `MainLayout.tsx`, `layouts.css` bật chuông và giới hạn dữ liệu theo tài khoản |
| `frontend/src/features/vocabulary-review/` | `api.ts`, `ReviewSummaryProvider.tsx`, `useReviewSummary.ts`, `reviewChanges.ts`, `VocabularyReviewPage.tsx` chia sẻ kết quả tổng hợp và làm mới sau khi ghi |
| Cùng thư mục | `ReviewNotifications.tsx`, `useReviewNotice.ts`, `notifications.css` hiển thị chuông, danh sách, lời nhắc và trạng thái đã đọc |
| `frontend/src/features/vocabulary/api.ts` | Cập nhật tổng sau khi xóa từ |
| Kiểm thử | `tests/test_vocabulary_review_api.py` và các tệp trong `frontend/scripts/` gồm `run-auth-qa.py`, `seed-learning-qa.py`, `check-auth-browser.mjs`, `check-reminder-browser.mjs` |
| Tài liệu | `docs/API.md`, `frontend/README.md`, `TASKS.md`, `PROGRESS.md` và báo cáo này |

## 4. API

- `GET /api/v1/vocabulary/review/summary/` bổ sung `user_id`, `reminder_at` và `notice_state`. Web đối chiếu tài khoản với phiên và dùng chênh lệch thời gian máy chủ để đặt hẹn.
- `POST /api/v1/vocabulary/review/reminder/` nhận `user_id`, `date`, `evening` và `action`. Thao tác `claim` xin quyền hiển thị một lần, `read` ghi nhận đã đọc. Kết quả trả hai cờ `show` và `read`. Cả hai API dùng xác thực thụ động và không gia hạn phiên. POST bằng cookie yêu cầu CSRF.
- Các thao tác đánh giá và xóa giữ nguyên hợp đồng. Nếu mất phản hồi ghi, chuông đối chiếu với máy chủ. [Chi tiết hợp đồng](../../API.md#vocabulary-review)

## 5. Dữ liệu

Không thêm model, migration hay ràng buộc. Dùng lịch ôn FE-05.4 và cách tính ngày FE-05.5. Chỉ áp dụng các migration hiện có vào SQLite QA cách ly. Django giữ cờ tạm trong cache tối đa 48 giờ theo tài khoản, ngày và trước hoặc sau giờ nhắc. Web không lưu số liệu học trong Web Storage.

## 6. Kết quả kiểm thử

| Kiểm tra | Kết quả |
|---|---|
| Django API ôn tập | PASS 17/17, gồm quyền sở hữu, phiên, CSRF, ngày đổi giờ mùa hè, qua ngày, nhận lời nhắc và đọc |
| `scripts/verify.py` | PASS 285/285 trên Python 3.12.10, kiểm tra migration, Ruff, coverage và cấu hình triển khai |
| Frontend | PASS lint, build production và 12/12 kiểm tra API client |
| FE-05.7 trên Chrome 158 và Edge 159 | PASS 7/7 nhóm trên mỗi trình duyệt |
| Flashcard trên Edge | PASS 7/7 nhóm, gồm gửi lại khi mất phản hồi, xung đột phiên bản và chuyển nhóm thẻ |
| Hồi quy FE-04 trên Edge | PASS 5/5 nhóm đồng bộ và 4/4 nhóm bảo mật |
| Điện thoại vật lý, Safari, Firefox, triển khai nhiều tiến trình | NOT VERIFIED |

## 7. Bằng chứng

QA dùng tài khoản A có 3 từ đến hạn hôm nay, trong đó 2 từ được học hôm qua, và 1 từ quá hạn. Tổng trên chuông là **4**. Đã đối chiếu chuỗi **4 → 3 → 2 → 1 → 0** khi chấm bốn thẻ. Tài khoản B chưa học từ nào, dùng múi giờ khác và không nhận dữ liệu của A.

Hai trình duyệt đều qua các tình huống đăng nhập, Enter/Escape, qua 21:00 khi tab đang mở hoặc đang ẩn, tải lại, quay lại tab, gián đoạn một GET, bấm thử lại, đổi tài khoản và đồng bộ hai tab. Kiểm tra bố cục tại 320, 390, 768, 1024 và 1440 px. Ảnh dùng nhãn tài khoản QA để ẩn email.

[Chuông trên desktop](screenshots/dropdown-1440.png) · [Chuông trên mobile](screenshots/dropdown-390.png) · [Lời nhắc lúc 21:00](screenshots/reminder.png) · [Ôn hết từ](screenshots/complete.png)

## 8. Giới hạn và đề xuất

- Chỉ nhắc trong web. Khi đóng website, không có Web Push hoặc email.
- Cache mặc định chỉ hoạt động trong một tiến trình. Nếu khởi động lại Django, cache bị thu hồi hoặc dùng nhiều tiến trình độc lập, trạng thái đã đọc có thể mất và lời nhắc có thể lặp. Nếu tab đóng sau khi nhận quyền nhưng trước khi hiển thị, chuông vẫn giữ số từ.
- Nếu cần cá nhân hóa, đề xuất một trường giờ địa phương trên hồ sơ, mặc định 21:00 và dùng múi giờ hiện có. Nếu cần đồng bộ trạng thái lâu dài, đề xuất lưu ngày, thời điểm đã nhắc và đã đọc theo tài khoản. Các thay đổi lưu trữ này chờ duyệt riêng.
- Cần chạy cùng phiên bản backend và frontend để có ba trường summary mới. Chưa áp dụng migration FE-05.4 trên cơ sở dữ liệu người học.

## 9. Kiến thức áp dụng

React Context giúp chuông và Flashcard dùng chung một kết quả. Khi có thay đổi, yêu cầu đọc cũ bị hủy để số liệu không bị ghi đè. BroadcastChannel chỉ gửi tín hiệu tải lại. Django tính từng mốc giờ theo lịch địa phương, kể cả ngày dài 23 hoặc 25 giờ. Thao tác `cache.add` chỉ thành công ở lần đầu thêm khóa nên hai tab cùng đọc một lịch có thể phân xử tab nào hiện lời nhắc.

## 10. Lệnh double-check

Chạy từ thư mục gốc dự án trong ba cửa sổ PowerShell. Các lệnh tạo môi trường QA riêng trong Temp.

**Cửa sổ 1 · Django QA**

```powershell
.\.venv\Scripts\python.exe -B frontend/scripts/run-auth-qa.py --instance fe057-reminder-qa --init --port 8189 --frontend-origin http://127.0.0.1:5259 --reminder-clock
```

**Cửa sổ 2 · Web**

```powershell
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
$env:DEV_API_TARGET = 'http://127.0.0.1:8189'
npm.cmd --prefix frontend run preview -- --host 127.0.0.1 --port 5259 --strictPort
```

**Cửa sổ 3 · Tạo tài khoản để thử bằng tay**

```powershell
.\.venv\Scripts\python.exe -B frontend/scripts/seed-learning-qa.py --instance fe057-reminder-qa
```

Mở [Dashboard QA](http://127.0.0.1:5259/dashboard) và dùng `emailA` cùng `password` vừa tạo. Để yên khoảng 6 giây để thấy lời nhắc. Thử F5, sau đó mở chuông và ôn từng thẻ. Dùng `emailB` để kiểm tra tài khoản trống. Mỗi lần chạy seed tạo cặp tài khoản mới.

Cờ `--reminder-clock` chỉ dành cho QA `fe057-`. Đồng hồ của summary và reminder bắt đầu lúc 20:59:54 cho mỗi tài khoản, sau đó dừng ở 21:01. Lịch học và các lần chấm vẫn dùng dữ liệu Django. Bỏ cờ này khi cần dùng giờ thực.

**Cửa sổ 3 · Kiểm thử tự động**

```powershell
$env:API_VERIFY_BASE_URL = 'http://127.0.0.1:5259/api/v1/'
npm.cmd --prefix frontend run check:api
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files/Google/Chrome/Application/chrome.exe' http://127.0.0.1:5259 fe057-reminder-qa --reminder
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' http://127.0.0.1:5259 fe057-reminder-qa --reminder
.\.venv\Scripts\python.exe -B manage.py test tests.test_vocabulary_review_api --settings=config.settings.test --noinput
.\.venv\Scripts\python.exe -B scripts/verify.py
git diff --check
git status --short --branch
```

Bộ kiểm thử trình duyệt tự tạo tài khoản riêng. Dùng Ctrl+C ở hai cửa sổ chạy server sau khi kiểm tra.

## 11. Kết luận

Đủ điều kiện review local cho phiên bản nhắc trong ứng dụng. Có thể gỡ giao diện và API nhắc mà vẫn giữ lịch cùng lịch sử ôn. Chưa commit, push hay triển khai lên máy chủ thật.

## 12. Nhiệm vụ tiếp theo

**FE-05.8 — Advanced Statistics**. Kiểm tra các API Dashboard, từ vựng, lịch sử ôn và Quiz trước khi bổ sung truy vấn tổng hợp. Dùng lại summary cho thẻ ôn tập trên Dashboard. Tránh tải toàn bộ lịch sử về trình duyệt để tính thống kê.
