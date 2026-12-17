# API v1

API dữ liệu chấp nhận Bearer JWT hiện có hoặc cookie session web do Django cấp. Bearer được kiểm tra trước; Bearer sai không chuyển sang cookie để xác thực thay. Health check và đăng ký/đăng nhập công khai. Endpoint kết thúc bằng `/`.

## Response

JWT giữ `access`, `refresh`, `user`. Hồ sơ, dashboard, tạo AI và chi tiết quiz dùng `{ "success": true, "data": ... }`. CRUD phiên học/mục tiêu/từ vựng và chi tiết AI giữ object serializer trực tiếp. DELETE thành công trả 204.

Danh sách đã đổi từ mảng sang phân trang DRF; client cần đọc `results`:

```json
{"count": 42, "next": "...page=2", "previous": null, "results": []}
```

Mặc định 20 bản ghi; `?page=2&page_size=50`, tối đa 100. Response có `X-Request-ID`. UUID đầu vào hợp lệ được giữ; giá trị khác được thay bằng UUID mới. Lỗi API dùng:

```json
{
  "success": false,
  "error": {"code": "duplicate_record", "message": "Check the submitted fields.", "details": {"word": ["You already have this word in your vocabulary."]}},
  "request_id": "d9428888-122b-11e1-b85c-61cd3cbb3210"
}
```

Client xử lý theo HTTP status và `error.code`; `error.details` chứa lỗi trường. Header xác thực và Retry-After của DRF được giữ. Lỗi ngoài DRF, ví dụ URL không tồn tại hoặc admin, có thể giữ HTML của Django nhưng vẫn có request ID.

## Tài khoản và học tập

| Method | Endpoint | Nội dung |
|---|---|---|
| GET | `/api/v1/health/` | Health check |
| POST | `/api/v1/auth/register/` | `email`, `password`, `password_confirm`; tên tùy chọn |
| POST | `/api/v1/auth/login/` | `email`, `password` → token |
| POST | `/api/v1/auth/token/refresh/` | `refresh` → access mới |
| POST | `/api/v1/auth/token/verify/` | `token` |
| GET/PATCH/PUT | `/api/v1/auth/me/` | Tài khoản và profile |
| GET/POST | `/api/v1/study-sessions/` | Phiên học cá nhân |
| GET/PATCH/PUT/DELETE | `/api/v1/study-sessions/{id}/` | Chi tiết phiên học |
| GET/POST | `/api/v1/goals/` | Mục tiêu ngày |
| GET/PATCH/PUT/DELETE | `/api/v1/goals/{id}/` | Chi tiết mục tiêu |
| GET/POST | `/api/v1/vocabulary/` | Từ vựng cá nhân |
| GET/PATCH/PUT/DELETE | `/api/v1/vocabulary/{id}/` | Chi tiết từ vựng |
| GET | `/api/v1/statistic/dashboard/` | Tiến độ hôm nay, tổng tuần, điểm và biểu đồ Quiz |
| GET | `/api/v1/statistic/vocabulary/` | Số từ theo mức ghi nhớ và số lượt ôn theo đánh giá |

Profile: `display_name`, `english_level` (A1–C2), `daily_target_minutes` (5–480), `learning_goal`, `timezone` (IANA). Email và trạng thái xác minh chỉ đọc. Phiên học: `activity_type`, `duration_minutes` (1–720), `score` (0–100, tùy chọn), `notes`, `studied_at`. Mục tiêu: `target_date`, `target_minutes`, `notes`.

Bộ lọc chỉ áp dụng trong dữ liệu của chính người dùng:

- Phiên học: `activity_type`, `date_from`, `date_to`, `search` trong ghi chú. Khoảng ngày bao gồm cả hai đầu theo múi giờ hồ sơ, kể cả ngày chuyển DST.
- Mục tiêu: `date_from`, `date_to`, `search` trong ghi chú.
- Từ vựng: `mastery_level`, `part_of_speech`, `search` trong từ/nghĩa/bản dịch/ví dụ/ghi chú.

Ví dụ: `/api/v1/study-sessions/?date_from=2026-11-01&date_to=2026-11-09&activity_type=reading`.

Danh sách buổi học trả thêm `timezone` là múi giờ Django dùng để lọc theo ngày. Khi tạo hoặc sửa, client có thể gửi `studied_at_local` theo định dạng `YYYY-MM-DDTHH:mm` để Django hiểu theo múi giờ đó và lưu UTC. Gửi một trong hai trường `studied_at_local` hoặc `studied_at`. Trường `studied_at` vẫn nhận timestamp ISO có offset và vẫn là trường thời điểm trong response. Nếu giờ địa phương không tồn tại hoặc bị lặp do chuyển giờ theo mùa, API trả `400` tại `studied_at_local`.

`GET /api/v1/statistic/dashboard/` trả `{ "success": true, "data": { ... } }`. `date` và `timezone` xác định ngày hồ sơ. `target_minutes`, `target_source`, `studied_minutes`, `remaining_minutes`, `progress_percent` và `sessions_count` mô tả tiến độ hôm nay. `week_minutes` tính từ thứ Hai đến hết ngày hiện tại. `activity_breakdown` gom theo `activity_type` và trả `minutes` cùng `sessions`. [Bảng đối chiếu chỉ số FE-04](qa/fe-04.6/REPORT.md)

## Thống kê từ vựng

`GET /api/v1/statistic/vocabulary/` lấy số liệu của tài khoản hiện tại. Không cần gửi mã tài khoản. Ví dụ phản hồi đã ẩn danh từ dữ liệu QA FE-05.8

```json
{
  "success": true,
  "data": {
    "user_id": "42",
    "total_words": 12,
    "mastery": {"new": 3, "learning": 3, "familiar": 3, "mastered": 3},
    "total_reviews": 6,
    "ratings": {"again": 1, "hard": 1, "good": 3, "easy": 1}
  }
}
```

- `total_words` đếm các từ còn trong sổ. `mastery` lấy mức ghi nhớ hiện tại. Nếu dữ liệu cũ có mức ngoài bốn giá trị chuẩn, API trả thêm số lượng trong `mastery.unclassified`.
- `total_reviews` đếm các lượt ôn còn trong lịch sử. Ôn cùng từ nhiều lần tăng số lượt và giữ nguyên số từ. Gửi lại cùng lượt đã lưu không làm tăng số đếm. Xóa từ sẽ xóa lịch sử của từ đó theo quy tắc FE-05.4.
- Hai truy vấn tổng hợp riêng tính các nhóm này. Tài khoản trống nhận số 0 ở từng nhóm chuẩn. Thiếu xác thực trả `401`. Dashboard và thống kê từ vựng trả `Cache-Control: private, no-store`.
- Dùng [Review Summary và History](#vocabulary-review) để xem lịch ôn theo ngày hồ sơ và các lượt ôn cụ thể. Web đọc năm lượt mỗi trang. [Đối chiếu FE-05.8](qa/fe-05.8/REPORT.md)

## Web session — FE-03.5

React dùng session phía server, không nhận access/refresh JWT. Các endpoint JWT hiện có được giữ nguyên; web không dùng chúng làm đường dự phòng.

| Method | Endpoint | Body / kết quả |
|---|---|---|
| GET | `/api/v1/auth/session/` | Bootstrap/kiểm tra phiên,200 cả authenticated/anonymous; cấp masked CSRF |
| POST | `/api/v1/auth/session/login/` | `email`, `password`, `remember_me` boolean tùy chọn mặc định false; success200 |
| POST | `/api/v1/auth/session/logout/` | Object rỗng; hủy session web hiện tại phía server;200 anonymous |
| POST | `/api/v1/auth/session/activity/` | `{ "user_id": "<id của phiên>" }` qua CSRF. Ghi nhận hoạt động cho phiên hợp lệ của đúng tài khoản và trả deadline cập nhật. |

Response là `{success:true,data}`:

| Field trong data | Kiểu / ý nghĩa |
|---|---|
| `authenticated` | boolean, backend đã kiểm tra session/user |
| `user` | null hoặc `{id:string,email,first_name,last_name,is_email_verified}`; chưa có Profile |
| `csrf_token` | Masked CSRF64 ký tự cho header X-CSRFToken; không phải session ID/JWT |
| `expires_at` | Unix seconds của deadline nhỏ hơn giữa idle/absolute; null nếu anonymous |
| `expires_in` | Giây còn lại do server tính, để FE hẹn kiểm tra lại |
| `absolute_expires_at` | Unix seconds của giới hạn tuyệt đối cố định; null nếu anonymous |

Login/Logout yêu cầu X-CSRFToken đúng, kể cả trước đăng nhập. FE lấy từ bootstrap, giữ riêng trong RAM, cập nhật sau Login/Logout. CSRF cookie cũng HttpOnly. Thiếu/sai CSRF hoặc Origin không tin cậy →403 code csrf_failed; không đổi session. Credential sai/inactive →401 chung; validation/field lạ →400. remember_me phải là boolean JSON thật. Password không trim và không áp lại policy đăng ký.

Cookie `let_sessionid`: HttpOnly, host-only, SameSite=Lax, path /. Production Secure/HTTPS; local QA HTTP loopback Secure=false. Dùng Django DB session, không dùng signed-cookie backend. Chỉ session có marker app được chấp nhận; cookie admin không có marker không tự thành app session và không bị bootstrap/logout app xóa.

| Chính sách | Cookie | Giới hạn server |
|---|---|---|
| Remember me bỏ chọn | Theo phiên trình duyệt, không Max-Age | Absolute8 giờ, idle30 phút |
| Remember me được chọn | Persistent tới absolute deadline | Absolute7 ngày, idle24 giờ |

Web gửi thêm `X-App-User-Id` khi đọc hồ sơ, đọc hoặc ghi dữ liệu học tập bằng phiên cùng origin. Header tùy chọn này chứa ID dạng thập phân khi giao diện tải dữ liệu. Django xác định tài khoản từ phiên, kiểm CSRF khi ghi rồi đối chiếu ID. Nếu cookie đã đổi tài khoản, Django trả `401` cho yêu cầu có header lệch và CSRF hợp lệ. Header không cấp quyền chọn chủ sở hữu. Thiếu hoặc sai CSRF khi ghi vẫn trả `403`. Các client cũ không có header và xác thực Bearer giữ hành vi trước đây.

Bootstrap, focus và GET có header trên không kéo dài thời gian chờ của phiên. Các phản hồi hồ sơ, dữ liệu học cá nhân và lịch sử có `Cache-Control: private, no-store`. Trong trang đã đăng nhập, web giới hạn tần suất gửi `POST /api/v1/auth/session/activity/` khi người dùng nhấp, gõ phím hoặc nhập liệu trong tab đang hiển thị. Body chỉ chứa `user_id`. Nếu phiên hết hạn hoặc ID trong body khác ID phiên, endpoint này trả `authenticated: false`. Server vẫn kiểm tra trạng thái tài khoản, mật khẩu và giới hạn tuyệt đối. Đóng trình duyệt không bảo đảm hủy cookie khi trình duyệt có tính năng khôi phục phiên.

Logout hủy session web hiện tại; cookie cũ bị từ chối. Không thu hồi các phiên độc lập ở thiết bị khác hoặc JWT legacy đã cấp. API dữ liệu tiếp tục kiểm tra ownership; route guard React ở FE-03.6 chỉ điều khiển UI.

Frontend chờ POST Logout tối đa 8 giây. Quá hạn hoặc mất phản hồi, frontend gửi GET bootstrap để xác nhận phiên trước khi điều hướng. Nếu Django vẫn ghi nhận phiên, người dùng có thể chủ động đăng xuất lại. Nếu GET cũng thất bại, giao diện cho phép kiểm tra phiên lại. Mỗi lần bấm gửi tối đa một POST Logout.

Response session dùng Cache-Control no-store. Web gọi /api/v1/ cùng origin; client dùng session:true, cookie same-origin và X-CSRFToken cho request ghi. Không gửi chung Bearer; không ghi bí mật vào URL/WebStorage/log/BroadcastChannel. Tab chỉ gửi session-changed rồi đối chiếu server; Web Locks đồng bộ Login/Logout cùng origin khi có hỗ trợ.

## Quiz statistics trong dashboard

`GET /api/v1/statistic/dashboard/` bổ sung `data.quiz_statistics`, giữ nguyên các trường thống kê học tập hiện có. Mọi phép tính chỉ dùng lịch sử của người đăng nhập và tính **mọi lượt làm bài**, kể cả làm lại cùng một đề.

| Field | Quy tắc |
|---|---|
| `total_completed` | Tổng lượt làm đã lưu, toàn thời gian |
| `average_score` | Trung bình điểm từng lượt, không trọng số theo số câu; làm tròn half-up một chữ số thập phân; `null` nếu chưa có lượt |
| `best_score` | Điểm cao nhất toàn thời gian, `null` nếu chưa có lượt |
| `recent_score` | Điểm lượt mới nhất theo `completed_at`, sau đó ID để thứ tự ổn định; `null` nếu chưa có lượt |
| `total_correct_answers` | Tổng số câu đúng của mọi lượt, toàn thời gian |
| `progress_over_time` | Đúng 30 ngày lịch, từ 29 ngày trước đến hôm nay theo `data.timezone` |

Mỗi ngày có `date` (ISO), `total_completed` và `average_score`. Ngày không làm bài có count `0`, average `null`; một bài thực sự được 0 điểm có average `0.0`. Chỉ biểu đồ bị giới hạn 30 ngày; tổng hợp vẫn tính toàn bộ lịch sử. Lịch sử còn lưu sau khi đề bị xóa/ngừng hoạt động tiếp tục được tính. Phút học vẫn được tính từ StudySession, không suy ra thời lượng từ quiz.

Service dùng ba truy vấn cho thống kê quiz (aggregate, lượt gần nhất, nhóm ngày), không truy vấn riêng cho mỗi ngày. Mốc ngày được chuyển từ múi giờ hồ sơ sang UTC trước khi lọc; phép nhóm ngày dùng cùng múi giờ, bao gồm cả DST.

## AI feedback

| Method | Endpoint | Nội dung |
|---|---|---|
| POST | `/api/v1/ai-feedback/` | `{"text":"I go to school yesterday."}`; 3–5000 ký tự sau trim |
| GET | `/api/v1/ai-feedback/history/` | Lịch sử cá nhân, phân trang |
| GET | `/api/v1/ai-feedback/{id}/` | Chi tiết phản hồi cá nhân |

Header tùy chọn `Idempotency-Key: <UUID>` bảo vệ gửi lại request tại ứng dụng. Lần đầu trả 201; cùng người dùng/khóa/text đã thành công trả lại bản ghi với 200, không gọi provider thêm. Khóa dùng cho text khác hoặc bản ghi pending trả 409. Bản ghi failed trả lỗi an toàn với 409; dùng khóa mới cho lần thử có chủ đích. Không gửi khóa nghĩa là tạo yêu cầu mới.

Luồng đồng bộ có timeout, mặc định không retry SDK. Bật `OPENAI_MAX_RETRIES` có thể lặp công việc bên provider sau timeout không rõ kết quả; idempotency của ứng dụng không bảo đảm provider xử lý đúng một lần.

Lỗi: `ai_not_configured` (503), `ai_timeout` (504), `ai_rate_limited` (503), `ai_unavailable` (503), `ai_configuration_error` (503), `ai_provider_request_error` (502), `ai_invalid_response` (502), `ai_incomplete_response` (502), `ai_refused` (422). Lỗi lập trình trả `internal_error` (500), có traceback an toàn trong log.

Mặc định 10 POST/giờ/người dùng, chỉnh qua `AI_FEEDBACK_THROTTLE_RATE`. Throttle DRF là giới hạn gần đúng; cache mặc định trong một process. Dùng cache chia sẻ và kiểm chứng hạ tầng khi chạy nhiều process/instance; không dùng throttle như sổ tính phí tuyệt đối.

Phản hồi của ba endpoint AI dùng `Cache-Control: private, no-store`. Khi nhận `429`, React hiển thị thời gian từ `Retry-After`. Web giữ session và CSRF lúc gửi POST, sau đó chờ phản hồi độc lập để đăng xuất có thể hoàn tất trong khi AI còn xử lý. [Kiểm thử tích hợp web](qa/fe-05.3/REPORT.md)

## Quiz

| Method | Endpoint | Nội dung |
|---|---|---|
| GET | `/api/v1/quizzes/` | Đề đang hoạt động, phân trang |
| GET | `/api/v1/quizzes/{id}/` | Câu hỏi/lựa chọn, chưa lộ đáp án và giải thích |
| POST | `/api/v1/quizzes/{id}/submit/` | Nộp bài, nhận điểm backend tính |
| GET | `/api/v1/quizzes/attempts/` | Lịch sử cá nhân, phân trang |
| GET | `/api/v1/quizzes/history/` | Alias lịch sử theo Person3, cùng quyền và phân trang với `/attempts/` |
| GET | `/api/v1/quizzes/attempts/{id}/` | Kết quả và đáp án từng câu cá nhân |

Body:

```json
{"answers":[{"question_id":"<UUID>","choice_id":"<UUID>"}]}
```

Chỉ chấm `multiple_choice`, mỗi câu ít nhất hai lựa chọn và đúng một đáp án đúng. Phải trả lời mỗi câu đúng một lần, tối đa 1000 câu/request. Backend kiểm tra quan hệ đề/câu/lựa chọn và tự tính điểm. Điểm là phần trăm nguyên làm tròn gần nhất, .5 làm tròn lên.

`Idempotency-Key` tùy chọn là UUID: lần đầu 201, gửi lại cùng bộ đáp án 200, dùng khóa với bài khác 409. Đề không tồn tại/ngừng hoạt động trả 404; đề rỗng, cấu hình sai hoặc loại câu chưa hỗ trợ trả 409. Lịch sử lưu snapshot nên vẫn xem được khi nội dung gốc sửa/xóa. Lượt làm bài cũ có thể không có đáp án từng câu vì phiên bản trước chưa lưu.

## Vocabulary Review

Các route Review dùng quyền sở hữu từ vựng theo tài khoản đăng nhập. Phản hồi có `Cache-Control: private, no-store`. Với cookie phiên, gửi `X-CSRFToken` khi ghi.

| Method và endpoint | Nội dung |
|---|---|
| `GET /api/v1/vocabulary/review/due/` | Danh sách phân trang các từ có `next_review_on` đến hạn hoặc quá hạn, sắp theo ngày hẹn rồi UUID. Mỗi mục trả `id`, `word`, `meaning`, `translation`, `part_of_speech`, `example_sentence`, `notes`, `next_review_on` và `schedule_version`. |
| `GET /api/v1/vocabulary/review/summary/` | `{success,data}` với `user_id`, `date`, `timezone`, `server_now`, `reminder_at`, `next_local_midnight_at`, `notice_state`, `due_today`, `overdue`, `due_total`, `yesterday_due_today` và `reviewed_today`. GET nền này không gia hạn phiên. |
| `POST /api/v1/vocabulary/review/reminder/` | Nhận `{"user_id":"42","date":"2026-12-13","evening":true,"action":"claim"}`. Trả `{"success":true,"data":{"show":true,"read":false}}` nếu tab vừa nhận quyền hiển thị. Dùng `action: "read"` để ghi nhận đã đọc. Không gia hạn phiên. |
| `POST /api/v1/vocabulary/{id}/review/` | Nhận `{"rating":"good","schedule_version":0}` và header `Idempotency-Key` UUID. Trả `{success,data}` gồm `id` lượt ôn, `vocabulary_id`, `rating`, `reviewed_at`, `next_review_on` và version của lịch sau khi ghi. |
| `GET /api/v1/vocabulary/review/history/` | Danh sách phân trang lượt ôn, mới nhất trước. Mỗi mục gồm các trường của kết quả POST và `word` hiện tại. |

`next_review_on` là ngày lịch theo hồ sơ. Từ mới có ngày ôn đầu vào hôm sau. Khi chấm lại, `again`, `hard`, `good` và `easy` cộng lần lượt 1, 3, 7 và 14 ngày vào ngày thực sự ôn. `due_total = due_today + overdue`. `yesterday_due_today` là một phần của `due_today`, gồm các từ được thêm hôm qua và đến hạn hôm nay. `reviewed_today` đếm số từ khác nhau đã ôn theo ngày hồ sơ.

Đổi múi giờ giữ nguyên ngày hẹn đã lưu. Các yêu cầu tiếp theo xác định hôm nay và mốc nửa đêm theo múi giờ mới. Backend lấy thời gian từ máy chủ. Tải lại danh sách hoặc tổng hợp không đổi ngày hẹn. [Quy tắc lịch ôn và ví dụ tại ranh giới ngày](qa/fe-05.5/REPORT.md)

POST đánh giá từ trả `201` khi ghi và `200` khi gửi lại đúng khóa, rating và version cho cùng từ. Khóa sai/thiếu trả `400 invalid_idempotency_key`. Từ đã xóa hoặc dữ liệu ngoài tài khoản trả `404`. Lỗi `409` dùng mã `review_version_conflict`, `review_not_due`, `review_schedule_missing` hoặc `idempotency_conflict`. Khi version đã đổi, lấy lại danh sách đến hạn trước khi ôn tiếp. [Thiết kế và kiểm thử](qa/fe-05.4/REPORT.md)

### Nhắc ôn tập trong web

`reminder_at` là mốc 21:00 theo múi giờ hồ sơ, trả dưới dạng thời điểm UTC. Dùng `evening = server_now >= reminder_at` khi so sánh hai thời điểm. Gửi nguyên `date` và `user_id` dạng chuỗi từ bản tổng hợp. Tài khoản thực tế do phiên hoặc JWT xác định. Nếu đổi người dùng, ngày hoặc qua mốc 21:00, POST có thể trả `409 review_notice_changed`. Hãy tải lại summary trước khi thao tác tiếp.

`notice_state` có ba giá trị. `unread` là chưa đọc, `shown` là đã có tab nhận lời nhắc, `read` là đã mở hoặc đóng lời nhắc. Chỉ hiển thị lời nhắc tự động khi `show` là `true`. Đọc trước 21:00 vẫn cho phép nhắc buổi tối nếu còn từ. Khi hết từ, cả `show` và `read` của POST đều là `false`. Thao tác này không ghi lượt ôn.

Django giữ dấu tạm trong cache tối đa 48 giờ, tách theo tài khoản, ngày và trước hoặc sau giờ nhắc. Cache mặc định nằm trong từng tiến trình. Khởi động lại, thu hồi cache hoặc dùng nhiều tiến trình riêng có thể khiến lời nhắc xuất hiện lại. [Phạm vi, bằng chứng và cách kiểm tra](qa/fe-05.7/REPORT.md)
