# FE-03.9 — Authentication Testing & Code Review

Cập nhật 03/12/2026. Xem [biên bản nghiệm thu và kiểm thử hồi quy](ACCEPTANCE.md) cho trạng thái sau khi xử lý các phát hiện bên dưới. Báo cáo này lưu kết quả của vòng QA ngày 23/11.

Kiểm tra ngày 23/11/2026 trên nhánh `feat/UI/UX`, HEAD `8866110`, với thay đổi FE-03.6–FE-03.8 trong working tree. Báo cáo áp dụng cho working tree đã kiểm tra. [Dấu vân tay SHA-256 của source thay đổi](source-manifest.txt).

**Luồng xác thực chính chạy tốt trên Chrome QA.** FE-03.9 hoàn tất kiểm thử và review, còn hai phát hiện cần xử lý trước khi chốt phạm vi hỗ trợ trình duyệt và nghiệm thu phát hành. Có thể bắt đầu FE-04 với thiết kế và tích hợp đọc trên môi trường phát triển. Luồng ghi cần helper CSRF dùng chung trước khi triển khai đồng loạt.

## 1. Authentication Test Report

| Bộ kiểm tra | Kết quả | Phạm vi |
|---|---|---|
| Chrome và Django thật | **32/32 PASS** | 23 kiểm tra Form, Protected Routes và Profile. 9 kiểm tra session, timeout GET, hết phiên và Logout. Hai bộ dùng database QA riêng. |
| Django toàn bộ | **248/248 PASS**, coverage **96%** | `scripts/verify.py` bao gồm Git hygiene, dependencies, Ruff, Django checks, migration thử trên SQLite tạm và kiểm tra cấu hình production bằng dữ liệu tổng hợp. |
| Django auth/profile/JWT | **45/45 PASS** | Chạy lại nhóm tập trung. Đây là tập con của 248 test, không cộng vào tổng. |
| API client qua Vite | **12/12 PASS** | 9 kiểm tra HTTP thật và 3 kiểm tra client về hủy request, giới hạn đường dẫn và cấu hình địa chỉ. |
| Dùng cookie session với API FE-04 | **14/14 PASS** | Django APIClient trong cùng tiến trình, SQLite trong RAM, bật kiểm tra CSRF. Kiểm tra đọc, tạo dữ liệu QA, ownership và Logout. |
| Điều tra hai trường hợp bất thường | **2 phát hiện được xác nhận** | Hai lần chạy mục đích phát hiện lỗi, tách khỏi 32 kiểm tra chức năng. |

[Chrome Form/Profile](browser-auth.json) · [Chrome session](browser-session.json) · [Hai phát hiện](browser-findings.json) · [Django](backend-verification.txt) · [Smoke test FE-04](fe04-session-smoke.json).

Chrome headless qua DevTools chạy với Django thật trên loopback; tài khoản và dữ liệu học chỉ được tạo trong môi trường QA. Kiểm tra mobile là viewport 320 px, không phải máy thật. Cấu hình `Secure`/HTTPS được kiểm bằng Django, chưa có kiểm tra TLS của môi trường deploy. Các listener riêng dùng cho kiểm thử đã dừng.

## 2. Test Case Checklist

[Checklist PASS, FAIL và NOT RUN](TEST-CHECKLIST.md) đối chiếu hành vi mong đợi với bằng chứng, dùng được khi bạn kiểm lại. `FAIL` chỉ hai hành vi đã quan sát trong tình huống có kiểm soát. Các dòng `NOT RUN` giữ nguyên để phân biệt với kết quả đã có.

## 3. Build & Lint Evidence

| Lệnh đã chạy | Kết quả |
|---|---|
| `npm.cmd --prefix frontend run lint` | Exit `0`, dùng Oxlint theo `frontend/package.json`. ESLint không được cấu hình trong pipeline frontend hiện tại. |
| `npm.cmd --prefix frontend run build` | Exit `0`. `tsc -b` và Vite 8.3.8 build xong 2.223 modules, tạo `frontend/dist`. |
| `npm.cmd --prefix frontend run check:api` | Exit `0`, 12/12. Dùng `API_VERIFY_BASE_URL` trỏ qua Vite QA `127.0.0.1:5189`. |
| `git diff --check` | Exit `0`. Git có thông báo chuẩn hóa LF/CRLF trên Windows. |

[Đầu ra lệnh frontend](frontend-quality.txt) · [Đầu ra chọn lọc của Django verify](backend-verification.txt).

## 4. Security Review

| Điểm kiểm soát | Nhận xét và bằng chứng |
|---|---|
| Lưu phiên web | Browser dùng cookie ID của Django database session. Cookie `HttpOnly`, host-only, `SameSite=Lax`; cấu hình production bật `Secure`. Chrome xác nhận hai kiểu Remember me và Web Storage rỗng trong luồng QA. `AuthContext` cung cấp user/trạng thái/thao tác. CSRF ở tầng quản lý phiên trong bộ nhớ. [Settings](../../../config/settings/base.py#L98) · [Production](../../../config/settings/production.py#L16) · [Chrome](browser-auth.json) |
| JWT legacy | Backend vẫn kiểm tra login, access, refresh và phân quyền Bearer. Web QA không gọi refresh. Logout web kết thúc phiên cookie hiện tại và đồng bộ các tab dùng phiên đó. Các JWT đã cấp và phiên độc lập khác có vòng đời riêng. [Các test JWT](../../../tests/test_jwt_authentication.py) · [Kết quả chạy](backend-verification.txt) |
| CSRF và thời hạn | Login/Logout kiểm CSRF; các API ghi dùng phiên cũng cần CSRF. Django đổi session khi Login và hủy khi Logout. Kiểm tra phiên không kéo dài idle. Backend xác nhận thời hạn idle/absolute và trạng thái user. [Session auth](../../../apps/accounts/session_auth.py#L27) · [Session views](../../../apps/accounts/session_views.py#L65) · [Test CSRF/expiry](../../../tests/test_session_authentication.py) |
| Quyền truy cập và dữ liệu riêng | Guard điều khiển giao diện. Django kiểm quyền riêng, dùng `request.user` cho `/auth/me/` và giới hạn Vocabulary, Goals, Study Sessions, Dashboard theo chủ sở hữu. Smoke test ghi nhận GET thiếu phiên trả `401`, ghi thiếu CSRF trả `403` và truy cập detail của tài khoản QA khác trả `404`. [Current User](../../../apps/accounts/views.py#L41) · [Smoke test](fe04-session-smoke.json) |
| Lỗi và log | Login sai trả thông báo chung. Client giữ status/mã hỗ trợ đã kiểm tra để debug. Báo cáo QA ghi tên case, kết quả và thời gian cần thiết. [API client](../../../frontend/src/shared/api/client.ts) · [Django error handler](../../../common/exceptions.py#L28) |

Trước production, TV1 cần xác nhận chính sách cache cho `/auth/me/` và API học tập, cùng giới hạn tần suất ở điểm đăng nhập/đăng ký. Source hiện có `no-store` cho session endpoints, chưa có chính sách tương đương rõ ràng ở các API dữ liệu riêng. Source auth chưa cấu hình throttle cho Login/Register. Chính sách reverse proxy còn chờ kiểm tra trên môi trường deploy. QA hai tài khoản hiển thị đúng hồ sơ trong các case đã chạy.

## 5. Code Review Report

| Mức | Phát hiện | Tác động và đề xuất |
|---|---|---|
| **P2 · Xác nhận bằng mô phỏng** | `AbortSignal.any()` được gọi trực tiếp khi tải session/Profile. Với API này tạm vắng trong Chrome QA, Profile báo không kiểm tra được phiên dù Django còn xác thực, và app chưa gửi được GET kiểm tra phiên. | Vite mặc định tạo bundle cho Chrome 111/Safari 16.4, trong khi API này xuất hiện ở Chrome 116/Safari 17.4. Dùng chung helper thời hạn dựa trên `AbortController`, hoặc chốt và công bố mức hỗ trợ trình duyệt cao hơn. Chạy lại kiểm tra phiên/Profile sau khi xử lý. |
| **P2 · Xác nhận bằng phản hồi bị giữ** | POST Logout đã được Django xử lý, nhưng khi phản hồi bị giữ 9,5 giây, UI vẫn hiện **Đang đăng xuất…** và chưa có nút phục hồi. Thả phản hồi thì thoát đúng. | Tách thời gian chờ GET khỏi cách xử lý POST chưa rõ kết quả. Thiết kế trạng thái phục hồi/đối chiếu với server. Giữ nguyên quy tắc mỗi lần bấm chỉ gửi một POST. |
| **P2 · Review cấu hình trước release** | Chưa có policy cache rõ ràng cho dữ liệu riêng và chưa xác nhận throttle ở runtime deploy. | Chốt với backend và người vận hành trước khi bật cache dùng chung hoặc công khai hệ thống. |
| **P3 · Bảo trì** | Frontend hiện có lint/build và smoke API chạy theo lệnh. Workflow CI trong repo chủ yếu chạy kiểm tra Python. Một số mục README lịch sử mô tả web dùng JWT hoặc chưa có Profile. | Thêm bước frontend CI cho lint/build và vài luồng browser trọng yếu. Đánh dấu hoặc chỉnh các đoạn README lịch sử trong lượt tài liệu riêng. |

Mục tiêu Vite được xác minh từ package 8.3.8 đã cài. Kiểm thử đã mô phỏng API bị thiếu trên Chrome, còn các phiên bản trình duyệt cũ cần chạy riêng. [Session GET](../../../frontend/src/features/auth/session-api.ts#L56) · [Profile GET](../../../frontend/src/features/profile/api.ts#L34) · [Xử lý POST](../../../frontend/src/features/auth/session.ts#L165) · [CI](../../../.github/workflows/django.yml) · [Chrome 116](https://developer.chrome.com/blog/chrome-116-beta) · [Safari 17.4](https://webkit.org/blog/15063/webkit-features-in-safari-17-4/) · [Minh chứng chẩn đoán](browser-findings.json).

API adapter kiểm từng cấu trúc response, guard dùng state chung, và Profile xóa state theo ID tài khoản rồi hủy tải cũ khi rời trang. Cách chia này giúp tìm lỗi theo từng tầng. Hai chỗ quản lý timeout hiện có logic gần giống nhau và có thể gom khi sửa tương thích.

## 6. Git Diff Review

Trước FE-03.9 có **10 file tracked sửa** và **5 file source mới** chưa tracked. `git diff` mặc định chỉ liệt kê phần tracked. Không có thay đổi backend source/settings, dependencies hay lockfile trên working tree so với HEAD tại lần kiểm tra. Các thay đổi Auth phía backend của FE-03.5 đã nằm trong `8866110` trên nhánh local.

| File có trước FE-03.9 | Trạng thái | Lý do |
|---|---|---|
| `frontend/src/app/AppRouter.tsx` | M | Gắn guard cho các trang học và giữ alias Daily Goals. |
| `frontend/src/features/auth/LoginPage.tsx` | M | Quay lại URL nội bộ sau Login. |
| `frontend/src/features/auth/SessionStatus.tsx` | M | Hiển thị phiên và thao tác Logout do guard giữ. |
| `frontend/src/features/auth/session-api.ts` | M | Giới hạn thời gian GET kiểm tra phiên. |
| `frontend/src/features/auth/session-status.css` | M | CSS trạng thái chờ và lỗi ngoài layout riêng. |
| `frontend/src/features/auth/ProtectedRoute.tsx` | ?? | Guard dùng AuthState và xử lý Logout. |
| `frontend/src/features/auth/protected-routes.ts` | ?? | Danh sách route riêng và kiểm tra đích quay về. |
| `frontend/src/features/profile/ProfileSettingsPage.tsx` | M | Hiển thị dữ liệu, trạng thái tải/lỗi và tải lại hồ sơ. |
| `frontend/src/features/profile/api.ts` | ?? | Adapter GET `/auth/me/`, kiểm tra response và ID. |
| `frontend/src/features/profile/types.ts` | ?? | Kiểu dữ liệu Profile cho UI. |
| `frontend/src/features/profile/profile.css` | ?? | Bố cục hồ sơ theo viewport. |
| `frontend/scripts/run-auth-qa.py` | M | Cho phép test idle ngắn trong instance QA riêng. |
| `frontend/README.md` | M | Hướng dẫn FE-03.6–FE-03.8. |
| `docs/API.md` | M | Hợp đồng phiên Django phiên bản local. |
| `docs/MAINTENANCE.md` | M | Ghi chú môi trường bảo trì đã có trước audit. |

`M` là tracked sửa, `??` là chưa tracked. `ARCHITECTURE.md`, `DESIGN.md`, `PRD.md`, `RULES.md`, `mapping.md`, các ghi chú bàn giao và các thư mục QA cũ là tài liệu local đã có. FE-03.9 chỉ thêm báo cáo/minh chứng trong thư mục này và cập nhật trạng thái trong `TASKS.md`, `PROGRESS.md`. Git index rỗng tại lần kiểm tra cuối; HEAD giữ `8866110`.

## 7. FE-03 Completion Report

| Hạng mục | Trạng thái |
|---|---|
| Register thật, Login thật, Remember me, F5, Protected Routes | PASS với Django thật trên trình duyệt QA. |
| Logout, đồng bộ hai tab, hết phiên, phục hồi khi lỗi mạng | Luồng chuẩn PASS. Trạng thái chờ lâu khi POST chưa có phản hồi còn mở. |
| JWT login/refresh tương thích | PASS ở backend. Session web và JWT legacy được kiểm riêng. |
| Xem Profile thật và cách ly tài khoản | PASS. Phạm vi FE-03.8 là xem; chỉnh hồ sơ trong UI và Forgot password còn ngoài phạm vi đã duyệt. |
| Tương thích và nghiệm thu phát hành | Chờ chốt trình duyệt hỗ trợ, xử lý hai phát hiện và double-check của người dùng. |

FE-03.9 hoàn tất báo cáo kiểm thử. Luồng MVP đã được xác nhận trong môi trường QA. FE-03 vẫn ở trạng thái **REVIEW** cho nghiệm thu chung vì còn phát hiện mở và chưa có xác nhận deploy/trình duyệt mục tiêu.

## 8. FE-04 Readiness Assessment

**Có thể bắt đầu FE-04 phần đọc.** Bốn endpoint phía Django đã xác nhận cookie session `200`, chặn truy cập ẩn danh và mất quyền sau Logout. Smoke test ba endpoint ghi còn xác nhận CSRF và tách dữ liệu hai tài khoản. Đây là kiểm tra backend contract, chưa phải công bố frontend FE-04 hoạt động.

| Màn hình | Contract để triển khai |
|---|---|
| Vocabulary | `GET /api/v1/vocabulary/` trả `count`, `next`, `previous`, `results`. Detail và response lưu trả object trực tiếp; xóa `204`. Chuỗi từ được trim, trùng từ kiểm theo tài khoản. |
| Daily Goals | `GET /api/v1/goals/`, phân trang như Vocabulary. Ngày mục tiêu duy nhất theo mỗi tài khoản, thời lượng 5–480 phút. Khi lưu thay đổi cần tải lại Goals và Dashboard liên quan. |
| Study Sessions | `GET /api/v1/study-sessions/`, phân trang. `duration_minutes` 1–720, điểm có thể trống hoặc 0–100. Lọc theo ngày dựa trên múi giờ hồ sơ. |
| Dashboard | `GET /api/v1/statistic/dashboard/` trả `success/data`. Dùng số phút, mục tiêu, tiến độ, tổng phút tuần, phân nhóm hoạt động và quiz theo contract. Streak, feed hoạt động và biểu đồ phút từng ngày cần hợp đồng riêng nếu Figma yêu cầu. |

Nên lập kiểu response theo từng endpoint, tích hợp danh sách Vocabulary và trang Dashboard đọc thật, rồi thêm helper ghi dùng phiên. `apiClient` đã nhận `csrfToken`, nhưng tầng quản lý phiên chưa cung cấp thao tác ghi cho feature. Đặt thao tác ghi ở tầng này để giữ CSRF trong bộ nhớ, phân biệt `401` hết phiên và `403` bị từ chối, và xử lý kết quả chưa rõ trước khi người dùng quyết định thử lại. Client chỉ nhận đường dẫn API nội bộ. Dựng lại query `page`/`page_size` từ trạng thái phân trang. [Contract API](../../API.md) · [Smoke test FE-04](fe04-session-smoke.json).

## 9. Double-check trong PowerShell

Chạy khối kiểm tra này tại thư mục gốc dự án.

```powershell
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
.\.venv\Scripts\python.exe scripts/verify.py
git diff --check
```

Để kiểm trên browser, mở hai terminal riêng tại thư mục gốc. Terminal 1 khởi động Django với database QA riêng và idle 30 giây khi bỏ chọn Remember me.

```powershell
.\.venv\Scripts\python.exe frontend/scripts/run-auth-qa.py --instance fe039-manual --init --port 8119 --frontend-origin http://127.0.0.1:5189 --session-idle-seconds 30
```

Terminal 2 khởi động Vite.

```powershell
$env:DEV_API_TARGET = 'http://127.0.0.1:8119'
npm.cmd --prefix frontend run dev -- --host 127.0.0.1 --port 5189 --strictPort
```

1. Mở `http://127.0.0.1:5189/register` bằng cửa sổ ẩn danh, tạo tài khoản QA. Mở `/profile` khi chưa đăng nhập và xác nhận bị chuyển Login. Nhập sai mật khẩu trước, rồi nhập đúng, chọn Remember me và xác nhận quay về Profile.
2. Trong DevTools → Network, lọc `auth/me`, nhấn F5 và đối chiếu `data.email` của `GET` 200 với email **trong thẻ hồ sơ**. Thử lại với tài khoản QA thứ hai.
3. Đăng xuất rồi đăng nhập với Remember me bỏ chọn. Để nguyên Profile khoảng 30 giây, không F5. Đạt khi app tự về Login. Sau đó đăng nhập với Remember me, mở hai tab và Logout ở một tab. Đạt khi cả hai về Login.
4. Để kiểm lỗi tải hồ sơ, chặn riêng URL `auth/me` trong DevTools. F5 phải báo lỗi tải tại Profile. Bỏ chặn và bấm **Thử lại** để nhận GET `200` mới. Thu viewport 320 px, kiểm tra nhãn, Tab/Enter và nút hiện mật khẩu trên Login/Register.

Khi debug bootstrap, đọc `data.authenticated` vì `200` có thể đại diện cả phiên hợp lệ và anonymous. `401` từ API riêng biểu thị chưa có xác thực hợp lệ. `403` có thể là CSRF hoặc quyền bị từ chối. Lỗi kết nối chỉ cho biết trình duyệt chưa nhận được kết quả, nhất là khi POST có thể đã được server xử lý.
