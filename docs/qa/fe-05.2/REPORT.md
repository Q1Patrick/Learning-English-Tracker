# FE-05.2 — Báo cáo tích hợp Quiz

**Nhánh `feat/fe-05.2-quiz` · Trạng thái `REVIEW` · 12/12/2026**

Người học có thể chọn đề hoạt động, làm trắc nghiệm, nhận điểm từ Django và mở lại lượt làm đã lưu. Giao diện sử dụng phiên Django, điều hướng bảo vệ và các thành phần UI-01.

## Phạm vi

| Route React | Hành vi |
| --- | --- |
| `/quiz` | Danh sách đề thật, có tiêu đề, mô tả, độ khó, số câu và phân trang. |
| `/quiz/:quizId` | Hiện từng câu và các lựa chọn. Giữ đáp án khi chuyển câu, cập nhật tiến độ, đưa về câu thiếu và yêu cầu xác nhận trước khi nộp. |
| `/quiz/history` | Lịch sử theo tài khoản, có điểm, số câu đúng, thời điểm nộp và liên kết kết quả. |
| `/quiz/history/:attemptId` | Tải kết quả riêng tư từ Django. Hiện điểm, số câu đúng/sai, lựa chọn, đáp án và giải thích đã lưu. Lượt cũ thiếu snapshot hiển thị các chỉ số tổng hợp. |

- Module Quiz nằm trong [`frontend/src/features/quiz/`](../../../frontend/src/features/quiz/). Router, Sidebar, tiêu đề trang và đích sau đăng nhập nhận các route mới.
- [API client](../../../frontend/src/shared/api/client.ts) và [hàm ghi theo phiên](../../../frontend/src/features/auth/session.ts) chuyển tiếp `Idempotency-Key` cho POST Quiz. Giới hạn chờ và kiểm tra session/CSRF dùng cơ chế ghi hiện có.
- Nguồn đề, chấm điểm, lịch sử, ràng buộc và lưu snapshot tiếp tục dùng backend hiện có. Phần kiểm thử chỉ tạo đề mẫu và tài khoản trên SQLite QA trong Temp.

## Hợp đồng đã dùng

| Method và endpoint | Request → Response |
| --- | --- |
| `GET /api/v1/quizzes/` | `page` → danh sách phân trang đề hoạt động. |
| `GET /api/v1/quizzes/{id}/` | `{success,data}` với câu hỏi và lựa chọn. Phản hồi trước khi nộp không có cờ đáp án đúng hoặc giải thích. |
| `POST /api/v1/quizzes/{id}/submit/` | `{answers:[{question_id,choice_id}]}`, cookie phiên, CSRF và khóa UUID. `201` cho lượt lưu đầu tiên, `200` khi gửi lại cùng khóa và đáp án, `409` khi khóa hoặc cấu hình đề xung đột. |
| `GET /api/v1/quizzes/attempts/` | `page` → lịch sử phân trang của tài khoản hiện tại. |
| `GET /api/v1/quizzes/attempts/{id}/` | `{success,data}` với kết quả đã lưu. `404` khi không có lượt làm thuộc tài khoản hiện tại. |

[Tham chiếu Quiz API](../../API.md#quiz)

## Kết quả kiểm thử

| Kiểm tra | Kết quả |
| --- | --- |
| Chrome 158.0.8127.108 và Edge 159.0.4402.55 | **PASS 5/5 nhóm mỗi trình duyệt**. Kiểm tra đăng nhập, dữ liệu đề thật, lịch sử trống và xác nhận đáp án chỉ có trong dữ liệu trả về sau khi nộp. |
| Làm bài và khả năng truy cập | **PASS** trên cả hai. Chặn nộp thiếu, giữ lựa chọn khi chuyển câu, làm đầy tiến độ, Escape đóng hộp xác nhận và trả focus. Danh sách, trang làm bài, kết quả và lịch sử đều vừa ở 320, 768 và 1440 px. Reduced motion giảm thời lượng chuyển động về 0. |
| Mất phản hồi và nộp lại | **PASS** trên cả hai. Chặn phản hồi Django `201` sau khi lưu, lần thử lại giữ cùng khóa và body, nhận `200`. Điểm hiển thị `67%`, `2/3` câu đúng và một câu sai. Lịch sử có đúng một lượt. |
| Kết quả và quyền sở hữu | **PASS** trên cả hai. Tải lại URL kết quả, mở lại từ lịch sử và trả về đúng URL sau đăng nhập. Tài khoản B có lịch sử rỗng và nhận `404` khi mở kết quả của A. |
| Django | **PASS 254/254**, coverage backend 96% qua `scripts/verify.py`. Đạt kiểm tra migration drift, migration trên SQLite tạm và import WSGI/ASGI production. |
| Frontend | **PASS** Oxlint, TypeScript/Vite production build và 12/12 smoke API qua Vite proxy. |
| Hồi quy FE-03 và FE-04 | **PASS** tám nhóm xác thực FE-03 trên Chrome, năm nhóm đồng bộ FE-04 trên Edge và bốn nhóm bảo mật FE-04 trên Chrome. |
| Staging, thiết bị cảm ứng thật, Firefox, Safari và trình đọc màn hình | **NOT RUN**. |

## Xử lý khi chưa biết bài đã được lưu hay chưa

Sau lỗi mạng hoặc timeout, màn hình giữ nguyên khóa nộp và bộ câu trả lời trong RAM. Người dùng có thể **Thử nộp lại** hoặc **Kiểm tra lịch sử**. Khi rời màn hình hoặc tải lại trang, bản nháp và khóa không còn trong bộ nhớ. Kết quả đã lưu vẫn truy cập được từ lịch sử. Một bài làm mới cần trả lời và xác nhận nộp lại.

Danh sách đề phụ thuộc các đề hoạt động đã được xuất bản trong Django. Lượt kiểm thử dùng năm đề mẫu từ lệnh `seed_quizzes` trong database QA. Số đề đang hoạt động trên môi trường triển khai chưa được kiểm tra trong mốc này.

## Double-check trong PowerShell

Từ thư mục gốc, khởi tạo schema QA và kiểm tra trước khi tạo đề. Dùng instance mới khi cần QA sạch.

```powershell
.\.venv\Scripts\python.exe -B frontend/scripts/run-auth-qa.py --instance fe052-quiz-qa --init --check-only --port 8166 --frontend-origin http://127.0.0.1:5236

@'
import runpy
from pathlib import Path

qa = runpy.run_path('frontend/scripts/run-auth-qa.py')
database = qa['configure_qa']('fe052-quiz-qa', 'http://127.0.0.1:5236')

import django
django.setup()
from django.conf import settings
from django.core.management import call_command

assert Path(settings.DATABASES['default']['NAME']).resolve() == database
call_command('seed_quizzes')
'@ | .\.venv\Scripts\python.exe -B -

.\.venv\Scripts\python.exe -B frontend/scripts/run-auth-qa.py --instance fe052-quiz-qa --port 8166 --frontend-origin http://127.0.0.1:5236
```

Terminal thứ hai phục vụ production build qua Vite.

```powershell
$env:DEV_API_TARGET = 'http://127.0.0.1:8166'
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
npm.cmd --prefix frontend run preview -- --host 127.0.0.1 --port 5236 --strictPort
```

Terminal thứ ba chạy kiểm tra.

```powershell
$env:API_VERIFY_BASE_URL = 'http://127.0.0.1:5236/api/v1/'
npm.cmd --prefix frontend run check:api
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files/Google/Chrome/Application/chrome.exe' http://127.0.0.1:5236 fe052-quiz-qa --quiz
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' http://127.0.0.1:5236 fe052-quiz-qa --quiz
.\.venv\Scripts\python.exe -B scripts/verify.py
git diff --check
```

## Ghi chú kỹ thuật và bước tiếp theo

`Idempotency-Key` nhận diện một lần nộp để có thể gửi lại an toàn. Snapshot đáp án trong Django giữ kết quả lịch sử khi nội dung đề đổi. URL kết quả chứa ID lượt làm và tải lại từ server, còn Django kiểm quyền sở hữu theo phiên. Bước tiếp theo trong kế hoạch là FE-05.3 AI Writing Feedback sau khi duyệt FE-05.2. Nghiệm thu AI thật cần cấu hình provider và quyền gọi đã thống nhất.
