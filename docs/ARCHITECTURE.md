# ARCHITECTURE — Kiến trúc và luồng dữ liệu

> **Snapshot:** `main@f88ef78d58e2890cbc695e102c3a805af81b1cbe` (commit 16/08/2026); đối chiếu 11/11/2026.  
> **Nguyên tắc:** Các phần **CURRENT** là code có trong GitHub; các phần **PROPOSED** chưa được coi là đã xây dựng. Chưa chạy server/test trên máy local.

## 1. Tech stack CURRENT (có bằng chứng)

| Thành phần | Thực tế trên nhánh `main` | Bằng chứng |
|---|---|---|
| Backend | Python + Django, Django REST Framework (DRF) | `manage.py`, `requirements/base.txt` |
| Version pin | `Django==4.2.27`, `djangorestframework==3.16.1`, `djangorestframework_simplejwt==5.5.1` | `requirements/base.txt` |
| Xác thực | SimpleJWT, email đăng nhập (`AUTH_USER_MODEL = accounts.User`) | `config/settings/base.py`, `apps/accounts/` |
| ORM / Models | Django ORM + migrations | `apps/*/models.py`, `migrations/` |
| Database | SQLite trong settings base | `config/settings/base.py` |
| CI | GitHub Actions chạy `python manage.py test` trên main/PR to main, Python 3.9/3.10/3.11 | `.github/workflows/django.yml` |
| Environment | `config.settings.development` là default trong `manage.py`; có `base`, `development`, `production` | `config/settings/` |
| Frontend | Chưa tìm thấy code frontend trên snapshot `main` | repository tree |
| AI Feedback | `apps/ai_feedback` scaffold, chưa được đăng ký trong `INSTALLED_APPS`, chưa có route | `apps/ai_feedback/`, `config/urls.py` |

**Không được suy diễn:** React, Vite, TypeScript, Tailwind, Docker, PostgreSQL, Redis, Celery, OpenAI SDK **chưa phải stack đang chạy** trong snapshot được xem. Chúng có thể trở thành đề xuất tùy yêu cầu và quyết định thiết kế.

## 2. Cấu trúc thư mục CURRENT (rút gọn)

```text
Learning-English-Tracker/
├── .github/workflows/django.yml
├── apps/
│   ├── accounts/      # Custom User, UserProfile, JWT, serializers/views/urls
│   ├── vocabulary/    # Vocabulary model + CRUD API
│   ├── learning/      # StudySession model + CRUD, health check
│   ├── goals/         # DailyGoal model + CRUD
│   ├── statistic/     # Dashboard service và API (tên app là statistic, số ít)
│   └── ai_feedback/   # Scaffold, chưa hoàn thiện
├── common/            # exceptions.py, pagination.py, permissions.py còn trống
├── config/
│   ├── settings/{base,development,production}.py
│   ├── urls.py
│   ├── wsgi.py
│   └── asgi.py
├── tests/             # Một số test có nội dung, một số file trống
├── requirements/{base,development,production}.txt
├── manage.py
└── README.md          # Mới có dòng tiêu đề
```

**Lưu ý:** Tên module hiện có là `apps/statistic/`, không tự đổi thành `apps/statistics/` nếu chưa có migration plan và chấp thuận.

## 3. Kiến trúc CURRENT

```mermaid
flowchart LR
    C[HTTP Client / Postman / future UI] --> R[Django URL Router]
    R --> A[Accounts API / JWT]
    R --> V[Vocabulary API]
    R --> L[Learning / StudySession API]
    R --> G[DailyGoal API]
    R --> S[Statistics API]
    A --> ORM[Django ORM]
    V --> ORM
    L --> ORM
    G --> ORM
    S --> Service[build_dashboard_statistics]
    Service --> ORM
    ORM --> DB[(SQLite - current settings)]
```

### 3.1. Trách nhiệm các tầng

- **URLConf:** Đăng ký route, không chứa nghiệp vụ.
- **View / DRF generic view:** Nhận request, xác thực/authorization, gọi serializer/service.
- **Serializer:** Validate request và serialize response.
- **Model / ORM:** Lưu dữ liệu và ràng buộc cơ bản.
- **Service:** Nghiệp vụ tổng hợp; hiện có ví dụ thực tế `apps/statistic/services.py`.
- **Tests:** Kiểm thử logic, quyền, contract và hồi quy.

## 4. API endpoints CURRENT (đối chiếu `urls.py`)

| Method | Path | Auth | Tính năng |
|---|---|---|---|
| POST | `/api/v1/auth/register/` | Public | Đăng ký |
| POST | `/api/v1/auth/login/` | Public | JWT login |
| POST | `/api/v1/auth/token/refresh/` | Token | Refresh JWT |
| POST | `/api/v1/auth/token/verify/` | Token | Verify JWT |
| GET/PATCH/PUT | `/api/v1/auth/me/` | JWT | Xem/sửa hồ sơ (implementation dùng `RetrieveUpdateAPIView`) |
| GET/POST | `/api/v1/vocabulary/` | JWT | Danh sách/tạo từ vựng |
| GET/PUT/PATCH/DELETE | `/api/v1/vocabulary/<uuid:pk>/` | JWT | Chi tiết/sửa/xóa từ |
| GET/POST | `/api/v1/study-sessions/` | JWT | Danh sách/tạo buổi học |
| GET/PUT/PATCH/DELETE | `/api/v1/study-sessions/<uuid:pk>/` | JWT | Chi tiết/sửa/xóa buổi học |
| GET/POST | `/api/v1/goals/` | JWT | Danh sách/tạo mục tiêu |
| GET/PUT/PATCH/DELETE | `/api/v1/goals/<uuid:pk>/` | JWT | Chi tiết/sửa/xóa mục tiêu |
| GET | `/api/v1/statistic/dashboard/` | JWT | Thống kê dashboard |
| GET | `/api/v1/health/` | Theo decorator/DRF config | Health check |

**Status:** Có route và view theo source; chưa xác nhận HTTP tests chạy trên máy người dùng. `ai-feedback/` **chưa tồn tại** trong `config/urls.py`. `GET/PATCH/PUT /auth/me/` dùng chung route và cần làm rõ quyết định có hỗ trợ PUT toàn phần trong UI hay chỉ PATCH.

### 4.1. API contract không đồng nhất (hiện trạng)

- Register và dashboard trả object có `success`, `data`.
- DRF generic CRUD thường trả serializer object/list theo mặc định, không cùng wrapper.
- **Không tự ý đồng nhất tất cả response** vì sẽ break frontend/client nếu chưa version hoặc migration contract.
- HTTP status codes và permission cần xác minh bằng automated API tests, thay vì coi path hiện có là bảo đảm đã chạy.

## 5. Data model CURRENT

```mermaid
erDiagram
    User ||--|| UserProfile : has
    User ||--o{ Vocabulary : owns
    User ||--o{ StudySession : owns
    User ||--o{ DailyGoal : owns
    User {
      int id PK
      string email UK
      bool is_email_verified
    }
    UserProfile {
      int id PK
      int user_id FK
      string display_name
      string english_level
      int daily_target_minutes
      string timezone
    }
    Vocabulary {
      uuid id PK
      int user_id FK
      string word
      string meaning
      string mastery_level
    }
    StudySession {
      uuid id PK
      int user_id FK
      string activity_type
      int duration_minutes
      int score
      datetime studied_at
    }
    DailyGoal {
      uuid id PK
      int user_id FK
      date target_date
      int target_minutes
    }
```

- **User:** custom `AbstractUser`, `username=None`, email unique, `is_email_verified` field.
- **UserProfile:** OneToOne; `english_level` A1–C2; `daily_target_minutes` mặc định 30; timezone mặc định `Asia/Ho_Chi_Minh`.
- **Vocabulary:** UUID PK, FK user, unique (`user`, `word`), index (`user`, `mastery_level`).
- **StudySession:** UUID PK, FK user; `activity_type` thuộc 6 kỹ năng; duration 1–720; score tùy chọn 0–100.
- **DailyGoal:** UUID PK, FK user; unique (`user`, `target_date`), target 5–480.
- **AI Feedback model:** **chưa được định nghĩa** trong snapshot `main`.

**Thiết kế truy cập dữ liệu:** `Vocabulary`, `StudySession`, `DailyGoal` generic views hiện lọc `get_queryset()` theo `request.user` và gắn `user=request.user` khi tạo. Phải kiểm tra lại ở từng thay đổi và test cross-user.

## 6. Luồng thống kê dashboard CURRENT

1. JWT xác thực user ở `/api/v1/statistic/dashboard/`.
2. View gọi `build_dashboard_statistics(request.user)`.
3. Service chọn timezone từ profile; fallback `Asia/Ho_Chi_Minh`.
4. Xác định ngày theo timezone user, xác định target phút (`DailyGoal` → profile → 30).
5. Tổng hợp `StudySession` trong ngày và từ thứ Hai đầu tuần.
6. Tính minutes/remaining/progress/activities và serialize JSON.

**Công thức mã nguồn:**

```text
studied_minutes = SUM(duration_minutes for sessions in user's current local day)
remaining_minutes = max(target_minutes - studied_minutes, 0)
progress_percent = min(round(studied_minutes / target_minutes * 100, 1), 100)
week_minutes = SUM(duration_minutes from local Monday through current local day)
```

**Rủi ro test:** Kịch bản midnight/timezone cần dùng thời điểm cố định (freeze/mock time), tránh test phụ thuộc `date.today()` của CI.

## 7. Luồng tương lai PROPOSED — Frontend + AI

```mermaid
flowchart LR
    UI[Frontend web - chưa chọn framework] -->|Authorization: Bearer JWT| API[Django REST API]
    API --> Core[Core apps hiện có]
    API -.-> AIView[AI Feedback API - planned]
    AIView -.-> Serializer[Input validation]
    Serializer -.-> Service[AI Service abstraction]
    Service -.-> Provider[External AI provider - chưa chọn]
    Core --> DB[(SQLite hiện tại)]
    AIView -.-> DB
```

**AI contract đề xuất (chỉ là bản thảo, cần phê duyệt):**

```http
POST /api/v1/ai-feedback/
Authorization: Bearer <access_token>
Content-Type: application/json

{"text":"I have study English for two years."}
```

```json
{
  "success": true,
  "data": {
    "original_text": "I have study English for two years.",
    "corrected_text": "I have studied English for two years.",
    "explanation": "Use the past participle after have in this present perfect sentence.",
    "suggestions": []
  }
}
```

Không tự tạo model lưu feedback hoặc gọi provider khi chưa quyết định về quyền riêng tư, chi phí, quota, retention, timeout. UI phải có error/timeout/retry.

## 8. Security & technical debt đã phát hiện

| ID | Vấn đề | Mức độ | Hướng xử lý |
|---|---|---|---|
| SEC-01 | Django `SECRET_KEY` hardcode trong `base.py` trên repo công khai | P0 | Coi như bị lộ; lên kế hoạch rotate và chuyển sang env, không ghi lại giá trị key |
| SEC-02 | `config/db.sqlite3.backup` được commit vào repo | P0 review | Kiểm tra có dữ liệu thật không; nếu có, quy trình bảo vệ/xóa lịch sử phù hợp và rotate thông tin liên quan |
| QA-01 | Một số test file rỗng hoặc chỉ có ví dụ placeholder | P1 | Viết tests hành vi thật, nhất là auth, CRUD, cross-user, dashboard |
| CODE-01 | `CurrentUserView` được định nghĩa 2 lần trong `apps/accounts/views.py` | P1 | Rà soát và bỏ định nghĩa thừa sau tests/phê duyệt |
| CODE-02 | `/auth/me/` đăng ký lặp trong `apps/accounts/urls.py` | P1 | Loại route trùng, bảo toàn tên URL và response contract |
| ARCH-01 | `develop` và `main` không cùng tiến độ | P1 | Xem `git log`, diff, chọn branch chuẩn trước thay đổi; không tự merge |
| ARCH-02 | `requirements/production.txt` trống, production hosts placeholder | P1 | Chuẩn hóa runtime config và hướng dẫn deploy |
| ARCH-03 | Không có frontend triển khai trong `main` | P1 | Chốt framework/structure trong ADR trước khi code |
| ARCH-04 | `ai_feedback` chưa được nối hệ thống | P2 | Chốt API contract, module, tests, settings, provider |

## 9. Lệnh xác minh cho developer / AI Agent

```bash
git status
git branch -a
git log -5 --oneline
python -m pip install -r requirements/development.txt
python manage.py check
python manage.py showmigrations
python manage.py test
python manage.py runserver
# ở terminal khác:
curl -i http://127.0.0.1:8000/api/v1/health/
```

Không tự chạy `migrate`, reset database, cài dependency, sửa file hoặc commit/push nếu người dùng chỉ yêu cầu audit. Báo cáo rõ *đã chạy*, *chưa chạy* và *lỗi*.

## 10. Design decisions đang chờ duyệt

- **ADR-001:** Frontend: Django templates + JS hay React + Vite?
- **ADR-002:** SQLite MVP hay PostgreSQL cho production? Kế hoạch migration và rollback?
- **ADR-003:** Chuẩn response/error chung và versioning, không phá API cũ.
- **ADR-004:** Provider AI, thời gian lưu, data policy, quota, retry/timeout.
- **ADR-005:** Branch integration và chiến lược backport `develop`/`main`.

Tham khảo [PRD.md](PRD.md), [RULES.md](internal/RULES.md), [TASKS.md](internal/TASKS.md).
