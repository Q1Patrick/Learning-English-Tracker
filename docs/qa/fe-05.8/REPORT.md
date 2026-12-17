# FE-05.8 — Advanced Statistics

**REVIEW** · Nhánh `feat/fe-05.2-quiz` · 14/12/2026 · SQLite QA riêng

## 1. Mục tiêu

Cho người học xem tiến độ, kết quả Quiz và mức độ ghi nhớ tại `/statistics`. Từ Dashboard, người học thấy số từ cần ôn và có thể mở ngay Flashcard hoặc xem thống kê Quiz.

## 2. Công việc đã thực hiện

- Bật **Thống kê** trong thanh bên và tìm kiếm. Trang yêu cầu đăng nhập, giữ đích đến sau khi xác thực.
- Hiển thị tiến độ ngày, số phút từ thứ Hai, thời lượng và số buổi theo kỹ năng. Không tự quy đổi thời gian làm Quiz hoặc chấm thẻ thành buổi học.
- Hiển thị bốn chỉ số Quiz trên toàn bộ lịch sử. Biểu đồ mặc định 7 ngày, có thể chọn 30 ngày, chạm hoặc dùng phím mũi tên, Home và End để xem một ngày. Vạch cam là điểm 0. Ngày trống chưa có lượt làm.
- Hiển thị số từ trong sổ, mức ghi nhớ, số lượt theo bốn đánh giá và lịch sử ôn mới nhất trước. Chỉ lấy 5 lượt mỗi trang. Chuông, Dashboard, Flashcard và Thống kê dùng chung bản tổng hợp lịch ôn.
- Tải lại dữ liệu khi vào trang. Sau khi ghi thành công, các tab khác nhận tín hiệu thay đổi cho Quiz hoặc từ vựng. Tab ẩn đợi đến khi hiện lại. Nút **Cập nhật** cho phép đọc lại thủ công.

## 3. Tệp thay đổi

| Phạm vi | Tệp chính và vai trò |
|---|---|
| `apps/statistic/` | `services.py`, `serializers.py`, `views.py`, `urls.py` tổng hợp từ vựng theo tài khoản, chặn cache phản hồi cá nhân |
| `frontend/src/app/` | `AppRouter.tsx`, `pageTitles.ts`, `layouts/navigation.ts` mở trang và điều hướng |
| `frontend/src/features/` | `auth/protected-routes.ts`, `dashboard/api.ts`, `dashboard/DashboardPage.tsx` khai báo route, kiểm tra dữ liệu Quiz, cập nhật Dashboard |
| `frontend/src/features/statistics/` | `StatisticsPage.tsx`, `ReviewCard.tsx`, `QuizMetrics.tsx`, `QuizTrend.tsx`, `BarList.tsx`, `VocabularyStatistics.tsx`, `api.ts`, `format.ts`, `statistics.css` cho nội dung, biểu đồ, định dạng và lịch sử |
| Đồng bộ | `learning-data/statisticsChanges.ts` và các tệp `api.ts` trong `quiz`, `vocabulary`, `vocabulary-review` gửi tín hiệu sau khi lưu |
| Kiểm thử | `tests/test_vocabulary_statistics.py` và `frontend/scripts/{seed-learning-qa.py,check-auth-browser.mjs,check-statistics-browser.mjs}` |
| Tài liệu | `docs/API.md`, `frontend/README.md`, `TASKS.md`, `PROGRESS.md`, báo cáo và ảnh FE-05.8 |

## 4. API và nguồn số liệu

| GET trong `/api/v1/` | Chỉ số và phạm vi |
|---|---|
| `statistic/dashboard/` | `studied_minutes`, `target_minutes`, `sessions_count`, `progress_percent`, `activity_breakdown` của ngày hồ sơ và `week_minutes` từ thứ Hai đến hết hôm nay |
| Cùng phản hồi, phần `quiz_statistics` | `total_completed`, `average_score`, `best_score`, `recent_score` của mọi lượt làm, kể cả làm lại. `progress_over_time` có 30 ngày theo hồ sơ. Chế độ 7 ngày lấy 7 ngày cuối |
| `vocabulary/review/summary/` | `due_total = due_today + overdue`. `reviewed_today` đếm số từ khác nhau được ôn trong ngày |
| `statistic/vocabulary/` | API mới trả `user_id`, `total_words`, `mastery`, `total_reviews`, `ratings`. Từ cũ có mức ngoài danh sách được tính vào nhóm **Chưa phân loại** |
| `vocabulary/review/history/?page=1&page_size=5` | Phản hồi phân trang gồm từ, đánh giá, thời điểm ôn và ngày hẹn tiếp theo. Thời điểm hiển thị theo múi giờ hồ sơ, ngày hẹn giữ nguyên ngày lịch |

Đã đối chiếu [hợp đồng Quiz](../../API.md#quiz-statistics-trong-dashboard) và [hợp đồng Review](../../API.md#vocabulary-review). Dashboard đã cung cấp toàn bộ số liệu Quiz. API mới chỉ xử lý phần phân bố từ và lượt ôn còn thiếu. [Ví dụ phản hồi](../../API.md#thống-kê-từ-vựng)

## 5. Database

Không thêm model, migration, index hoặc dependency. Hai truy vấn tổng hợp riêng cho từ và lịch sử ôn, được kiểm tra bằng `assertNumQueries(2)` ở tầng service. Dữ liệu từ đã xóa không còn trong các thống kê này theo vòng đời FE-05.4. Các lệnh QA chỉ dùng SQLite cách ly. Chưa chạy migration trên database người học.

## 6. Kết quả kiểm thử

| Hạng mục | Kết quả |
|---|---|
| Django Statistics | PASS 19/19, gồm Dashboard, Quiz, số đếm từ và lượt ôn, dữ liệu cũ, gửi lại cùng khóa, quyền sở hữu và chống cache |
| `scripts/verify.py` | PASS 290/290, Ruff, migration SQLite QA, coverage và kiểm tra cấu hình |
| Frontend | PASS lint, build production và 12/12 ca kiểm tra API client |
| Chrome 158 và Edge 159 | PASS 7/7 nhóm trên mỗi trình duyệt cho FE-05.8 |
| Edge hồi quy | PASS Dashboard 5/5, đồng bộ FE-04 5/5, bảo mật FE-04 4/4, nhắc ôn FE-05.7 7/7 |
| Safari, Firefox, điện thoại vật lý, tải lớn trên production | NOT VERIFIED |

## 7. Bằng chứng

| Tình huống QA | Kết quả quan sát |
|---|---|
| Hồ sơ ở Việt Nam, trình duyệt ở Honolulu | Ngày và lịch sử ôn dùng múi giờ hồ sơ. Học 38/40 phút qua 3 buổi, đạt 95% |
| 7 lượt Quiz, trong đó 1 lượt trước khoảng 30 ngày | Trung bình 52,4%, cao nhất 100%, gần nhất 0%. Cả 30 ngày và điểm được đối chiếu với API |
| 12 từ và 6 lượt đánh giá | Mỗi mức ghi nhớ có 3 từ. Again, Hard, Good, Easy lần lượt 1, 1, 3, 1. Lịch sử chia thành 5 và 1 dòng |
| Chấm 1 thẻ ở tab khác | Số từ cần ôn từ 3 xuống 2. Số từ đã ôn hôm nay từ 6 lên 7. Lịch sử ghi nhận từ vừa chấm |
| Nộp Quiz ở tab khác | Dashboard tăng từ 7 lên 8 lượt. Trang Thống kê khớp lại trung bình, điểm cao nhất, gần nhất và ngày hiện tại |
| Ngắt một phản hồi thống kê từ vựng | Các phần đã xác nhận vẫn hiển thị. Nút thử lại phục hồi riêng phần lỗi |
| Đăng xuất và dùng tài khoản B | Không còn dữ liệu cũ. B có 0 lượt, các điểm hiển thị dấu gạch ngang và không vẽ biểu đồ giả |

Kiểm tra chiều rộng 320, 390, 768, 1024 và 1440 px, điều khiển bàn phím và giảm chuyển động. Lần mở đầu không tải danh sách toàn bộ từ hoặc lịch sử Quiz. Ảnh đã thay email bằng nhãn QA.

[Thống kê desktop](screenshots/statistics.png) · [Thống kê mobile](screenshots/statistics-mobile.png) · [Dashboard](screenshots/dashboard.png) · [Tài khoản trống](screenshots/empty.png)

## 8. Giới hạn và rủi ro

- Biểu đồ chỉ có tối đa 30 ngày theo API hiện tại. Thời lượng học chỉ có hôm nay và tổng tuần. Chưa tính chuỗi ngày học hoặc thêm bộ lọc khoảng ngày tùy ý.
- Đồng bộ tức thời giữa tab phụ thuộc BroadcastChannel cùng origin. Khi trình duyệt chặn kênh này hoặc dùng thiết bị khác, mở lại trang hoặc bấm **Cập nhật**. Các phần có thể được đọc lệch thời điểm trong lúc có lượt ghi đồng thời.
- API mới cần chạy cùng mã Django đã có lịch ôn FE-05.4. Hệ thống thật chưa được nâng cấp trong nhiệm vụ này.

## 9. Kiến thức áp dụng

Django đếm theo điều kiện để tách số từ khỏi số lượt. Nếu nối trực tiếp từng từ với mọi lượt ôn trước khi đếm, một từ ôn ba lần có thể bị tính thành ba từ. Trên React, dùng `null` cho ngày chưa làm và giữ nguyên số 0 khi đã nộp. Biểu đồ dùng CSS, đọc dữ liệu từ API và có mô tả cho trình đọc màn hình. Khi đổi tài khoản, giao diện cũ được tháo và các yêu cầu đọc được hủy. Tín hiệu giữa tab chỉ chứa loại dữ liệu thay đổi.

## 10. Lệnh double-check

Mở ba cửa sổ PowerShell ở thư mục gốc dự án.

**Cửa sổ 1 · Backend QA**

```powershell
.\.venv\Scripts\python.exe -B frontend/scripts/run-auth-qa.py --instance fe058-stats-qa --init --port 8190 --frontend-origin http://127.0.0.1:5260
```

**Cửa sổ 2 · Web**

```powershell
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
$env:DEV_API_TARGET = 'http://127.0.0.1:8190'
npm.cmd --prefix frontend run preview -- --host 127.0.0.1 --port 5260 --strictPort
```

**Cửa sổ 3 · Tài khoản để kiểm tra bằng tay**

```powershell
.\.venv\Scripts\python.exe -B frontend/scripts/seed-learning-qa.py --instance fe058-stats-qa
```

Mở [Thống kê QA](http://127.0.0.1:5260/statistics), dùng `emailA` và `password` từ lệnh vừa chạy. Chuyển giữa 7 và 30 ngày, bấm vào ngày trống và ngày 0 điểm. Mở Dashboard ở tab khác, chấm một thẻ và nộp Quiz rồi quay lại. Dùng `emailB` để xem tài khoản trống. Mỗi lần chạy seed tạo một cặp tài khoản mới.

**Cửa sổ 3 · Kiểm thử tự động**

```powershell
$env:API_VERIFY_BASE_URL = 'http://127.0.0.1:5260/api/v1/'
npm.cmd --prefix frontend run check:api
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files/Google/Chrome/Application/chrome.exe' http://127.0.0.1:5260 fe058-stats-qa --statistics
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' http://127.0.0.1:5260 fe058-stats-qa --statistics
.\.venv\Scripts\python.exe -B manage.py test tests.test_vocabulary_statistics tests.test_dashboard_statistics_api tests.test_quiz_statistics --settings=config.settings.test --noinput
.\.venv\Scripts\python.exe -B scripts/verify.py
git diff --check
git status --short --branch
```

Kiểm thử trình duyệt tự tạo tài khoản QA riêng. Dừng các server bằng Ctrl+C sau khi thử xong.

## 11. Kết luận

Đủ điều kiện review local. Không commit, push, triển khai production hay gọi AI trả phí. Có thể gỡ phần hiển thị thống kê mới và API chỉ đọc độc lập mà không đổi dữ liệu học.

## 12. Tiếp theo

**FE-05.9 — Cross-Feature Integration** sẽ kiểm tra luồng dữ liệu xuyên các màn hình, phiên hết hạn, yêu cầu đến muộn, nhiều tab và đổi tài khoản. Dùng lại API client và cơ chế làm mới hiện có.
