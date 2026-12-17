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

**M2 DoD:** Người dùng thực hiện được luồng core qua giao diện thật, không chỉ qua Postman. `docs/design/DESIGN.md` nói rõ mọi giả định chưa chốt.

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
Đọc AGENTS.md nếu có, cùng docs/PRD.md, docs/ARCHITECTURE.md,
docs/design/DESIGN.md, docs/internal/RULES.md, docs/internal/TASKS.md và docs/internal/PROGRESS.md.
Hãy xử lý T-001 ở chế độ READ-ONLY.
Kiểm tra branch, status, log và divergence main/develop.
Báo cáo bằng chứng, rủi ro, đề xuất branch base và bước kế tiếp.
Không sửa file, không cài dependencies, không commit/push/merge.
Chờ tôi phê duyệt trước mọi chỉnh sửa.
```

## 4. Quy định cập nhật task

- Khi task bắt đầu: chuyển `TODO` → `IN_PROGRESS` **sau khi người dùng xác nhận** và agent có thể cập nhật file.
- Khi làm xong: ghi lệnh test và output vào `docs/internal/PROGRESS.md`, sau code review mới chuyển `DONE`.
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

Evidence: [báo cáo QA](../FE-02.7-QA.md), [ảnh/JSON/patch](../qa/fe-02.7/README.md), [nhật ký](PROGRESS.md). Lint/build/dependency PASS; 81 cặp route/viewport, 18 case Header, 15 nhóm regression và 9 route zoom200% PASS. Chưa có auth/API/CRUD thật hoặc deploy; frontend vẫn untracked. Chưa stage/commit/push/tạo PR.

## 6. Cập nhật local 19/11/2026 — FE-03.1 / FE-03.2

| Task | Kết quả thực tế | Trạng thái |
|---|---|---|
| FE-03.1 | Kiểm tra auth source, Git, CORS, request/response, JWT và kế hoạch; báo cáo trong hội thoại | DONE kiểm tra/kế hoạch; không suy ra HTTP auth đã PASS |
| FE-03.2 | Fetch client, lỗi có cấu trúc, API base/proxy, script HTTP thật, README và minh chứng | DONE kỹ thuật; REVIEW chờ người dùng double-check |
| FE-03.3–FE-03.9 | Forms, session, guards, refresh/logout và profile | TODO; Remember/reset còn dependency TV1 |

Lệnh: `npm.cmd --prefix frontend run check:api -- --save` →12/12 checks PASS (9 HTTP thật, 3 local cancellation/config); lint/build PASS. Chrome profile riêng →15 checks PASS (client/anonymous validation + smoke layout). Không tạo tài khoản, token hoặc dữ liệu học tập; không migration/backend edit/mock server. Server QA dùng config.settings.test với SQLite trong bộ nhớ. Môi trường auth/database thật là bước tiếp theo riêng.

Bằng chứng: [HTTP](../qa/fe-03.2/http-results.json), [browser](../qa/fe-03.2/browser-results.json), [tổng hợp](../qa/fe-03.2/verification-summary.json), [hướng dẫn double-check](../../frontend/README.md). Không thêm dependency frontend hoặc đổi lockfile, CSS, SVG, routes. Chỉ thêm script check:api vào package.json. Chưa stage/commit/push/tạo PR.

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

Hướng dẫn/file map: [frontend README](../../frontend/README.md#fe-033--register-với-api-thật). Evidence: [tổng hợp](../qa/fe-03.3/verification-summary.json), [browser](../qa/fe-03.3/browser-results.json), [scope](../qa/fe-03.3/scope-check.json). Không sửa backend source/API hoặc dependency frontend/lockfile; không fake response/autologin/JWT. Các thay đổi FE-03.2 có trước được giữ nguyên. Chưa stage/commit/push/tạo PR/merge/deploy; TASKS/PROGRESS là nhật ký local.

## 8. Cập nhật local 19/11/2026 — FE-03.4 Login Integration

| Task | Kết quả thực tế | Trạng thái |
|---|---|---|
| FE-03.3 nghiệm thu | Người dùng xác nhận Register hoạt động, form desktop420px được test thành công | DONE trong phạm vi Register |
| FE-03.4 Login | Form theo ảnh, API thật, nhận JWT/user, validation/loading/error/abort, chuyển Dashboard | DONE kỹ thuật; REVIEW chờ double-check |
| Fix backend được duyệt | Login giữ nguyên khoảng trắng password như Register; thêm test hồi quy | DONE sau phê duyệt rõ ràng của người dùng |
| QA | Lint/build/Ruff PASS;17 test Django,32 checks Chrome và7 checks fix password PASS | DONE kỹ thuật |
| FE-03.5–03.9 | AuthContext/khôi phục phiên, guards, refresh/logout, Profile và QA toàn bộ | TODO; chỉ có RAM handoff làm đầu vào |
| Remember/reset | Hiển thị disabled trung thực; chưa có contract/flow hoàn chỉnh | TODO dependency TV1; không nghiệm thu toàn bộ FE-03 |

File map và lệnh chạy lại trong [README](../../frontend/README.md#fe-034--login-ui-và-api-thật). [Minh chứng](../qa/fe-03.4/verification-summary.json) gồm32+7 kiểm tra Chrome thật,17 test backend và ảnh desktop/mobile/zoom200%. Không tạo API mới, không đổi DB schema hoặc dữ liệu tài khoản người dùng. User manual QA vẫn1 user/1 profile; agent QA riêng có2 user/profile tạo bằng UI. Dashboard vẫn public placeholder cho tới FE-03.6; RAM handoff mất khi reload. Không stage/commit/push/merge/deploy.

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

[Contract](../API.md#web-session--fe-035), [hướng dẫn/lệnh](../../frontend/README.md#fe-035--authcontext-và-django-session-phía-server), [tổng hợp](../qa/fe-03.5/verification-summary.json), [scope](../qa/fe-03.5/scope-check.json). Source verify.py và tests/test_verification.py được sửa đóng SQLite rõ ràng sau lỗi dọn file tạm Windows; ba script frontend Python chuẩn hóa format (hai extractor không đổi logic). Không dùng DB người dùng; QA final3 user/profile và2 study-session thật để kiểm ownership. Backup encryption/TLS deployment/rate-limit/MFA/Reset/Profile vẫn ngoài phạm vi. Chưa stage/commit/push/merge/deploy.

## 10. Nghiệm thu kỹ thuật FE-03 — 03/12/2026

**DONE kỹ thuật local.** Hai lỗi còn mở trong FE-03.9 đều PASS khi kiểm lại. Đã ghi mức trình duyệt mục tiêu, trình duyệt thực tế và các ca chưa chạy. [Biên bản nghiệm thu và lệnh chạy lại](../qa/fe-03.9/ACCEPTANCE.md).

## 11. FE-04.1 — Dữ liệu thật cho Vocabulary và Dashboard

**DONE kỹ thuật local — chờ người dùng double-check.** Sau khi đăng nhập, người học xem được từ vựng và tiến độ thật của tài khoản mình. Hai màn hình tận dụng layout, điều hướng và phiên đã nghiệm thu ở FE-03. [Kết quả QA và lệnh chạy lại](../qa/fe-04.1/REPORT.md).

### Phạm vi và hợp đồng dữ liệu

| Màn hình | Đầu ra FE-04.1 |
|---|---|
| `/vocabulary` | `GET /api/v1/vocabulary/` trả `count`, `next`, `previous`, `results`. Hiển thị từ, nghĩa, loại từ và mức ghi nhớ. Hiển thị bản dịch và câu ví dụ khi có. Dùng 20 mục/trang theo mặc định của API và lưu `page` trên URL để F5, Back và Forward giữ đúng trang. Dùng `next`/`previous` để xác định nút khả dụng rồi dựng lại truy vấn từ số trang. |
| `/dashboard` | `GET /api/v1/statistic/dashboard/` trả `{ success, data }`. Hiển thị phút đã học, mục tiêu, phút còn lại, phần trăm, số phiên hôm nay và tổng phút tuần. Dùng `date`, `timezone` và số liệu server trả về. Với tài khoản chưa có phiên học, hiển thị `0` cho hoạt động và vẫn giữ mục tiêu mà API trả về. |
| Cả hai | Có trạng thái tải, lỗi và Thử lại. Từ vựng có trạng thái danh sách trống. Dùng bố cục hiện tại, có nhãn cho điều khiển phân trang và thanh tiến độ, đọc được trên màn hình 320 px và dùng được bằng bàn phím. |

Phạm vi này là đọc dữ liệu. Thêm/sửa/xóa, tìm kiếm/lọc, kết nối màn hình Goals và Study Sessions, cùng biểu đồ mở rộng của Dashboard được để cho lượt sau. Hai API đã được kiểm thử với cookie phiên. Kế hoạch dựa trên hợp đồng Django hiện tại. [Hợp đồng API](../API.md) · [Kết quả thử API với phiên](../qa/fe-03.9/fe04-session-smoke.json).

### Thứ tự triển khai

1. **Kết nối tầng API.** Tạo kiểu và kiểm tra cấu trúc phản hồi cho từng màn hình. Tái dùng `apiClient`, cookie cùng origin và `withRequestTimeout`. Dùng endpoint tương đối, giữ dữ liệu tải được trong bộ nhớ của màn hình và bỏ qua cache trình duyệt khi gọi hai API này.
2. **Hoàn thiện Vocabulary trước.** Kết nối dữ liệu thật, dựng danh sách và nút Trang trước/Trang sau. Chuẩn hóa `page` không hợp lệ về trang 1. Khi trang đã lưu không còn tồn tại, cho người dùng quay về trang 1. Hủy request cũ khi đổi trang hoặc rời màn hình.
3. **Hoàn thiện Dashboard.** Hiển thị số liệu API và thanh tiến độ có nhãn. Kiểm tra ngày theo múi giờ hồ sơ và mục tiêu mặc định cho tài khoản chưa có Daily Goal. Dùng cùng cách hiển thị lỗi và thử lại như Vocabulary.
4. **Kiểm tra vòng đời phiên ở cả hai màn hình.** Bỏ dữ liệu khi đổi tài khoản, mất phiên hoặc rời màn hình. Với `401`, kiểm tra lại phiên qua AuthProvider và để guard quyết định điều hướng. Hiện lỗi quyền truy cập với `403`. Với lỗi mạng, timeout, `5xx` hoặc phản hồi sai cấu trúc, hiện lỗi và cho phép thử lại. Nếu bấm nhanh hoặc phản hồi về sai thứ tự, chỉ hiển thị kết quả của tài khoản và trang hiện tại.
5. **Chạy QA và cập nhật nhật ký.** Dùng Django và database QA riêng có dữ liệu biết trước. Chạy lint, build, kiểm tra API và các ca trình duyệt bên dưới. Ghi kết quả thực tế, lệnh chạy lại và các ca còn thiếu vào báo cáo QA và `docs/internal/PROGRESS.md`.

### Tiêu chí nghiệm thu

| Ca | Điều kiện đạt |
|---|---|
| Phân trang | Tài khoản A có ít nhất 21 từ. Trang 1 và 2 hiển thị các mục đúng, không lặp. F5/Back/Forward giữ đúng trang. Trang không hợp lệ có cách quay về trang 1. |
| Số liệu Dashboard | Dữ liệu QA cho kết quả biết trước. Ví dụ, học 25 trên mục tiêu 40 phút phải hiển thị còn 15 phút và 62,5%. Tổng tuần và ngày của hồ sơ khớp phản hồi Django. |
| Tài khoản trống và cách ly | Tài khoản B rỗng thấy danh sách trống và phút học `0` cùng mục tiêu mặc định. Sau Logout, hết phiên hoặc đăng nhập B, dữ liệu A biến mất, kể cả khi GET của A trả về muộn. |
| Phục hồi và điều hướng | Cả hai màn hình có thể thử lại sau lỗi mạng/timeout. Phiên hết hạn dẫn về Login theo guard FE-03. Các lần tải lỗi không hiện thành dữ liệu `0` hoặc danh sách trống. |
| Giao diện và hồi quy | Điều khiển đọc được ở 320 px, dùng được bằng bàn phím. Các luồng đăng nhập, F5 và Logout của FE-03 tiếp tục hoạt động. |

Khi đạt, người học có hai màn hình đọc dữ liệu thật sau đăng nhập. Kết quả xác nhận nền xác thực FE-03 hoạt động với dữ liệu học tập và tạo cách tích hợp có thể dùng lại cho Goals, Study Sessions và các thao tác ghi có CSRF.

## 12. FE-04.2 — Thêm, sửa và xóa từ vựng

**DONE — người dùng đã xác nhận kiểm thử thành công.** Người học có thể quản lý từ vựng của mình ngay trên `/vocabulary`. Cơ chế gửi yêu cầu ghi qua phiên Django có thể dùng lại cho Goals và Study Sessions. [Báo cáo và lệnh kiểm thử](../qa/fe-04.2/REPORT.md).

| Bước | Đầu ra dự kiến |
|---|---|
| 1. Kết nối thao tác ghi qua phiên | Bổ sung cơ chế gửi yêu cầu ghi dùng cookie cùng origin và `X-CSRFToken`. Tầng quản lý phiên giữ token trong bộ nhớ và kiểm tra tài khoản khi chuẩn bị lệnh ghi. Dùng `POST /api/v1/vocabulary/`, `PATCH /api/v1/vocabulary/{id}/` và `DELETE /api/v1/vocabulary/{id}/`. API hiện có trả `201`, `200` và `204` tương ứng. |
| 2. Thêm và sửa | Dùng chung form cho từ, nghĩa, bản dịch, loại từ, câu ví dụ, mức ghi nhớ và ghi chú. Từ và nghĩa là bắt buộc. Form báo lỗi tại trường, giữ nội dung khi server từ chối và chặn gửi trùng khi đang lưu. Khi tạo thành công, quay về trang 1 để thấy từ mới. Khi sửa thành công, tải lại trang đang xem. |
| 3. Xóa và cập nhật phân trang | Hộp xác nhận hiển thị từ sắp xóa và có nút Hủy. Sau `204`, tải lại trang hiện tại. Nếu vừa xóa mục cuối của trang cuối, quay về trang trước. |
| 4. Xử lý lỗi và kiểm thử | Với `401`, kiểm tra lại phiên qua AuthProvider. Với `403` do CSRF, kiểm tra lại phiên trước lần gửi do người dùng chủ động. Phân biệt lỗi quyền truy cập và `404` ở bản ghi. Nếu mất phản hồi sau khi gửi, cho người dùng kiểm tra danh sách hoặc chi tiết để xác nhận kết quả trước khi thử lại. Mỗi lần xác nhận gửi tối đa một yêu cầu ghi. |

Các thao tác ghi dùng API và schema Django hiện có. Tìm kiếm, bộ lọc, thao tác hàng loạt và tích hợp màn hình Goals/Study Sessions để ở các nhiệm vụ sau. [Hợp đồng API](../API.md).

### Tiêu chí nghiệm thu FE-04.2

- Tài khoản A thêm một từ, đổi nghĩa hoặc mức ghi nhớ, rồi tải lại trang. Dữ liệu mới vẫn đúng. Tạo từ trùng báo lỗi tại trường từ và giữ nội dung form.
- Bấm Hủy trong xác nhận xóa giữ nguyên bản ghi. Xóa mục cuối ở trang 2 đưa người dùng về trang 1. Tải lại vẫn thấy mục đã bị xóa.
- Tài khoản B không thấy và không sửa/xóa được bản ghi của A. Hết phiên hoặc đổi tài khoản trong lúc lưu không đưa dữ liệu hay kết quả của tài khoản trước sang tài khoản sau.
- Lỗi CSRF, mạng và phản hồi chậm có thông báo phù hợp. Bấm lưu liên tiếp không tạo thêm lần ghi. Nếu kết quả chưa rõ, giao diện hướng dẫn kiểm tra trạng thái thực tế trước lần thử tiếp theo.
- Chạy lint/build, bộ kiểm tra backend, kiểm thử trình duyệt bằng hai tài khoản QA và hồi quy FE-03/FE-04.1. Bàn giao báo cáo, checklist thao tác và lệnh PowerShell để chạy lại.

## 13. FE-04.3 — Mục tiêu theo ngày và cập nhật Dashboard

**DONE kỹ thuật local — chờ người dùng double-check.** Người học có thể đặt, xem, sửa và xóa mục tiêu số phút học cho từng ngày trên `/goals`. Dashboard hiển thị tiến độ theo mục tiêu vừa lưu khi người dùng mở lại trang. [Báo cáo QA và lệnh PowerShell](../qa/fe-04.3/REPORT.md).

| Bước | Đầu ra dự kiến |
|---|---|
| 1. Kết nối danh sách mục tiêu | `GET /api/v1/goals/` hiển thị ngày, số phút và ghi chú, mới nhất theo ngày trước. Phân trang theo URL, có trạng thái tải, trống, lỗi và Thử lại. |
| 2. Thêm, sửa và xóa | Dùng API `POST`, `PATCH`, `DELETE` hiện có và cơ chế phiên/CSRF từ FE-04.2. Form nhận ngày, số phút nguyên từ 5 đến 480, ghi chú tùy chọn tối đa 255 ký tự. Ngày trùng báo lỗi tại trường ngày và giữ nội dung form. Xóa cần xác nhận. Sau khi ghi thành công, tải lại danh sách và xử lý khi trang cuối không còn mục. |
| 3. Đối chiếu Dashboard | Khi mở Dashboard, lấy lại thống kê từ Django. Mục tiêu của ngày hiện tại theo múi giờ hồ sơ được ưu tiên. Xóa mục tiêu hôm nay trả về mục tiêu mặc định của hồ sơ, hoặc mặc định hệ thống nếu chưa có hồ sơ. Sửa mục tiêu ngày khác không đổi tiến độ hôm nay. |
| 4. Nghiệm thu | Dùng hai tài khoản QA, kiểm tra F5, ngày trùng, giới hạn phút, hết phiên, mất phản hồi và cách ly tài khoản. Chạy lint/build, bộ kiểm tra Django và hồi quy Vocabulary/Dashboard. Bàn giao báo cáo và lệnh PowerShell. |

### Tiêu chí nghiệm thu FE-04.3

- Với 25 phút đã học và mục tiêu mặc định 30 phút, đặt mục tiêu hôm nay thành 40 phút thì Dashboard hiện còn 15 phút và đạt 62,5%. Sửa thành 50 phút thì hiện còn 25 phút và đạt 50%. Xóa mục tiêu hôm nay thì quay lại 30 phút.
- Mỗi tài khoản có tối đa một mục tiêu cho mỗi ngày. Hai tài khoản có thể đặt mục tiêu khác nhau cho cùng một ngày. Lỗi nhập liệu hoặc trùng ngày không làm mất nội dung form.
- Ngày mục tiêu giữ nguyên qua F5. KPI hôm nay dùng `date` và `timezone` do Django trả về, kể cả khi trình duyệt ở múi giờ khác.
- Khi kết quả lưu chưa rõ, người dùng kiểm tra lại danh sách trước lần thử tiếp theo. Đổi tài khoản hoặc hết phiên không hiển thị dữ liệu của tài khoản cũ.

Phạm vi là mục tiêu theo ngày và đối chiếu số liệu Dashboard. Mục tiêu lặp theo lịch, nhập mục tiêu hàng loạt và giao diện ghi phiên học để ở nhiệm vụ sau. [Hợp đồng API](../API.md).

## 14. FE-04.4 — Tìm kiếm, lọc và phân trang từ vựng

**DONE kỹ thuật local.** Ưu tiên P1. Dựa trên danh sách và thao tác quản lý từ vựng của FE-04.2.

- Giữ đầy đủ các trường từ, nghĩa, bản dịch, loại từ, ví dụ và mức ghi nhớ.
- Nối tìm kiếm và bộ lọc `mastery_level`, `part_of_speech` với Django. Các bộ lọc kết hợp được với từ khóa.
- Giữ tiêu chí và trang trên URL. Hiển thị tổng kết quả từ backend, 20 từ mỗi trang. Thay tiêu chí quay về trang 1.
- Debounce từ khóa 300 ms, hủy yêu cầu cũ và hiển thị riêng trạng thái tải, danh sách trống, không khớp và lỗi.
- Kiểm tra tìm kiếm, lọc, phân trang và quyền truy cập với hai tài khoản QA. [Báo cáo và lệnh kiểm thử](../qa/fe-04.4/REPORT.md).

## 15. FE-04.5 — Ghi và quản lý buổi học

**DONE kỹ thuật local.** Ưu tiên P1. Dùng lại luồng xác thực FE-03, đọc dữ liệu FE-04.1 và gửi yêu cầu ghi có CSRF.

- `/study-sessions` hiển thị lịch sử từ Django, đủ sáu kỹ năng, với lọc theo khoảng ngày và phân trang theo URL.
- Thêm, sửa và xóa buổi học, giới hạn 1–720 phút và điểm tùy chọn 0–100. Lịch sử làm mới sau khi lưu. Dashboard đọc được tổng mới khi mở lại.
- Form nhập và danh sách hiển thị theo múi giờ hồ sơ. Django chuyển thời điểm sang UTC và từ chối giờ không hợp lệ do đổi giờ theo mùa.
- Chrome và Edge xác nhận F5 giữ thay đổi, lọc đúng ngày hồ sơ và cách ly hai tài khoản. Bộ kiểm thử đối chiếu trực tiếp trong SQLite QA chính bản ghi được thêm, sửa và xóa từ giao diện. [Báo cáo QA và lệnh double-check](../qa/fe-04.5/REPORT.md).

## 16. FE-04.6 — Hoàn thiện thống kê Dashboard

**DONE kỹ thuật local.** Ưu tiên P1. Dựa trên mục tiêu FE-04.3 và dữ liệu buổi học FE-04.5.

- Hiển thị phút đã học, mục tiêu, thời gian còn lại, phần trăm, số buổi, tổng phút tuần, ngày và múi giờ từ Django. Bảng hoạt động hôm nay hiển thị phút và số buổi theo kỹ năng.
- Kiểm thử Dashboard khi rỗng, vượt mục tiêu, mất kết nối, đổi tài khoản và sau khi thêm, sửa, xóa buổi học. Chrome và Edge đạt ở 1440 px và 320 px.
- Đã kiểm hồi quy Daily Goals và Study Sessions. Danh sách chỉ số Figma cần thêm dữ liệu được ghi trong [báo cáo và lệnh double-check](../qa/fe-04.6/REPORT.md).

## 17. FE-04.7 — Đồng bộ dữ liệu giữa các màn hình

**DONE kỹ thuật local.** Dashboard đọc thống kê mới khi mở lại. Danh sách lấy lại dữ liệu sau thao tác ghi và giữ bản đọc cùng truy vấn khi lỗi tạm thời, với trạng thái rõ ràng và nút thử lại.

- Dùng một GET đang thực hiện cho màn hình hiện tại. Đổi bộ lọc, rời màn hình hoặc đổi phiên hủy đọc cũ và bỏ bản dữ liệu tương ứng.
- Chrome và Edge đạt 5 nhóm với Django thật. [Quy tắc làm mới, báo cáo và lệnh double-check](../qa/fe-04.7/REPORT.md).

## 18. FE-04.8 — Trạng thái UI, responsive và khả năng truy cập

**DONE kỹ thuật local.** Chrome và Edge đã kiểm trạng thái tải, trống, lỗi, form và bố cục 375/768/1440 px. Đã sửa FE048-A11Y-01. Escape và Hủy trả focus về đúng nút mở ở cả ba editor. [Checklist, đối chiếu Figma, ảnh QA và lệnh double-check](../qa/fe-04.8/REPORT.md).

## 19. FE-04.9 — Kiểm thử tích hợp và rà soát bảo mật

**DONE kỹ thuật local.** Chạy 11 lượt bộ kiểm thử trình duyệt, đối chiếu quyền sở hữu và CSRF với Django, 254 bài kiểm thử Django, 12 kiểm tra API, lint và build. Ghi nhận một điểm củng cố cache ở mức P2 trước triển khai. [Ma trận kiểm thử, rà soát bảo mật và lệnh chạy lại](../qa/fe-04.9/REPORT.md).

## 20. FE-04.10 — Rà soát mã và bàn giao FE-04

**DONE kỹ thuật local, sẵn sàng bàn giao để review.** Đã rà cấu trúc module, TypeScript, API client, dependency, diff và tệp nhạy cảm. Lint, build, 254 bài Django, 12 kiểm tra API, các lượt UI/đồng bộ/bảo mật và `git diff --check` đều đạt. [Báo cáo hoàn thành, rủi ro và lệnh double-check](../qa/fe-04.10/REPORT.md) · [Nội dung PR](../qa/fe-04.10/PR-DESCRIPTION.md).

## 21. UI-01 — Thiết kế lại frontend

**REVIEW.** Hoàn tất kiểm tra nguồn, Design System, các trang học, Home và Profile ở chế độ xem. Bản thiết kế Statistics, Quiz và AI Feedback mở riêng từ tài liệu. [Báo cáo theo nhiệm vụ và bằng chứng QA](../qa/ui-01/REPORT.md).

## 22. FE-05.2 — Quiz Integration

**REVIEW.** Danh sách đề, màn làm bài, kết quả và lịch sử dùng Quiz API hiện có. Đã kiểm tra chấm điểm và lưu kết quả, gửi lại an toàn khi mất phản hồi, quyền sở hữu và tải lại kết quả trên Chrome và Edge. [Báo cáo và lệnh double-check](../qa/fe-05.2/REPORT.md)

## 23. FE-05.3 — AI Writing Feedback

**REVIEW** cho tích hợp web và QA với provider giả lập. Form luyện viết, bản sửa, sao chép và lịch sử đã kết nối API Django. **BLOCKED** đối với nghiệm thu OpenAI thật vì môi trường thực hiện thiếu cấu hình backend. [Báo cáo và lệnh double-check](../qa/fe-05.3/REPORT.md)

## 24. FE-05.4 — Vocabulary Review Database & API

**REVIEW.** Đã thêm mô hình lịch và lịch sử, migration backfill, API due/summary/submit/history, cùng kiểm thử quyền sở hữu, transaction, cạnh tranh và nâng cấp SQLite. [ERD, kế hoạch migration và lệnh double-check](../qa/fe-05.4/REPORT.md)

## 25. FE-05.5 — Spaced Repetition Engine

**REVIEW.** Lịch ôn theo ngày hồ sơ, bộ đếm và hàng đợi dùng chung điều kiện đến hạn. Đã sửa lỗi tạo lại từ sau rollback và lỗi khóa bảng khi chấm đồng thời trên SQLite. [Quy tắc, kết quả và lệnh double-check](../qa/fe-05.5/REPORT.md)

## 26. FE-05.6 — Flashcard & Active Recall

**REVIEW.** Trang ôn tập và thẻ hai mặt đã nối API. Đã kiểm tra phím tắt, cảm ứng mô phỏng, tạm dừng, chấm trên hai tab, mất phản hồi và chuyển qua nhiều nhóm thẻ. [Báo cáo, ảnh và lệnh double-check](../qa/fe-05.6/REPORT.md)

## 27. FE-05.7 — Smart Reminder & Notification

**REVIEW.** Chuông hiển thị số từ cần ôn, tách trạng thái đã đọc khỏi kết quả ôn và dẫn tới Flashcard. Web nhắc lúc 21:00 theo hồ sơ hoặc khi quay lại tab. Cờ đã đọc chỉ có trong cache tạm. [Kết quả, giới hạn và lệnh double-check](../qa/fe-05.7/REPORT.md)

## 28. FE-05.8 — Advanced Statistics

**REVIEW.** Trang `/statistics` hiển thị học tập, biểu đồ Quiz 7 hoặc 30 ngày, phân bố từ vựng và lịch sử ôn phân trang. Dashboard có thẻ ôn tập và kết quả Quiz. [Bằng chứng và lệnh double-check](../qa/fe-05.8/REPORT.md)

## 29. FE-05.9 — Cross-Feature Integration

**REVIEW.** Đã đồng bộ Dashboard, chuông, Thống kê, các danh sách và lịch sử giữa hai tab. Đã kiểm tra hủy phản hồi cũ, hết hạn phiên và đổi tài khoản. [Luồng dữ liệu và lệnh double-check](../qa/fe-05.9/REPORT.md)

## 30. FE-05.10 — Testing, Security Review & Acceptance

**REVIEW.** Hoàn thành QA trên SQLite riêng và trình duyệt headless. **BLOCKED** riêng nghiệm thu FE-05.3 với OpenAI thật do thiếu cấu hình. [Ma trận kiểm thử, ảnh và lệnh double-check](../qa/fe-05.10/REPORT.md) · [Mô tả PR đề xuất](../qa/fe-05.10/PR.md)
