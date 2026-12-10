# FE-04.10 — Rà soát mã và bàn giao FE-04

**Đã nghiệm thu kỹ thuật cục bộ ngày 10/12/2026.** Người học có thể đăng nhập, quản lý và lọc từ vựng, ghi buổi học, đặt mục tiêu và xem Dashboard bằng dữ liệu Django. Hồ sơ bàn giao và nội dung PR đã sẵn sàng để nhóm review.

## Chức năng đã nghiệm thu

| Phạm vi | Kết quả | Bằng chứng |
| --- | --- | --- |
| FE-04.1–04.2 · Đọc dữ liệu và Vocabulary CRUD | Danh sách cá nhân từ Django, thêm/sửa/xóa, validation, hủy xóa và khôi phục sau lỗi ghi. | [FE-04.1](../fe-04.1/REPORT.md) · [FE-04.2](../fe-04.2/REPORT.md) |
| FE-04.3 · Daily Goals | Thêm/sửa/xóa mục tiêu. Dashboard chọn đúng mục tiêu hôm nay theo múi giờ hồ sơ và dùng lại mục tiêu mặc định khi xóa. Đã kiểm hồi quy phiên khi viết ghi chú. | [FE-04.3](../fe-04.3/REPORT.md) |
| FE-04.4 · Search, filter và pagination | Tìm kiếm từ vựng với các bộ lọc kết hợp. Trang, từ khóa và bộ lọc giữ qua F5 và Back/Forward. | [FE-04.4](../fe-04.4/REPORT.md) |
| FE-04.5 · Study Sessions | Ghi/sửa/xóa buổi học. Lọc theo kỹ năng và ngày, phân trang, kiểm tra điểm/thời lượng và đối chiếu bản ghi trong SQLite QA. | [FE-04.5](../fe-04.5/REPORT.md) |
| FE-04.6 · Dashboard | Phút đã học, mục tiêu, phút còn lại, phần trăm, số buổi, tổng tuần và bảng theo kỹ năng khớp Django. Người dùng đã xác nhận phần trăm hiển thị thành công. | [FE-04.6](../fe-04.6/REPORT.md) |
| FE-04.7 · Đồng bộ | Mở lại Dashboard lấy kết quả sau thao tác ghi. Yêu cầu lỗi tạm thời giữ dữ liệu hợp lệ cùng truy vấn. Yêu cầu cũ bị hủy khi đổi trang, bộ lọc hoặc tài khoản. | [FE-04.7](../fe-04.7/REPORT.md) |
| FE-04.8 · UI và bàn phím | Đã kiểm tra các trạng thái tải/trống/lỗi, bố cục 375/768/1440 px, modal và trả focus sau Escape/Hủy. | [FE-04.8](../fe-04.8/REPORT.md) |
| FE-04.9 · Tích hợp và bảo mật | Đã kiểm các luồng thật, phiên Django, CSRF và quyền sở hữu. Khoanh vùng rủi ro cache trước triển khai. | [Ma trận FE-04.9](../fe-04.9/REPORT.md) · [Kết quả chạy](../fe-04.9/RESULTS.md) |

## Rà soát mã nguồn

| Hạng mục | Kết quả |
| --- | --- |
| Component và feature modules | Mỗi màn hình giữ API, phần hiển thị và editor trong module của tính năng. Bảng Dashboard và Study Sessions dùng chung tên kỹ năng. |
| TypeScript và dữ liệu API | Kiểm tra kiểu dữ liệu ở ranh giới API trước khi render. Trạng thái tải, lỗi, sẵn sàng, đang làm mới và dữ liệu cũ có kiểu riêng. Build qua `tsc -b`. |
| API client và phiên | Các màn hình dùng `readLearningData` và API client chung để đọc. Ba editor dùng `writeWithSession` để xác nhận tài khoản và CSRF trước khi ghi. |
| Xử lý lỗi và kết quả chưa rõ | GET bị hủy khi component rời màn hình. Lỗi trường giữ nội dung form. Sau khi mất phản hồi ghi, editor yêu cầu kiểm tra lại danh sách trước thao tác tiếp theo. Khi app đổi tài khoản, bản dữ liệu của phiên cũ bị tháo khỏi UI. |
| Lặp mã | Ba module danh sách có hàm kiểm tra `next`/`previous` tương tự nhau. Các editor có cấu trúc xử lý validation tương tự, với kiểu trường và cảnh báo riêng. Có thể gom phần lặp nếu hợp đồng phân trang hoặc validation được mở rộng. |
| Dependency | `npm ls --depth=0` thành công. Manifest, lockfile và requirements giống HEAD. Các kiểm tra trình duyệt dùng DevTools Protocol và Node sẵn có. |

## Rà soát Git và tệp bàn giao

- Nhánh `feat/fe-04.1-vocabulary-dashboard`, HEAD `1132be2`. So với ref `origin/main` có sẵn cục bộ, HEAD đi trước 4 commit và không đi sau. Bốn commit đó thuộc phần nền FE-02/FE-03. Nhóm cần xác nhận base để phạm vi review trên GitHub khớp phần FE-04.
- Đã đọc diff tracked và danh sách tệp mới. Lúc bàn giao có 22 tệp tracked đã sửa, 52 tệp mới và index trống. Hai tệp mới của FE-04.10 là báo cáo này và nội dung PR. `git diff` hiển thị phần tracked. Dùng thêm `git ls-files --others --exclude-standard` để thấy module mới, script QA, báo cáo và ảnh.
- Diff đang có hai thay đổi giao diện API từ các nhiệm vụ trước. `POST /api/v1/auth/session/activity/` phục vụ theo dõi hoạt động nhập liệu. Study Sessions bổ sung `studied_at_local` khi ghi và `timezone` ở danh sách. Đề nghị reviewer backend xem hai thay đổi cùng test tương ứng. FE-04 so với `1132be2` không có migration hoặc thay đổi schema mới. Lượt FE-04.10 cập nhật tài liệu.
- Kiểm tra theo tên tệp và mẫu khóa/token trên thay đổi dự kiến đưa vào PR không phát hiện khóa riêng, token JWT hay tệp môi trường thực. `.env`, `frontend/.env`, `.venv`, `frontend/node_modules`, `frontend/dist` và SQLite local được Git ignore. Mười ảnh chứng minh UI dùng dữ liệu QA và không có các khối metadata text hoặc EXIF. [Ảnh QA](../fe-04.8/REPORT.md#minh-chứng-devtools)

## Kết quả chạy ngày 10/12/2026

| Lệnh hoặc bộ kiểm thử | Kết quả |
| --- | --- |
| `npm run lint` và `npm run build` | **PASS.** TypeScript và Vite build bundle production. |
| `scripts/verify.py` | **PASS 254/254.** Kiểm tra Django, migration drift, database tạm và import production WSGI/ASGI. |
| `npm run check:api` qua Vite và Django | **PASS 12/12.** |
| Chrome, `fe047-handover --ui` | **PASS 6 nhóm**, gồm 27 lần Escape và 9 lần Hủy trả focus đúng. |
| Chrome, `fe047-handover` | **PASS 5 nhóm** đồng bộ, CRUD qua điều hướng/F5, hủy yêu cầu và cách ly phiên. |
| Edge, `fe047-handover --security` | **PASS 4 nhóm** về 401/403/404, cookie phiên và dữ liệu nhạy cảm trong Console/storage. `Vary: Cookie` có ở cả bốn phản hồi đọc được kiểm tra. |
| `git diff --check` | **PASS.** Git báo chuyển đổi LF/CRLF theo cấu hình Windows. |

Ma trận FE-04.9 có kết quả 11 lượt kiểm thử tích hợp toàn phạm vi. Các lượt trên đây kiểm lại bản build bàn giao. [Ma trận và kết quả FE-04.9](../fe-04.9/RESULTS.md)

## Kiểm tra cuối trước double-check

Lượt kiểm tra cuối ngày 10/12/2026 chạy trên bản production mới build, với Django và SQLite QA riêng. Chrome 158 và Edge 158 đều chạy toàn bộ nhóm chức năng. Mỗi lượt được đối chiếu mã thoát, số nhóm đạt và dấu hiệu của đúng bộ kiểm thử.

| Nhiệm vụ | Chrome | Edge | Ca được xác nhận |
| --- | ---: | ---: | --- |
| FE-04.1 — Dữ liệu thật | 5/5 | 5/5 | Dashboard và Vocabulary khớp Django, giữ trang khi F5 và xử lý mất phiên |
| FE-04.2 — Quản lý từ vựng | 6/6 | 6/6 | Thêm/sửa/xóa, từ trùng, lỗi CSRF, chỉ ghi một lần khi mất phản hồi |
| FE-04.3 — Mục tiêu ngày | 4/4 | 4/4 | Tạo/sửa/xóa, lỗi trùng ngày, cập nhật hoặc trở về mục tiêu mặc định trên Dashboard |
| FE-04.4 — Tìm, lọc và phân trang | 5/5 | 5/5 | Bộ lọc kết hợp, giữ URL khi tải lại, bỏ qua phản hồi cũ |
| FE-04.5 — Buổi học | 6/6 | 6/6 | CRUD đối chiếu SQLite, múi giờ, quyền sở hữu và hồi quy lỗi bấm **Áp dụng** |
| FE-04.6 — Thống kê Dashboard | 5/5 | 5/5 | Số liệu từ Django, tiến độ 0–100%, ngày hồ sơ và tổng tuần |
| FE-04.7 — Đồng bộ | 5/5 | 5/5 | Dữ liệu sau ghi và F5, gộp lần thử lại, hủy yêu cầu khi đổi truy vấn hoặc đăng xuất |
| FE-04.8 — Giao diện và bàn phím | 6/6 | 6/6 | Responsive 375/768/1440 px, trạng thái lỗi/trống/tải, 27 ca Escape và 9 ca Hủy trả focus đúng trên mỗi trình duyệt |
| FE-04.9 — Quyền và bảo mật | 4/4 | 4/4 | Django trả 401/403/404 đúng trường hợp, không phát hiện thông tin xác thực trong Console hoặc storage ở các ca đã chạy |
| FE-04.10 — Bàn giao | — | — | Lint, build, `git diff --check`, kiểm tra liên kết 10 báo cáo, ma trận QA và bản nháp PR đều đạt |

Hai lượt bổ sung trên Chrome đạt 2/2 nhóm ghi chú với phiên idle QA 12 giây và 8/8 nhóm xác thực. Tổng cộng **20/20 lượt trình duyệt, 102/102 nhóm**, **254/254 bài Django** và **12/12 kiểm tra API**. Mã ứng dụng và script kiểm thử được đối chiếu checksum trước/sau và khớp. FE-04 sẵn sàng để người dùng double-check. Các giới hạn staging và rủi ro đã ghi trong mục tiếp theo.

## Mục còn mở và điều kiện bàn giao

| Mã | Mức độ | Việc còn lại |
| --- | --- | --- |
| FE049-SEC-01 | P2 · Trước triển khai | TV1 xác minh chính sách `Cache-Control` và proxy/cache cho các API dữ liệu riêng. Loopback đã kiểm cách ly tài khoản và `Vary: Cookie`. |
| FE0410-QA-01 | P3 · Công cụ QA | Kiểm thử đã tái hiện `--invalid-suite` chạy bộ cơ bản rồi thoát `0`. Dùng đúng mode đã liệt kê trong lệnh bàn giao. Việc từ chối cờ sai cần được duyệt ở lượt sửa QA riêng. |
| R-001, R-002 | Cấu hình và lịch sử Git | Production đã kiểm từ chối khóa mặc định. Nhóm cần xác minh HTTPS và khóa ở môi trường triển khai. Backup SQLite không ở cây Git hiện tại, còn lịch sử cần TV1 rà soát. |
| Xác nhận môi trường thật | Chưa nghiệm thu | Chưa chạy E2E trên staging, reverse proxy/CDN, Safari/Firefox, thiết bị cảm ứng và trình đọc màn hình thực tế. Chưa có hợp đồng dữ liệu cho một số chỉ số Figma như Study Streak. |
| Tạo và duyệt PR | Chờ nhóm | Nội dung PR đã soạn. Nhóm cần chốt base, duyệt thay đổi hợp đồng backend và xác nhận lần kiểm tra CI trên PR. |

FE-04 đủ điều kiện bàn giao để review và lên lịch E2E toàn hệ thống. Nghiệm thu phát hành cần chạy lại luồng đăng nhập, từ vựng, buổi học, mục tiêu và Dashboard trên staging, đồng thời kiểm HTTPS, SPA routing, cache và hai tài khoản qua proxy thực tế. [Nội dung PR](PR-DESCRIPTION.md)

## Lệnh double-check

Tại thư mục `frontend`:

```powershell
npm.cmd run lint
npm.cmd run build
```

Tại thư mục gốc repository:

```powershell
git status --short --branch
git diff
git diff --check
git ls-files --others --exclude-standard
.\.venv\Scripts\python.exe scripts/verify.py
```

Mở thêm hai cửa sổ PowerShell tại gốc repository để chạy Django QA và Vite preview.

```powershell
.\.venv\Scripts\python.exe frontend/scripts/run-auth-qa.py --instance fe047-handover --init --port 8159 --frontend-origin http://127.0.0.1:5229
```

```powershell
$env:DEV_API_TARGET = 'http://127.0.0.1:8159'
npm.cmd --prefix frontend run preview -- --host 127.0.0.1 --port 5229 --strictPort
```

Khi hai server đã chạy, dùng cửa sổ thứ ba tại thư mục gốc.

```powershell
$env:API_VERIFY_BASE_URL = 'http://127.0.0.1:5229/api/v1/'
npm.cmd --prefix frontend run check:api
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files/Google/Chrome/Application/chrome.exe' http://127.0.0.1:5229 fe047-handover --ui
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files/Google/Chrome/Application/chrome.exe' http://127.0.0.1:5229 fe047-handover
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' http://127.0.0.1:5229 fe047-handover --security
```

### Thử tay nhanh trên giao diện

1. Tạo tài khoản QA tại `http://127.0.0.1:5229/register`, đăng nhập, rồi mở `/dashboard` và kiểm tra **Hoàn thành mục tiêu** hiện 0%.
2. Thêm một từ, tìm lại bằng từ khóa, rồi sửa và xóa. Quay lại Vocabulary hoặc F5 để kiểm chứng danh sách.
3. Đặt mục tiêu 30 phút và ghi buổi học 15 phút cho ngày đang hiện trên Dashboard, theo múi giờ hồ sơ. Mở lại Dashboard rồi F5. Kết quả là 50%, còn 15 phút và có một buổi học. Sửa hoặc xóa buổi đó rồi mở lại Dashboard để đối chiếu.
4. Mở hộp thoại từ nút **Thêm**, **Sửa** hoặc **Xóa** rồi nhấn Escape hoặc **Hủy**. Focus phải về nút mở. Đăng xuất và dùng tài khoản QA thứ hai để kiểm tra dữ liệu hai tài khoản tách riêng.
