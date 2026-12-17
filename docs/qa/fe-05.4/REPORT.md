# FE-05.4 — Vocabulary Review Database & API

**Nhánh `feat/fe-05.2-quiz` · Trạng thái `REVIEW`**

Người dùng đã duyệt thiết kế trước khi triển khai. Backend dùng từ vựng hiện có làm nguồn dữ liệu cho lịch ôn, hàng đợi, tổng hợp và lịch sử. Từ mới có lịch vào ngày mai theo múi giờ hồ sơ. Rating dùng quy tắc MVP 1, 3, 7 và 14 ngày để API ghi một lịch kế tiếp có thể kiểm thử.

## ERD và schema đã triển khai

```mermaid
erDiagram
    USER ||--o{ VOCABULARY : "sở hữu"
    VOCABULARY ||--o| VOCABULARY_REVIEW_SCHEDULE : "có lịch"
    VOCABULARY ||--o{ VOCABULARY_REVIEW_HISTORY : "có lượt ôn"
```

| Bảng | Trường | Ràng buộc |
|---|---|---|
| `VocabularyReviewSchedule` | `vocabulary_id` UUID, `next_review_on` ngày lịch, `version` nguyên mặc định 0 | PK và FK One-to-One trên `vocabulary_id`. Index `vocab_review_due_idx` trên ngày hẹn và từ vựng. |
| `VocabularyReviewHistory` | `id` BigAutoField, `vocabulary_id`, `reviewed_at` UTC, `rating`, `schedule_version`, `idempotency_key` UUID, `next_review_on` | FK về Vocabulary. Unique theo từ và version đã ôn, theo từ và khóa idempotency. DB CHECK giới hạn rating. Index theo từ, thời gian giảm dần và ID. |

Chủ sở hữu lấy từ `Vocabulary.user`. Admin cho chọn chủ sở hữu khi tạo và khóa trường này khi sửa từ đã lưu. Xóa từ qua Django cascade hai bảng Review. Hợp đồng Vocabulary CRUD và giá trị `mastery_level` được giữ. Luồng `Vocabulary.save()` tạo từ và lịch trong cùng transaction. Script seed QA đang dùng `bulk_create` tạo lịch theo lô sau khi đặt ngày tạo của fixture. Import mới dùng `bulk_create` cần tạo lịch trong cùng transaction theo mẫu này.

## Hợp đồng API

| Method | Endpoint | Kết quả |
|---|---|---|
| GET | `/api/v1/vocabulary/review/due/` | Từ đến hạn và quá hạn, sắp theo ngày hẹn rồi UUID, có thông tin thẻ và version. |
| GET | `/api/v1/vocabulary/review/summary/` | Các bộ đếm theo ngày hồ sơ và mốc nửa đêm kế tiếp. Dùng xác thực giữ nguyên idle deadline cho lần đọc tự động về sau. |
| POST | `/api/v1/vocabulary/{id}/review/` | Nhận rating, version và khóa idempotency UUID. Cập nhật lịch và chèn lịch sử cùng transaction. `201` khi ghi, `200` khi phát lại, `409` khi xung đột. |
| GET | `/api/v1/vocabulary/review/history/` | Các lượt ôn của tài khoản, mới nhất trước, phân trang. Tên từ lấy từ Vocabulary hiện hành. |

API ghi dùng SQL update có điều kiện theo version. Cùng một version chỉ ghi được một lượt. Request phát lại cùng khóa lấy snapshot kết quả, kể cả khi lịch hiện tại đã thay đổi. Bộ đếm ngày sử dụng khoảng nửa mở theo múi giờ hồ sơ để một lần ôn ở nửa đêm chỉ thuộc một ngày. Mốc nhắc theo giờ cá nhân sẽ được chốt ở FE-05.7. [Schema request và response](../../API.md#vocabulary-review)

## Migration và rollback

1. [`0002_vocabulary_review`](../../../apps/vocabulary/migrations/0002_vocabulary_review.py) tạo hai bảng, FK, unique, CHECK và index. Các cột của Vocabulary giữ cấu trúc hiện tại.
2. [`0003_backfill_review_schedules`](../../../apps/vocabulary/migrations/0003_backfill_review_schedules.py) xử lý các từ thiếu lịch theo lô 500. Ngày hẹn lấy từ `created_at` theo timezone hồ sơ ở thời điểm backfill cộng một ngày, mặc định `Asia/Ho_Chi_Minh` nếu hồ sơ hoặc timezone không hợp lệ. Backfill bảo toàn từ, nghĩa, mastery, ngày tạo và chủ sở hữu. Lịch sử ôn chỉ phát sinh từ lượt ôn thật.
3. Trước khi triển khai lên dữ liệu học thật, sao lưu nhất quán và thử phục hồi trên bản sao. Dừng các tiến trình ghi từ vựng trong lúc triển khai hai migration và chuyển phiên bản ứng dụng. Xác nhận các từ cũ giữ nguyên, tổng từ thiếu lịch bằng 0 và API chỉ trả dữ liệu đúng tài khoản trước khi mở lại ghi.
4. Khi rollback ứng dụng, ưu tiên giữ hai bảng để bảo toàn lịch sử. Nếu ứng dụng cũ đã tạo thêm từ, chạy lại backfill sau khi tạm dừng các tiến trình ghi và xác nhận backup. Reverse riêng `0003` giữ các lịch đã có. Reverse tới `0001` xóa hai bảng Review, vì vậy chỉ thực hiện sau khi đã xuất lịch sử cần giữ và được duyệt.

SQLite đã được dùng ở runtime và QA của nhánh này. PostgreSQL dùng chung các thao tác ORM và kiểu schema nhưng chưa có môi trường chạy đối chiếu. Migration release trên dữ liệu học thật là bước vận hành riêng.

## Kiểm thử

| Nhóm | Bằng chứng |
|---|---|
| Review và Vocabulary CRUD | 29 bài mục tiêu đạt. Có tạo lịch cùng transaction, duy trì mastery, danh sách và tổng hợp theo múi giờ, phân trang, quyền sở hữu, khóa Admin, CSRF và cascade khi xóa từ. |
| Concurrent và rollback | Hai kết nối dùng cùng khóa trả cùng một kết quả. Hai khóa khác nhau của cùng version tạo một kết quả và một xung đột. Lỗi ghi lịch sử rollback lịch. |
| Nâng cấp | Nâng cấp 502 từ legacy qua hai lô, kiểm timezone hồ sơ và fallback, giữ nguyên dữ liệu từ. Lặp lại backfill giữ lịch đã có. Rollback schema trên database kiểm thử giữ bảng Vocabulary. `scripts/verify.py` cũng đạt migration trên SQLite file mới và bản sao SQLite tạo từ schema cũ. |
| Review qua HTTP | Đạt trên Django và SQLite QA riêng. Kiểm tra thêm từ, hàng đợi, summary, từ chối ghi thiếu CSRF, tạo lượt ôn `201`, phát lại `200`, một mục lịch sử và cập nhật bộ đếm. |
| Hồi quy FE-04 | 5/5 nhóm trên Edge 159, gồm Vocabulary CRUD, truy vấn chậm, Daily Goals, Study Sessions, Dashboard và cách ly phiên. 12/12 smoke API qua Vite đạt. |
| Chất lượng | 271/271 bài Django và coverage backend 96% qua `scripts/verify.py`. Ruff, lint frontend và production build đạt. |

## Double-check trong PowerShell

Chạy từ thư mục gốc.

```powershell
.\.venv\Scripts\python.exe -B manage.py test tests.test_vocabulary_review_api tests.test_vocabulary_review_concurrency tests.test_vocabulary_review_migrations tests.test_vocabulary_api tests.test_vocabulary_model --settings=config.settings.test --noinput
.\.venv\Scripts\python.exe -B scripts/verify.py
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
git diff --check
```

Để có SQLite QA riêng cho kiểm thử qua HTTP, chạy Django bằng lệnh sau và dùng tài khoản QA đăng ký qua web hoặc API. Cờ `--init` áp dụng migration vào instance trong Temp.

```powershell
.\.venv\Scripts\python.exe -B frontend/scripts/run-auth-qa.py --instance fe047-review-qa --init --port 8185 --frontend-origin http://127.0.0.1:5255
```

Ở terminal frontend:

```powershell
$env:DEV_API_TARGET = 'http://127.0.0.1:8185'
npm.cmd --prefix frontend run preview -- --host 127.0.0.1 --port 5255 --strictPort
```

Ở terminal kiểm thử:

```powershell
$env:API_VERIFY_BASE_URL = 'http://127.0.0.1:5255/api/v1/'
npm.cmd --prefix frontend run check:api
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' http://127.0.0.1:5255 fe047-review-qa
```

## Ghi chú kỹ thuật

DateField giữ nghĩa “ngày nào cần ôn” kể cả khi ngày địa phương dài 23 hoặc 25 giờ. Version bảo vệ thứ tự cập nhật lịch, còn khóa idempotency giúp trả lại cùng kết quả sau khi mất phản hồi. Bước tiếp theo là **FE-05.5 — Spaced Repetition Engine**, rà soát quy tắc lịch và kiểm thử thêm các mốc thời gian trước khi nối giao diện Flashcard.
