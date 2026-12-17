# FE-05.3 — AI Writing Feedback

**Nhánh `feat/fe-05.2-quiz` · 12/12/2026**

**REVIEW** cho giao diện và tích hợp với API. **BLOCKED** cho nghiệm thu provider thật vì tiến trình thực hiện thiếu `OPENAI_API_KEY` và `OPENAI_MODEL`. Kiểm thử HTTP và trình duyệt chạy với backend Django, SQLite QA riêng và provider fixture chỉ bật bằng `--mock-ai`.

## Luồng đã triển khai

| Route React | Luồng |
| --- | --- |
| `/ai-feedback` | Nhập bài tiếng Anh, đếm 3–5.000 ký tự sau trim, gửi một lần cho mỗi lượt bấm và giữ nội dung khi lỗi. |
| `/ai-feedback/history` | Lịch sử phân trang theo tài khoản, có đoạn xem trước, ngày và trạng thái đã có phản hồi, đang xử lý hoặc thất bại. |
| `/ai-feedback/history/:feedbackId` | Bài viết gốc, bản sửa có nút sao chép, các điểm hiện có, lỗi, giải thích và gợi ý. Request đang xử lý có nút kiểm tra trạng thái. |

Module [AI Feedback](../../../frontend/src/features/ai-feedback/) dùng chung React Router, session/CSRF, API client và Design System UI-01. Luồng Quiz chưa commit được giữ trong cùng workspace để tái sử dụng hỗ trợ `Idempotency-Key`.

| API | Request và kết quả |
| --- | --- |
| `POST /api/v1/ai-feedback/` | `{text}`, cookie phiên, CSRF và khóa UUID. `201` khi lưu xong, `200` khi gửi lại đúng khóa và nội dung đã lưu. |
| `GET /api/v1/ai-feedback/history/` | Danh sách cá nhân dùng phân trang DRF. |
| `GET /api/v1/ai-feedback/{id}/` | Chi tiết trực tiếp theo serializer Django. Dữ liệu ngoài tài khoản trả `404`. |

## Phiên, dữ liệu và lỗi

- POST AI kiểm tra phiên và CSRF trước khi gửi, với thời gian chờ frontend 45 giây so với timeout provider mặc định 30 giây. POST AI xác thực cookie mà không gia hạn cookie khi trả về, nên phản hồi chậm có thể chờ bên ngoài khóa Login/Logout. Khi rời màn hình, trình duyệt ngừng chờ. Django có thể hoàn tất và lưu kết quả đã gửi trước đó.
- Browser có thể phát lại cùng khóa khi mất mạng, timeout trình duyệt, backend còn xử lý hoặc ứng dụng trả `429`. Phản hồi `429` hiển thị thời gian từ `Retry-After`. Khi provider xác nhận thất bại, người dùng chủ động gửi một yêu cầu mới. Trường hợp thiếu cấu hình hiển thị trạng thái lỗi rõ ràng.
- Văn bản và khóa gửi chỉ giữ trong RAM của trang. Tải lại trang sẽ bỏ bản nháp và khóa, còn bản ghi đã lưu có thể mở từ lịch sử. Các endpoint AI gửi `Cache-Control: private, no-store`.
- Schema DB, provider và thông số retry SDK dùng cấu hình hiện hữu. Các bài kiểm thử tạo dữ liệu trong database QA. Khóa API chỉ thuộc cấu hình Django.

## Kết quả

| Kiểm tra | Kết quả |
| --- | --- |
| Chrome 158.0.8127.108 và Edge 159.0.4402.55 | **PASS 7/7 nhóm mỗi trình duyệt**. Xác thực, trạng thái trống, đếm ký tự, chặn dữ liệu ngoài giới hạn, bố cục 320/768/1440 px. Bài ngoài bộ mẫu nhận thông báo QA và không nhận câu sửa mẫu. |
| Lỗi dịch vụ và throttle | **PASS**. Thiếu cấu hình, provider timeout `504`, provider unavailable `503` và DRF throttle `429` có `Retry-After`. |
| Kết quả và gửi lại | **PASS**. Hai lần bấm chỉ tạo một POST. Mất phản hồi `201` và phát lại cùng payload/khóa nhận `200`, với đúng một bản ghi hoàn tất. Kiểm tra điểm, lỗi, gợi ý, clipboard, lịch sử và reload. |
| Phiên và quyền sở hữu | **PASS**. Phản hồi mất hơn tám giây vẫn hoàn tất. Tab khác đăng xuất khi phản hồi AI bị giữ và tài khoản B nhận `404` khi truy cập bài của A. Web Storage trống. |
| Backend và build | **PASS** 254 bài Django, migration drift, lint, TypeScript/Vite production build và 12/12 smoke API qua Vite. |
| Hồi quy | **PASS** tám nhóm xác thực FE-03 trên Chrome và năm nhóm Quiz FE-05.2 trên Edge. |
| Provider OpenAI thật | **BLOCKED** do thiếu cấu hình. Staging, Firefox, Safari và thiết bị thật chưa được kiểm thử. |

## Double-check trong PowerShell

Chạy từ thư mục gốc.

```powershell
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
.\.venv\Scripts\python.exe -B scripts/verify.py
git diff --check
```

Dùng ba terminal để chạy bộ trình duyệt với SQLite riêng và provider giả lập.

```powershell
# Terminal 1 · Django QA
.\.venv\Scripts\python.exe -B frontend/scripts/run-auth-qa.py --instance fe053-writing-qa --init --mock-ai --port 8183 --frontend-origin http://127.0.0.1:5253

# Terminal 2 · Vite phục vụ production build
$env:DEV_API_TARGET = 'http://127.0.0.1:8183'
npm.cmd --prefix frontend run preview -- --host 127.0.0.1 --port 5253 --strictPort

# Terminal 3 · Kiểm thử qua Vite
$env:API_VERIFY_BASE_URL = 'http://127.0.0.1:5253/api/v1/'
npm.cmd --prefix frontend run check:api
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files/Google/Chrome/Application/chrome.exe' http://127.0.0.1:5253 fe053-writing-qa --ai-feedback
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' http://127.0.0.1:5253 fe053-writing-qa --ai-feedback
```

Provider giả lập chỉ trả kết quả cho đầu vào đã định trước của bộ kiểm thử. Với bài viết khác, giao diện giữ văn bản và thông báo đang ở chế độ QA. Chi tiết các phản hồi mẫu đã lưu có nhãn để người dùng nhận biết.

## Chạy web với provider thật

1. Tạo khóa của dự án ở [OpenAI API Keys](https://platform.openai.com/api-keys). Kiểm tra [thanh toán API](https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform) vì chi phí API được tính riêng với ChatGPT.
2. Django dùng `client.responses.parse` với schema Pydantic. Ví dụ dưới dùng [gpt-5.4-mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini) nếu dự án có quyền dùng model này. Khi chọn model khác, kiểm tra hỗ trợ Responses API và Structured Outputs.
3. Dừng Django QA và Vite cũ bằng Ctrl+C nếu đang chiếm cổng. Mở hai cửa sổ PowerShell ở thư mục gốc. Script `run-auth-qa.py` luôn xóa cấu hình OpenAI trong tiến trình QA, kể cả khi bỏ cờ `--mock-ai`. Django đọc biến môi trường khi khởi động. Dự án hiện chưa tự nạp file `.env`.

**Cửa sổ 1 · Django**

Nhập khóa khi thấy lời nhắc. Giữ khóa riêng ở máy bạn, tránh gửi qua chat, lưu trong Git, đặt biến `VITE_*` hoặc nhập vào React. Lệnh migrate dưới đây dùng tệp SQLite local riêng trong Temp. Nếu bạn đã dùng tệp đó để học, hãy sao lưu trước khi nâng cấp. Hệ điều hành có thể dọn thư mục Temp.

```powershell
$env:DJANGO_SETTINGS_MODULE = 'config.settings.development'
$env:DATABASE_PATH = Join-Path $env:TEMP 'learning-english-tracker-local-ai.sqlite3'
$env:DJANGO_CSRF_TRUSTED_ORIGINS = 'http://127.0.0.1:5253'
.\.venv\Scripts\python.exe -B manage.py migrate --noinput
if ($LASTEXITCODE -ne 0) { throw 'Migration failed' }
$env:OPENAI_MODEL = 'gpt-5.4-mini'
try {
    $env:OPENAI_API_KEY = [System.Net.NetworkCredential]::new('', (Read-Host 'OpenAI API key' -AsSecureString)).Password.Trim()
    if (-not $env:OPENAI_API_KEY) { throw 'Missing API key' }
    .\.venv\Scripts\python.exe -B manage.py runserver 127.0.0.1:8183 --noreload
} finally {
    $env:OPENAI_API_KEY = $null
}
```

**Cửa sổ 2 · Vite**

```powershell
$env:DEV_API_TARGET = 'http://127.0.0.1:8183'
npm.cmd --prefix frontend run dev -- --host 127.0.0.1 --port 5253 --strictPort
```

Mở [AI Writing](http://127.0.0.1:5253/ai-feedback). Đăng ký tài khoản trên SQLite riêng nếu mới chạy lần đầu. Mỗi lần nhấn **Nhận phản hồi** có thể phát sinh phí và gửi bài viết cho OpenAI. Thử một câu ngắn như `My name are Phat.` và kiểm tra phần **Bản sửa** có giữ tên Phat. Cách sửa mong đợi là `My name is Phat.` Diễn đạt của model có thể khác. Dùng lịch sử để mở lại bài đã chấm.

Trong DevTools → Network, xem phản hồi `POST /api/v1/ai-feedback/`. Thành công lần đầu trả `201` với `status` là `completed` và `model_name` khớp cấu hình. Lỗi `ai_qa_fixture_only` cho biết Vite vẫn trỏ đến server giả lập. Với `ai_not_configured`, chạy lại Django có đủ hai biến. Với `ai_configuration_error`, kiểm tra khóa và quyền truy cập model. Với `ai_rate_limited`, kiểm tra hạn mức và số dư API trước khi thử lại.

## Ghi chú kỹ thuật

Khóa idempotency nhận diện một lần gửi bài. Khi dữ liệu mạng chưa xác nhận kết quả, cùng khóa giúp Django trả bản ghi đã có mà không gọi provider lần nữa. Dữ liệu gắn với tài khoản được xác minh theo session ở lúc gửi và tiếp tục kiểm tra quyền sở hữu khi mở lịch sử.

Bước tiếp theo trong kế hoạch là **FE-05.4 — Vocabulary Review Database & API**, phụ thuộc phê duyệt schema, backfill và quyền sở hữu dữ liệu.
