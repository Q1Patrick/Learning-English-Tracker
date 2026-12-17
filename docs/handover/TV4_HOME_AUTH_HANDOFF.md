# TV4 → TV2 — Home, Login, Register

Ngày: 14/11/2026. Source đối chiếu: `9a0e341`, branch `feat/UI/UX`.

Trạng thái: đặc tả bàn giao để review trước khi code. Các quyết định sản phẩm ở mục 1 đã được người dùng xác nhận; contract Remember me/Forgot password, thiết kế theo Figma và nghiệm thu UI còn chờ. Không phải bằng chứng frontend đã triển khai.

Nguồn: [mapping.md](../design/mapping.md), [DESIGN.md](../design/DESIGN.md), [API.md](../API.md), `apps/accounts/`, `config/settings/base.py`.

## 1. Các quyết định đã chốt

| ID | Quyết định | Hệ quả |
|---|---|---|
| D-01 | Register A: email, password, password_confirm → Login; hoàn thiện profile riêng | Dùng register hiện tại; không gửi thêm full_name/level/goal rồi giả định đã lưu |
| D-02 | Remember me và Forgot password phải có trong đợt đầu | Cần contract/backend TV1 trước nghiệm thu; không để thao tác chỉ trang trí |
| D-03 | Login thành công đến `/dashboard`, là route được bảo vệ | TV2 phải cung cấp route thật; không chuyển tới trang 404 hoặc dùng public Home thay thế |

Profile là bước riêng có entry từ Dashboard. Việc bắt buộc onboarding trước Dashboard chưa được yêu cầu; không tự suy ra từ A1, tên/mục tiêu trống hoặc default timezone. Backend không có `profile_completed`.

## 2. Flow và API hiện có

### Home

- Route `/`, công khai. Logo → `/`; Features → `/#features`; About đề xuất → `/#about` với section thật.
- Login → `/login`; Sign up/Get started → `/register`.
- Nội dung AI mô tả writing feedback; Daily Study Plan mô tả mục tiêu phút/ngày. Không quảng cáo bộ nhiệm vụ cá nhân tự tạo khi chưa có API.
- Trạng thái khách/đã đăng nhập cần dùng cùng header; link Dashboard chỉ trỏ route đã triển khai.
- Không cần API dữ liệu riêng tư để render nội dung giới thiệu.

### Register

1. Ba trường bắt buộc: email, password, password_confirm.
2. `POST /api/v1/auth/register/`; success **201** `{success,message,data:{id,email,first_name,last_name}}`.
3. Backend tạo User + Profile mặc định trong cùng transaction. Response không cấp token.
4. Thông báo “Tạo tài khoản thành công. Hãy đăng nhập để tiếp tục.”; chuyển `/login`, có thể điền sẵn email. Không chuyển password sang route/storage khác.
5. Đề xuất chuẩn hóa email trim/lowercase nhất quán với backend đăng ký; TV1 xác nhận behavior Login. Không trim password hoặc confirm password.
6. Profile/name/CEFR/goal không thuộc request Register A. Không tự chia họ tên đầy đủ thành first_name/last_name.

### Login và trang đích

1. `POST /api/v1/auth/login/` với `{email,password}`; response **200** là `{access,refresh,user}` trực tiếp theo API hiện tại.
2. `user` chưa có profile; lấy `GET /api/v1/auth/me/` bằng Bearer access token nếu cần profile.
3. `/dashboard` phải là route được bảo vệ: chưa có phiên hợp lệ → `/login`; chỉ trở về đích nội bộ được allowlist, không nhận open redirect từ URL tùy ý.
4. Login200 + GET me lỗi là lỗi tải hồ sơ, không phải sai password. Giữ trạng thái phiên theo contract TV1, cho thử lại GET; không tự lặp lại Login bằng password lưu ngầm.
5. Register/Login công khai không nên bị client tự gắn Bearer cũ/hết hạn. TV1/TV2 xác nhận trong API client.
6. `is_email_verified=false` hiện không chặn Login. Không tự dựng bước email verification khi chưa có workflow API.

### Profile riêng

- Lấy bằng `GET /api/v1/auth/me/` → `{success,data}`.
- Lưu bằng `PATCH /api/v1/auth/me/` → `{success,message,data}`; các trường phải nằm trong `profile`.
- `display_name`: tối đa 100 ký tự, giữ nguyên tên đầy đủ.
- `english_level`: đúng `A1`, `A2`, `B1`, `B2`, `C1`, `C2`.
- `learning_goal`: free text; nếu dùng dropdown, TV4/TV2 phải chốt chuỗi giá trị gửi, không tự coi đây là enum backend. Đề xuất đợt đầu dùng textarea tùy chọn.
- `daily_target_minutes`: 5–480; `timezone`: IANA hợp lệ khi đưa vào form.
- Một PATCH account/profile là nguyên tử. Register và PATCH ở hai request riêng: PATCH lỗi không làm mất tài khoản đã tạo; chỉ retry bước profile.
- Khi response PATCH bị mất, kết quả chưa rõ; GET lại để đối chiếu, không báo “Đã lưu” thiếu bằng chứng.

## 3. Contract mới cần TV1 + TV2 thống nhất trước code

### AUTH-01 — Remember me / session

Đã chốt phải có checkbox, mặc định bỏ chọn. Không có nghĩa lưu mật khẩu.

TV1 cần cung cấp ADR/contract gồm:

- Cơ chế lưu access/refresh; hành vi khi reload, đóng tab và mở lại browser; TTL khi chọn/bỏ chọn.
- Nếu dùng cookie: attributes, origin, CORS/CSRF, refresh/logout và việc FE có còn nhận refresh trong JSON hay không.
- Nếu thêm `remember_me`, phải ghi rõ type/default và validation; hiện field này chưa có contract xử lý backend.
- Refresh một lần có giới hạn cho một thao tác; tránh vòng lặp 401 và nhiều request refresh đồng thời. Sai/hết hạn refresh → yêu cầu Login lại.
- Logout xóa session/cache riêng tư theo contract; hiện chưa có API revoke/blacklist token server.
- JWT hiện tại: access30 phút, refresh7 ngày, chưa bật refresh rotation. Đây là baseline, chưa phải quyết định TTL mới của Remember me.

Acceptance: bật/tắt thực sự thay đổi hành vi giữ phiên đã thỏa thuận; không lưu/log password; expired session và logout được kiểm tra trên browser thật. Chưa nghiệm thu chỉ bằng việc checkbox đổi trạng thái.

### AUTH-02 — Forgot password / Reset password

Đã chốt phải có trong đợt đầu; hiện backend chưa có endpoint reset.

Phạm vi UI hỗ trợ cần bổ sung:

- Login link mở ForgotPasswordDialog với email; loading/error/success có thể dùng chung components.
- Sau request hợp lệ, thông báo chung “Nếu email khớp tài khoản, hướng dẫn đặt lại mật khẩu sẽ được gửi.” Không dùng response để tiết lộ tài khoản tồn tại.
- Link email đến màn hình ResetPassword; route frontend đề xuất `/reset-password`, cần TV1/TV2 xác nhận callback/token contract.
- Màn hình reset có password + password_confirm; xử lý link hợp lệ, sai, hết hạn, đã dùng; thành công → Login. Không auto-login ngầm.
- Không hiển thị thành công hoặc “đã gửi email” khi request chưa thành công; không ghi token reset vào telemetry/log.

TV1 cần chốt request/reset API, payload, status/error envelope, token expiry/one-time, rate limit/resend, email delivery và session behavior sau đổi password. Các URL API reset chưa được tạo hoặc coi là đã chốt trong tài liệu này.

Acceptance: email tới môi trường test được cấu hình; token sử dụng đúng một lần, token sai/hết hạn có thông báo rõ; không tiết lộ email tồn tại; mật khẩu mới Login được. Đây là dependency trước nghiệm thu toàn bộ Login.

## 4. Mobile và layout

Các giá trị dưới đây là đề xuất triển khai để review, chưa đối chiếu pixel với Figma vì chưa truy cập được file/ảnh tham chiếu.

| Viewport nghiệm thu | Home | Login/Register và supporting flows |
|---|---|---|
| 320/375px | Một cột; hero text trước ảnh; CTA rõ; menu thu gọn | Form full width trong padding16px; không fixed width; các nút/field dùng được khi bàn phím mở |
| 768px | Grid tính năng tự xuống dòng; không cắt chữ | Form căn giữa, max-width đề xuất440px; helper/error wrap đầy đủ |
| 1280px | Header đủ link, hero có thể hai cột | Cột form cố định theo max-width; illustration phụ nếu source có |

- Vùng bấm đề xuất ít nhất44px cho controls chính; textarea/input body16px; spacing dùng hệ4/8/12/16/24/32.
- Không tràn ngang ở các viewport trên; không dùng chiều cao form cố định khiến lỗi bị che.
- Header menu đóng bằng ESC; trả focus về nút mở. Drawer/modal có quản lý focus; click outside chỉ đóng khi không làm mất dữ liệu chưa xử lý.
- Ảnh trang trí không mang thông tin độc quyền; alt rỗng nếu thuần trang trí. Logo link có tên truy cập.
- Kiểm tra reflow/zoom200%, thứ tự nội dung và CTA khi bàn phím mobile mở.
- Tokens màu/typography tạm theo DESIGN.md, vẫn PROPOSED; chưa gọi là đã chốt Figma.

## 5. Components dùng chung

| Component | Variants / yêu cầu |
|---|---|
| PublicHeader / PublicFooter | Guest/authenticated, desktop/mobile; cùng logo và route |
| AuthLayout | Title, helper, form, secondary action; có/không illustration |
| TextField | Empty/filled/hover/focus/invalid/disabled; label thật, helper/error riêng |
| PasswordField | TextField + show/hide; accessible name thay đổi đúng; toggle không submit form |
| Button | Primary/secondary/link; default/hover/focus/pressed/loading/disabled |
| CheckboxField | Remember me unchecked/checked/focus/disabled; label bấm được |
| InlineAlert / FormError | Error/success/info; nhận field errors và non_field_errors |
| LoadingIndicator | Không đổi chiều rộng nút; có thông báo trạng thái; tôn trọng reduced motion |
| Dialog | Forgot password; focus trap, ESC, title/description, trả focus đúng |

Component props/state là hợp đồng thiết kế; TV2 chọn tên/lập trình trong stack đã thống nhất. TV4 không sửa file frontend.

## 6. Loading, error, success, focus

| Trạng thái | Behavior |
|---|---|
| Idle/focus | Tab theo thứ tự DOM; focus ring rõ và không bị cắt; không chỉ đổi màu để diễn đạt lỗi |
| Client validation | Required/email/confirm cơ bản; lỗi cạnh field; password policy server là nguồn xác thực cuối |
| Submitting | Một request/ý định submit; button loading/disabled; vẫn đọc được label; form có trạng thái busy |
| Register201 | Clear password; success message; chuyển Login và chỉ mang email nếu cần |
| Login401 | Thông báo chung “Email hoặc mật khẩu không đúng”; không chỉ rõ tài khoản tồn tại |
| Validation400 | Map error.details field/non_field_errors/profile nested; không giả định mọi400 đều validation_error |
| Duplicate email400 | error.code=duplicate_record; lỗi cạnh Email; gợi ý Login/Forgot password khi flow đã có |
| Profile load/save lỗi | Phân biệt với lỗi credentials; giữ dữ liệu form, retry đúng bước |
| Network/5xx | Không báo thành công; giữ input trong form hiện tại; không persist password; có hành động thử lại rõ ràng |
| Submit lỗi | Focus tới field lỗi đầu hoặc error summary khi lỗi chung; aria-describedby liên kết field/helper/error; announce lỗi |
| Refresh/session lỗi | Một luồng refresh theo ADR; khi hết phiên dẫn Login, không gửi lặp vô hạn |

Lỗi DRF: `{success:false,error:{code,message,details},request_id}`; X-Request-ID dùng báo lỗi kỹ thuật. URL sai có thể trả HTML; API client không crash vì mặc định JSON.

## 7. Nghiệm thu từng màn hình

| Case | Điều kiện PASS |
|---|---|
| HOME-01 | Logo, Login/Register CTA, Features/About đều đến đích tồn tại; copy đúng phạm vi backend |
| HOME-02 | 320/375/768/1280px và keyboard sử dụng được; không mất nội dung khi menu mobile đóng/mở |
| REG-01 | Chỉ gửi ba field đã chốt;201 tạo một tài khoản/profile; chuyển Login, không giả định token |
| REG-02 | Duplicate email, mismatch, weak password, thiếu dữ liệu, mất mạng có error/focus đúng; double-submit không tạo lặp |
| LOGIN-01 |200 đọc response flat; me/profile failure phân loại riêng; đến protected /dashboard thật |
| LOGIN-02 | Chưa đăng nhập truy cập/dashboard dẫn Login; không open redirect; không lưu/log password |
| SESSION-01 | Remember me reload/browser reopen/logout/expired refresh đúng ADR TV1; không chỉ kiểm checkbox |
| RESET-01 | Request reset + email + link/token + đổi password + Login được; sai/hết hạn/đã dùng được xử lý |
| SHARED-01 | Components/tokens/states nhất quán; focus, labels, errors, loading/success được thông báo |
| ASSET-01 | Assets thật được export riêng và kiểm tra theo manifest; không dùng ảnh nguyên màn hình làm UI |

TV2 gửi route, hướng dẫn chạy, ảnh desktop/mobile và lỗi kèm request ID. TV4 kiểm API/browser/accessibility và ghi PASS/FAIL theo từng case. Không nghiệm thu Login đầy đủ khi Remember me, reset backend hoặc Dashboard còn là placeholder.

## 8. Bằng chứng và giới hạn

- Đã chạy `tests.test_authentication`, `tests.test_jwt_authentication`, `tests.test_current_user_profile` với config.settings.test: **21/21 PASS** ngày14/11/2026.
- Test bao gồm register/profile atomicity, login/Bearer/me và refresh; không chứng minh Remember me/reset vì chưa có implementation.
- Chưa chạy UI/browser/mobile/keyboard hoặc email reset. Case email Login khác hoa/thường và public auth bị gắn JWT hết hạn cần bổ sung kiểm tra.
- Không sửa mapping.md, accounts backend, settings hoặc frontend. Không commit/push.
- Assets: Figma chưa kết nối, URL tham chiếu không truy cập được qua web; HomePage.png/Login.png/Register.png không có trong workspace. Chưa xuất assets thật.

## 9. Bàn giao tiếp theo

1. TV1/TV2 chốt AUTH-01/AUTH-02, origin/API URL, TTL và reset callback; cập nhật mapping bằng quyết định đã review.
2. TV4/TV2 review mobile/components/states và đối chiếu ảnh/Figma khi truy cập được.
3. Xuất assets gốc theo [manifest](../design/auth-assets/README.md).
4. TV2 triển khai từng màn hình; TV4 nghiệm thu theo mục7. Cập nhật TASKS/PROGRESS sau khi có approval và kết quả thực tế.
