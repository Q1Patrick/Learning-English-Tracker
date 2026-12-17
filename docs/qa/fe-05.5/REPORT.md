# FE-05.5 — Spaced Repetition Engine

**REVIEW · 13/12/2026 · `feat/fe-05.2-quiz`**

## Mục tiêu và quy tắc

Backend lên lịch ôn tự động cho mỗi từ, giữ từ chưa ôn trong danh sách và chỉ ghi một lượt khi người dùng gửi lại. FE-05.5 dùng tiếp quy tắc MVP của FE-05.4. Từ mới đến hạn vào ngày lịch tiếp theo theo múi giờ hồ sơ. Sau mỗi lượt ôn, khoảng cách cộng vào **ngày thực sự ôn**, kể cả khi người học quay lại muộn.

| Đánh giá | Khoảng cách | Ngày kế tiếp khi ôn 13/12/2026 |
| --- | --- | --- |
| Again · Chưa nhớ | 1 ngày | 14/12/2026 |
| Hard · Nhớ khó khăn | 3 ngày | 16/12/2026 |
| Good · Nhớ được | 7 ngày | 20/12/2026 |
| Easy · Nhớ dễ dàng | 14 ngày | 27/12/2026 |

- Django lấy giờ máy chủ rồi xác định ngày theo múi giờ hồ sơ. Hồ sơ thiếu hoặc múi giờ không hợp lệ dùng `Asia/Ho_Chi_Minh`. Khi người dùng đổi múi giờ, ngày hẹn đã lưu giữ nguyên. Các lượt đọc và ghi tiếp theo dùng ngày ở múi giờ mới.
- Đến nửa đêm địa phương, từ mới đến hạn có thể ôn ngay. Ví dụ, thêm từ lúc 23:59 ngày 12/12 tại Việt Nam thì có thể ôn từ 00:00 ngày 13/12. Mốc `next_local_midnight_at` giúp web biết lúc cần làm mới dữ liệu. Giờ hiển thị thông báo thuộc FE-05.7.
- Lịch có ngày hẹn bằng hôm nay thuộc `due_today`, ngày trước đó thuộc `overdue`. Tổng là hai nhóm cộng lại. Từ mới thêm hôm qua hẹn hôm nay đã nằm trong `due_today`. Mở lại trang chỉ đọc lịch. Chấm thẻ không đổi `mastery_level`.

## Thay đổi, API và dữ liệu

| Tệp | Công việc |
| --- | --- |
| [review_scheduling.py](../../../apps/vocabulary/review_scheduling.py) | Tập trung các mức đánh giá, phép tính lịch đầu, lịch sau khi ôn và mốc chuyển ngày UTC. |
| [models.py](../../../apps/vocabulary/models.py) | Tạo lịch từ kết quả `created` của Django trong cùng transaction với từ mới. |
| [review_services.py](../../../apps/vocabulary/review_services.py) và [review_views.py](../../../apps/vocabulary/review_views.py) | Dùng chung điều kiện đến hạn. Ghi lịch theo phiên bản, quyền sở hữu, ngày hẹn và khóa gửi. |
| [Kiểm thử lịch](../../../tests/test_vocabulary_review_scheduling.py) và [kiểm thử đồng thời](../../../tests/test_vocabulary_review_concurrency.py) | Kiểm tra ngày, tài khoản, gửi lại và tính nhất quán giữa lịch và lịch sử. |

Giữ nguyên [hợp đồng API](../../API.md#vocabulary-review). Web lấy `GET /api/v1/vocabulary/review/due/` và `summary/`, gửi `POST /api/v1/vocabulary/{id}/review/` với `{"rating":"good","schedule_version":0}` và header `Idempotency-Key` dạng UUID. Kết quả gồm ngày hẹn và phiên bản mới. `GET /api/v1/vocabulary/review/history/` trả lịch sử theo tài khoản.

FE-05.5 dùng hai bảng của [FE-05.4](../fe-05.4/REPORT.md). Không thêm migration, phụ thuộc hoặc tác vụ nền. Chỉ chạy migration trên SQLite thử nghiệm. Khi cần quay lại mã FE-05.4, giữ nguyên hai bảng cùng dữ liệu. Import bằng `bulk_create` cần tạo lịch cùng transaction như script seed QA. Từ bị thiếu lịch trả `409 review_schedule_missing` khi chấm.

## Lỗi đã tái hiện và cách sửa

1. Khi tạo lịch thất bại, transaction hủy cả từ lẫn lịch nhưng đối tượng Python có thể vẫn đánh dấu đã lưu. Thử lưu lại chính đối tượng đó từng tạo ra từ thiếu lịch. Tín hiệu `post_save` cho biết Django vừa chèn hàng mới, kể cả khi thử lại. Sửa một từ đã có giữ nguyên lịch.
2. Lần chạy toàn bộ test phát hiện hai kết nối SQLite cùng đọc rồi cùng chờ chuyển sang ghi. Nay câu SQL đầu tiên trong transaction là `UPDATE` có điều kiện. Một yêu cầu cập nhật đúng phiên bản và ghi lịch sử trong cùng transaction. Nếu không có hàng nào được cập nhật, Django kiểm tra quyền sở hữu, trả kết quả đã lưu hoặc báo lỗi. Khóa cũ không thể chấm một phiên bản mới.

## Kết quả và bằng chứng

| Nhóm | Kết quả |
| --- | --- |
| Vocabulary, Review, nâng cấp và rollback | **PASS 40/40**. Gồm qua nửa đêm, năm nhuận, đổi năm, đổi múi giờ qua API, ngày 23/25 giờ, giờ lặp, vắng 60 ngày, tải lại, gửi lại sau lượt ôn sau và thử lại khi tạo lịch thất bại. |
| Đồng thời | **PASS** 30 vòng × 3 ca trên SQLite trong RAM và 30 vòng × 3 ca trên SQLite dạng tệp. Cùng khóa và dữ liệu trả cùng kết quả. Hai khóa cùng phiên bản hoặc cùng khóa khác rating đều có một lượt thắng và một xung đột. |
| HTTP qua Vite, session và CSRF | **PASS**. Tạo bốn từ ngày 12/12 ở UTC−12, đổi sang UTC+14 để sang 13/12. Gửi sớm bị từ chối. Gửi hai yêu cầu song song cho mỗi mức nhận `201` và `200` với cùng dữ liệu, ngày hẹn khớp bảng trên dù client gửi ngày sai. Lịch sử có 4 mục, `reviewed_today=4`, `due_total=0`. |
| Hồi quy | **PASS** 282/282 test Django, Ruff, kiểm tra thay đổi migration, SQLite mới, cấu hình production, 12/12 kiểm tra API qua Vite, lint và build frontend. |
| PostgreSQL và Flashcard trên trình duyệt | **NOT RUN**. Môi trường này dùng SQLite. Màn hình Flashcard thuộc FE-05.6. |

## Double-check trong PowerShell

Từ thư mục gốc, chạy với cấu hình test cách ly.

```powershell
.\.venv\Scripts\python.exe -B manage.py test tests.test_vocabulary_review_scheduling tests.test_vocabulary_review_api tests.test_vocabulary_review_concurrency tests.test_vocabulary_review_migrations tests.test_vocabulary_model tests.test_vocabulary_api --settings=config.settings.test --noinput
.\.venv\Scripts\python.exe -B scripts/verify.py
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
git diff --check
git status --short --branch
```

Để kiểm tra HTTP, dùng ba cửa sổ PowerShell sau khi build.

```powershell
# 1 · Django QA
.\.venv\Scripts\python.exe -B frontend/scripts/run-auth-qa.py --instance fe055-review-qa --init --port 8186 --frontend-origin http://127.0.0.1:5256

# 2 · Vite
$env:DEV_API_TARGET = 'http://127.0.0.1:8186'
npm.cmd --prefix frontend run preview -- --host 127.0.0.1 --port 5256 --strictPort

# 3 · Kiểm tra kết nối
$env:API_VERIFY_BASE_URL = 'http://127.0.0.1:5256/api/v1/'
npm.cmd --prefix frontend run check:api
```

## Kiến thức và kết luận

Ngày theo lịch giúp các lượt ôn bám theo nửa đêm địa phương, kể cả khi đồng hồ đổi giờ mùa hè. Khi tính số từ đã ôn, khoảng thời gian tính từ đầu ngày đến ngay trước đầu ngày mai giúp tránh đếm hai lần. Phiên bản lịch bảo vệ thứ tự chấm, còn khóa idempotency giúp trình duyệt nhận lại kết quả nếu mất phản hồi.

Đủ điều kiện review trên SQLite. Bước tiếp theo là **FE-05.6 — Flashcard & Active Recall**. Giao diện sẽ dùng phiên bản và khóa gửi của từng thẻ, chỉ tăng tiến độ sau khi backend xác nhận.
