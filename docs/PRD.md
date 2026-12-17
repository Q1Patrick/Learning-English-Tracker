# PRD — Product Requirements Document

> **Dự án:** Learning English Tracker  
> **Phiên bản tài liệu:** 1.0 · 11/11/2026  
> **Nguồn kiểm tra:** [Q1Patrick/Learning-English-Tracker](https://github.com/Q1Patrick/Learning-English-Tracker), nhánh `main`, commit `f88ef78d58e2890cbc695e102c3a805af81b1cbe` (16/08/2026).  
> **Phạm vi xác minh:** Đọc cấu trúc và nội dung mã nguồn từ GitHub; **chưa** chạy ứng dụng hoặc bộ test tại máy người dùng. Những thay đổi chưa push ở máy local không nằm trong bản đối chiếu.

## 1. Mục đích và cách đọc

Tài liệu xác định **sản phẩm đang xây dựng**, **đối tượng người dùng**, **yêu cầu**, **phạm vi MVP** và **tiêu chí nghiệm thu** để developer/AI Agent không tự suy đoán tính năng.

**Quy ước trạng thái:**
- **IMPLEMENTED (code exists):** Có mã nguồn trên `main`, không đồng nghĩa đã được kiểm thử hay deploy.
- **VERIFY:** Cần chạy kiểm thử/tích hợp thực tế.
- **PLANNED:** Chưa có trong `main`, là yêu cầu/đề xuất phát triển.
- **OUT OF SCOPE:** Không làm trong MVP.

## 2. Product vision

Learning English Tracker là ứng dụng web giúp người học tiếng Anh **ghi lại hoạt động học**, **quản lý từ vựng**, **đặt mục tiêu theo ngày** và **theo dõi tiến độ**; ở giai đoạn tiếp theo, bổ sung **AI Writing Feedback** để sửa câu và giải thích lỗi ngữ pháp.

### 2.1. Vấn đề người dùng

- Học từ mới rời rạc, khó biết số từ đã ghi nhận và mức độ ghi nhớ.
- Học speaking/listening/reading/writing không có nhật ký thời gian tập luyện.
- Đặt mục tiêu nhưng không thấy tiến độ hằng ngày và theo tuần.
- Muốn nhận phản hồi khi viết tiếng Anh mà vẫn hiểu **vì sao** cần sửa.

### 2.2. Người dùng mục tiêu

- **Primary:** Sinh viên/người tự học tiếng Anh, trình độ A1–B2, cần thói quen học và đo tiến độ.
- **Secondary:** Người học nâng cao (C1–C2) muốn tự quản lý nhật ký học; mức CEFR A1–C2 đã xuất hiện trong `UserProfile.EnglishLevel`.
- **Admin/developer:** Quản trị viên kỹ thuật bảo trì hệ thống; Django Admin tồn tại, nhưng dashboard quản trị sản phẩm riêng chưa có bằng chứng.

## 3. Mục tiêu MVP và giới hạn

### 3.1. Mục tiêu MVP

1. Người dùng tạo tài khoản, đăng nhập bằng email và JWT.
2. Xem/chỉnh sửa hồ sơ học tập (CEFR, mục tiêu phút, timezone).
3. Thêm/xem/sửa/xóa từ vựng của **chính mình**, đánh dấu mức ghi nhớ.
4. Ghi nhận buổi học theo kỹ năng và thời lượng.
5. Thiết lập mục tiêu phút cho ngày cụ thể.
6. Xem dashboard: phút đã học, mục tiêu, phần trăm hoàn thành, phân bổ hoạt động, phút học tuần.
7. **Sau khi core ổn định:** người dùng gửi câu tiếng Anh và nhận AI sửa câu + giải thích (giai đoạn PLANNED).
8. Có giao diện web tối thiểu, kiểm thử phù hợp, hướng dẫn chạy và bảo vệ dữ liệu.

### 3.2. Chưa nằm trong MVP

- Voice scoring, luyện phát âm thời gian thực, video call.
- Hệ thống khóa học/giáo viên, payment, social network, gamification phức tạp.
- Ứng dụng Android/iOS native.
- Quiz/Flashcard nâng cao: **chỉ là ý tưởng tương lai**, chưa có module `quizzes` trong snapshot `main`.

## 4. Feature inventory theo repository

| ID | Nhóm chức năng | Bằng chứng mã nguồn | Trạng thái |
|---|---|---|---|
| F-01 | Register, login JWT, refresh/verify token | `apps/accounts/views.py`, `serializers.py`, `urls.py` | IMPLEMENTED; VERIFY |
| F-02 | User profile & level A1–C2 | `apps/accounts/models.py`, `serializers.py` | IMPLEMENTED; VERIFY |
| F-03 | Vocabulary CRUD theo user | `apps/vocabulary/models.py`, `views.py`, `urls.py` | IMPLEMENTED; VERIFY |
| F-04 | StudySession CRUD | `apps/learning/models.py`, `views.py`, `urls.py` | IMPLEMENTED; VERIFY |
| F-05 | DailyGoal CRUD | `apps/goals/models.py`, `views.py`, `urls.py` | IMPLEMENTED; VERIFY |
| F-06 | Dashboard statistics | `apps/statistic/services.py`, `views.py` | IMPLEMENTED; VERIFY |
| F-07 | Health check API | `apps/learning/views.py`, `urls.py` | IMPLEMENTED; VERIFY |
| F-08 | AI Writing Feedback | `apps/ai_feedback/` hiện chủ yếu là scaffold; không có route trong `config/urls.py` | PLANNED |
| F-09 | Frontend người học | Không có thư mục/frontend implementation trong `main` | PLANNED |
| F-10 | README/deployment tài liệu đầy đủ | `README.md` chỉ có tên dự án | PLANNED |

## 5. User stories và acceptance criteria

### US-01 — Đăng ký & đăng nhập

**As a** learner, **I want** đăng ký bằng email và đăng nhập **so that** tôi có dữ liệu học riêng.

- Email không trùng; mật khẩu được validate; không lưu plaintext password.
- Đăng nhập nhận JWT; endpoint riêng tư trả 401 khi chưa xác thực.
- Refresh/verify token hoạt động đúng contract đã triển khai.
- **VERIFY:** Test cả email không hợp lệ, password sai, account không tồn tại.

### US-02 — Hồ sơ người học

- Xem và cập nhật tên hiển thị, mức tiếng Anh, mục tiêu phút/ngày, timezone.
- Giá trị `daily_target_minutes` trong serializer được giới hạn từ **5 đến 480**.
- Người dùng không được sửa profile của người khác.
- Dữ liệu API phải tương thích model hiện có.

### US-03 — Quản lý từ vựng

- Thêm/sửa/xóa/xem các từ mình lưu; thuộc tính gồm `word`, `meaning`, `translation`, `part_of_speech`, `example_sentence`, `mastery_level`, `notes`.
- `mastery_level`: `new`, `learning`, `familiar`, `mastered`.
- Database có ràng buộc không trùng cặp (`user`, `word`).
- Người dùng không được đọc hoặc sửa từ vựng của tài khoản khác.

### US-04 — Ghi nhật ký học

- Tạo buổi học với `activity_type`, `duration_minutes`, tùy chọn `score`, `notes`, `studied_at`.
- `activity_type`: speaking, listening, reading, writing, vocabulary, grammar.
- Thời lượng hợp lệ **1–720 phút**; score nếu có **0–100**.
- Chỉ truy cập những buổi học thuộc tài khoản của mình.

### US-05 — Mục tiêu ngày

- Mỗi người dùng có tối đa **một DailyGoal cho một `target_date`**.
- `target_minutes`: **5–480**.
- Tạo/sửa/xóa/đọc mục tiêu của mình; tránh xung đột ngày trùng.

### US-06 — Dashboard

- Lấy mục tiêu ngày (ưu tiên DailyGoal, sau đó UserProfile, sau đó mặc định 30 phút).
- `studied_minutes` là tổng `StudySession.duration_minutes` trong ngày theo timezone của người dùng.
- `remaining_minutes = max(target_minutes - studied_minutes, 0)`.
- `progress_percent` giới hạn tối đa 100% và làm tròn 1 chữ số thập phân.
- Hiển thị `sessions_count`, `week_minutes` (đầu tuần là thứ Hai), `activity_breakdown`.
- **VERIFY:** Test ranh giới ngày, timezone, zero sessions, mục tiêu chưa tạo.

### US-07 — AI Writing Feedback (**PLANNED**)

- User đã đăng nhập gửi `text` tiếng Anh, nhận `corrected_text`, `explanation` và `suggestions` theo contract được duyệt.
- Validate chiều dài và nội dung; xử lý timeout, lỗi khóa API, malformed provider response.
- Chỉ gọi dịch vụ AI từ backend; giới hạn số lượt/chi phí.
- Không ghi secret hoặc nội dung riêng tư vào log không cần thiết.
- Quyết định lưu hay **không lưu lịch sử feedback** trước khi tạo migration.

### US-08 — Web UI (**PLANNED**)

- Các trang: Register/Login, Dashboard, Vocabulary, Study Sessions, Daily Goals, Profile, AI Feedback (khi có endpoint).
- Có loading/empty/error/success states, hỗ trợ bàn phím, responsive mobile/desktop.
- Không tuyên bố UI hoạt động trước khi nối API và kiểm thử.

## 6. Non-functional requirements (mục tiêu cần xác nhận)

- **Security:** Xác thực JWT và quyền sở hữu dữ liệu; bảo vệ secrets; quy trình rotate secrets nếu bị lộ.
- **Privacy:** Chỉ gửi văn bản người học cho nhà cung cấp AI nếu được thông báo/đồng ý phù hợp; không log bừa bãi.
- **Maintainability:** Code tách module Django, service xử lý nghiệp vụ; PR nhỏ; tests có thể chạy lặp lại.
- **Reliability:** Request AI lỗi phải trả thông điệp rõ ràng, không làm ảnh hưởng tính năng core.
- **Performance target (đề xuất, chưa đo):** API cơ bản dưới 1 giây ở môi trường kiểm thử với dữ liệu nhỏ; AI có timeout và không chặn vô hạn.
- **Accessibility target (đề xuất):** Hỗ trợ keyboard, label cho form, text tương phản theo WCAG AA.
- **Deployment:** Không dùng `DEBUG=True` hoặc khóa bí mật hardcode trong production.

## 7. Quy định ưu tiên & điều kiện release

**P0 / Blocker:** Bí mật bị hardcode; file backup database có trong Git; bảo vệ dữ liệu user; CI/test cơ bản; lỗi auth/route.  
**P1:** Kết nối frontend cho chức năng core; bổ sung test API; ổn định contracts.  
**P2:** AI Feedback, polish UI, documentation.  
**P3:** Quiz, Flashcards, analytics nâng cao, migration PostgreSQL khi có nhu cầu.

Chỉ gọi **MVP Ready** khi: user đăng nhập, từ vựng/buổi học/mục tiêu/dashboard chạy end-to-end; security blocker được xử lý; tests và hướng dẫn chạy được xác minh; có báo cáo release. AI là mục tiêu giai đoạn tiếp theo nếu chưa thể bảo đảm bảo mật/chi phí.

## 8. Quyết định còn mở

1. Frontend dùng Django templates + JavaScript hay React + Vite? **Chưa chốt từ source.**
2. MVP triển khai SQLite trước hay chuyển PostgreSQL? **SQLite hiện có thật; PostgreSQL là đề xuất.**
3. AI provider, timeout, model, hạn mức chi phí, retention feedback?
4. Có cần email verification end-to-end không? Hiện có field `is_email_verified`, chưa xác minh workflow gửi email.
5. Dùng `main` làm baseline hay đồng bộ lại `develop`? Cần kiểm tra lịch sử và thỏa thuận team.

**Tham chiếu:** [ARCHITECTURE.md](ARCHITECTURE.md) · [DESIGN.md](design/DESIGN.md) · [RULES.md](internal/RULES.md) · [TASKS.md](internal/TASKS.md) · [PROGRESS.md](internal/PROGRESS.md).
