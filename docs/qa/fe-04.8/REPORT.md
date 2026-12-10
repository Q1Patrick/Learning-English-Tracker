# FE-04.8 — Trạng thái UI, responsive và khả năng truy cập

**Đạt kiểm thử cục bộ.** Kiểm thử dùng Chrome 158 và Edge 158, frontend qua Vite preview, Django thật và SQLite QA riêng.

## Kết quả kiểm thử

| Hạng mục | Kết quả |
| --- | --- |
| Responsive desktop, tablet, mobile | **PASS.** Dashboard, Vocabulary, Daily Goals và Study Sessions vừa viewport 1440, 768 và 375 px. Các modal thêm, sửa và xóa vừa chiều ngang ở cả ba kích thước. |
| Trạng thái tải và lỗi | **PASS.** Cả bốn trang báo đang tải khi GET bị giữ, báo lỗi khi mất kết nối và đọc dữ liệu thật sau **Thử lại**. Ca Dashboard chờ quá hạn đã đạt trong hồi quy FE-04.7. |
| Tài khoản chưa có dữ liệu | **PASS.** Cả bốn trang có trạng thái trống. Dashboard giữ mục tiêu mặc định từ hồ sơ. |
| Bàn phím và điều hướng | **PASS.** Có viền focus khi dùng bàn phím. Skip link đưa focus tới nội dung. Menu mobile chuyển focus vào mục đang chọn và trả về nút menu khi nhấn Escape. |
| Nhãn và lỗi form | **PASS.** Cả ba editor có tên dialog và label cho các trường. Vocabulary đưa focus đến trường lỗi, gắn lỗi qua `aria-describedby` và giữ bản nháp khi Django từ chối từ trùng. |
| Đang gửi và gửi trùng | **PASS.** Vocabulary hiện trạng thái đang lưu, vô hiệu hóa nút **Lưu** và **Hủy**, giữ hộp thoại khi nhấn Escape và chỉ gửi một POST cho hai lần submit liên tiếp. Các ca hồi quy Daily Goals và Study Sessions đã kiểm tra nhập sai, hủy xóa và xóa có xác nhận. |
| Phiên hết hạn | **PASS.** Khi cookie phiên biến mất, hai trình duyệt về Login và gỡ dữ liệu riêng khỏi trang. Ca bổ sung trên Chrome đặt idle 12 giây trong QA. Gõ ghi chú duy trì phiên và lưu được nội dung. Để form yên khiến phiên hết hạn và điều hướng về Login. |
| Focus sau khi đóng modal | **PASS.** Mỗi trình duyệt trả focus đúng nút mở trong 27/27 ca Escape ở ba kích thước và 9/9 ca **Hủy** ở 375 px. Các ca bao phủ thêm, sửa và xác nhận xóa trong ba editor. |

Phép thử responsive dùng kích thước cửa sổ trong DevTools. Thiết bị thật và trình đọc màn hình chưa được kiểm thử.

## Lỗi giao diện

| Mã | Mức độ | Hiện tượng | Cách xử lý |
| --- | --- | --- | --- |
| FE048-A11Y-01 | P2 — Trung bình | Trước khi sửa, Escape và **Hủy** đóng hộp thoại nhưng làm mất vị trí focus. | **Đã sửa.** Ba editor gọi `dialog.close()` trước khi React gỡ hộp thoại, để trình duyệt trả focus về nút mở. Trình xử lý dùng chung trong từng editor kiểm tra thao tác đang gửi hoặc đang chờ xác minh trước khi đóng. |

Tệp đã sửa gồm `VocabularyEditor.tsx`, `GoalEditor.tsx` và `StudySessionEditor.tsx`. Hồi quy FE-04.7 và Vocabulary CRUD đều đạt trên Chrome. Khi phản hồi POST bị giữ đến quá hạn, Escape giữ hộp thoại xác minh để người dùng tải lại bản ghi. Frontend lint, production build, 12/12 kiểm tra API và 254/254 bài Django đều đạt sau khi sửa.

## Đối chiếu giao diện React với Figma

Đã xem lại frame desktop và đối chiếu với ảnh React ở 1440 px. Logo, thanh bên, mục Dashboard đang chọn, Header tìm kiếm và màu xanh chủ đạo tương ứng với bản thiết kế. React dùng thẻ tiến độ ngày, tổng phút tuần và bảng hoạt động thật. Frame Figma còn có lời chào, thông báo, checklist, chuỗi ngày học, số từ đã học và biểu đồ phút theo ngày. Phần đối chiếu nguồn chỉ số đã ghi trong báo cáo FE-04.6. [Frame Dashboard desktop](https://www.figma.com/design/7Z0gBaqUE3W6tWMFcRgnUP/Learning-English-Tracker?node-id=32-157) · [Đối chiếu hợp đồng dữ liệu](../fe-04.6/REPORT.md#đối-chiếu-với-figma)

Thiết kế responsive kiểm theo React ở 768 và 375 px. Tài liệu dự án hiện dẫn frame Dashboard desktop, nên đối chiếu hình ảnh Figma chỉ áp dụng cho desktop.

## Minh chứng DevTools

| Nhóm | Ảnh QA |
| --- | --- |
| Bố cục | [Dashboard 1440 px](screenshots/dashboard-1440.png), [768 px](screenshots/dashboard-768.png), [375 px](screenshots/dashboard-375.png) |
| Đang tải và lỗi | [Đang tải Dashboard](screenshots/dashboard-loading-1440.png), [Lỗi kết nối và Thử lại](screenshots/dashboard-error-1440.png) |
| Form | [Lỗi từ trùng và viền focus](screenshots/vocabulary-validation-768.png), [Đang lưu](screenshots/vocabulary-saving-768.png), [Xác nhận xóa buổi học](screenshots/confirm-delete-375.png) |
| Dữ liệu trống và phiên | [Lịch sử buổi học trống](screenshots/study-sessions-empty-375.png), [Login khi mất phiên](screenshots/session-required-375.png) |

## Chạy lại kiểm thử

Mở ba cửa sổ PowerShell ở thư mục gốc dự án. Cửa sổ 1 chạy Django với database QA riêng.

```powershell
.\.venv\Scripts\python.exe frontend/scripts/run-auth-qa.py --instance fe047-focus-check --init --port 8150 --frontend-origin http://127.0.0.1:5220
```

Cửa sổ 2 build và chạy frontend.

```powershell
$env:DEV_API_TARGET = 'http://127.0.0.1:8150'
npm.cmd --prefix frontend run build
npm.cmd --prefix frontend run preview -- --host 127.0.0.1 --port 5220 --strictPort
```

Cửa sổ 3 chạy kiểm thử sau khi hai server sẵn sàng.

```powershell
node frontend/scripts/check-auth-browser.mjs 'C:/Program Files/Google/Chrome/Application/chrome.exe' http://127.0.0.1:5220 fe047-focus-check --ui
```

Kết quả mong đợi là sáu dòng `PASS`, gồm `PASS Focus returns to the modal trigger in all 27 Escape and 9 Cancel checks`. Có thể đặt `$env:QA_CAPTURE_FE048 = '1'` trước lệnh để ghi ảnh mới. Đổi executable sang `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe` để kiểm lại bằng Edge.
