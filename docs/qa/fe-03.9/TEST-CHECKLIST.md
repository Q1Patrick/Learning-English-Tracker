# FE-03.9 — Test Case Checklist

Checklist này giữ kết quả của vòng đầu ngày 23/11/2026. Xem [kết quả kiểm lại ngày 03/12/2026](ACCEPTANCE.md) cho `OUT-03`, `COMP-01` và các ca hồi quy liên quan.

`PASS` là hành vi đã kiểm trên working tree ghi trong báo cáo. `FAIL` là hành vi chưa đạt trong case chẩn đoán. `NOT RUN` là chưa kiểm lại trong vòng này. Các dòng có thể trỏ tới cùng một bài kiểm tra, nên số dòng không phải tổng số test.

| ID | Tình huống | Kết quả mong đợi | Thực tế | Minh chứng |
|---|---|---|---|---|
| REG-01 | Đăng ký tài khoản mới | Django trả `201`, hiện thông báo ở Login | PASS | [Chrome](browser-auth.json) |
| REG-02 | Bỏ trống hoặc điền sai trường bắt buộc | Form chỉ ra lỗi và focus trường lỗi đầu tiên, không gửi POST | PASS | [Chrome](browser-auth.json) |
| REG-03 | Dùng email đã đăng ký | Django từ chối, giữ người dùng ở Register | PASS | [Chrome](browser-auth.json) |
| REG-04 | API nhận dữ liệu đăng ký không hợp lệ | `400`, lỗi đúng field; tạo tài khoản và profile là một giao dịch | PASS | [Django](backend-verification.txt) · [API client](frontend-quality.txt) |
| LOG-01 | Login hợp lệ từ route được bảo vệ | Django mở phiên, app quay lại route | PASS | [Chrome](browser-auth.json) |
| LOG-02 | Sai mật khẩu hoặc thiếu trường | Sai mật khẩu trả `401` với thông báo chung; thiếu trường được chặn tại form | PASS | [Chrome](browser-auth.json) |
| LOG-03 | Tài khoản inactive, mật khẩu có khoảng trắng | Inactive bị từ chối chung; password chính xác được giữ nguyên | PASS | [Django](backend-verification.txt) |
| RT-01 | Truy cập thẳng năm route riêng và alias khi chưa đăng nhập | Chuyển Login, layout riêng chưa được mount | PASS | [Chrome](browser-auth.json) |
| RT-02 | Auth, Home và URL không tồn tại | Trang công khai và 404 vẫn mở được | PASS | [Chrome](browser-auth.json) |
| RT-03 | Alias và đích mở trước Login | Giữ query/hash ở URL chính | PASS | [Chrome Form/Profile](browser-auth.json) · [Chrome session](browser-session.json) |
| SES-01 | F5 và hai chế độ Remember me | Phiên đúng user; cookie HttpOnly có kiểu session hoặc persistent theo lựa chọn | PASS | [Chrome](browser-auth.json) |
| SES-02 | Phiên idle hết hạn khi tab vẫn mở | Tự kiểm tra Django, về Login, Login lại trở về đúng URL | PASS | [Chrome session](browser-session.json) |
| SES-03 | Giới hạn absolute hoặc phiên mất hiệu lực | Django từ chối phiên hết hạn, inactive hoặc đổi mật khẩu | PASS | [Django](backend-verification.txt) |
| SES-04 | GET kiểm tra phiên chậm, mất kết nối hoặc quay lại tab | Trạng thái lỗi có Thử lại; khi focus thì đối chiếu phiên | PASS | [Chrome session](browser-session.json) |
| SEC-01 | Cookie, CSRF và Web Storage | Cookie được hạn chế; thiếu CSRF ở thao tác ghi bị chặn; web không lưu JWT trong Web Storage | PASS | [Chrome](browser-auth.json) · [Django](backend-verification.txt) |
| JWT-01 | Client Bearer cũ login, refresh và dùng access | Refresh trả access hợp lệ; refresh token không dùng như access | PASS | [Django](backend-verification.txt) |
| JWT-02 | Browser web dùng Django session | Luồng browser không gọi JWT refresh | PASS | [Chrome session](browser-session.json) |
| OUT-01 | Logout bình thường, Back và tab thứ hai | Django hủy phiên; Back không phục hồi dữ liệu; các tab liên quan về Login | PASS | [Chrome Form/Profile](browser-auth.json) · [Chrome session](browser-session.json) |
| OUT-02 | Mất kết nối trước/sau khi Django xử lý POST | Đối chiếu trạng thái bằng GET. Không gửi lại POST tự động | PASS | [Chrome session](browser-session.json) |
| OUT-03 | Phản hồi POST Logout bị giữ | Nên có mốc chờ và hướng phục hồi khi phản hồi quá lâu | **FAIL** · UI chờ ít nhất 9,5 giây và thiếu thao tác phục hồi, sau đó thoát khi nhận được phản hồi | [Chẩn đoán](browser-findings.json) |
| PRO-01 | GET hồ sơ và giá trị để trống với tài khoản mới | Đúng email/mục tiêu; trường trống hiện Chưa thiết lập | PASS | [Chrome](browser-auth.json) |
| PRO-02 | Tài khoản A/B và phản hồi đến sau khi rời trang | Dữ liệu đúng người dùng; không hiển thị phản hồi cũ | PASS | [Chrome](browser-auth.json) |
| PRO-03 | Lỗi Profile, kiểm tra lại và `401` | Retry tải lại hồ sơ; phiên đã hết không hiển thị dữ liệu | PASS | [Chrome](browser-auth.json) |
| PRO-04 | Tài khoản legacy có `profile:null` | Hiện email và thông báo chưa có hồ sơ | NOT RUN · đã kiểm ở FE-03.8, chưa chạy lại case riêng trong FE-03.9 | [Phạm vi hiện tại](REPORT.md#1-authentication-test-report) |
| FE4-01 | Dùng phiên Django cho bốn API học tập | Quyền đọc, CSRF và ownership đúng với dữ liệu QA | PASS | [Django APIClient](fe04-session-smoke.json) |
| UI-01 | Login/Register ở 320 và 1366 px, Profile ở 320 px | Không tràn ngang trong Chrome QA | PASS | [Chrome](browser-auth.json) |
| A11Y-01 | Labels, focus lỗi, hiện mật khẩu, Retry | Các thao tác được kiểm bằng bàn phím và thông báo trạng thái có ngữ nghĩa | PASS trong phạm vi đã kiểm | [Chrome](browser-auth.json) |
| A11Y-02 | Screen reader, thiết bị chạm thật | Kiểm bằng thiết bị hoặc công nghệ hỗ trợ thực tế | NOT RUN | [Phạm vi](REPORT.md#1-authentication-test-report) |
| COMP-01 | Giả lập browser thiếu `AbortSignal.any` | Guard vẫn kiểm tra được phiên hợp lệ | **FAIL** · UI unavailable, app không gửi bootstrap GET | [Chẩn đoán](browser-findings.json) |
| COMP-02 | Safari/Firefox thật, browser khởi động lại | Hồi quy các trình duyệt mục tiêu và persistence qua lần chạy browser | NOT RUN | [Phạm vi](REPORT.md#1-authentication-test-report) |
| DEP-01 | Production HTTPS, proxy, cache và rate limit | Xác minh bằng cấu hình deploy thực tế | NOT RUN · có kiểm tra cấu hình Django local | [Security review](REPORT.md#4-security-review) |

Lệnh chạy và thứ tự double-check ở [báo cáo chính](REPORT.md#9-double-check-trong-powershell).
