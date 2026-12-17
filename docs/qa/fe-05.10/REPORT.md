# FE-05.10 — Kiểm thử, bảo mật và nghiệm thu

**REVIEW** · 14/12/2026 · `feat/fe-05.2-quiz` · HEAD tại thời điểm kiểm tra `14c17a2` cùng thay đổi trong thư mục làm việc

**Kết quả QA** · Chrome 18/18 bộ, Edge 6/6 bộ FE-05, API client 12/12, Django 292/292. Lint và production build đạt. **BLOCKED** riêng phần chấm bài bằng OpenAI thật vì tiến trình thiếu `OPENAI_API_KEY` và `OPENAI_MODEL`. Chưa xác nhận nghiệm thu toàn bộ FE-05 với dịch vụ thật.

## 1. Mục tiêu

Đánh giá các chức năng mới và hồi quy FE-03, FE-04 trên bản dựng production với Django thật và SQLite cách ly. Kiểm tra bảo toàn dữ liệu, quyền truy cập và khả năng khôi phục khi mạng hoặc phiên bị gián đoạn.

## 2. Công việc đã thực hiện

- Dùng chung một lệnh để chạy các bộ kiểm tra sẵn có và kịch bản hai tab. Mỗi bộ có một SQLite mới, hai cổng loopback và hồ sơ trình duyệt riêng. Quá trình kiểm thử xóa cấu hình OpenAI trong môi trường tiến trình con.
- Sửa bài kiểm tra mục tiêu đọc nhầm dòng tiến độ vì hai dòng cùng có lớp `.goals-summary`. Xác định lại dòng tổng số bằng vai trò `status`. Chạy lại ca đó rồi chạy lại cả 18 bộ trên Chrome.
- Kiểm tra header riêng tư, lượt đọc cũ, phiên hết hạn, ảnh desktop và mobile. Thống nhất công cụ chụp ảnh QA, che email và dừng chụp nếu văn bản trên trang còn chứa ký tự @.

## 3. File và phạm vi review

| Nhóm | File và mục đích |
| --- | --- |
| Điều phối kiểm thử | [verify-fe05.py](../../../frontend/scripts/verify-fe05.py) chạy từng bộ hoặc theo nhóm, chờ health check, tắt server kể cả khi bài kiểm tra lỗi và in lệnh chọn lại ca thất bại |
| Trình duyệt | [check-integration-browser.mjs](../../../frontend/scripts/check-integration-browser.mjs), [check-learning-security.mjs](../../../frontend/scripts/check-learning-security.mjs), [check-goals-browser.mjs](../../../frontend/scripts/check-goals-browser.mjs) kiểm tra liên màn hình, header và hồi quy |
| Ảnh | [capture-qa.mjs](../../../frontend/scripts/capture-qa.mjs) dùng chung cho Flashcard, chuông, Thống kê và tích hợp |
| Sản phẩm | [Báo cáo FE-05.9](../fe-05.9/REPORT.md) liệt kê thay đổi React, client HTTP, phiên, view Django và kiểm thử |
| Tài liệu | [README](../../../README.md), [hướng dẫn frontend](../../../frontend/README.md), [API](../../API.md), [TASKS](../../internal/TASKS.md), [PROGRESS](../../internal/PROGRESS.md), [mô tả PR](PR.md) |

## 4. API

[Danh sách method, URL, request và response của luồng tích hợp](../fe-05.9/REPORT.md#4-api-đã-dùng). Bộ `check:api` còn kiểm tra health, query, 401 khi truy cập hồ sơ ẩn danh, validation đăng ký/đăng nhập/refresh, lỗi HTTP 404/406, hủy yêu cầu và giới hạn API root. Tất cả đi qua Vite tới Django trên loopback.

## 5. Database và bảo toàn dữ liệu

FE-05.9 và FE-05.10 giữ nguyên schema đã duyệt tại FE-05.4. Không chạy migration trên dữ liệu người học.

| Kiểm tra | Kết quả và bằng chứng |
| --- | --- |
| SQLite mới | PASS · Django check, makemigrations dry-run, migrate, migrate --check, kiểm tra toàn vẹn và khóa ngoại. Trong một tiến trình SQLite RAM, showmigrations đánh dấu [X] cho Vocabulary 0001, 0002 và 0003. |
| Nâng cấp từ dữ liệu cũ | PASS · [test_vocabulary_review_migrations.py](../../../tests/test_vocabulary_review_migrations.py) kiểm tra dữ liệu cũ trong DB thử nghiệm, ngày hẹn theo hồ sơ và múi giờ mặc định. |
| FK, unique, CHECK, quyền sở hữu | PASS · [test_vocabulary_review_api.py](../../../tests/test_vocabulary_review_api.py) kiểm tra bản ghi sai hoặc trùng, quyền theo chủ từ, xóa từ kéo theo lịch và lịch sử của từ ấy. |
| Giao dịch, cạnh tranh | PASS · Lỗi ghi lịch hoặc lịch sử làm rollback. [Hai yêu cầu đồng thời](../../../tests/test_vocabulary_review_concurrency.py) dùng cùng khóa cho một kết quả, còn dữ liệu xung đột hoặc phiên bản cũ bị từ chối. |
| Ngày ôn | PASS · [Kiểm thử lịch](../../../tests/test_vocabulary_review_scheduling.py) bao gồm ngày mai, quá hạn, 1/3/7/14 ngày, năm nhuận, giao năm, đổi múi giờ và ngày 23/25 giờ. |
| PostgreSQL, bản sao dữ liệu người học, production | NOT RUN · Chưa sử dụng các môi trường này. [Kế hoạch sao lưu và rollback](../fe-05.4/REPORT.md#migration-và-rollback) áp dụng trước khi chuyển dữ liệu thật. |

## 6. Ma trận kiểm thử

Windows, Chrome 158 và Edge 159 headless. Bản dựng chạy qua Vite preview. **PASS** dưới đây áp dụng cho các ca nêu cụ thể. Số bộ trình duyệt và số bài Django được tính riêng.

### Chức năng FE-05 trên Chrome và Edge

| Ca | Phạm vi | Kết quả |
| --- | --- | --- |
| [quiz](../fe-05.2/REPORT.md) | Danh sách, chọn đáp án, câu thiếu, chuyển câu, xác nhận nộp, mất phản hồi 201, gửi lại cùng khóa, điểm và lịch sử | PASS |
| [writing](../fe-05.3/REPORT.md) | Soạn thảo, giới hạn ký tự, provider QA, lỗi cấu hình, timeout, giữ bản nháp, gửi lại, sao chép, lịch sử, giới hạn tần suất | PASS |
| Provider thật | Gửi bài tự do, kiểm tra giữ đúng chủ đề và tên riêng, kiểm tra bản sửa sau F5 | BLOCKED · Chưa gọi OpenAI |
| [flashcard](../fe-05.6/REPORT.md) | Tự nhớ trước khi lật thẻ, cảm ứng mô phỏng, phím 1–4, tạm dừng, tiếp tục, chuyển lô, xung đột hai tab | PASS |
| [reminder](../fe-05.7/REPORT.md) | Qua mốc 21 giờ theo hồ sơ khi tab hiện và ẩn, đọc thông báo, chuyển sang ôn, cập nhật số lượng, mạng gián đoạn | PASS |
| [statistics](../fe-05.8/REPORT.md) | Biểu đồ 7/30 ngày, phân biệt điểm 0 và ngày trống, mức ghi nhớ, lịch sử phân trang, lỗi từng phần | PASS |
| [integration](../fe-05.9/REPORT.md) | Hai tab, hủy phản hồi cũ, Dashboard, chuông, Quiz và AI History, F5, hết phiên và đổi tài khoản | PASS |

### Hồi quy trên Chrome

| Ca của runner | Kết quả |
| --- | --- |
| auth | PASS · Đăng ký, đăng nhập, trang cần xác thực, trực tiếp URL, hồ sơ, tải lại, session cookie, đăng xuất hai tab và khôi phục khi phản hồi chậm |
| learning, writes, filters | PASS · Đọc, thêm, sửa, xóa từ, lỗi trùng, bộ lọc, tìm kiếm, phân trang và phản hồi đến sai thứ tự |
| goals, draft | PASS · Mốc 5–480 phút, trùng ngày, sửa, xóa, mục tiêu mặc định. Gõ thật giữ phiên, để yên quá thời hạn QA dẫn về Login. |
| sessions, dashboard | PASS · Sáu loại hoạt động, UTC, phản hồi cũ thiếu timezone, lọc ngày, điểm 0, tiến độ và tổng tuần sau thêm/sửa/xóa |
| sync, security | PASS · Bảo toàn nội dung hợp lệ khi mất mạng, thử lại, hủy yêu cầu khi đăng xuất, kiểm tra quyền của A/B |
| ui, motion | PASS · Bàn phím, focus, modal, thao tác kép, tải, rỗng, lỗi, khôi phục, co giãn và giảm chuyển động |

### Bảo mật

- **PASS** · 25 bài về phiên. Tám GET có `X-App-User-Id` đúng trả `private, no-store`, không phát lại cookie phiên hoặc kéo dài idle. GET và POST lệch tài khoản bị từ chối dù có CSRF hợp lệ.
- **PASS** · Bốn API học tập từ chối truy cập ẩn danh bằng 401. Ba API ghi từ chối CSRF thiếu hoặc sai bằng 403. Chín thao tác chéo tài khoản trả 404. Kiểm tra riêng với Quiz, AI và Review xác nhận quyền sở hữu.
- **PASS** · Django giới hạn gửi bài viết và trả Retry-After. Test gửi `My name are Alex.` vào chế độ QA xác nhận web giữ bản nháp và không gán bản sửa của câu mẫu.
- **PASS trong phạm vi đã kiểm** · Kiểm tra Console, Web Storage, thuộc tính cookie HttpOnly/Lax và quét `frontend/src`, `frontend/dist` theo tên biến OpenAI và mẫu khóa. Không thấy khóa khớp các mẫu đã quét. Production settings dùng biến thử riêng khi chạy check --deploy và import WSGI/ASGI.

### Giao diện và hiệu năng

| Nội dung | Kết quả |
| --- | --- |
| Responsive | PASS · Flashcard, chuông và Thống kê tại 320, 390, 768, 1024, 1440 px. Quiz tại 320, 768, 1440 px. Các trang FE-04 và chín trạng thái trình sửa tại 375, 768, 1440 px. |
| Bàn phím | PASS · Skip link, focus hiển thị, mở và đóng modal, phím tắt thẻ, chọn ngày trên biểu đồ. Focus trở lại nút mở trong 27 ca Escape và 9 ca Cancel. |
| Tương phản | PASS trên mẫu 20 phần tử chữ của Thống kê, tỷ lệ nhỏ nhất 4,76:1 từ màu CSS. Chưa kiểm toán toàn trang theo WCAG. |
| Chuyển động | PASS · Giảm chuyển động hiển thị giá trị cuối. Tổng layout shift khi tải Home bằng 0,000 ở 1440 và 390 px trong lần đo này. |
| Request | PASS · Trang Thống kê đọc một lần cho từng nguồn lúc mở. Hai thay đổi ở tab khác dẫn tới một GET Dashboard lúc quay lại. Hai lần bấm thử lại cùng lúc tạo một yêu cầu. Không quan sát thấy vòng lặp. |
| Bản dựng | PASS · Oxlint, TypeScript và Vite. JavaScript 452,82 kB, gzip 135,58 kB. CSS 68,96 kB, gzip 13,66 kB. Chưa đo tải đồng thời hoặc FPS trên thiết bị thật. |

## 7. Bằng chứng

| Ảnh chụp từ luồng tích hợp 14/12 | Đối chiếu |
| --- | --- |
| [Kết quả Quiz ở 1440 px](screenshots/quiz-result.png) | Đúng 1/3 câu, 33% |
| [Thống kê sau đồng bộ ở 1440 px](screenshots/statistics-after-sync.png) | 48/60 phút, 4 buổi, 8 Quiz, gần nhất 33%, 13 từ, 9 lượt ôn, hết từ đến hạn |
| [Chi tiết Writing ở 390 px](screenshots/writing-qa.png) | Bài mẫu có dòng nhận diện chế độ kiểm thử, bản sửa khớp câu đã nhập sau F5 |

Ảnh bổ sung từ các mốc trước gồm [lật thẻ](../fe-05.6/screenshots/answer-390.png), [chuông](../fe-05.7/screenshots/dropdown-390.png), [Dashboard](../fe-05.8/screenshots/dashboard.png) và [Thống kê mobile](../fe-05.8/screenshots/statistics-mobile.png).

Trích kết quả sau khi chạy các lệnh ở mục 10.

```text
Ran 292 tests in 9.855s
OK
TOTAL   1920   42   258   21   97%
Production WSGI/ASGI imports passed.
PASS: 12/12 API checks passed
chrome: 18/18 suites passed.
edge: 6/6 suites passed.
```

## 8. Review mã nguồn, Git và rủi ro

- React dùng client HTTP và luồng phiên hiện có. TypeScript kiểm tra kết quả trước khi hiển thị. Không bổ sung thư viện. Logic đặt lịch và giao dịch nằm ở Django. Bộ QA tái sử dụng kiểm thử FE-03 và FE-04.
- Đã xem Git status, diff các nhóm thay đổi, diff --check và file mới. Chưa stage, commit, push hoặc tạo PR. Khi chọn file cho PR cần đưa cả migration, tính năng, kiểm thử và tài liệu mới vào phạm vi review. Thư mục `frontend/ui-reference/` và `docs/qa/ui-01/` có sẵn trong workspace, cần phân biệt với thay đổi FE-05.
- Trong phạm vi đã chạy, chưa ghi nhận lỗi Critical/High còn mở, mất dữ liệu ngoài thao tác xóa đã định nghĩa hoặc truy cập trái quyền. Kết quả trên môi trường QA không xác nhận độ an toàn của hạ tầng production.
- **Giới hạn** · Cache nhắc ôn mặc định theo tiến trình, có thể nhắc lại sau restart hoặc khi chạy nhiều worker. Khi BroadcastChannel bị chặn, mở lại trang để cập nhật. Firefox, Safari, thiết bị vật lý và staging **NOT VERIFIED**.

## 9. Ghi chú kỹ thuật

Một lượt gửi có khóa idempotency riêng giúp xác định lần gửi lại sau khi mất mạng. Mỗi lịch có phiên bản để Django nhận ra hai thao tác khác nhau đang dùng cùng dữ liệu cũ. Hủy GET ở React xử lý thứ tự phản hồi trên màn hình. Cả ba cơ chế được kiểm tra bằng phản hồi bị giữ lại hoặc thao tác từ hai tab.

## 10. Double-check trong PowerShell

Chạy từ thư mục gốc với môi trường Python và Node của dự án đã cài. Các lệnh không yêu cầu API key. Ca Writing có thể thay đổi clipboard khi kiểm tra nút sao chép.

```powershell
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
.\.venv\Scripts\python.exe -B scripts/verify.py
.\.venv\Scripts\python.exe -B frontend/scripts/verify-fe05.py --browser chrome
.\.venv\Scripts\python.exe -B frontend/scripts/verify-fe05.py --browser edge --group advanced
git status -sb
git diff --stat
git diff --check
```

Kiểm tra riêng luồng tích hợp hoặc migration. Mỗi lệnh Django dưới đây dùng cấu hình test. Lệnh cuối áp dụng migration và đọc trạng thái trong cùng một DB RAM, tự giải phóng khi tiến trình kết thúc.

```powershell
.\.venv\Scripts\python.exe -B frontend/scripts/verify-fe05.py --browser chrome --case integration
.\.venv\Scripts\python.exe -B manage.py check --settings=config.settings.test
.\.venv\Scripts\python.exe -B manage.py makemigrations --check --dry-run --settings=config.settings.test
.\.venv\Scripts\python.exe -B manage.py shell --settings=config.settings.test -c "from django.core.management import call_command; call_command('migrate', interactive=False,verbosity=0); call_command('showmigrations','vocabulary')"
```

Ca integration tự chạy script của `npm.cmd --prefix frontend run check:api` trước khi mở web. Thêm `--screenshots` vào ca này nếu muốn ghi lại ba ảnh trong thư mục báo cáo. Từng bộ giữ SQLite QA dưới `$env:TEMP\learning-english-tracker-fe033-qa` để đối chiếu. [Lệnh mở web QA bằng tay](../fe-05.8/REPORT.md) và [cấu hình Django với AI thật](../fe-05.3/REPORT.md#chạy-web-với-provider-thật).

## 11. Kết luận

Hoàn thành kiểm thử tự động và review kỹ thuật trong phạm vi QA. FE-05 còn chờ xác nhận chấm bài qua OpenAI thật và quyết định nghiệm thu của người phụ trách.

## 12. Bước tiếp theo

Hoàn tất nghiệm thu FE-05.3 khi có cấu hình backend và được phép gửi bài phát sinh phí. Thử `My name are Phat.`, kiểm tra bản sửa giữ tên Phat và đối chiếu lại trong lịch sử. [Bản mô tả PR](PR.md) đã chuẩn bị để review trước khi đưa thay đổi lên GitHub.
