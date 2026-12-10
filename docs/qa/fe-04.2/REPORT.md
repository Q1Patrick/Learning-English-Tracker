# FE-04.2 — Quản lý từ vựng

Vocabulary hỗ trợ thêm, sửa và xóa qua API Django. Form giữ bản nháp khi gặp lỗi nhập liệu hoặc lỗi CSRF. Lệnh ghi được chuẩn bị bằng phiên của đúng tài khoản. Khi phản hồi đến quá muộn, người dùng có thể kiểm tra lại danh sách trước khi thao tác tiếp. Xóa mục cuối của trang cuối đưa người dùng về trang trước.

## Kết quả kiểm thử ngày 08/12/2026

| Bộ kiểm tra | Kết quả |
|---|---|
| FE-04.2 | Chrome 158 xác nhận form, tạo với phản hồi bị giữ, CSRF, sửa/xóa và mất phiên. Edge 158 chạy đủ 6 nhóm, gồm tài khoản B nhận `404` khi sửa/xóa từ của A và tạo thành công từ riêng. |
| FE-04.1 | 5 nhóm PASS trên Edge, gồm Dashboard, phân trang, điều hướng bàn phím và cách ly tài khoản. |
| FE-03 | 8 nhóm PASS trên Chrome khi chạy riêng. Lượt chạy song song ban đầu hết thời gian chờ ở bước đăng ký. |
| Kiểm tra dự án | 248/248 test Django PASS. Lint, build và 12/12 kiểm tra API client PASS. |

Kiểm thử chạy với Django và SQLite QA tại localhost. Phạm vi trình duyệt thực tế của lượt này là Chrome và Edge trên Windows. Ca mất phiên được kiểm trước khi gửi lệnh ghi. Ca phản hồi bị giữ được kiểm sau khi Django đã tạo thành công.

## Chạy double-check trong PowerShell

Chạy các lệnh từ thư mục gốc dự án.

**Cửa sổ 1 — Django với database QA riêng**

```powershell
.\.venv\Scripts\python.exe frontend/scripts/run-auth-qa.py --instance fe042-review --init --port 8130 --frontend-origin http://127.0.0.1:5200 --session-idle-seconds 12
```

**Cửa sổ 2 — build và phục vụ frontend**

```powershell
$env:DEV_API_TARGET = 'http://127.0.0.1:8130'
npm.cmd --prefix frontend run build
npm.cmd --prefix frontend run preview -- --host 127.0.0.1 --port 5200 --strictPort
```

**Cửa sổ 3 — kiểm FE-04.2 tự động**

```powershell
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files/Google/Chrome/Application/chrome.exe' http://127.0.0.1:5200 fe042-review
```

Dùng đường dẫn `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe` để chạy Edge. Thêm `--reads` sau `fe042-review` để chạy FE-04.1 trên cùng server QA. Bỏ đối số `fe042-review` để kiểm FE-03. Kiểm tra backend, lint và API client có thể chạy ở cửa sổ 3.

```powershell
.\.venv\Scripts\python.exe scripts/verify.py
npm.cmd --prefix frontend run lint
$env:API_VERIFY_BASE_URL = 'http://127.0.0.1:5200/api/v1/'
npm.cmd --prefix frontend run check:api
```

**Kiểm thử bằng tay**

```powershell
.\.venv\Scripts\python.exe frontend/scripts/seed-learning-qa.py --instance fe042-review
```

Lệnh in email và mật khẩu của hai tài khoản QA mới. Mở `http://127.0.0.1:5200/vocabulary`, chọn Remember me khi đăng nhập để thử tay lâu hơn 12 giây.

1. Dùng `emailA`, có 21 từ mẫu. Thử thêm `sample-21` để thấy lỗi trùng. Thêm một từ mới, sửa nghĩa và mức ghi nhớ, rồi F5. Từ và thay đổi vẫn được lưu.
2. Bấm xóa từ vừa thêm rồi bấm Hủy. Từ vẫn còn. Xác nhận xóa, sang trang 2 và xóa từ duy nhất tại đó. Giao diện quay về trang 1.
3. Đăng xuất, đăng nhập `emailB` và xác nhận danh sách trống. Thử thêm `sample-21` với nghĩa riêng của B.

## File thay đổi

| File | Vai trò |
|---|---|
| `frontend/src/features/auth/session.ts` | Chuẩn bị yêu cầu ghi trong hàng đợi phiên, lấy CSRF mới và xác nhận đúng tài khoản trước khi gửi. |
| `frontend/src/features/vocabulary/api.ts` | Kiểu dữ liệu form, nhãn loại từ/mức ghi nhớ và lệnh tạo/sửa/xóa qua API. |
| `frontend/src/features/vocabulary/VocabularyEditor.tsx` | Form dùng chung và xác nhận xóa. Xử lý lỗi tại trường, yêu cầu đang chạy và kết quả chưa rõ. |
| `frontend/src/features/vocabulary/VocabularyPage.tsx` | Nút thao tác, làm mới danh sách và cập nhật trang sau khi thêm hoặc xóa. |
| `frontend/src/features/vocabulary/vocabulary.css` | Bố cục form, hộp thoại và nút trên màn hình hẹp. |
| `frontend/scripts/check-vocabulary-writes.mjs` | Kiểm thử FE-04.2 với trình duyệt, Django và hai tài khoản QA. |
| `frontend/scripts/check-auth-browser.mjs` | Chọn bộ kiểm thử FE-03, FE-04.1 hoặc FE-04.2. |
| `frontend/scripts/check-learning-browser.mjs` | Dùng lại bộ tạo tài khoản mẫu và cập nhật kiểm tra điều hướng bàn phím cho danh sách có nút thao tác. |
| `frontend/scripts/seed-learning-qa.py` | Cho phép tạo dữ liệu giả trong instance QA FE-04.2. |
| `README.md`, `frontend/README.md`, `TASKS.md`, `PROGRESS.md` | Cập nhật trạng thái và liên kết tới lệnh kiểm thử. |
