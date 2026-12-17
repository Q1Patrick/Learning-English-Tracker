# DESIGN — UI/UX, Design System và luồng giao diện

> **Trạng thái thiết kế:** **PROPOSED**, chưa có frontend hoặc file Figma đã commit trong `main@f88ef78`.  
> **Mục tiêu:** Bản đặc tả có thể bàn giao cho người thiết kế và TV2/Frontend AI Agent; không khẳng định các mockup đã được dựng hay giao diện đã kết nối API.  
> **Ngày:** 11/11/2026.

Đặc tả đang triển khai cho giao diện React nằm trong [UI-01 · Design System và chuyển động](UI-01.md).

## 1. Nguyên tắc trải nghiệm

- **Daily-first:** Vào Dashboard là thấy ngay mục tiêu và tiến độ hôm nay.
- **Fast logging:** Ghi buổi học trong ít thao tác, không bắt điền dữ liệu không cần thiết.
- **Helpful feedback:** Mọi thao tác đều có loading/success/error rõ ràng, có hướng sửa khi lỗi.
- **Learning clarity:** Giải thích từ vựng/mức tiến độ dễ hiểu cho người tự học ở các trình độ A1–C2.
- **Accessible:** Label thật, focus rõ, không truyền thông tin chỉ qua màu sắc.
- **Privacy by default:** Không hiển thị dữ liệu khác tài khoản; AI feedback cần nói rõ nội dung có thể được gửi cho nhà cung cấp AI.

## 2. Design tokens PROPOSED (chưa được chốt)

Bộ màu sau chỉ là **đề xuất** để TV4 và TV2 thống nhất, **không phải màu giao diện đang tồn tại**.

| Token | Mã màu | Vai trò |
|---|---|---|
| `--color-primary` | `#2563EB` | CTA, link, active navigation |
| `--color-primary-hover` | `#1D4ED8` | Hover/pressed |
| `--color-ink` | `#0F172A` | Text chính |
| `--color-muted` | `#475569` | Text phụ |
| `--color-bg` | `#F8FAFC` | App background |
| `--color-surface` | `#FFFFFF` | Cards/form |
| `--color-border` | `#CBD5E1` | Input/card border |
| `--color-success` | `#166534` | Hoàn thành |
| `--color-warning` | `#92400E` | Cảnh báo |
| `--color-danger` | `#B91C1C` | Error/validation |

**Typography:** Ưu tiên `Inter` nếu đã có license/được cung cấp hợp lệ, fallback `-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` (không phụ thuộc tải font). Scale đề xuất: 12/14/16/20/24/32 px; body 16px; line-height ~1.5.  
**Spacing:** 4/8/12/16/24/32/48 px.  
**Radius:** 8px input, 12px cards, 16px modal.  
**Elevation:** Hạn chế shadow mạnh, ưu tiên viền và khoảng trắng.  
**Breakpoint đề xuất:** nhỏ `< 640px`, tablet 640–1023, desktop `>= 1024` — cần kiểm tra bằng thiết bị thực.

```css
/* PROPOSAL ONLY: copy vào frontend sau khi chốt giao diện */
:root {
  --color-primary: #2563eb;
  --color-ink: #0f172a;
  --color-muted: #475569;
  --color-bg: #f8fafc;
  --color-surface: #ffffff;
  --color-border: #cbd5e1;
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
  --radius-card: 12px;
}
```

## 3. Sitemap và bảo vệ trang

```mermaid
flowchart TD
    Landing[Landing / Home - proposed] --> Login[Login]
    Landing --> Register[Register]
    Register --> Login
    Login -->|JWT hợp lệ| Dashboard[Dashboard - protected]
    Dashboard --> Vocabulary[Vocabulary]
    Dashboard --> Sessions[Study Sessions]
    Dashboard --> Goals[Daily Goals]
    Dashboard --> Profile[Profile]
    Dashboard -.-> AI[AI Feedback - planned]
    Vocabulary --> Dashboard
    Sessions --> Dashboard
    Goals --> Dashboard
    Profile --> Dashboard
```

Trang `Dashboard`, `Vocabulary`, `Study Sessions`, `Goals`, `Profile`, `AI Feedback` phải coi là protected routes. Khi token hết hạn: xử lý refresh an toàn hoặc chuyển login theo quyết định kiến trúc. Không đặt secret key phía frontend.

## 4. Screen specifications

### S01 — Register

**Fields:** email, first_name/last_name tùy chọn, password, password_confirm (phù hợp `RegisterSerializer`).  
**Actions:** Submit, back to Login.  
**Validation:** email, password mismatch, duplicate email; không lộ chi tiết hệ thống.  
**API:** `POST /api/v1/auth/register/` — hiện có route.  
**States:** idle → submitting → success/error. Thành công: hướng đến Login trừ khi product quyết định auto-login.

### S02 — Login

**Fields:** email, password.  
**API:** `POST /api/v1/auth/login/`; refresh/verify route hiện có.  
**States:** invalid credentials, network failure, spinner; không để password trong log.  
**Navigation:** authenticated → Dashboard.

### S03 — Dashboard

**Cards thực tế từ API:** `target_minutes`, `studied_minutes`, `remaining_minutes`, `progress_percent`, `sessions_count`, `week_minutes`, `activity_breakdown`, `date`, `timezone`, `target_source`.  
**API:** `GET /api/v1/statistic/dashboard/`.  
**Không tự vẽ** streak/leaderboard/charts 30 ngày như thể API đã hỗ trợ. Nếu muốn, ghi task mới.

```text
+----------------------------------------------------------------+
| Learning English Tracker                 Profile / Logout       |
| Sidebar: Dashboard | Vocabulary | Sessions | Daily Goals       |
+----------------------------------------------------------------+
| Welcome back                   [Local date] [Timezone]          |
| [Today's Target] [Minutes Studied] [Remaining] [Progress %]     |
| Progress bar: studied / target                                  |
| This Week: minutes total             Today's activity breakdown |
| [Log Study Session]    [Manage Vocabulary]   [Set Daily Goal]   |
+----------------------------------------------------------------+
```

### S04 — Vocabulary

**Fields hiện có:** `word`, `meaning`, `translation`, `part_of_speech`, `example_sentence`, `mastery_level`, `notes`.  
**API:** `/api/v1/vocabulary/` và `/api/v1/vocabulary/<uuid>/`.  
**Actions:** list/add/edit/delete/update mastery; confirm trước khi delete.  
**States:** empty list, duplicate word validation, loading, no permission.  
**Search/filter/pagination:** **PROPOSED** nếu cần; current views chưa định nghĩa rõ query params filter/search.

### S05 — Study Sessions

**Form:** `activity_type` (6 lựa chọn), `duration_minutes` (1–720), optional `score` (0–100), `notes`, `studied_at`.  
**API:** `/api/v1/study-sessions/` và detail UUID.  
**UI:** form ghi nhanh + list lịch sử; tránh yêu cầu chấm điểm cho hoạt động không có score.

### S06 — Daily Goals

**Form:** ngày (`target_date`), mục tiêu phút (`target_minutes`, 5–480), notes.  
**API:** `/api/v1/goals/` và detail UUID.  
**UI:** danh sách ngày/mục tiêu; báo rõ nếu ngày đã có goal.

### S07 — Profile

**Fields hiện có:** first/last name, profile.display_name, english_level A1–C2, daily_target_minutes, learning_goal, timezone.  
**API:** `GET/PATCH /api/v1/auth/me/`.  
**States:** loading, saved, server validation failed; không cho sửa email qua form nếu API đánh dấu read-only.

### S08 — AI Writing Feedback (**PLANNED**)

**Flow:** nhập câu → validate → gửi `POST /api/v1/ai-feedback/` (chưa tồn tại) → hiển thị corrected text và explanation → copy kết quả.  
**States:** loading (có timeout), invalid input, quota exceeded, provider unavailable, no history.  
**Privacy:** giải thích cho người dùng trước lần đầu gửi nội dung tới dịch vụ AI bên ngoài.  
**Không xây UI giả kết quả AI** như sản phẩm thật khi endpoint chưa được thực hiện; có thể tạo mock rõ nhãn demo phục vụ thiết kế.

## 5. Component inventory

| Component | Inputs/Props | Sử dụng | Trạng thái |
|---|---|---|---|
| `AppShell` / `Sidebar` | menu, currentPath | Navigation | PROPOSED |
| `AuthForm` | fields, errors, isSubmitting | Login/Register | PROPOSED |
| `StatCard` | title, value, helper | Dashboard | PROPOSED |
| `ProgressBar` | value 0–100, aria label | Dashboard | PROPOSED |
| `VocabularyForm` | typed form state, errors | Vocabulary | PROPOSED |
| `StudySessionForm` | activity/duration/score | Sessions | PROPOSED |
| `GoalForm` | date/minutes | Goals | PROPOSED |
| `FeedbackPanel` | input/output/status | AI Feedback | PROPOSED |
| `EmptyState`, `ErrorState`, `LoadingState` | message/actions | Cross-cutting | PROPOSED |
| `ConfirmDialog` | message, onConfirm | Delete actions | PROPOSED |

Tên component là gợi ý, framework (React hay templates) vẫn chờ quyết định.

## 6. States và accessibility bắt buộc

- **Loading:** thể hiện request đang chạy, ngăn double-submit.
- **Empty:** có CTA rõ như “Add your first word”.
- **Error:** phân biệt validation 400, unauthenticated 401, forbidden/404, network/5xx.
- **Success:** xác nhận lưu dữ liệu, cập nhật danh sách từ response thật.
- Form phải có `label` liên kết input, thông báo lỗi cạnh field, trạng thái focus rõ.
- Dialog dùng được bằng bàn phím, hỗ trợ ESC/focus management.
- Màu chữ/ nền được kiểm tra tương phản thực tế trước khi chốt; không dùng màu làm tín hiệu duy nhất.

## 7. Bàn giao TV4 → TV2

- [ ] Sitemap / user flows được duyệt.
- [ ] Có bản thiết kế desktop + mobile.
- [ ] Design tokens, typography, spacing được chốt.
- [ ] Danh sách component và variants.
- [ ] API mapping với field thực tế cho từng trang.
- [ ] Error/loading/empty/success states.
- [ ] Screen specs kèm acceptance criteria.
- [ ] Nếu có Figma: gắn link artifact được tạo thật; không ghi link giả.

**Tài liệu liên quan:** [PRD.md](../PRD.md), [ARCHITECTURE.md](../ARCHITECTURE.md), [TASKS.md](../internal/TASKS.md).
