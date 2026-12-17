# PROGRESS — Nhật ký tiến độ và bằng chứng

> **Snapshot ngày 11/11/2026**  
> **Repo:** https://github.com/Q1Patrick/Learning-English-Tracker  
> **Branch tham chiếu:** `main`  
> **Commit:** `f88ef78d58e2890cbc695e102c3a805af81b1cbe` — 16/08/2026  
> **Độ tin cậy:** Mã nguồn đã được đọc từ GitHub; chưa chạy lệnh test, server hoặc triển khai production trong lần lập tài liệu này. Mọi local changes chưa push cần được kiểm tra lại.  
> **Lưu ý:** 6 file Markdown này được tạo **bên ngoài repository**, không đồng nghĩa đã commit vào GitHub.

## 1. Trạng thái tổng quan (code inventory)

| Module | Code hiện có? | Đã xác minh runtime/test trong lần lập tài liệu? | Diễn giải |
|---|---|---|---|
| Custom User / Register | CÓ | CHƯA | Có `User`, `RegisterView`, serializer |
| JWT Login / Refresh / Verify | CÓ | CHƯA | Có `LoginView` và các route SimpleJWT |
| UserProfile / `/auth/me/` | CÓ | CHƯA | Có CRUD profile; class và route bị định nghĩa lặp |
| Vocabulary | CÓ | CHƯA | `Vocabulary`, serializers, generic views, URLs |
| Study Sessions | CÓ | CHƯA | `StudySession`, generic CRUD, URLs |
| Daily Goals | CÓ | CHƯA | `DailyGoal`, unique constraints, generic CRUD |
| Dashboard Statistics | CÓ | CHƯA | `build_dashboard_statistics`, API dashboard |
| Health check | CÓ | CHƯA | `/api/v1/health/` trong `apps/learning/urls.py` |
| CI Django tests | CÓ workflow | CHƯA xác minh run | `.github/workflows/django.yml` |
| AI Writing Feedback | Chỉ scaffold | CHƯA / CHƯA TRIỂN KHAI | Không có model/service/route hoàn chỉnh trong `main` |
| Frontend web | KHÔNG THẤY | CHƯA TRIỂN KHAI | Không tìm thấy frontend implementation trên snapshot `main` |
| README hoàn chỉnh | CHƯA | CHƯA | `README.md` chỉ có title |
| Production deployment | CHƯA CÓ BẰNG CHỨNG | CHƯA | Production settings có placeholder domain |

## 2. Issues / Risks đang mở

| ID | Priority | Vấn đề | Trạng thái | File có liên quan |
|---|---|---|---|---|
| R-001 | P0 | Django `SECRET_KEY` hardcoded trong source công khai | OPEN / Approval required | `config/settings/base.py` |
| R-002 | P0 | Backup SQLite tracked trong Git, cần kiểm tra dữ liệu nhạy cảm | OPEN / Audit required | `config/db.sqlite3.backup` |
| R-003 | P1 | Trùng `CurrentUserView` definition | OPEN | `apps/accounts/views.py` |
| R-004 | P1 | Trùng URL pattern `auth/me/` | OPEN | `apps/accounts/urls.py` |
| R-005 | P1 | Tests còn nhiều file rỗng, chưa đo coverage | OPEN | `tests/`, `apps/*/tests.py` |
| R-006 | P1 | Nhánh `develop` không đồng bộ tiến độ với `main` tại snapshot | OPEN | git branches |
| R-007 | P1 | Frontend chưa có mã nguồn trên `main` | OPEN | repository tree |
| R-008 | P1 | Production settings/requirements chưa hoàn chỉnh | OPEN | `config/settings/production.py`, `requirements/production.txt` |
| R-009 | P2 | AI Feedback mới là scaffold | OPEN | `apps/ai_feedback/`, `config/urls.py` |
| R-010 | P2 | README thiếu hướng dẫn cài đặt, API, test | OPEN | `README.md` |

**Bảo mật:** Không ghi lại giá trị cụ thể của secret hoặc dữ liệu backup trong file này. Nếu phát hiện PII, không chia sẻ nội dung qua báo cáo công khai.

## 3. Milestone tracker — Phần việc tương lai

| Milestone | Trạng thái | Lý do / Exit condition |
|---|---|---|
| M0 — Audit & Security | `IN_PROGRESS (documentation review only)` | Chưa có local git status, test logs, remediation P0 |
| M1 — Core API Stabilization | `TODO` | Chưa chạy regression suite và sửa code duplications |
| M2 — UI/UX + Frontend MVP | `TODO` | Chưa chốt framework và chưa build UI |
| M3 — AI Feedback | `TODO` | Chưa chốt provider, contract, không có route service trong main |
| M4 — QA & Integration | `TODO` | Chưa có full test evidence |
| M5 — Docs & Release | `TODO` | Chưa có deploy evidence hoặc release acceptance |

## 4. Nhật ký những gì đã làm (có bằng chứng)

### 11/11/2026 — Audit tài liệu từ GitHub

- **Action:** Đọc repository tree và file trên nhánh `main`; xác nhận head `f88ef78`.
- **Observed:** Accounts/JWT, Vocabulary, StudySession, DailyGoal, Statistics có implementation; `ai_feedback` scaffold; không thấy frontend code; README tối giản.
- **Found risks:** Hardcoded Django secret, SQLite backup committed, duplicate auth class/route, test gaps, production config chưa chốt.
- **Output:** Bộ tài liệu đề xuất `PRD.md`, `ARCHITECTURE.md`, `DESIGN.md`, `RULES.md`, `TASKS.md`, `PROGRESS.md` để đưa vào repo **sau review**.
- **Not done:** Không chỉnh sửa repository, không chạy server, không chạy tests, không chạy migration, không tạo PR/commit/push, không deploy.

### Các đầu việc được đề cập trong những lần làm trước (chưa tự xem là release complete)

- Đã từng xây dựng/check các API đăng nhập, hồ sơ, từ vựng, mục tiêu, thống kê qua mã nguồn và các trao đổi trước đây.
- Có trao đổi liên quan AI Feedback và lỗi API key trước đây, nhưng **snapshot GitHub hiện tại không có AI feature đã tích hợp**; cần so sánh các thay đổi local/private branch trước khi quyết định tái sử dụng.
- Không có bằng chứng đã hoàn tất UI, quiz, CI xanh, security fix hoặc deployment trong lần kiểm tra tài liệu này.

## 5. Next actions — 1 task một lần

1. **T-001:** Ở máy local, chạy `git status`, `git branch -a`, `git log -5 --oneline`; ghi rõ branch và local changes. Chưa sửa code.
2. **T-002:** Kích hoạt virtualenv và thử `python manage.py check`, `python manage.py test`; ghi PASS/FAIL/NOT RUN.
3. **T-003:** Đưa remediation proposal cho Django secret hardcoded (rotate & move to env) để phê duyệt.
4. **T-004:** Rà soát file backup SQLite và khả năng chứa dữ liệu nhạy cảm; xin phép trước khi thay đổi Git history/file.
5. Sau khi giải quyết blockers: M1 tests, rồi M2 frontend, M3 AI, M4 QA và M5 release.

## 6. Template nhật ký sau mỗi task

Copy block dưới đây để nối vào file; **chỉ điền kết quả thực tế**.

```markdown
### YYYY-MM-DD — T-XXX: Tên task
- Owner: TV1 / TV2 / TV3 / TV4
- Branch / commit: ...
- Goal & acceptance criteria: ...
- Files changed: ...
- Commands run:
  - `...` → PASS / FAIL / BLOCKED / NOT RUN
- Evidence (test logs / screenshot / PR URL): ...
- Bugs / risks / dependencies: ...
- Decision / approval: ...
- Review result: ...
- Status after review: TODO / IN_PROGRESS / BLOCKED / REVIEW / DONE
- Next task: ...
```

## 7. Quy tắc đối chiếu với GitHub

- Tài liệu này là **snapshot**, không đồng bộ tự động với code; phải cập nhật khi code thay đổi.
- Nếu `git status` báo working tree dirty, không tự stash/reset.
- Nếu local branch có AI/frontend chưa push, kiểm tra diff và đưa bằng chứng vào log **trước khi** thay đổi bảng trạng thái.
- Chỉ chuyển `DONE` khi acceptance criteria pass và được review. Test không chạy phải ghi `NOT RUN`.
- Các file Markdown mới có thể đặt ở root repo, nhưng chỉ commit/push khi được chủ dự án phê duyệt.

**Links:** [TASKS.md](TASKS.md) · [RULES.md](RULES.md) · [ARCHITECTURE.md](../ARCHITECTURE.md).

## 8. Cập nhật local 18/11/2026 — FE-02.7, giai đoạn5–7

- **Authorization:** Người dùng yêu cầu “Những giai đoạn còn lại hãy làm hết … đưa lệnh hoặc minh chứng … ghi rõ từng giai đoạn đã hoàn thành nhiệm vụ nào”. Cho phép hoàn tất bản sửa đã đề xuất và tài liệu; không commit/push.
- **Branch / HEAD:** `feat/UI/UX` / `9a0e341`. Frontend có sẵn local, vẫn untracked. Snapshot GitHub 11/11 phía trên là lịch sử; không mô tả frontend hiện tại.
- **GĐ5 — DONE:** Phân loại MENU-01, CLICK-01, ROUTE-01, TITLE-01; tách RESIZE-01 chưa tái hiện khỏi lỗi xác nhận, ghi Low/dependency cho FE-03.
- **GĐ6 — DONE sau review kỹ thuật:** Đóng menu khi pathname đổi (Back/Forward), giữ hành vi modified-click của Link, alias `/daily-goals` replace về `/goals` giữ query/hash, cập nhật title tab. Có chú thích tại logic navigation/state; giữ Header/CSS/SVG và feature placeholders.
- **Source sửa:** `App.tsx`, `app/AppRouter.tsx`, `layouts/MainLayout.tsx`, `layouts/Header.tsx`, `layouts/Sidebar.tsx`; thêm `app/pageTitles.ts`, `layouts/navigationEvents.ts` (đều trong frontend/src).
- **GĐ7 — DONE báo cáo:** Cập nhật hai README frontend, TASKS/PROGRESS, [FE-02.7-QA.md](../FE-02.7-QA.md) và [minh chứng](../qa/fe-02.7/README.md). Có lệnh double-check từng giai đoạn và patch source để review dù file untracked.
- **Commands run:** `npm.cmd run lint` → PASS; `npm.cmd run build` → PASS (TypeScript + Vite, JS288.33kB/gzip90.14kB, CSS10.76kB/gzip2.67kB); `npm.cmd ls --depth=0` → PASS. Không cài package, không đổi dependency/lock.
- **Browser QA sau sửa:** 81/81 cặp route/viewport, 18/18 case Header, 15/15 nhóm regression và 9/9 route native zoom200% PASS. Baseline không exception/error/warning, request lỗi hoặc private API call. Ảnh desktop trước–sau trùng byte trong cùng môi trường QA; không suy ra mọi thiết bị đều khớp pixel.
- **Review:** Hai lượt review source độc lập không phát hiện blocker; kết quả tương tác được kiểm tra thêm trong Chrome thật. QA bằng Node/CDP có sẵn, chưa cài test framework/script test vào project.
- **Chưa kiểm tra:** HTTP backend integration, screen reader thực tế, Safari/Firefox/thiết bị cảm ứng, Figma mobile và production hosting. Không chỉnh backend, database, CSS, SVG gốc hay mapping.md trong scope này.
- **Status:** Hoàn thành công việc kỹ thuật GĐ5–7; FE-02.7 ở **REVIEW — chờ người dùng double-check**. Không đánh dấu toàn bộ milestone core UI/auth/release DONE. Chưa stage/commit/push/tạo PR/merge/deploy.
- **Next:** FE-03 chốt session/origin/CORS với TV1 và form states với TV4 rồi triển khai auth thật; Remember/reset cần contract. Typing icon, asset template/favicon và font Inter là task riêng.

## 9. Cập nhật local 19/11/2026 — FE-03.2 API Client Setup

- **Authorization:** Người dùng yêu cầu thực hiện FE-03.2 và minh chứng để double-check; tiếp tục trên feat/UI/UX, HEAD33a0774, không commit/push.
- **Implemented:** `shared/api/client.ts` + `errors.ts`, Vite proxy giữ nguyên /api/v1, frontend .env.example an toàn; thêm script check:api và README hướng dẫn chạy lại.
- **Behavior:** Trả nguyên JSON, Bearer chỉ khi caller truyền rõ, không cookie/storage/refresh/retry. Lỗi phân loại HTTP/network/invalid-response/configuration; giữ AbortError, status/code/details/requestId; chặn URL vượt API root và redirects.
- **Review fixes:** Chặn base path bắt đầu // tránh đổi origin; giữ machine error.code không bị thay bởi giá trị input; có regression kiểm tra cả hai. Không suppress lint.
- **Actual checks:** Django check với config.settings.test PASS; 12/12 API checks PASS (9 request HTTP thật qua Vite +3 kiểm tra local); Chrome15 checks PASS (9 client checks +6 layout smoke ở375/1487px); lint/build PASS.
- **Runtime:** Dùng Python3.12.10/.venv và requirements đã có. Django server kiểm tra dùng database :memory:, không chạy migration hoặc tạo user/token. Cảnh báo unapplied migrations là dự kiến cho smoke probes, không phải bằng chứng auth/database thật đã sẵn sàng.
- **Scope:** Không sửa backend, CSS, asset, component trang, routing hoặc lockfile. Không thêm test framework/dependency frontend, không tạo mock response/server hoặc dữ liệu học tập.
- **Evidence:** [tổng hợp kết quả](../qa/fe-03.2/verification-summary.json), [HTTP](../qa/fe-03.2/http-results.json), [browser](../qa/fe-03.2/browser-results.json), ảnh trong cùng thư mục.
- **Limits:** Auth thành công/Bearer hợp lệ/refresh/profile chưa kiểm tra ở task này; HTTP204/205 và JSON success bị hỏng chưa có endpoint phù hợp để kiểm tra thật.
- **Status:** FE-03.2 hoàn thành kỹ thuật, chờ người dùng nghiệm thu. FE-03.3+ chưa triển khai; session/Remember me/reset cần contract TV1. Chưa stage/commit/push/tạo PR/merge/deploy.

## 10. Cập nhật local 19/11/2026 — FE-03.3 Register Integration

- **Authorization:** Người dùng yêu cầu thực hiện kế hoạch, chú thích trong code để review/double-check; kế hoạch có database QA cô lập và migrations backend sẵn có. Khi Figma hết quota, người dùng giao quyền chọn nguồn giống Figma nhất. Không có quyền commit/push.
- **Branch / HEAD:** `feat/UI/UX` / `33a0774`. Giữ các thay đổi FE-03.2 chưa commit, không stash/reset hoặc sửa Git index.
- **Implemented:** Register A ba field đúng D-01 TV4; API DTO/runtime guard, validation/error mapping; FormField/PasswordField dùng lại; CSS Register; success notice tại Login placeholder. Có chú thích tiếng Việt ở state/request/error/asset và QA scripts.
- **Behavior:** Email trim/lowercase tại API boundary; password giữ nguyên. Khóa request đồng bộ, disable/loading/live status, focus lỗi sau render, AbortController bỏ response muộn. POST201 chuyển Login, chỉ truyền boolean qua history; không JWT/storage/autologin. Duplicate/field/non_field_errors và network error được hiển thị thật.
- **Assets:** Figma MCP hết quota trước context Register. Dùng Register.png1556×1091 người dùng gửi; crop nguyên vùng minh họa/mũ/email/lock/eye-off bằng Pillow13 trong `.venv`. Không thay ảnh gốc; PNG/WebP lossless có xác nhận pixel identity trong source.json. Không thêm Pillow vào dependency backend/frontend hoặc dùng ảnh cả màn hình làm UI. Figma mobile chưa có; form ba field là thích nghi từ ảnh sáu field.
- **QA runtime:** Development settings, PBKDF2 thật, key và SQLite riêng tại Temp; không đọc `.env`, không seed account, không dùng learner database.36 migrations sẵn có áp dụng vào database QA mới. Một user và một profile được tạo bằng chính UI; inspector dùng read-only SQLite, không in thông tin cá nhân/hash/key.
- **Actual commands:** `npm.cmd --prefix frontend run lint` và `build` PASS; `manage.py test tests.test_authentication --settings=config.settings.test --noinput`8/8 PASS; `check:api`12/12 PASS (9 HTTP,3 local), không `--save` để giữ evidence FE-03.2. Ruff ba Python helper PASS; QA schema/system check PASS; inspector integrity/FK/counts PASS.
- **Browser:** Chrome thật + React + Django thật28/28 checks PASS: required/email/confirmation, independent toggles,400 field/non_field/duplicate, offline/retry, abort,201, một POST khi submit lặp,3-key payload không credential, storage/history không chứa thông tin đăng ký, profile/user/PBKDF2/normalization/PW spaces, ARIA/focus, widths320/375/768/900/901/1024/1366/1556 và native zoom200%. Không exception JS. Không suy ra28 HTTP request từ28 checks.
- **Review:** Hai review source độc lập; sửa confirmation error cũ khi Password đổi, đưa live status ra ngoài aria-busy form và tăng specificity cho h1 để giữ màu/kích thước theo ảnh. Final review không phát hiện blocker. Font chưa bundle Inter, minh họa lossless618.69kB; mobile ẩn trang trí nhưng chưa khẳng định không tải asset trên mọi browser.
- **Evidence:** [tổng hợp](../qa/fe-03.3/verification-summary.json), [28 checks](../qa/fe-03.3/browser-results.json), [scope](../qa/fe-03.3/scope-check.json), ảnh desktop/mobile/required/success/zoom cùng thư mục. [README](../../frontend/README.md#fe-033--register-với-api-thật) có hai terminal commands, checklist và file map.
- **Limits / scope:** Chưa kiểm tra UI với5xx/success JSON hỏng, screen reader thực tế, Safari/Firefox/cảm ứng hoặc hosting. Không sửa backend source, endpoint, CORS/JWT, FE-03.2 client/proxy/package, lockfile, routes hoặc global/layout CSS. Không tạo mock response/dữ liệu học tập.
- **Status:** FE-03.3 DONE kỹ thuật sau review, **REVIEW chờ người dùng double-check**. Các server/browser QA do agent mở sẽ được dừng sau kiểm chứng; database QA giữ lại trong Temp. Chưa stage/commit/push/tạo PR/merge/deploy. Nhật ký local không tự được đưa lên Git.
- **Next:** FE-03.4 Login; session/Remember/reset cần chốt contract với TV1, Profile theo Register A. Không tự mở rộng task hiện tại.

## 11. Cập nhật local 19/11/2026 — FE-03.4 Login Integration

- **Authorization:** Người dùng yêu cầu xây Login/kết nối API thật, giữ chú thích và double-check. Sau khi phát hiện lỗi backend, người dùng trả lời rõ “Có, sửa lỗi backend và kiểm thử lại” cho patch hai file đã trình bày. Không có quyền commit/push.
- **Branch / HEAD:** `feat/UI/UX` / `33a0774`; giữ thay đổi FE-03.2/03.3 chưa commit và Register420px đã được người dùng nghiệm thu.
- **Frontend:** LoginPage có form thật, API/types và helper lỗi riêng, pendingLogin.ts RAM handoff; login.css scope riêng, AuthLayout footer dùng repo link. Reuse FormField/PasswordField, logo vector và các icon gốc; không sửa RegisterPage/auth.css hoặc Main/Public Header/Sidebar.
- **API:** POST đúng email/password, chuẩn hóa email nhưng không trim password, runtime guard raw access/refresh/user. Success200 mới lưu response vào RAM và replace Dashboard; không JWT/email/password trong history/URL/storage/log. Request lock trước await, abort/identityguard khi unmount; 401 luôn thông báo chung, lỗi field/focus/loading/status được xử lý.
- **Boundary:** Theo checklist gốc, AuthContext/reload/restore thuộc03.5, guards03.6, refresh/logout03.7, Current User/Profile03.8. Dashboard vẫn công khai/trang khung; RAM mất khi reload. Remember me/reset disabled kèm lời giải thích vì còn dependency TV1; không báo đã hoàn tất D-02/D-03 hoặc FE-03 toàn bộ.
- **Design:** Figma MCP Starter quota, dùng vùng trang trí Login.png819×873 WebP lossless437850bytes, source/pixelidentity giữ nguyên. Logo48px và icon dùng lại. Không copy card/header/footer thành ảnh hoặc đưa liên hệ cá nhân từ source vào app. Header giữ link thật, nền phải CSS; chưa có Figma mobile hoặc typography pixel-perfect.
- **Backend defect:** Browser thật phát hiện Register201 chấp nhận PW có khoảng trắng nhưng Login401 với đúng giá trị. Runtime inspection xác nhận SimpleJWT Login trim=true, Register=false. Không sửa PW phía FE; chuẩn bị patch và xin duyệt vì quy tắc không tự sửa việc thành viên khác. Sau duyệt: LoginSerializer init đặt trim_whitespace=False; test mới xác nhận exact200/trimmed401, không đổi endpoint/envelope/JWT/schema hoặc tài khoản hiện có.
- **Actual tests:** Lint/build PASS; Ruff source/helper đã sửa PASS.17 Django tests PASS dưới config.settings.test, memory DB được tạo/hủy riêng. Chrome32 checks luồng chuẩn/layout/accessibility PASS; sau restart backend thêm7 checks khoảng trắng PASS. Tổng39, không coi39checks là39 HTTP request.
- **Browser evidence:** Required/email validation, actual401/201/200, offline/abort, loading/lock, Register→Login notice, onePOST doubleSubmit, RAM handoff, Bearer GET me cùng user, storage/history/URL không credential, reload behavior đúng ranh giới. Native zoom200%, Tab order, accessibility tree và viewport320/375/768/900/901/1024/1280/1366/1556 PASS. Không JS exception.
- **QA data:** `fe034-final` có2 user/profile thật tạo bằng UI, PBKDF2 và password spaces được kiểm tra riêng. `fe034-review` giữ dữ liệu điều tra trước fix. `manual` của người dùng kiểm tra vẫn1 user/1 profile, không đọc danh tính/mật khẩu hoặc chỉnh dữ liệu. Learner DB không bị dùng; chưa tạo dữ liệu học tập/mock server.
- **Evidence / guide:** [tổng hợp](../qa/fe-03.4/verification-summary.json), [browser32](../qa/fe-03.4/browser-results.json), [password7](../qa/fe-03.4/password-whitespace-results.json), [backend17](../qa/fe-03.4/backend-tests.txt), [scope](../qa/fe-03.4/scope-check.json), ảnh cùng thư mục; [double-check](../../frontend/README.md#fe-034--login-ui-và-api-thật). Cần restart Django manual đang dùng --noreload để nhận fix.
- **Limits:** Chưa test screen reader thực tế/Firefox/Safari/touch hoặc UI5xx/JSON success hỏng; chưa có phiên bền vững/guards/refresh/logout/Profile hoặc deploy. Không thêm dependency frontend/lockfile, backend API hoặc migration.
- **Status:** FE-03.4 DONE kỹ thuật sau review; **REVIEW chờ người dùng double-check**. Server/browser riêng do agent mở được dừng sau QA; DB QA giữ trong Temp. Chưa stage/commit/push/tạo PR/merge/deploy.
- **Next:** FE-03.5 chốt session policy với TV1 và xây AuthContext từ RAM handoff hiện tại; Remember/reset vẫn cần contract.

## 12. Cập nhật local 20/11/2026 — FE-03.5 AuthState và Django server session

- **Authorization:** Người dùng yêu cầu “làm theo cách bạn đề xuất” và thực hiện FE-03.5 kèm lệnh double-check sau khi đã nghiệm thu FE-03.4. Phương án được duyệt gồm Django session, CSRF, cookie HttpOnly, nâng Django hỗ trợ và kiểm tra hai tài khoản QA. Không có quyền commit/push/deploy.
- **Scope:** Nâng Django4.2.30→5.2.19 LTS, minimumPython3.10 và CI3.10–3.12; giữ DRF3.16.1/SimpleJWT5.5.1, không đổi dependency frontend/lock. Docs version-only được đồng bộ. QA thực chạyPython3.12.10, không tự tuyên bố CI remote đã chạy.
- **Backend:** Thêm session_auth/session_serializers/session_views và ba URL auth/session, login, logout. Explicit CSRF trước Login/Logout; JSON403/no-store; cookie let_sessionid/CSRF HttpOnly host-only SameSiteLax, Secure production. JWT auth đứng trước session để giữ contract cũ; web không gọi JWT legacy. App marker không nhận/hủy admin session không có marker.
- **Policy:** Remember bỏ chọn cookie theo browser session, absolute8h/idle30m; chọn persistent tối đa7d/idle24h. Bootstrap không touch idle; protected API chỉ touch sau CSRF; absolute cố định. API trả expires_at hiệu lực, expires_in server-relative và absolute_expires_at. Logout flush DB; inactive/đổi password/expiry bị kiểm tra server.
- **Frontend:** AuthProvider/useAuth/coordinator là nguồn state duy nhất, bỏ pendingLogin.ts. Login cập nhật Provider rồi navigate; Remember me có tác dụng thật. SessionStatus hiển thị user/retry/serverLogout trong MainLayout. Không đổi Register420px hoặc geometry Header/Sidebar/asset. Guard vẫn FE-03.6; Profile/Reset chưa triển khai.
- **Race/privacy:** Bootstrap single-flight qua StrictMode; generation bỏ response cũ; POST không tự retry sau lỗi không rõ. Mutation được serialize trong tab và Web Locks cùng origin khi có hỗ trợ; caller abort không để POST cũ vượt Logout mới, GET đối chiếu thực trạng. BroadcastChannel chỉ session-changed; focus/visibility/expiry revalidate, không gửi secret hoặc keepalive idle. Context không JWT/CSRF/session ID; cookie browser quản lý.
- **Fullgate:** Lần đầu vướng format3script frontend; Ruffformat được giới hạn đúng ba file, AST không đổi sau format. Lần tiếp theo gặp5 lỗi WinError32 khi test dọn SQLite tạm. Đã sửa contextlib.closing đúng verify.py/test_verification.py, giữ transaction commit. Focused5/5 PASS và fullverify cuối248/248 PASS, backendcoverage96%. Không có lỗi app bị bỏ qua; lịch sử thất bại giữ trong QA logs.
- **Actual checks:** pipcheck/Rufflint+format/Djangocheck/migrationdrift/fresh disposablemigrations/productioncheck/WSGI-ASGI PASS. Focused37 auth/session tests là subset của248. Frontendlint/build PASS. Chrome57 checks trên bản cuối:42 session/security và15 concurrency/accessibility, nativezoom200%,320px/44px targets.
- **Browser proof:** F5 user đúng, cookie HttpOnly không đọc qua document.cookie, noWebStorage/JWT, CSRF missing/wrong/Origin403, oldcookie401 afterserverLogout, A/B ownership404 và forgedowner bị bỏ qua. Offline unavailable rồi retry, server idle/absolute bằng già hóa marker chỉ trong QA DB, queued abortedLogin/Logout và simultaneous two-tab WebLock. Không mock API; screenshot auth chỉ làm mờ email QA.
- **QA data:** Instance fe035-final chứa3 user/profile tạo qua Register thật và2 study-session QA qua API. fe035-review giữ lượt thử trước. Các key/session ID/password chỉ trong RAM/Temp; không đưa vào Git, lệnh argv hoặc artifact. manual/learner DB không sửa. Không áp migration vào dữ liệu học tập thật.
- **Evidence:** [summary](../qa/fe-03.5/verification-summary.json), [42 checks](../qa/fe-03.5/browser-results.json), [15 checks](../qa/fe-03.5/concurrency-results.json), [fullverify](../qa/fe-03.5/full-verification.txt), [upgrade](../qa/fe-03.5/upgrade-results.json), [scope](../qa/fe-03.5/scope-check.json); [lệnh double-check](../../frontend/README.md#fe-035--authcontext-và-django-session-phía-server).
- **Limits:** Không productionTLS/deploy, screenreader thật/Firefox/Safari/touch hoặc mã hóa DB/backup. LegacyJWT chưa có global revocation/rate-limit mới; Logout session không revoke JWT hoặc session độc lập ở thiết bị khác. WebLocks không có thì fallback queue trong tab + recheck. Không gọi là đã chống được mọi tấn công.
- **Status:** FE-03.5 DONE kỹ thuật sau review, REVIEW chờ người dùng double-check. Server/browser QA riêng được dừng sau kiểm chứng; DB QA giữ ởTemp. Không stage/commit/push/tạo PR/merge/deploy. Tiếp theo FE-03.6 Protected Routes dùng các trạng thái mới.

## 13. FE-03.6 — Protected Routes

- Guard dùng AuthState của FE-03.5 trước khi mount MainLayout và năm trang học. Login khôi phục URL nội bộ gồm query/hash, với Dashboard là đích mặc định. Logout tiếp tục chạy khi layout được tháo và Django xác nhận kết quả trước khi guard điều hướng.
- QA local PASS: lint, build, `git diff --check`, 37 test Django auth/session, 15 assertion đích Login và 28 kiểm tra Chrome với Django thật. Các kiểm tra trình duyệt bao gồm F5, alias, Logout trên hai tab, hết phiên, backend dừng và khởi động lại, cùng thao tác Thử lại bằng bàn phím. Database QA chạy riêng trong Temp.
- DONE kỹ thuật, chờ người dùng double-check. [Lệnh và checklist](../../frontend/README.md#fe-036--protected-routes).

## 14. FE-03.7 — Phiên hết hạn và Logout

- Tái hiện được việc trình duyệt vẫn chờ trên 9 giây khi phản hồi GET kiểm tra phiên bị giữ lại. GET giờ có giới hạn chờ 8 giây và dùng trạng thái `unavailable` để hiện nút Thử lại. Các lần hủy do điều hướng và các thao tác POST vẫn do coordinator quản lý.
- Runner QA hỗ trợ thời hạn idle ngắn cho database Temp có tên riêng. Lint, build, Ruff, 37 test Django auth/session/JWT và 9 kiểm tra Chrome với Django thật đều PASS. Chrome xác nhận tự hết phiên không F5, khôi phục sau lỗi mạng, Logout hai tab và hai kết quả mất kết nối khác nhau trước và sau khi Django xử lý POST.
- DONE kỹ thuật, chờ người dùng double-check. [Lệnh và kết quả mong đợi](../../frontend/README.md#fe-037--phiên-hết-hạn-và-logout).

## 15. FE-03.8 — Current User & Profile

- Trang `/profile` lấy dữ liệu thật từ `GET /api/v1/auth/me/` qua phiên Django. Adapter kiểm tra JSON và đối chiếu ID với AuthProvider. Layout dùng CSS theo lưới linh hoạt; trường trống và tài khoản cũ chưa có profile có thông báo riêng. Lỗi `401` hoặc ID lệch dẫn tới nút Kiểm tra phiên; lỗi tải có Thử lại và mã hỗ trợ khi API trả mã. GET có giới hạn chờ 8 giây.
- Khi đổi tài khoản, `key` xóa trạng thái trang trước khi tải. Khi rời trang, effect hủy request cũ. Phạm vi là xem hồ sơ; API Django và quyền truy cập giữ contract FE-03.7.
- Lint, build, `git diff --check`, 45 test Django và 13 kiểm tra Chrome với Django thật đều PASS. Có F5, tài khoản cũ không có profile, hai tài khoản, hủy request, tải quá hạn, lỗi mạng/Thử lại bằng bàn phím, `401` và chiều rộng 320 px. Database QA lưu riêng trong Temp.
- DONE kỹ thuật, chờ người dùng double-check. [Lệnh và checklist](../../frontend/README.md#fe-038--xem-hồ-sơ-từ-django).

## 16. FE-03.9 — Kiểm thử và review xác thực

- Lint/build, `git diff --check`, 248 test Django (96% coverage), 45 test tập trung, 12 kiểm tra API client và 32 kiểm tra chức năng Chrome đều PASS. 14 kiểm tra Django APIClient bổ sung xác nhận bốn API FE-04 hoạt động với cookie session và tách quyền dữ liệu. Kiểm thử dùng database QA riêng.
- Hai phát hiện đã xác nhận trong kiểm thử có kiểm soát: thiếu `AbortSignal.any` làm guard không tải được phiên, và Logout giữ trạng thái chờ khi phản hồi bị giữ hơn 9 giây. Đề xuất và giới hạn kiểm thử nằm trong báo cáo.
- FE-03.9 hoàn tất kiểm thử/báo cáo; nghiệm thu FE-03 ở REVIEW. FE-04 có thể bắt đầu phần đọc. Phần ghi cần bổ sung thao tác gửi CSRF dùng chung. [Báo cáo, checklist và double-check](../qa/fe-03.9/REPORT.md).

## 17. Ngày 03/12/2026 — Nghiệm thu kỹ thuật FE-03

- `COMP-01` và `OUT-03` đã PASS trên Chrome và Edge với bundle production phục vụ local. Kiểm lại đăng ký, đăng nhập, các route riêng, F5, hai tài khoản, Profile quá hạn, Logout trên hai tab, thử lại sau lỗi mạng và tự hết phiên.
- `scripts/verify.py` PASS với 248 test và coverage 96%. Frontend lint/build và 12 kiểm tra API client PASS. Mức trình duyệt mục tiêu và giới hạn QA được ghi trong [biên bản nghiệm thu](../qa/fe-03.9/ACCEPTANCE.md).
- FE-03 **đạt nghiệm thu kỹ thuật local**. Nhiệm vụ kế tiếp là [FE-04.1](TASKS.md#11-fe-041--dữ-liệu-thật-cho-vocabulary-và-dashboard), tải dữ liệu thật cho Vocabulary và Dashboard.

## 18. Ngày 03/12/2026 — FE-04.1 Vocabulary và Dashboard

- Vocabulary nối API Django, phân trang 20 mục theo URL và hỗ trợ quay về trang 1 khi trang đã lưu không còn tồn tại. Dashboard hiển thị ngày theo múi giờ hồ sơ, mục tiêu và tiến độ ngày, số phiên và tổng phút tuần.
- Hai màn hình bỏ request cũ khi phiên, tài khoản hoặc trang thay đổi. `401` yêu cầu AuthProvider kiểm tra lại phiên để guard điều hướng. Tài khoản trống và lỗi tải có phản hồi riêng.
- 5 nhóm FE-04.1 PASS trên mỗi trình duyệt Chrome 158 và Edge 158. 8 nhóm FE-03 PASS trên Chrome. Lint/build, 12 kiểm tra API và 248 test backend PASS. Dữ liệu kiểm thử nằm trong database QA riêng.
- FE-04.1 **DONE kỹ thuật local, chờ double-check**. [Báo cáo và lệnh PowerShell](../qa/fe-04.1/REPORT.md).

## 19. Ngày 08/12/2026 — FE-04.2 Quản lý từ vựng

- Vocabulary có form thêm/sửa, xác nhận xóa, lỗi trùng từ và tải lại trang đúng sau khi lưu. Lệnh ghi qua phiên Django dùng CSRF mới và kiểm tra tài khoản trước khi gửi.
- Đã thử với hai tài khoản QA riêng, gồm hết phiên trước khi gửi, Django từ chối CSRF, mất phản hồi sau khi tạo, và xóa mục cuối của trang cuối. Kết quả kiểm thử và giới hạn được ghi trong báo cáo.
- FE-04.2 **DONE — người dùng đã xác nhận kiểm thử thành công**. [Lệnh PowerShell và giải thích file thay đổi](../qa/fe-04.2/REPORT.md).

## 20. Ngày 08/12/2026 — FE-04.3 Mục tiêu theo ngày và Dashboard

- Goals đọc, thêm, sửa và xóa dữ liệu thật qua phiên Django. Hỗ trợ phân trang URL, lỗi trùng ngày và tải lại khi kết quả lưu chưa rõ.
- Chrome và Edge đều PASS. Với 25 phút đã học, Dashboard khớp các mốc 30 → 40 → 50 phút và quay về 30 phút khi xóa mục tiêu hôm nay. Mục tiêu ngày cũ không đổi tiến độ ngày hiện tại.
- FE-04.3 **DONE kỹ thuật local, chờ double-check**. [Báo cáo và lệnh chạy lại](../qa/fe-04.3/REPORT.md).

### Sửa lỗi bị chuyển về Login khi đang nhập ghi chú

- Tái hiện trên cấu hình QA 12 giây. Form mục tiêu giờ báo hoạt động có giới hạn khi người dùng nhập, qua endpoint phiên có CSRF. Để yên form hoặc đến giới hạn tuyệt đối thì phiên vẫn hết hạn.
- Kiểm lại trên Chrome và Edge với phiên ngắn, gồm lưu trọn ghi chú và hết phiên khi ngừng thao tác. Hướng dẫn thử tay đã chuyển về thời hạn mặc định. [Kết quả và lệnh tái hiện](../qa/fe-04.3/REPORT.md#kiểm-lại-phiên-khi-nhập-ghi-chú).

## 21. Ngày 09/12/2026 — FE-04.4 Tìm kiếm và lọc từ vựng

- Vocabulary tìm qua Django, lọc riêng hoặc kết hợp mức ghi nhớ và loại từ, hiển thị tổng kết quả và phân trang. URL giữ trạng thái khi tải lại, Back và Forward.
- Đổi tiêu chí quay về trang 1 và hủy yêu cầu cũ. Danh sách trống, không khớp và lỗi mạng có trạng thái riêng.
- Chrome và Edge đạt 5 nhóm FE-04.4 mỗi trình duyệt. [Báo cáo kiểm thử và lệnh double-check](../qa/fe-04.4/REPORT.md).

## 22. Ngày 09/12/2026 — FE-04.5 Study Sessions

- Nối lịch sử, bộ lọc kỹ năng/khoảng ngày, phân trang và các thao tác thêm, sửa, xóa với Django. Dashboard đọc tổng mới khi mở lại.
- Dùng giờ theo hồ sơ ở form và danh sách. Django lưu UTC và giữ hợp đồng `studied_at` cho client cũ.
- Chrome và Edge đạt 6 nhóm trình duyệt, gồm lọc khi phản hồi API thiếu múi giờ, F5 và cách ly hai tài khoản. Đã đối chiếu bản ghi tạo từ giao diện trong SQLite QA sau khi thêm, sửa và xóa. 254 test backend, 12 kiểm tra API, lint và build PASS. [Báo cáo QA và lệnh chạy](../qa/fe-04.5/REPORT.md).

## 23. Ngày 09/12/2026 — FE-04.6 Thống kê Dashboard

- Dùng `activity_breakdown` để hiển thị phút và số buổi theo kỹ năng hôm nay. Tổng tuần ghi rõ tính từ thứ Hai, và ngày hiển thị theo múi giờ của hồ sơ.
- Chrome và Edge đạt 5 nhóm. Đối chiếu từng chỉ số sau thêm/sửa/xóa, tiến độ tối đa 100%, hai tài khoản, màn hình 320 px và lỗi có thể thử lại. Hồi quy FE-04.3, FE-04.5, 254 bài Django và 12 kiểm tra API đều đạt.
- Đã đối chiếu frame Figma desktop và ghi các chỉ số cần thêm dữ liệu trong [báo cáo QA](../qa/fe-04.6/REPORT.md).

## 24. FE-04.7 — Đồng bộ dữ liệu giữa các màn hình

- Giữ dữ liệu của lần đọc thành công gần nhất trong lúc tải lại cùng truy vấn. Khóa thao tác ghi và hiện **Thử lại** khi lần đọc kế tiếp lỗi tạm thời.
- Chrome và Edge xác nhận thử lại liên tiếp chỉ gửi một GET, yêu cầu cũ bị hủy khi đổi bộ lọc hoặc Logout, dữ liệu đúng sau CRUD và F5, và dữ liệu A không xuất hiện ở tài khoản B. [Báo cáo kiểm thử](../qa/fe-04.7/REPORT.md).

## 25. FE-04.8 — Rà soát UI và khả năng truy cập

- Đã kiểm bốn màn hình và chín chế độ modal trên Chrome và Edge ở 375, 768 và 1440 px. Đã lưu ảnh các trạng thái UI và đối chiếu Dashboard với Figma desktop.
- Đã sửa FE048-A11Y-01 bằng cách đóng dialog trước khi React gỡ editor. Chrome và Edge đều đạt 27 ca Escape và 9 ca Hủy trả focus về đúng nút mở. [Báo cáo, ảnh và lệnh kiểm thử](../qa/fe-04.8/REPORT.md).
- Người dùng xác nhận Dashboard đã hiển thị phần trăm đúng sau khi kiểm tra.

## 26. FE-04.9 — Kiểm thử tích hợp và rà soát bảo mật

- Đạt 11 lượt kiểm thử trình duyệt, 254 kiểm thử Django, 12 kiểm tra API, lint và build. Kiểm tra quyền với hai tài khoản bao phủ bốn GET ẩn danh, ba endpoint kiểm tra CSRF và chín thao tác chi tiết chéo tài khoản.
- Ghi nhận FE049-SEC-01 về `Cache-Control` trước triển khai. [Ma trận kiểm thử và rà soát bảo mật](../qa/fe-04.9/REPORT.md).

## 27. Ngày 10/12/2026 — FE-04.10 Rà soát mã và bàn giao

- Hoàn tất code/diff review, cập nhật tài liệu vận hành và soạn nội dung PR. Không có thay đổi dependency hoặc migration trong phần FE-04 so với HEAD `1132be2`.
- Chạy lại Chrome UI và đồng bộ, Edge bảo mật, 254 bài Django và 12 kiểm tra API. Lint, production build và `git diff --check` đạt.
- Bàn giao các điểm còn mở về cache triển khai, xử lý cờ QA không hợp lệ và phạm vi E2E staging. [Hồ sơ FE-04](../qa/fe-04.10/REPORT.md) · [Nội dung PR](../qa/fe-04.10/PR-DESCRIPTION.md).
- Kiểm tra cuối trước double-check đạt 20/20 lượt Chrome và Edge với 102 nhóm, 254 bài Django, 12 kiểm tra API, lint và build. [Kết quả theo từng nhiệm vụ và checklist thử tay](../qa/fe-04.10/REPORT.md#kiểm-tra-cuối-trước-double-check).

## 28. UI-01 — Giao diện và chuyển động

- Dựng Design System và các trang React trên nhánh `feat/ui-01-motion-redesign`. Dashboard và Goals dùng cùng nguồn tiến độ. Nối lọc ngày Goals và tìm ghi chú Study Sessions theo phạm vi đã duyệt.
- Profile ở chế độ xem theo lựa chọn của người dùng. Bản thiết kế ba tính năng tương lai lưu cùng tài liệu.
- Hồi quy chạy trên SQLite QA trong Temp. Ghi nhận kết quả browser, 254 bài Django, 12 kiểm tra API, lint/build, kích thước bundle và ảnh trước/sau trong [báo cáo UI-01](../qa/ui-01/REPORT.md).

## 29. FE-05.2 — Quiz Integration

- Mở các route Quiz theo phiên Django. Điểm và chi tiết đáp án lấy từ kết quả đã lưu. Lịch sử dùng API phân trang theo tài khoản.
- Xác nhận trước khi nộp và giữ nguyên khóa nộp cùng bộ câu trả lời khi thử lại sau lỗi mạng. Chrome và Edge đều nhận `200` khi thử lại sau một phản hồi `201` bị chặn, với đúng một lượt làm trong lịch sử.
- Lint, build, 254 bài Django và 12 ca smoke API đều đạt. [Ma trận kiểm thử và cách chạy lại](../qa/fe-05.2/REPORT.md)

## 30. FE-05.3 — AI Writing Feedback

- Mở màn hình luyện viết, lịch sử cá nhân và chi tiết phản hồi. Thử lại cùng mã gửi khi chưa rõ kết quả, hiển thị lỗi dịch vụ và thời gian chờ khi Django giới hạn gửi.
- Chrome và Edge xác nhận bản sửa, sao chép, lỗi provider, mất phản hồi sau khi lưu, quyền sở hữu và đăng xuất qua tab trong lúc chờ phản hồi. Nghiệm thu provider thật đang bị chặn do thiếu cấu hình backend. [Báo cáo QA](../qa/fe-05.3/REPORT.md)

## 31. FE-05.4 — Vocabulary Review Database & API

- Thiết kế được người dùng duyệt trước khi tạo migrations. Lịch ôn và lịch sử dùng chung từ vựng hiện có, giữ API CRUD và mức mastery. Ghi rating dùng version và khóa idempotency để kiểm soát request đồng thời.
- Kiểm thử tạo lịch, nâng cấp từ cũ, quyền sở hữu, rollback và vòng đời dữ liệu trên SQLite QA riêng. [Hợp đồng, kết quả và quy trình migration](../qa/fe-05.4/REPORT.md)

## 32. FE-05.5 — Spaced Repetition Engine

- Dùng lịch ngày mai cho từ mới và các mốc 1, 3, 7, 14 ngày tính từ lần ôn thực tế. Kiểm tra đổi múi giờ, giờ mùa hè, từ quá hạn và gửi lại sau nhiều lượt.
- Đạt 40 bài Vocabulary và Review, 282 bài Django và 180 ca gửi đồng thời trên SQLite trong RAM và dạng tệp. [Bằng chứng và lệnh kiểm tra](../qa/fe-05.5/REPORT.md)

## 33. FE-05.6 — Flashcard & Active Recall

- Mở `/vocabulary/review` từ thanh bên hoặc trang Từ vựng. Chỉ hiện đáp án sau khi lật. Tiến độ tăng khi Django xác nhận đã lưu. Khi quay lại, hàng đợi lấy các từ còn đến hạn theo tài khoản.
- Chrome 158 và Edge 159 đạt 7/7 nhóm mỗi trình duyệt, gồm thử lại sau khi mất phản hồi và xung đột giữa hai tab. Edge đạt 5/5 nhóm hồi quy FE-04. [Bằng chứng và hướng dẫn thử với SQLite QA](../qa/fe-05.6/REPORT.md)

## 34. FE-05.7 — Smart Reminder & Notification

- Dùng chung bản tổng hợp cho Header và Flashcard. Hiển thị số từ còn đến hạn sau khi ôn, giới hạn lời nhắc theo tài khoản và ngày trong cache Django. Không đổi schema.
- Chrome 158 và Edge 159 đạt 7/7 nhóm trên mỗi trình duyệt. Đã thử khi tab mở và khi ẩn qua 21:00, mất mạng, tải lại, đổi tài khoản và hoàn thành ôn tập. Đạt 285 bài Django và 12 kiểm tra API client. [Ảnh và hướng dẫn chạy thử trong 6 giây](../qa/fe-05.7/REPORT.md)

## 35. FE-05.8 — Advanced Statistics

- Tái sử dụng số liệu học tập và Quiz từ Dashboard, lịch ôn từ chuông và lịch sử phân trang. Thêm API tổng hợp mức ghi nhớ và đánh giá bằng hai truy vấn. Không đổi schema.
- Chrome 158 và Edge 159 đạt 7/7 nhóm mỗi trình duyệt. Đã kiểm tra điểm 0, ngày trống, phân trang, đổi tài khoản, chấm thẻ và nộp Quiz ở tab khác. Đạt 290 bài Django, 12 kiểm tra API client và 5 nhóm hồi quy Dashboard. [Báo cáo và ảnh FE-05.8](../qa/fe-05.8/REPORT.md)

## 36. FE-05.9 — Cross-Feature Integration

- Khi đổi mục tiêu và ghi thêm một buổi học ở tab khác, trang Thống kê cập nhật từ 38/40 lên 48/60 phút với một lượt đọc Dashboard khi quay lại. Hai phản hồi cũ từ Dashboard và chuông đã bị hủy trong kịch bản kiểm thử.
- Cả Chrome và Edge đã kiểm tra ba lượt ôn, kết quả và lịch sử Quiz, bài viết QA sau F5, hết hạn ở hai tab và đăng nhập tài khoản trống. [Báo cáo FE-05.9](../qa/fe-05.9/REPORT.md)

## 37. FE-05.10 — Testing, Security Review & Acceptance

- Ngày 14/12/2026, Chrome đạt 18/18 bộ, Edge đạt 6/6 bộ FE-05, API client đạt 12/12, Django đạt 292/292 với coverage backend 97%. Lint, build, migration tạm và Git diff --check đạt.
- Chờ xác minh Writing với OpenAI thật khi có cấu hình và được phép gửi bài. Chưa tạo PR hoặc triển khai trên dữ liệu thật. [Bằng chứng và lệnh chạy](../qa/fe-05.10/REPORT.md) · [Mô tả PR](../qa/fe-05.10/PR.md)
