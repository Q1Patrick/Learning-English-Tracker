# FE-05 · Tích hợp Quiz, AI Writing, ôn từ, nhắc học và thống kê

Bản mô tả đề xuất cho nhánh `feat/fe-05.2-quiz`. Chưa mở Pull Request.

## Thay đổi cho người học

- Làm Quiz, xem điểm, đáp án, giải thích và lịch sử theo tài khoản.
- Gửi bài viết qua Django, giữ nội dung khi lỗi và mở lại nhận xét trong lịch sử. Chấm bài mới cần cấu hình dịch vụ AI phía server.
- Ôn từ bằng Flashcard, tự nhớ trước khi lật và chọn một trong bốn đánh giá. Từ mới đến hạn ngày mai theo múi giờ hồ sơ. Các lần sau cách ngày ôn thực tế 1, 3, 7 hoặc 14 ngày.
- Xem chuông nhắc ôn, thông báo lúc 21 giờ, thống kê Quiz 7/30 ngày, mức ghi nhớ và lịch sử ôn. Quiz và Flashcard không tự cộng phút học.
- Đồng bộ Dashboard, mục tiêu, buổi học và lịch sử giữa các tab. Khi đổi tài khoản, Django từ chối yêu cầu mang ID tài khoản cũ.

## Thiết kế và dữ liệu

- Dùng lại session Django, CSRF, API client, UI-01 và dữ liệu từ vựng hiện tại. Không thêm dependency.
- [Lịch ôn và lịch sử](../fe-05.4/REPORT.md) có migration `vocabulary.0002` và `0003`. Từ cũ được lập lịch theo ngày tạo tại múi giờ hồ sơ. Khi xóa từ, Django xóa cả lịch và các lượt ôn liên quan.
- Gửi lại cùng nội dung sau mất phản hồi dùng cùng khóa idempotency. Phiên bản lịch ngăn chấm trùng do hai tab. BroadcastChannel chỉ gửi loại thay đổi. Lượt đọc nền của web không kéo dài phiên.
- Tách dữ liệu thử trong SQLite QA và giới hạn provider mẫu ở script QA. Mã phía trình duyệt không cần biết khóa OpenAI.

## Kiểm chứng

| Kiểm tra | Kết quả |
| --- | --- |
| Django, Ruff, migration SQLite tạm, check --deploy với cấu hình thử | PASS · 292 bài, coverage backend 97% |
| Oxlint, TypeScript, Vite production build | PASS |
| HTTP qua Vite | PASS · 12/12 |
| Chrome 158, Edge 159 | PASS · Chrome 18/18 bộ, Edge 6/6 bộ FE-05 |
| OpenAI thật | BLOCKED · Thiếu cấu hình tại tiến trình kiểm thử |

[Xem ma trận, lệnh PowerShell và ảnh chụp](REPORT.md) · [Luồng đồng bộ hai tab](../fe-05.9/REPORT.md) · [Hợp đồng API](../../API.md)

## Điều kiện trước khi phát hành

1. Review các file FE-05, bao gồm file chưa được Git theo dõi. Tách các thay đổi UI-01 và chỉnh sửa README có sẵn ngoài phạm vi khi chọn file.
2. Xác minh AI bằng [quy trình riêng ở backend](../fe-05.3/REPORT.md#chạy-web-với-provider-thật) sau khi được phép phát sinh phí. Kiểm tra một câu chưa có trong bộ thử và đối chiếu bài gốc sau tải lại.
3. Thống nhất thời điểm triển khai với người quản lý dữ liệu. Sao lưu nhất quán, thử phục hồi trên bản sao, dừng ghi từ vựng và áp dụng hai migration đã review trước khi mở bản mới. So sánh tổng từ, chủ sở hữu, số từ thiếu lịch và kiểm tra quyền với hai tài khoản.
4. Đánh giá cache nhắc ôn nếu chạy nhiều tiến trình. Cache mặc định có thể mất trạng thái đã đọc sau khi khởi động lại. Chưa kiểm thử PostgreSQL, Safari, Firefox hoặc thiết bị thật.

## Khôi phục

Khi cần quay lại phiên bản ứng dụng cũ, giữ bảng lịch và lịch sử ôn để bảo toàn các lượt đã ghi. Nếu phiên bản cũ tạo từ thiếu lịch, dừng ghi và đối chiếu lại trước khi bổ sung lịch. Đảo về `vocabulary.0001` sẽ xóa bảng Review. Mọi thao tác như vậy cần bản sao phục hồi được và phê duyệt riêng theo [kế hoạch rollback](../fe-05.4/REPORT.md#migration-và-rollback).
