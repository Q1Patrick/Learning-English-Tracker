# RULES — Team Engineering Rules & AI Agent Guardrails

> Áp dụng cho Learning English Tracker, gồm TV1–TV4 và bất kỳ AI Agent nào được phép đọc repository.  
> **Ưu tiên:** An toàn dữ liệu > yêu cầu người dùng/phạm vi được duyệt > hợp đồng API hiện hữu > sở thích code.  
> **Ngày:** 11/11/2026.

## 1. Quy tắc tối cao

1. **Đọc trước, viết sau:** Luôn đọc `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/design/DESIGN.md` (nếu liên quan), `docs/internal/RULES.md`, `docs/internal/TASKS.md`, `docs/internal/PROGRESS.md`, `AGENTS.md` (nếu có) và mã nguồn liên quan.
2. **Không tự sửa code:** Trước mọi thay đổi, trình bày: mục tiêu, root cause/assumption, files impacted, design, risks, test plan. **Chờ người dùng phê duyệt**.
3. **Không tự commit/push/merge/rebase/reset/cherry-pick:** Những thao tác Git ghi dữ liệu hoặc ảnh hưởng lịch sử phải có phê duyệt rõ ràng.
4. **Không phá dữ liệu:** Không tự chạy destructive migration, xóa bảng, reset database, xóa backup, rewrite Git history hoặc deploy production.
5. **Không lộ bí mật:** Không in, copy hoặc hardcode API keys, JWT, database credentials, Django `SECRET_KEY`; không đưa secrets vào chat/log/test fixture/PR. Nếu gặp secret đã lộ, báo **vị trí và rủi ro**, không nhắc lại giá trị.
6. **Không bịa trạng thái:** File/endpoint có mặt ≠ chức năng đã chạy, test file ≠ test pass, mock UI ≠ frontend hoàn thiện, scaffold AI ≠ AI tích hợp.
7. **Không tự thay đổi nhiệm vụ người khác:** Nếu cần sửa ngoài owner scope, báo dependency trước, xin phép và mở task rõ ràng.
8. **Không over-engineer:** Ưu tiên code nhỏ, dễ hiểu, dễ test, giữ tương thích Django/DRF hiện có.

## 2. Vai trò và quyền sở hữu

| Role | Primary responsibility | Giao diện phối hợp |
|---|---|---|
| TV1 — Tech Lead & Backend/Auth | Kiến trúc API, authentication, security, code review, integration | Phê duyệt contract và thay đổi cross-cutting |
| TV2 — Frontend | Xây dựng web UI, state, forms, API integration | Nhận design spec từ TV4; contract từ TV1/TV3 |
| TV3 — Core Data/Feature Backend | Vocabulary, StudySession, DailyGoal, Statistics, DB constraints | Tư vấn schema và behavior cho TV1/TV2/TV4 |
| TV4 — UI/UX, AI, QA, Docs | UI Workflow, AI Feedback, regression testing, docs & release QA | Cung cấp Figma/spec, AI contract, test report |

Một người có thể **tiếp quản cả bốn vai trò**, nhưng vẫn phải giữ ownership theo **task** và phát triển theo thứ tự dependencies, không sửa nhiều module không liên quan trong một PR.

## 3. Workflow bắt buộc cho AI Agent

**Stage A — Read-only inspection**

1. Chạy/đề xuất `git status`, `git branch -a`, `git log -5 --oneline`, kiểm tra local changes.
2. Đọc tài liệu và các file/module trực tiếp liên quan.
3. Xác định đã có gì bằng mã nguồn; lập giả thuyết và rủi ro; gắn bằng chứng path.
4. Đưa kế hoạch nhỏ, estimate, acceptance criteria và verification commands.
5. **Dừng tại cổng phê duyệt.**

**Stage B — Approved implementation**

6. Chỉ sửa file nằm trong phạm vi được duyệt; không chạm local changes không liên quan.
7. Tách từng bước nhỏ: test → implementation → refactor → kiểm tra.
8. Với migration: giải thích schema/backfill/rollback và xin phép riêng trước khi chạy.
9. Chạy tests/linters liên quan **nếu môi trường cho phép**; nếu không chạy được phải ghi `NOT RUN` và lý do.
10. Kiểm tra `git diff --check`, `git diff --stat`, review behavioral changes.
11. Cập nhật `docs/internal/TASKS.md`, `docs/internal/PROGRESS.md` theo kết quả thực tế sau khi được duyệt.
12. Báo cáo trước khi tạo PR/commit/push; chỉ thực hiện khi được phép.

**Mẫu phản hồi:** `Current State → Evidence → Risks → Implementation Plan → Files → Tests → Approval Needed`.  
**Mẫu báo cáo sau triển khai:** `Summary → Changed Files → Commands/Results → Remaining Risks → Rollback → Learning Notes`.

## 4. Quy tắc Git và Pull Request

- Không commit trực tiếp vào `main` nếu chưa thỏa thuận team.
- Lưu ý **`develop` đang cũ hơn `main` trong snapshot kiểm tra**; trước khi tạo branch phải kiểm tra diff/lịch sử và thống nhất base. Không mặc định `develop` đã là nhánh ổn định mới nhất.
- Branch style: `feature/<short-description>`, `fix/<short-description>`, `test/<short-description>`, `docs/<short-description>`.
- Mỗi PR chỉ giải quyết **một trách nhiệm chính**; scope và migration rõ.
- Commit message đề xuất Conventional Commits: `feat: ...`, `fix: ...`, `test: ...`, `docs: ...`, `refactor: ...`, `chore: ...`.
- PR description: Problem / Changes / Evidence / Tests / Risks / DB migrations / Screenshots (nếu có).
- Không squash/force push xóa lịch sử chung nếu chưa được cho phép.

## 5. Backend & API contracts

- Dùng **Django ORM / DRF** đã có; không thêm framework thứ hai khi chưa có lý do.
- Giữ `accounts`, `vocabulary`, `learning`, `goals`, `statistic` hiện hữu; đặc biệt app thật tên `statistic` số ít.
- `serializer` validate input; `view` orchestration, auth/permissions; `service` chứa logic nghiệp vụ có thể kiểm thử.
- Áp dụng **KISS, DRY, SOLID** đúng mức; không trừu tượng hóa mọi thứ chỉ vì mẫu code.
- Tất cả dữ liệu riêng tư phải được filter theo `request.user` và test **cross-user**.
- Validate đầu vào ở cả lớp API và các ràng buộc quan trọng ở DB/model khi phù hợp.
- Không thay đổi route, response shape, status code của API hiện có mà không thông báo impact/bổ sung tests.
- Dùng `transaction.atomic` cho thao tác nhiều bước cần consistency.
- Migration phải đọc được, review được, backward compatibility/rollback được đánh giá.
- Không thêm `quizzes`, `flashcards`, `ai-feedback history` theo tưởng tượng; tạo task và chờ duyệt.

## 6. AI integration và quyền riêng tư

- `apps/ai_feedback/` hiện chỉ là **scaffold** trên `main`, không được coi là đã có service/API.
- API key chỉ được lưu bằng cơ chế env/secret manager được duyệt; không đưa vào mobile/browser/frontend.
- Chọn provider/model dựa vào chi phí, policy, độ ổn định, output constraints; ghi quyết định trong tài liệu.
- Có validation, authentication, authorization (nếu lưu lịch sử), timeout, retry giới hạn, rate limiting/quota, structured output, safe error handling.
- Không ghi nội dung người học vào log mặc định nếu không có lý do và chính sách rõ ràng.
- Mock provider cho unit/integration tests; không tạo chi phí API thật trong CI.
- Khi provider lỗi: trả lỗi rõ, không trả lời như thể AI đã thành công.
- Không gửi dữ liệu thật ra bên thứ ba trong test/demonstration nếu chưa có sự chấp thuận cần thiết.

## 7. Testing & Quality Gates

**Tối thiểu cho backend:**

```bash
python manage.py check
python manage.py test
git diff --check
```

**Task-specific**: thử API bằng DRF APITestCase, test serializer boundaries, ownership/401/404, database unique constraints, dashboard timezone, mock AI timeout. Không chỉ viết `assert True` hoặc test ví dụ giả.

**Các nhãn test:** `PASS`, `FAIL`, `BLOCKED`, `NOT RUN`. Chỉ `PASS` khi có bằng chứng lệnh thực sự hoàn thành; `BUILD SUCCESSFUL` không chứng minh runtime/UI đúng.

**QA gates để merge:** Yêu cầu/AC rõ, tests phù hợp, không lộ secret, không có phá contract ngoài phạm vi, reviewed diff, không có blocker chưa giải quyết.

## 8. Frontend & UI rules

- **Chưa có frontend trong repository snapshot**: chỉ được mô tả màn hình là `PROPOSED` trước khi TV2 xây dựng.
- Không tự chọn React/Tailwind/Next.js chỉ do xu hướng; cần ADR và đánh giá tương thích.
- Xây UI bám `docs/design/DESIGN.md`, fields trả từ API thực và error states.
- Accessible forms (labels/focus), responsive, loading/error/empty states, tránh double submit.
- Không hardcode token/secret; chiến lược lưu token phải được review bảo mật.
- Không mock data mà giấu nhãn `demo`, không coi mock flow là đã tích hợp end-to-end.

## 9. Security blockers của repo hiện tại

1. **Hardcoded `SECRET_KEY` trong `config/settings/base.py`:** coi là bí mật đã lộ; TV1 lập kế hoạch đổi khóa/config env, đánh giá ảnh hưởng session/token. **Tuyệt đối không chép giá trị vào tài liệu**.
2. **Tracked `config/db.sqlite3.backup`:** kiểm tra nội dung nhạy cảm và phương án bảo vệ dữ liệu; không tự xóa hay viết lại history.
3. **Production placeholders và requirements:** kiểm tra `DEBUG`, `ALLOWED_HOSTS`, secure cookies/CORS/CSRF theo kiến trúc frontend, before release.
4. **Duplicated `CurrentUserView` / `/auth/me/`:** sửa có tests sau phê duyệt.

## 10. Definition of Done cho mỗi task

- [ ] Mục tiêu và acceptance criteria có thể kiểm tra.
- [ ] Chỉ sửa đúng file/phạm vi được duyệt.
- [ ] Không có breaking change bất ngờ; migrations được review.
- [ ] Có test cho success, invalid input, unauthenticated/ownership khi liên quan.
- [ ] Có lệnh kiểm tra và trạng thái thực tế (PASS/FAIL/NOT RUN).
- [ ] `git diff` được review và báo cáo.
- [ ] `docs/internal/TASKS.md`/`docs/internal/PROGRESS.md` cập nhật thật, không bịa tiến độ.
- [ ] Có mô tả 1–3 kiến thức developer nên học từ task này.
- [ ] Chỉ commit/push/merge nếu đã nhận chấp thuận riêng.

## 11. Prompt chuẩn cho AI Agent

```text
Bạn là Senior Full-stack Engineer cho Learning English Tracker.
Đọc docs/internal/RULES.md, docs/PRD.md, docs/ARCHITECTURE.md, docs/design/DESIGN.md,
docs/internal/TASKS.md, docs/internal/PROGRESS.md và AGENTS.md (nếu có).

Task ID: <TASK-ID>
Mục tiêu: <một mục tiêu rõ ràng>
Phạm vi cho phép: <files/modules>
Acceptance criteria: <tiêu chí đo được>

Bước 1 (READ-ONLY): kiểm tra branch/status và code hiện có.
Bước 2: báo cáo hiện trạng, rủi ro, kế hoạch và tests.
Bước 3: DỪNG, chờ tôi phê duyệt trước khi sửa file.
Bước 4 (chỉ sau approval): code nhỏ, chạy test, review diff.
Bước 5: báo cáo kết quả và đề xuất cập nhật progress.

Không commit, push, merge, reset, migrate hay deploy nếu chưa được phép.
Không tiết lộ secrets. Không tự suy diễn tính năng đã hoàn thành.
```
