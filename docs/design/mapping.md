# Mapping Figma → Frontend → API

Ngày đối chiếu: 14/11/2026.

Tài liệu phục vụ bàn giao giữa TV2/Frontend, TV4/UI-UX và backend cho ba màn hình HomePage, Login, Register. Contract API được đối chiếu với source local; chưa kiểm chứng runtime trong tác vụ lập tài liệu này. Các route frontend, ánh xạ tên hiển thị và luồng điều hướng bên dưới là đề xuất để nhóm thống nhất, chưa phải chức năng frontend đã triển khai.

Thiết kế tham chiếu: [Figma](https://www.figma.com/design/7Z0gBaqUE3W6tWMFcRgnUP/Untitled?node-id=18-388) và ba ảnh do người dùng cung cấp: `HomePage.png`, `Login.png`, `Register.png`.

## 1. Quy ước

- Endpoint trong các bảng dùng đường dẫn đầy đủ, có tiền tố `/api/v1/` và dấu `/` cuối.
- Route frontend như `/login` khác với endpoint Django `/api/v1/auth/login/`.
- Request có body dùng `Content-Type: application/json`.
- API hồ sơ yêu cầu `Authorization: Bearer <access-token>`.
- Các giá trị `<...>` trong ví dụ là placeholder.
- **Hiện có:** được hỗ trợ trong source backend. **Cần chốt:** quyết định thiết kế hoặc kiến trúc còn mở. **Chưa có API:** cần task backend riêng nếu đưa vào sản phẩm.

## 2. HomePage — trang giới thiệu công khai

| Thành phần Figma | Hành vi frontend đề xuất | API | Ghi chú bàn giao TV4 |
|---|---|---|---|
| Logo / Home | Điều hướng đến `/` | Không cần | Thống nhất logo và tên sản phẩm giữa các trang |
| Features / Explore Features | Cuộn đến `/#features` | Không cần | Gán phần tính năng đúng anchor `features` |
| About | Đến phần giới thiệu hoặc trang About đã thống nhất | Không cần | Ảnh hiện chưa có phần đích rõ ràng; cần chốt nội dung và đường dẫn |
| Login | Điều hướng đến `/login` | Chưa gọi API | Chỉ gọi API khi người dùng gửi form Login |
| Sign up / Get Started | Điều hướng đến `/register` | Chưa gọi API | Thống nhất các CTA cùng dẫn đến luồng đăng ký |
| Các thẻ tính năng / How It Works | Hiển thị nội dung giới thiệu | Không cần API dữ liệu cá nhân | Nội dung cần phản ánh đúng chức năng có thật |

HomePage trong ảnh là landing page, không phải Dashboard sau đăng nhập. Nội dung “Daily Study Plan” cần thống nhất với khả năng hiện tại: đặt mục tiêu phút/ngày; chưa có contract tự tạo các nhiệm vụ học cá nhân. “AI Practice” cần mô tả đúng phạm vi AI writing feedback.

## 3. Register — mapping từng trường

| Trường trên Figma | Field API | Endpoint hiện hỗ trợ | Quy tắc / điểm cần chốt |
|---|---|---|---|
| Email | `email` | `POST /api/v1/auth/register/` | Bắt buộc; email hợp lệ, không trùng; backend chuẩn hóa email khi đăng ký |
| Password | `password` | `POST /api/v1/auth/register/` | Bắt buộc; kiểm tra theo chính sách mật khẩu backend |
| Confirm password | `password_confirm` | `POST /api/v1/auth/register/` | Bắt buộc; phải khớp mật khẩu |
| Full name | Đề xuất dùng `profile.display_name` | `PATCH /api/v1/auth/me/`, sau đăng nhập | Tối đa 100 ký tự; giữ nguyên họ tên; chưa có mapping trực tiếp trong API đăng ký |
| English level | `profile.english_level` | `PATCH /api/v1/auth/me/`, sau đăng nhập | Giá trị gửi: `A1`, `A2`, `B1`, `B2`, `C1`, `C2`; không nhận qua register hiện tại |
| Learning goal | `profile.learning_goal` | `PATCH /api/v1/auth/me/`, sau đăng nhập | Backend lưu văn bản tự do; TV4 cần chốt các lựa chọn dropdown; không nhận qua register hiện tại |

Request đăng ký tối thiểu hiện được hỗ trợ:

```http
POST /api/v1/auth/register/
Content-Type: application/json
```

```json
{
  "email": "learner@example.com",
  "password": "<password>",
  "password_confirm": "<password>"
}
```

`first_name` và `last_name` là hai field tùy chọn được API đăng ký hỗ trợ. `full_name`, `english_level`, `learning_goal` hoặc `profile` gửi thêm vào request register hiện tại không được lưu.

Thành công trả **201**, với các field `success`, `message`, `data`. `data` chứa `id`, `email`, `first_name`, `last_name`. Backend tạo tài khoản và profile mặc định trong cùng giao dịch; response đăng ký **không cấp token**.

Hành vi frontend đề xuất: thông báo tạo tài khoản thành công và chuyển sang `/login`.

### Quyết định cần thống nhất với TV4 và TV1

| Phương án | Giao diện / luồng | Tác động backend |
|---|---|---|
| A — Đề xuất cho MVP | Register nhận email, mật khẩu, xác nhận; sau đăng nhập có bước hoàn thiện tên hiển thị, trình độ, mục tiêu | Dùng API hiện có; TV4 cần điều chỉnh luồng và thiết kế bước hồ sơ |
| B — Giữ form sáu trường | Một lần đăng ký lưu cả tài khoản và dữ liệu profile | Cần mở rộng contract register, validate và lưu toàn bộ trong cùng giao dịch; cần duyệt và kiểm thử riêng |

Nếu dùng nhiều request cho tạo tài khoản và cập nhật hồ sơ, cần thể hiện đây là các bước riêng. Khi lưu profile thất bại, tài khoản vẫn đã tồn tại; cho phép thử lại bước hồ sơ, không gửi lại đăng ký. Không lưu mật khẩu để thử lại ngầm.

## 4. Login — mapping trường và thao tác

| Thành phần Figma | Dữ liệu / hành vi frontend | API và kết quả | Trạng thái |
|---|---|---|---|
| Email | Field `email` | Gửi cùng request đăng nhập | Hiện có |
| Password | Field `password` | Gửi cùng request đăng nhập | Hiện có |
| Nút Login | Gửi `{email, password}` | `POST /api/v1/auth/login/` → **200**, có `access`, `refresh`, `user` | Hiện có |
| Remember me | Giữ phiên qua lần mở trình duyệt theo chính sách đã thống nhất | Chưa có `remember_me` hoặc refresh-cookie contract | Cần chốt chiến lược lưu phiên với TV1 |
| Forgot password | Bắt đầu quy trình đặt lại mật khẩu | Chưa có endpoint | Bổ sung task backend hoặc bỏ khỏi đợt đầu |
| Điều hướng sau Login | Đến trang được bảo vệ đã thống nhất | Frontend xử lý | TV4 cần bổ sung thiết kế trang đích |

Request đăng nhập:

```http
POST /api/v1/auth/login/
Content-Type: application/json
```

```json
{
  "email": "learner@example.com",
  "password": "<password>"
}
```

Response Login **không có wrapper `success/data`**. `user` chứa `id`, `email`, `first_name`, `last_name`, `is_email_verified`; profile cần lấy tiếp qua `GET /api/v1/auth/me/`.

Remember me không có nghĩa là lưu mật khẩu. Phương án token trong bộ nhớ sẽ yêu cầu đăng nhập lại sau khi tải lại trang; phiên bền vững qua lần mở trình duyệt cần quyết định kiến trúc riêng.

## 5. Hồ sơ và phiên đăng nhập

| Thao tác | Endpoint / request | Kết quả hiện tại | Lưu ý frontend |
|---|---|---|---|
| Lấy tài khoản và hồ sơ | `GET /api/v1/auth/me/`, Bearer access token | **200**, có `success`, `data`; trong `data` có `profile` | Dùng để điền thông tin hồ sơ sau đăng nhập |
| Cập nhật hồ sơ | `PATCH /api/v1/auth/me/`, Bearer access token | **200**, có `success`, `message`, `data` | Các field hồ sơ phải lồng trong `profile` |
| Làm mới access token | `POST /api/v1/auth/token/refresh/`, body `{"refresh":"<refresh-token>"}` | **200**, có `access` | Cấu hình hiện tại không bật refresh rotation |
| Xác minh token, nếu cần | `POST /api/v1/auth/token/verify/`, body `{"token":"<token>"}` | **200**, body `{}` khi hợp lệ | Không thay thế xác thực và phân quyền của API dữ liệu |
| Đăng xuất phía frontend | Xóa token, hủy request và xóa cache riêng tư | Chưa có endpoint thu hồi token trên server | Không đồng nghĩa JWT đã cấp bị vô hiệu hóa |

Thời hạn hiện tại: access token **30 phút**, refresh token **7 ngày**.

Ví dụ lưu thông tin được chuyển từ Register sang bước hồ sơ:

```http
PATCH /api/v1/auth/me/
Authorization: Bearer <access-token>
Content-Type: application/json
```

```json
{
  "profile": {
    "display_name": "Nguyễn Văn An",
    "english_level": "B1",
    "learning_goal": "Giao tiếp trong công việc"
  }
}
```

`first_name` và `last_name` có thể cập nhật ở cấp ngoài cùng. `email`, `id`, `is_email_verified` chỉ đọc. Các field profile khác hiện có gồm `daily_target_minutes` (5–480) và `timezone` (múi giờ IANA hợp lệ).

## 6. Mapping trạng thái và lỗi cho TV4

| Tình huống | Phản hồi / trạng thái | Frontend cần thể hiện |
|---|---|---|
| Đang gửi form | Request chưa hoàn tất | Loading và ngăn gửi lặp |
| Đăng ký thành công | **201** | Thông báo thành công; chuyển Login theo luồng đề xuất |
| Email đã tồn tại | **400**, `duplicate_record`, `error.details.email` | Lỗi cạnh Email |
| Xác nhận mật khẩu không khớp | **400**, `error.details.password_confirm` | Lỗi cạnh Confirm password |
| Mật khẩu không đạt chính sách | **400**, có thể dùng `non_field_errors` và mã lỗi riêng | Hiển thị lỗi tại form hoặc trường phù hợp |
| Thiếu hoặc sai dữ liệu đầu vào | **400**, lỗi trong `error.details` | Hiển thị cạnh field; hỗ trợ cả lỗi chung và lỗi lồng |
| Sai thông tin đăng nhập | **401** | Thông báo đăng nhập không thành công |
| Token thiếu / hết hạn khi gọi API hồ sơ | **401** | Xử lý refresh có giới hạn hoặc yêu cầu đăng nhập lại |
| Profile không hợp lệ | **400**, có thể lồng như `error.details.profile.english_level` | Lỗi cạnh field tương ứng |
| Mất mạng / lỗi server | Không có response hoặc **5xx** | Thông báo và hành động thử lại; không báo lưu thành công |

Lỗi DRF được trả theo cấu trúc:

```json
{
  "success": false,
  "error": {
    "code": "duplicate_record",
    "message": "Check the submitted fields.",
    "details": {
      "email": ["An account with this email already exists."]
    }
  },
  "request_id": "<UUID>"
}
```

Không giả định mọi lỗi **400** đều có code `validation_error`, hoặc `details` luôn là các field phẳng. Response có header `X-Request-ID`; frontend có thể dùng mã này khi báo lỗi hỗ trợ. Lỗi ngoài DRF, chẳng hạn URL không tồn tại, có thể trả HTML nên HTTP client cần xử lý an toàn.

## 7. Checklist chốt bàn giao

- [ ] TV2 + TV4 + TV1 chọn phương án Register A hoặc B.
- [ ] TV4 chốt danh sách Learning goal và nhãn English level; TV2 xác nhận giá trị gửi API.
- [ ] TV1 + TV2 chốt chiến lược phiên; TV4 xác nhận hành vi Remember me.
- [ ] Nhóm xác nhận Forgot password nằm trong đợt đầu hay giai đoạn sau.
- [ ] TV4 chốt trang đích sau Login, đích About và thiết kế màn hình còn thiếu.
- [ ] TV4 bổ sung mobile, loading, lỗi, thành công, focus và disabled states.
- [ ] TV2 xác nhận label, lỗi cạnh field, bàn phím và chống gửi lặp.
- [ ] Sau triển khai, kiểm thử bằng API thật và ghi kết quả; chưa đánh dấu chức năng hoàn thành chỉ từ ảnh thiết kế.

## 8. Nguồn đối chiếu

- [API v1](../API.md)
- [Accounts URL routes](../../apps/accounts/urls.py)
- [Accounts serializers](../../apps/accounts/serializers.py)
- [Accounts views và response](../../apps/accounts/views.py)
- [User và UserProfile models](../../apps/accounts/models.py)
- [Cấu hình JWT](../../config/settings/base.py)
- [Cấu trúc lỗi DRF](../../common/exceptions.py)
- [Design specifications và checklist TV4 → TV2](DESIGN.md)

Phạm vi tác vụ tạo tài liệu: chỉ thêm `mapping.md`; không thay đổi API, frontend, database hoặc các file kế hoạch khác. Không commit hoặc push trong tác vụ này.
