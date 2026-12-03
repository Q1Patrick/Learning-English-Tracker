# TASKS — Milestones, WBS và công việc cho AI Agents

> **Ngày lập:** 11/11/2026 · **Baseline:** `main@f88ef78` (16/08/2026).  
> **Cách dùng:** Mỗi task là một đơn vị nhỏ; agent phải làm **audit/plan → approval → implement → test → review**.  
> **Quan trọng:** Các trạng thái trong bảng là trạng thái công việc **tiếp theo**, không phải tuyên bố mã nguồn chưa tồn tại. Xem [PROGRESS.md](PROGRESS.md) để phân biệt code đã có và chức năng đã xác minh.

## 1. Status, priority và roles

- `TODO`: Chưa thực hiện task mới.
- `IN_PROGRESS`: Có người bắt đầu task và ghi bằng chứng.
- `BLOCKED`: Có dependency hoặc rủi ro ngăn tiếp tục.
- `REVIEW`: Code/test đã làm, chờ review.
- `DONE`: Acceptance criteria đã có bằng chứng.
- `NEEDS_VERIFICATION`: Code cũ hiện có, cần chạy kiểm thử/đối chiếu.

**Priority:** `P0` an toàn/khả năng chạy; `P1` MVP core; `P2` AI/nâng UX; `P3` nâng cấp về sau.  
**Roles:** TV1 Backend/Tech Lead; TV2 Frontend; TV3 Data/Core Features; TV4 Design/AI/QA/Docs. Nếu một người tiếp quản tất cả, giữ `Owner role` để kiểm soát dependencies.

## 2. Recommended order (solo takeover)

```text
M0 Audit & Security
    ↓
M1 Stabilize Existing Backend APIs
    ↓
M2 Design & Frontend MVP
    ↓
M3 AI Feedback (optional after core)
    ↓
M4 Regression Tests & Integration
    ↓
M5 Docs, Deployment & Release Review
```

**Ước lượng (không cam kết):** 6–9 tuần với 2–3 giờ/ngày nếu chỉ một người làm, tùy số lỗi thực tế và quyết định frontend/AI. Các milestone không thay thế việc chạy tests thực tế.

## M0 — Repo Audit, Branching & Security (P0)

| ID | Owner | Task nhỏ | File / command | AC / Evidence | Status |
|---|---|---|---|---|---|
| T-001 | TV1 | Xác định baseline local, `git status`, branches, divergence main/develop | `git status`, `git branch -a`, `git log --graph` | Báo branch chuẩn, local changes, base cho PR | TODO |
| T-002 | TV1 | Chạy kiểm tra môi trường, tests baseline | `python manage.py check`, `python manage.py test` | Log PASS/FAIL/NOT RUN, traceback nếu lỗi | TODO |
| T-003 | TV1 | Lập phương án sửa hardcoded Django secret | `config/settings/base.py`, prod/dev settings | Kế hoạch rotate + env + kiểm tra token/session; **không chép secret** | BLOCKED (approval) |
| T-004 | TV1 | Audit backup SQLite đã commit | `config/db.sqlite3.backup`, git history | Đánh giá sensitivity + phương án xử lý có phê duyệt | BLOCKED (approval) |
| T-005 | TV1 | Kiểm tra contract và phân quyền endpoint hiện có | `config/urls.py`, `apps/*/urls.py`, views | Endpoint matrix + risk/test gaps | TODO |

**M0 DoD:** Có báo cáo audit và xác định P0; không thay code trước approval. **Bắt đầu từ T-001**, sau đó T-002.

## M1 — Stabilize Core Backend (P1)

| ID | Owner | Task nhỏ | Phụ thuộc | AC / Evidence | Status |
|---|---|---|---|---|---|
| T-101 | TV1 | Xóa class `CurrentUserView` thừa + route `/me/` trùng | T-002, T-005 | Không thay response/auth behavior, auth tests pass | TODO |
| T-102 | TV1 | Kiểm thử register/login/refresh/me/profile, duplicate email, permissions | T-002 | API tests success/failure/401/validation | TODO |
| T-103 | TV3 | Kiểm thử Vocabulary CRUD, unique user+word, ownership | T-002 | Tests cho 2 user, CRUD, invalid word, duplicate | TODO |
| T-104 | TV3 | Kiểm thử StudySession validation, CRUD, ownership | T-002 | Tests duration 1–720, optional score 0–100, cross-user | TODO |
| T-105 | TV3 | Kiểm thử DailyGoal unique date/target/ownership | T-002 | Tests target 5–480, duplicate date, cross-user | TODO |
| T-106 | TV3 | Kiểm thử dashboard timezone/progress/week aggregation | T-002 | Tests deterministic (mock/freeze time), đúng công thức | TODO |
| T-107 | TV1 | Review settings, requirements, CI, app boundaries | T-001, T-002 | Không phá runtime; CI repeatable; tài liệu env được xác minh | TODO |

**M1 DoD:** Các chức năng backend đã viết có API tests đáng tin cậy, không còn bug route trùng và P0 được quản lý.

## M2 — UI/UX Specification & Frontend MVP (P1)

| ID | Owner | Task nhỏ | Phụ thuộc | AC / Evidence | Status |
|---|---|---|---|---|---|
| T-201 | TV4 | Chốt sitemap, 7 màn hình core và giao diện AI dự kiến | T-005 | Design spec, fields và user flow theo APIs thật | TODO |
| T-202 | TV1 + TV2 | Chốt ADR frontend framework, auth/token strategy, CORS/CSRF | T-201, T-107 | Có quyết định và tradeoffs, không tự chọn framework | TODO |
| T-203 | TV4 | Tạo design tokens/components + desktop/mobile states | T-201 | Spec thể hiện loading/error/empty/success/a11y | TODO |
| T-204 | TV2 | Implement Login/Register/Profile UI + API integration | T-102, T-202 | E2E thủ công thành công, lỗi được xử lý | TODO |
| T-205 | TV2 | Implement Dashboard, Vocabulary, StudySession, Goal UI | T-103..106, T-202 | CRUD UI hoạt động trên API thật, responsive cơ bản | TODO |
| T-206 | TV4 + TV2 | UI acceptance & handover | T-203..205 | Checklist UI pass và issue list | TODO |

**M2 DoD:** Người dùng thực hiện được luồng core qua giao diện thật, không chỉ qua Postman. `DESIGN.md` nói rõ mọi giả định chưa chốt.

## M3 — AI Writing Feedback (P2, sau core ổn định)

| ID | Owner | Task nhỏ | Phụ thuộc | AC / Evidence | Status |
|---|---|---|---|---|---|
| T-301 | TV4 + TV1 | Chốt provider, privacy policy, cost/quota, storage decision | M0, T-202 | Quyết định được phê duyệt, không dùng API key giả | TODO |
| T-302 | TV4 | Thiết kế API contract, validation, error schema | T-301 | Request/response/status code có tests contract | TODO |
| T-303 | TV4 | Viết AI service adapter, timeout, mocked provider tests | T-302 | Service test được không tốn tiền API thật | TODO |
| T-304 | TV4 | Implement serializer/view/URL + permissions cho POST feedback | T-303 | JWT required; 400/401/429/5xx mapped hợp lý | TODO |
| T-305 | TV4 + TV2 | Nối frontend AI và states lỗi/timeout | T-304, T-205 | User nhập câu → nhận correction, graceful errors | TODO |
| T-306 | TV4 | Quyết định và triển khai lịch sử AI nếu thực sự cần | T-301 | Migration/retention/user isolation có approval | BLOCKED (product decision) |

**M3 DoD:** Một luồng AI feedback có thể demo end-to-end, service giả lập có tests, không expose key, không ghi dữ liệu riêng tư tùy tiện.

## M4 — Quality Assurance & Integration (P1/P2)

| ID | Owner | Task nhỏ | Phụ thuộc | AC / Evidence | Status |
|---|---|---|---|---|---|
| T-401 | TV4 | Lập test matrix và bug report từ toàn bộ modules | T-102..106, T-204..205 | Case ID, input, expected, actual, severity, owner | TODO |
| T-402 | TV4 + TV1 | Bổ sung integration/regression tests và kiểm tra CI | T-401 | Tests actual PASS/FAIL logged, không test AI thật trong CI | TODO |
| T-403 | TV4 + TV2 | Kiểm thử UI desktop/mobile/keyboard/validation | T-205, T-305 nếu AI sẵn sàng | Lỗi ưu tiên được ghi và xử lý | TODO |
| T-404 | TV1 + TV4 | Review security: ownership, secrets, logs, env, production | T-003..004, T-402 | Không còn release blocker chưa được chấp nhận | TODO |

**M4 DoD:** Có test evidence, QA report và checklist blocker. Đừng khai báo `DONE` chỉ vì test file tồn tại.

## M5 — Documentation & Release (P1)

| ID | Owner | Task nhỏ | Phụ thuộc | AC / Evidence | Status |
|---|---|---|---|---|---|
| T-501 | TV4 | Hoàn thiện README + API documentation | T-401, T-402 | Các lệnh, routes, example đối chiếu runtime/source | TODO |
| T-502 | TV1 | Chọn hosting, DB production, env, backup, deployment checklist | T-404 | ADR + rollback/health checks + settings hardened | TODO |
| T-503 | TV4 | QA release + changelog + demo scenario | T-501, T-502 | PASS/FAIL/BLOCKED rõ, demo thực sự chạy | TODO |
| T-504 | TV1 | PR review, kiểm soát version, chỉ merge/deploy sau approval | T-503 | PR reviewed; release status có bằng chứng | BLOCKED (release approval) |

**M5 DoD:** Có hướng dẫn để người khác clone/run, report release và trạng thái production được xác nhận, không tự tuyên bố đã deploy.

## 3. Cách tách task cho AI Agent

### Task template (dùng lại)

```markdown
Task ID: T-XXX
Owner role: TV1/TV2/TV3/TV4
Branch: feature/... hoặc fix/... (chỉ tạo sau approval)
Goal: Một behavior cụ thể
Actual evidence: File và đoạn code hiện có
Scope: File được đọc và file đề xuất chỉnh sửa
Out of scope: Những module không liên quan
Acceptance criteria: Các điều kiện có thể test
Risk/Dependencies: ...
Verification: Các lệnh chạy được
Approval required: YES before editing or destructive commands
```

### Prompt đầu tiên nên gửi Codex

```text
Đọc AGENTS.md nếu có, cùng PRD.md, ARCHITECTURE.md,
DESIGN.md, RULES.md, TASKS.md và PROGRESS.md.
Hãy xử lý T-001 ở chế độ READ-ONLY.
Kiểm tra branch, status, log và divergence main/develop.
Báo cáo bằng chứng, rủi ro, đề xuất branch base và bước kế tiếp.
Không sửa file, không cài dependencies, không commit/push/merge.
Chờ tôi phê duyệt trước mọi chỉnh sửa.
```

## 4. Quy định cập nhật task

- Khi task bắt đầu: chuyển `TODO` → `IN_PROGRESS` **sau khi người dùng xác nhận** và agent có thể cập nhật file.
- Khi làm xong: ghi lệnh test và output vào `PROGRESS.md`, sau code review mới chuyển `DONE`.
- Nếu bị chặn: ghi `BLOCKED`, lý do, owner dependency và phương án unblock.
- Không xóa task cũ để làm đẹp tiến độ; thay đổi scope phải có lý do/PR.

## 5. Cập nhật local 18/11/2026 — FE-02.7

Các bảng milestone phía trên giữ snapshot 11/11; mục này ghi riêng frontend local trên `feat/UI/UX`, HEAD `9a0e341`. Người dùng cho phép hoàn tất các giai đoạn còn lại; không cho phép commit/push. Không suy ra toàn bộ M2/M4 đã DONE từ kết quả QA nền.

| Task | Owner | Nhiệm vụ đã hoàn thành | Trạng thái sau review kỹ thuật |
|---|---|---|---|
| FE-02.7 / GĐ1–4 | TV2 + TV4/QA | Audit cấu trúc/source/API, chạy baseline, tái hiện MENU-01/CLICK-01 | ĐÃ THỰC HIỆN; API chỉ đối chiếu source |
| FE-02.7 / GĐ5 | TV2 + TV4/QA | Phân loại lỗi thật/rủi ro/dependency, chốt ưu tiên và scope | DONE |
| FE-02.7 / GĐ6 | TV2 | Sửa menu history, guard modified-click, alias Daily Goals và title tab; chú thích và review source | DONE; lint/build + browser regression PASS |
| FE-02.7 / GĐ7 | TV2 + TV4/QA | Tổng hợp ảnh/JSON, README, checklist double-check, rủi ro và readiness FE-03 | DONE báo cáo kỹ thuật |
| FE-02.7 nghiệm thu | Người dùng + TV4 | Chạy checklist và xác nhận trên máy/trình duyệt của mình | REVIEW — CHỜ DOUBLE-CHECK |
| FE-03 chuẩn bị | TV2 + TV1 + TV4 | Chốt session/API origin/CORS, Remember/reset và form states trước auth thật | TODO; chưa triển khai trong FE-02.7 |

Evidence: [báo cáo QA](docs/FE-02.7-QA.md), [ảnh/JSON/patch](docs/qa/fe-02.7/README.md), [nhật ký](PROGRESS.md). Lint/build/dependency PASS; 81 cặp route/viewport, 18 case Header, 15 nhóm regression và 9 route zoom200% PASS. Chưa có auth/API/CRUD thật hoặc deploy; frontend vẫn untracked. Chưa stage/commit/push/tạo PR.

## 6. Cập nhật local 19/11/2026 — FE-03.1 / FE-03.2

| Task | Kết quả thực tế | Trạng thái |
|---|---|---|
| FE-03.1 | Kiểm tra auth source, Git, CORS, request/response, JWT và kế hoạch; báo cáo trong hội thoại | DONE kiểm tra/kế hoạch; không suy ra HTTP auth đã PASS |
| FE-03.2 | Fetch client, lỗi có cấu trúc, API base/proxy, script HTTP thật, README và minh chứng | DONE kỹ thuật; REVIEW chờ người dùng double-check |
| FE-03.3–FE-03.9 | Forms, session, guards, refresh/logout và profile | TODO; Remember/reset còn dependency TV1 |

Lệnh: `npm.cmd --prefix frontend run check:api -- --save` →12/12 checks PASS (9 HTTP thật, 3 local cancellation/config); lint/build PASS. Chrome profile riêng →15 checks PASS (client/anonymous validation + smoke layout). Không tạo tài khoản, token hoặc dữ liệu học tập; không migration/backend edit/mock server. Server QA dùng config.settings.test với SQLite trong bộ nhớ. Môi trường auth/database thật là bước tiếp theo riêng.

Bằng chứng: [HTTP](docs/qa/fe-03.2/http-results.json), [browser](docs/qa/fe-03.2/browser-results.json), [tổng hợp](docs/qa/fe-03.2/verification-summary.json), [hướng dẫn double-check](frontend/README.md). Không thêm dependency frontend hoặc đổi lockfile, CSS, SVG, routes. Chỉ thêm script check:api vào package.json. Chưa stage/commit/push/tạo PR.

## 7. Cập nhật local 19/11/2026 — FE-03.3 Register Integration

| Task | Kết quả thực tế | Trạng thái |
|---|---|---|
| Register A | Ba field theo D-01 TV4, POST API thật, validation/field error, chống gửi lặp và abort khi rời trang | DONE kỹ thuật, đã review source |
| Shared controls | FormField/PasswordField có label/ref/error ARIA, focus và visibility độc lập | DONE kỹ thuật |
| Register UI | Crop nguyên pixel từ Register.png theo quyền chọn nguồn người dùng giao; CSS có scope và responsive fallback | DONE; mobile chưa có Figma nghiệm thu |
| QA/database | Migrate schema có sẵn vào SQLite Temp riêng, không dùng learner DB; inspector chỉ đọc counts/booleans | DONE; một user và một profile QA được tạo qua UI |
| Nghiệm thu FE-03.3 | Chạy hai server, checklist/ảnh/Network theo README | REVIEW — CHỜ NGƯỜI DÙNG DOUBLE-CHECK |
| FE-03.4 trở đi | Login/session, guards, refresh/logout và Profile | TODO; chưa triển khai trong task này |

Kiểm chứng: lint/build PASS;8/8 test authentication Django có sẵn PASS;28/28 checks Chrome thật với Django thật PASS; regression API client/proxy12/12 PASS. Kiểm tra hash xác nhận dữ liệu password được PBKDF2 lưu đúng và không trim; không xuất password/email/hash/key/token vào evidence. UI5xx/JSON success hỏng, screen reader thực tế, Safari/Firefox và production chưa kiểm tra.

Hướng dẫn/file map: [frontend README](frontend/README.md#fe-033--register-với-api-thật). Evidence: [tổng hợp](docs/qa/fe-03.3/verification-summary.json), [browser](docs/qa/fe-03.3/browser-results.json), [scope](docs/qa/fe-03.3/scope-check.json). Không sửa backend source/API hoặc dependency frontend/lockfile; không fake response/autologin/JWT. Các thay đổi FE-03.2 có trước được giữ nguyên. Chưa stage/commit/push/tạo PR/merge/deploy; TASKS/PROGRESS là nhật ký local.

## 8. Cập nhật local 19/11/2026 — FE-03.4 Login Integration

| Task | Kết quả thực tế | Trạng thái |
|---|---|---|
| FE-03.3 nghiệm thu | Người dùng xác nhận Register hoạt động, form desktop420px được test thành công | DONE trong phạm vi Register |
| FE-03.4 Login | Form theo ảnh, API thật, nhận JWT/user, validation/loading/error/abort, chuyển Dashboard | DONE kỹ thuật; REVIEW chờ double-check |
| Fix backend được duyệt | Login giữ nguyên khoảng trắng password như Register; thêm test hồi quy | DONE sau phê duyệt rõ ràng của người dùng |
| QA | Lint/build/Ruff PASS;17 test Django,32 checks Chrome và7 checks fix password PASS | DONE kỹ thuật |
| FE-03.5–03.9 | AuthContext/khôi phục phiên, guards, refresh/logout, Profile và QA toàn bộ | TODO; chỉ có RAM handoff làm đầu vào |
| Remember/reset | Hiển thị disabled trung thực; chưa có contract/flow hoàn chỉnh | TODO dependency TV1; không nghiệm thu toàn bộ FE-03 |

File map và lệnh chạy lại trong [README](frontend/README.md#fe-034--login-ui-và-api-thật). [Minh chứng](docs/qa/fe-03.4/verification-summary.json) gồm32+7 kiểm tra Chrome thật,17 test backend và ảnh desktop/mobile/zoom200%. Không tạo API mới, không đổi DB schema hoặc dữ liệu tài khoản người dùng. User manual QA vẫn1 user/1 profile; agent QA riêng có2 user/profile tạo bằng UI. Dashboard vẫn public placeholder cho tới FE-03.6; RAM handoff mất khi reload. Không stage/commit/push/merge/deploy.

## 9. Cập nhật local 20/11/2026 — FE-03.5 AuthState/server session

| Task | Kết quả | Trạng thái |
|---|---|---|
| FE-03.4 nghiệm thu | Người dùng xác nhận Login thành công | DONE trong phạm vi task |
| Nâng runtime | Django5.2.19 LTS, Python>=3.10, CI3.10–3.12 và docs đồng bộ | DONE kỹ thuật |
| Web session API | Bootstrap/Login/Logout, CSRF, cookie HttpOnly, bounded idle/absolute, JWT compatibility | DONE kỹ thuật |
| AuthState | Provider, một nguồn user/status, F5 restore, Remember me, retry, race/abort và nhiều tab | DONE kỹ thuật |
| Logout web | Server hủy session, cookie cũ bị từ chối; không chỉ clear React | DONE trong contract session mới |
| QA | Fullverify248 tests/coverage96%, auth-session37 subset, Chrome42+15, lint/build/pip/Ruff/migrations PASS | DONE kỹ thuật |
| Nghiệm thu FE-03.5 | Người dùng chạy lệnh và checklist | REVIEW — CHỜ DOUBLE-CHECK |
| FE-03.6 | Guard 5 trang học, quay lại URL nội bộ sau Login, Logout và thử lại khi mất kết nối | DONE kỹ thuật — chờ double-check |
| FE-03.7 | Phiên tự hết hạn, giới hạn chờ kiểm tra phiên và đối chiếu kết quả Logout khi mất kết nối | DONE kỹ thuật — chờ double-check |
| FE-03.8 | Xem hồ sơ thật bằng GET, xử lý tải/trống/lỗi, tách trạng thái theo tài khoản | DONE kỹ thuật — chờ double-check |
| FE-03.9 | Kiểm thử xác thực tổng thể, review security/code/diff và đánh giá FE-04 | DONE kiểm thử/báo cáo. FE-03 ở REVIEW với hai phát hiện mở |

Người dùng đã duyệt phương án Django session phía server và tiếp tục FE-03.5; cho phép các thay đổi backend/upgrade cần thiết trong phương án đó. JWT endpoints giữ nguyên, web chuyển luồng mới. Bỏ pendingLogin.ts; không đổi Register420px, Header/Sidebar, asset hoặc frontend dependencies/lock. Không migration/model app mới. Snapshot cũ phía trên không mô tả hành vi mới.

[Contract](docs/API.md#web-session--fe-035), [hướng dẫn/lệnh](frontend/README.md#fe-035--authcontext-và-django-session-phía-server), [tổng hợp](docs/qa/fe-03.5/verification-summary.json), [scope](docs/qa/fe-03.5/scope-check.json). Source verify.py và tests/test_verification.py được sửa đóng SQLite rõ ràng sau lỗi dọn file tạm Windows; ba script frontend Python chuẩn hóa format (hai extractor không đổi logic). Không dùng DB người dùng; QA final3 user/profile và2 study-session thật để kiểm ownership. Backup encryption/TLS deployment/rate-limit/MFA/Reset/Profile vẫn ngoài phạm vi. Chưa stage/commit/push/merge/deploy.

## 10. Nghiệm thu kỹ thuật FE-03 — 03/12/2026

**DONE kỹ thuật local.** Hai lỗi còn mở trong FE-03.9 đều PASS khi kiểm lại. Đã ghi mức trình duyệt mục tiêu, trình duyệt thực tế và các ca chưa chạy. [Biên bản nghiệm thu và lệnh chạy lại](docs/qa/fe-03.9/ACCEPTANCE.md).

## 11. FE-04.1 — Dữ liệu thật cho Vocabulary và Dashboard

**TODO — kế hoạch ngày 03/12/2026.** Sau khi đăng nhập, người học xem được từ vựng và tiến độ thật của tài khoản mình. Hai màn hình tận dụng layout, điều hướng và phiên đã nghiệm thu ở FE-03.

### Phạm vi và hợp đồng dữ liệu

| Màn hình | Đầu ra FE-04.1 |
|---|---|
| `/vocabulary` | `GET /api/v1/vocabulary/` trả `count`, `next`, `previous`, `results`. Hiển thị từ, nghĩa, loại từ và mức ghi nhớ. Hiển thị bản dịch và câu ví dụ khi có. Dùng 20 mục/trang theo mặc định của API và lưu `page` trên URL để F5, Back và Forward giữ đúng trang. Dùng `next`/`previous` để xác định nút khả dụng rồi dựng lại truy vấn từ số trang. |
| `/dashboard` | `GET /api/v1/statistic/dashboard/` trả `{ success, data }`. Hiển thị phút đã học, mục tiêu, phút còn lại, phần trăm, số phiên hôm nay và tổng phút tuần. Dùng `date`, `timezone` và số liệu server trả về. Với tài khoản chưa có phiên học, hiển thị `0` cho hoạt động và vẫn giữ mục tiêu mà API trả về. |
| Cả hai | Có trạng thái tải, lỗi và Thử lại. Từ vựng có trạng thái danh sách trống. Dùng bố cục hiện tại, có nhãn cho điều khiển phân trang và thanh tiến độ, đọc được trên màn hình 320 px và dùng được bằng bàn phím. |

Phạm vi này là đọc dữ liệu. Thêm/sửa/xóa, tìm kiếm/lọc, kết nối màn hình Goals và Study Sessions, cùng biểu đồ mở rộng của Dashboard được để cho lượt sau. Hai API đã được kiểm thử với cookie phiên. Kế hoạch dựa trên hợp đồng Django hiện tại. [Hợp đồng API](docs/API.md) · [Kết quả thử API với phiên](docs/qa/fe-03.9/fe04-session-smoke.json).

### Thứ tự triển khai

1. **Kết nối tầng API.** Tạo kiểu và kiểm tra cấu trúc phản hồi cho từng màn hình. Tái dùng `apiClient`, cookie cùng origin và `withRequestTimeout`. Dùng endpoint tương đối, giữ dữ liệu tải được trong bộ nhớ của màn hình và bỏ qua cache trình duyệt khi gọi hai API này.
2. **Hoàn thiện Vocabulary trước.** Kết nối dữ liệu thật, dựng danh sách và nút Trang trước/Trang sau. Chuẩn hóa `page` không hợp lệ về trang 1. Khi trang đã lưu không còn tồn tại, cho người dùng quay về trang 1. Hủy request cũ khi đổi trang hoặc rời màn hình.
3. **Hoàn thiện Dashboard.** Hiển thị số liệu API và thanh tiến độ có nhãn. Kiểm tra ngày theo múi giờ hồ sơ và mục tiêu mặc định cho tài khoản chưa có Daily Goal. Dùng cùng cách hiển thị lỗi và thử lại như Vocabulary.
4. **Kiểm tra vòng đời phiên ở cả hai màn hình.** Bỏ dữ liệu khi đổi tài khoản, mất phiên hoặc rời màn hình. Với `401`, kiểm tra lại phiên qua AuthProvider và để guard quyết định điều hướng. Hiện lỗi quyền truy cập với `403`. Với lỗi mạng, timeout, `5xx` hoặc phản hồi sai cấu trúc, hiện lỗi và cho phép thử lại. Nếu bấm nhanh hoặc phản hồi về sai thứ tự, chỉ hiển thị kết quả của tài khoản và trang hiện tại.
5. **Chạy QA và cập nhật nhật ký.** Dùng Django và database QA riêng có dữ liệu biết trước. Chạy lint, build, kiểm tra API và các ca trình duyệt bên dưới. Ghi kết quả thực tế, lệnh chạy lại và các ca còn thiếu vào báo cáo QA và `PROGRESS.md`.

### Tiêu chí nghiệm thu

| Ca | Điều kiện đạt |
|---|---|
| Phân trang | Tài khoản A có ít nhất 21 từ. Trang 1 và 2 hiển thị các mục đúng, không lặp. F5/Back/Forward giữ đúng trang. Trang không hợp lệ có cách quay về trang 1. |
| Số liệu Dashboard | Dữ liệu QA cho kết quả biết trước. Ví dụ, học 25 trên mục tiêu 40 phút phải hiển thị còn 15 phút và 62,5%. Tổng tuần và ngày của hồ sơ khớp phản hồi Django. |
| Tài khoản trống và cách ly | Tài khoản B rỗng thấy danh sách trống và phút học `0` cùng mục tiêu mặc định. Sau Logout, hết phiên hoặc đăng nhập B, dữ liệu A biến mất, kể cả khi GET của A trả về muộn. |
| Phục hồi và điều hướng | Cả hai màn hình có thể thử lại sau lỗi mạng/timeout. Phiên hết hạn dẫn về Login theo guard FE-03. Các lần tải lỗi không hiện thành dữ liệu `0` hoặc danh sách trống. |
| Giao diện và hồi quy | Điều khiển đọc được ở 320 px, dùng được bằng bàn phím. Các luồng đăng nhập, F5 và Logout của FE-03 tiếp tục hoạt động. |

Khi đạt, người học có hai màn hình đọc dữ liệu thật sau đăng nhập. Kết quả xác nhận nền xác thực FE-03 hoạt động với dữ liệu học tập và tạo cách tích hợp có thể dùng lại cho Goals, Study Sessions và các thao tác ghi có CSRF.
