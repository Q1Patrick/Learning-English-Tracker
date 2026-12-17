# FE-05.9 — Đồng bộ giữa các tính năng

**REVIEW** · 14/12/2026 · `feat/fe-05.2-quiz` · Windows, Chrome 158 và Edge 159

## 1. Mục tiêu

Giữ Dashboard, Thống kê, chuông và lịch sử khớp với Django sau khi ghi, chuyển trang, tải lại hoặc đổi tài khoản. Chỉ Study Sessions đã lưu đóng góp thời gian học.

## 2. Luồng dữ liệu và cách làm mới

| Thay đổi | Dữ liệu đọc lại |
| --- | --- |
| Thêm hoặc sửa từ | Danh sách từ và thống kê từ vựng. Django tạo lịch ngày mai cho từ mới. |
| Xóa từ | Danh sách từ, thống kê và lịch sử ôn, tổng số từ đến hạn trên chuông và Dashboard |
| Chấm thẻ | Hàng đợi cập nhật sau xác nhận. Chuông, thẻ ôn trên Dashboard, thống kê và lịch sử lấy lại dữ liệu. |
| Đánh dấu đã đọc | Trạng thái thông báo. Số từ cần ôn chỉ giảm sau khi ôn hoặc xóa từ. |
| Nộp Quiz | Chi tiết kết quả, lịch sử Quiz, tổng kết và đồ thị dựa trên Dashboard |
| Gửi bài viết | Chi tiết theo ID trả về và lịch sử của chính tài khoản gửi |
| Đổi mục tiêu, ghi hoặc sửa buổi học | Danh sách liên quan, tiến độ mục tiêu, Dashboard và Thống kê |

- Tab đang ghi tự cập nhật danh sách hoặc chuyển tới kết quả. Chuông dùng chung một nguồn dữ liệu trên các trang. Mỗi tab khác nhận tên loại thay đổi qua BroadcastChannel rồi đọc API bằng phiên của mình.
- Trang đang ẩn gộp các thay đổi theo nguồn dữ liệu. Khi hiện lại, trang đọc bản mới. Chuông còn kiểm tra lúc focus, có mạng trở lại, tới 21 giờ và qua nửa đêm theo giờ hồ sơ.
- Khi đã có yêu cầu đọc đang chạy, nút thử lại không gửi thêm. Sau khi ghi hoặc có tín hiệu mới, web hủy lượt đọc cũ và bỏ qua kết quả đã hủy. Khi mất phản hồi nộp Quiz, AI hoặc chấm thẻ, lịch sử có thể đã được lưu nên web vẫn phát tín hiệu kiểm tra lại. Không tự gửi lại thao tác ghi.
- Khi đổi tài khoản, React dựng lại giao diện theo ID tài khoản. Cùng một API client gửi điều kiện `X-App-User-Id` để Django từ chối khi cookie và tab lệch tài khoản. Web kiểm tra lại phiên nếu nhận 401. Phiên và quyền sở hữu do Django xác định.

## 3. File thay đổi

| Đường dẫn | Nội dung |
| --- | --- |
| [learningChanges.ts](../../../frontend/src/features/learning-data/learningChanges.ts), [useLearningResource.ts](../../../frontend/src/features/learning-data/useLearningResource.ts) | Ánh xạ thay đổi, gom tín hiệu, hủy lượt đọc cũ |
| `frontend/src/features/{goals,study-sessions,vocabulary,quiz,ai-feedback,vocabulary-review}` | Gửi tín hiệu từ API, làm mới trang danh sách, dùng chung tổng hợp ôn |
| `frontend/src/features/{dashboard,statistics}` | Làm mới đúng nhóm chỉ số có thay đổi |
| `frontend/src/app/layouts/MainLayout.tsx`, `frontend/src/features/{auth/session,profile/api,learning-data/api}.ts`, `frontend/src/shared/api/client.ts` | Ghi nhận thao tác thật có giới hạn tần suất, ràng buộc tài khoản |
| `apps/accounts/session_auth.py` và `apps/{accounts,goals,learning,quizzes,vocabulary}/views.py` | Kiểm tra điều kiện tài khoản, bảo vệ phản hồi riêng tư khỏi lưu cache |
| `tests/test_session_authentication.py`, `frontend/scripts/{run-auth-qa.py,seed-learning-qa.py,check-auth-browser.mjs,check-integration-browser.mjs}` | Kiểm thử phiên và hai tab trên Django QA |

## 4. API đã dùng

Các đường dẫn dưới đây có tiền tố `/api/v1/`. [Hợp đồng API đầy đủ](../../API.md) mô tả CSRF, phân trang, lỗi và trường dữ liệu.

| Phương thức và đường dẫn | Đầu vào → kết quả |
| --- | --- |
| GET, POST, PATCH, DELETE trên `vocabulary/`, `goals/`, `study-sessions/` và chi tiết | Bộ lọc, từ, ngày và phút tương ứng → danh sách, bản ghi đã lưu hoặc 204 khi xóa |
| GET `vocabulary/review/{summary,due,history}/` | Phiên và phân trang khi có → số lượng, hàng đợi, lịch sử |
| POST `vocabulary/{id}/review/`, `vocabulary/review/reminder/` | Đánh giá và phiên bản → lịch kế tiếp. Hành động claim/read theo ngày → trạng thái chuông |
| GET `statistic/dashboard/`, `statistic/vocabulary/` | Phiên → phút học, mục tiêu, điểm Quiz, phân bố từ và lượt ôn |
| POST `quizzes/{id}/submit/`, GET `quizzes/attempts/` và chi tiết | Lựa chọn → kết quả có ID, điểm và lịch sử |
| POST `ai-feedback/`, GET `ai-feedback/history/`, GET `ai-feedback/{id}/` | Bài viết → phản hồi có ID và lịch sử |
| GET `auth/session/`, POST `auth/session/activity/` | Cookie, ID khi báo hoạt động → trạng thái và thời hạn phiên |

## 5. Database

FE-05.9 giữ nguyên schema. Dùng SQLite riêng cho từng lần chạy. Các điều kiện lịch ôn, khóa ngoại và chống ghi trùng thuộc [FE-05.4](../fe-05.4/REPORT.md) và [FE-05.5](../fe-05.5/REPORT.md).

## 6. Kết quả kiểm thử

| Ca | Kết quả trên Chrome và Edge |
| --- | --- |
| Hai tab sửa mục tiêu và thêm buổi học | PASS · 38/40 phút và 3 buổi thành 48/60 phút và 4 buổi. Tab ẩn không gửi GET Dashboard khi ghi. Khi quay lại có 1 GET mới. |
| Thêm từ rồi chấm ba thẻ | PASS · 12 → 13 từ, hàng đợi vẫn 3 từ cũ. Sau ôn có 9 lượt trong lịch sử, chuông và Dashboard còn 0 từ đến hạn. |
| Giữ lại hai phản hồi 200 trước thao tác ghi | PASS · Trình duyệt báo hủy cả GET Dashboard và GET tổng hợp ôn cũ. |
| Nộp Quiz ở tab khác | PASS · 7 → 8 lượt, ID và điểm khớp mục đầu lịch sử. Dashboard vẫn 48 phút, 4 buổi. |
| Gửi bài qua provider QA | PASS · Tab lịch sử tải lại 1 lần, bài viết và ID khớp. Bản sửa còn sau F5 trên tài liệu mới. |
| Hết hạn và đăng nhập B | PASS · Hai tab về Login. B có 0 từ, 0 Quiz, lịch sử trống. Không có lỗi JavaScript chưa xử lý hay dữ liệu trong Web Storage. |

## 7. Bằng chứng

[Kịch bản kiểm tra hai tab](../../../frontend/scripts/check-integration-browser.mjs) giữ các phản hồi thật qua giao thức DevTools. Trích kết quả đã bỏ thông tin phiên trên cả hai trình duyệt.

```text
PASS: 12/12 API checks passed
PASS Goal and Study Session writes coalesce on return, stale 200 canceled, progress 48/60
PASS New vocabulary stays out of today’s queue, three ratings update history, statistics, bell and Dashboard
PASS Quiz result matches the first history entry and Dashboard, no study minutes invented
PASS QA-only AI submission refreshes peer history, detail ID and correction survive reload
PASS No refresh loop, server-confirmed idle expiry in both tabs and clean account switch
```

[25 bài kiểm tra phiên](../../../tests/test_session_authentication.py) đạt. Trong đó hai bài mới kiểm tra GET và POST lệch ID bị từ chối, tám API GET đúng ID không gia hạn idle, không phát lại cookie phiên và trả `private, no-store`.

## 8. Giới hạn

Nếu BroadcastChannel bị chặn, mở lại trang hoặc F5 để lấy dữ liệu mới. Đồng bộ qua kênh này chỉ áp dụng cho các tab cùng origin trên cùng trình duyệt. AI thật **NOT RUN** do thiếu cấu hình. Bộ QA chỉ chấp nhận bài mẫu quy định và từ chối bài khác để tránh hiển thị bản sửa sai nội dung.

## 9. Ghi chú kỹ thuật

AbortController dừng việc chờ ở trình duyệt. Django có thể đã ghi xong khi kết nối bị ngắt. Vì vậy thao tác ghi lại sử dụng cùng khóa idempotency cho cùng nội dung. Khi chấm thẻ, phiên bản lịch còn ngăn hai tab áp dụng hai đánh giá khác nhau lên cùng một lượt.

## 10. Double-check từ thư mục gốc

```powershell
npm.cmd --prefix frontend run build
.\.venv\Scripts\python.exe -B manage.py test tests.test_session_authentication --settings=config.settings.test --noinput
.\.venv\Scripts\python.exe -B frontend/scripts/verify-fe05.py --browser chrome --case integration
.\.venv\Scripts\python.exe -B frontend/scripts/verify-fe05.py --browser edge --case integration
```

Mỗi lần chạy tự mở Django và Vite trên loopback, dùng SQLite mới trong Temp và đóng hai server khi kết thúc.

## 11. Kết luận

Các luồng liên màn hình đã đạt trong môi trường QA. Đủ điều kiện review tích hợp.

## 12. Bước tiếp theo

[FE-05.10](../fe-05.10/REPORT.md) tổng hợp hồi quy, bảo mật và các điều kiện nghiệm thu còn lại.
