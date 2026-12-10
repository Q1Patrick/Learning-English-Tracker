# FE-04.9 — Kiểm thử tích hợp và rà soát bảo mật

**Đạt nghiệm thu kỹ thuật cục bộ.** Chạy trên nhánh `feat/fe-04.1-vocabulary-dashboard` với React production build, Chrome 158, Edge 158 và Django thật. Mỗi nhóm dùng SQLite QA riêng. Phạm vi rà soát là các luồng web FE-04 trên loopback và những cấu hình production có thể xác minh từ mã nguồn.

## Ma trận kiểm thử FE-04

| Mã | Luồng | Kết quả quan sát | Bằng chứng |
| --- | --- | --- | --- |
| INT-01 | Vocabulary CRUD | **PASS.** Tạo, sửa và xóa qua UI. Khi phiên hết hạn, thao tác ghi bị chặn. Django từ chối từ trùng và yêu cầu ghi thiếu CSRF. Khi mất phản hồi sau POST, chỉ có một bản ghi được lưu. | Chrome, `fe042-review049` |
| INT-02 | Vocabulary tìm kiếm, lọc và phân trang | **PASS.** Từ khóa thực, bộ lọc kết hợp, 20 mục trang đầu và 2 mục trang cuối trong ca lọc kết hợp. F5 và Back/Forward giữ trạng thái. | Chrome, `fe044-review049` |
| INT-03 | Daily Goals | **PASS.** Tạo, sửa, xóa và hủy xóa. Mục tiêu trùng ngày trả lỗi. Dashboard đổi giữa mục tiêu theo ngày và mặc định. | Chrome, `fe043-review049` |
| INT-04 | Study Sessions | **PASS.** Thêm, sửa và xóa cùng bản ghi được đối chiếu trực tiếp trong SQLite QA. Lọc ngày theo múi giờ, phân trang, kiểm tra điểm 0 và hồi quy phản hồi thiếu `timezone` đều đạt. | Chrome, `fe045-review049 --legacy-list` |
| INT-05 | Dashboard Statistics | **PASS.** So sánh từng chỉ số với Django. Tạo, sửa và xóa buổi học làm thay đổi kết quả sau điều hướng hoặc F5. Tài khoản trống hiện 0%, vượt mục tiêu hiện 100%. | Chrome, `fe046-review049` |
| INT-06 | Đồng bộ, yêu cầu đến muộn và lỗi mạng | **PASS.** Giữ dữ liệu đúng truy vấn sau lỗi GET, một GET cho hai lần thử lại. Phản hồi tìm kiếm cũ và phản hồi Dashboard của tài khoản vừa đăng xuất bị hủy. | Chrome, `fe047-review049` |
| INT-07 | UI, nhập liệu và bàn phím | **PASS.** Bố cục 375/768/1440 px, 27 ca Escape và 9 ca Hủy trả focus đúng, trạng thái tải/trống/lỗi, trường lỗi Django và một POST khi submit hai lần. | Edge, `fe047-review049 --ui` |
| AUTH-01 | Login, Logout, phiên hết hạn | **PASS.** Route đích được khôi phục sau Login. Logout và lỗi kết nối qua hai tab được xử lý. Idle QA 12 giây đưa người dùng về Login. Gõ ghi chú có hoạt động vẫn lưu được nội dung. | Chrome, bộ xác thực và `fe043-review049-idle --draft` |
| SEC-01 | 401, 403 và cách ly hai tài khoản | **PASS.** Bốn GET ẩn danh trả 401. Thiếu hoặc sai CSRF trả 403 ở ba API ghi. B nhận 404 khi đọc, sửa hoặc xóa bản ghi của A. A đăng nhập lại và xác nhận dữ liệu nguyên vẹn. | Chrome và Edge, `fe047-review049 --security` |
| SEC-02 | Dữ liệu nhạy cảm ở Console và bộ nhớ trình duyệt | **PASS.** Trong ca kiểm thử có đăng nhập, đăng xuất và đổi tài khoản, không phát hiện mật khẩu QA, email QA, giá trị cookie, CSRF hoặc JWT trong Console, `localStorage` và `sessionStorage`. Cookie phiên và CSRF là `HttpOnly`, `SameSite=Lax`. | Chrome và Edge, `fe047-review049 --security` |
| API-01 | Validation, định dạng và lỗi kết nối | **PASS.** Cả ba endpoint ghi trả 400 và chi tiết trường với CSRF hợp lệ nhưng đầu vào sai. Kiểm tra API client qua Vite đạt 12/12, gồm hủy yêu cầu, lỗi HTML và giới hạn origin. | Chrome và Edge, `--security`, `npm run check:api` |

Đã chạy **11 lượt bộ kiểm thử trình duyệt**, tính riêng browser và chế độ chạy. `scripts/verify.py` đạt **254/254** bài Django. Frontend lint, production build, cú pháp các script QA và `git diff --check` đều đạt. [Kết quả rút gọn từ lần chạy](RESULTS.md)

## Kiểm tra xác thực và quyền sở hữu

Các hàng PATCH/DELETE của B dùng phiên B và CSRF hợp lệ. Các trường hợp lỗi được kiểm thử bằng request thật vào Django, với bản ghi do QA tạo cho A.

| API | GET ẩn danh | PATCH thiếu hoặc sai CSRF của A | POST sai dữ liệu với CSRF hợp lệ | B đọc/sửa/xóa bản ghi A |
| --- | --- | --- | --- | --- |
| Vocabulary | 401 | 403 / 403 | 400, lỗi trường `word` | 404 / 404 / 404 |
| Daily Goals | 401 | 403 / 403 | 400, lỗi trường `target_minutes` | 404 / 404 / 404 |
| Study Sessions | 401 | 403 / 403 | 400, lỗi trường `duration_minutes` | 404 / 404 / 404 |
| Dashboard | 401 | — | — | A hiện 25 phút với mục tiêu 40. B hiện 0 phút với mục tiêu 30. |

Frontend dùng cookie cùng origin và `X-CSRFToken` cho thao tác ghi. Trước mỗi thao tác ghi, điều phối phiên kiểm tra lại người dùng và lấy CSRF từ phiên hiện tại. Django xác thực phiên rồi kiểm tra CSRF trước khi chấp nhận request ghi. Sau Logout, GET Dashboard trả 401. [Client gửi request](../../../frontend/src/shared/api/client.ts) · [Điều phối phiên](../../../frontend/src/features/auth/session.ts) · [Xác thực Django](../../../apps/accounts/session_auth.py)

## Phát hiện và giới hạn

| Mã | Mức độ | Kết quả | Theo dõi |
| --- | --- | --- | --- |
| FE049-SEC-01 | P2 — Cần củng cố trước triển khai | Cả 4 phản hồi đọc dữ liệu học tập có `Vary: Cookie`, nhưng chưa có `Cache-Control` tường minh. Frontend gửi GET với `cache: no-store`. Không tái hiện trả dữ liệu sai tài khoản trên loopback. | TV1 kiểm tra cấu hình proxy/cache của môi trường triển khai và quyết định header cho dữ liệu riêng. |
| R-001 | Rủi ro cấu hình đã được ghi nhận | Cấu hình base có khóa mặc định cho môi trường phát triển. Kiểm thử import production xác nhận cả thiếu khóa lẫn dùng khóa mặc định đều bị từ chối. | Đối chiếu khóa môi trường và HTTPS khi kiểm thử triển khai thực tế. |
| R-002 | Rủi ro lịch sử, chưa định mức | Bản backup SQLite cũ không thuộc cây Git hiện tại. Git log xác nhận từng tồn tại trong lịch sử. Nội dung và phạm vi chia sẻ lịch sử chưa được đánh giá trong đợt kiểm thử này. | TV1 tiếp tục xử lý theo nhiệm vụ kiểm toán backup riêng. |

Trong phạm vi FE-04 đã kiểm thử cục bộ, chưa phát hiện lỗi Critical hoặc High ảnh hưởng các luồng đã nghiệm thu. Kiểm thử production proxy/CDN, trình đọc màn hình, Safari và thiết bị thật vẫn chưa chạy. Thay đổi mã của FE-04.9 giới hạn trong script kiểm thử frontend.

## Chạy lại trên PowerShell

Chạy ở gốc repo. Giữ hai cửa sổ đầu mở.

```powershell
.\.venv\Scripts\python.exe frontend/scripts/run-auth-qa.py --instance fe047-review049 --init --port 8158 --frontend-origin http://127.0.0.1:5228
```

```powershell
$env:DEV_API_TARGET = 'http://127.0.0.1:8158'
npm.cmd --prefix frontend run build
npm.cmd --prefix frontend run preview -- --host 127.0.0.1 --port 5228 --strictPort
```

```powershell
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files/Google/Chrome/Application/chrome.exe' http://127.0.0.1:5228 fe047-review049 --security
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' http://127.0.0.1:5228 fe047-review049 --ui
$env:API_VERIFY_BASE_URL = 'http://127.0.0.1:5228/api/v1/'
npm.cmd --prefix frontend run check:api
.\.venv\Scripts\python.exe scripts/verify.py
```

Để chạy từng nhóm chức năng, dùng instance có tiền tố đúng với nhóm trong ma trận và ghi nguyên tên instance ở cả lệnh Django lẫn lệnh `check-auth-browser.mjs`. Chế độ `--draft` và bộ kiểm thử xác thực đầy đủ chạy với Django QA có `--session-idle-seconds 12`. Bộ xác thực đầy đủ chỉ nhận đường dẫn trình duyệt và URL frontend.
