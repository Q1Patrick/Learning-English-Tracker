# Kết quả chạy FE-04.9

Các xác nhận dưới đây được ghi từ các lần chạy trên bản build hiện tại. Tài khoản, ID bản ghi và giá trị cookie hoặc token được giữ trong môi trường QA.

| Suite | Trình duyệt | Nhóm PASS | Exit |
| --- | --- | ---: | ---: |
| `fe042-review049` | Chrome 158 | 6 | 0 |
| `fe044-review049` | Chrome 158 | 5 | 0 |
| `fe043-review049` | Chrome 158 | 4 | 0 |
| `fe043-review049-idle --draft` | Chrome 158 | 2 | 0 |
| Bộ kiểm thử xác thực, idle QA 12 giây | Chrome 158 | 8 | 0 |
| `fe045-review049 --legacy-list` | Chrome 158 | 6 | 0 |
| `fe046-review049` | Chrome 158 | 5 | 0 |
| `fe047-review049 --security` | Chrome 158 | 4 | 0 |
| `fe047-review049 --security` | Edge 158 | 4 | 0 |
| `fe047-review049` | Chrome 158 | 5 | 0 |
| `fe047-review049 --ui` | Edge 158 | 6 | 0 |

## Kết quả của suite quyền truy cập trên cả Chrome và Edge

```text
PASS Anonymous requests to all four learning endpoints return 401
PASS All three learning write APIs reject missing or wrong CSRF with 403 and return field validation with valid CSRF
PASS B lists are empty, Dashboard is independent, nine cross-account operations return 404 and A records stay intact
PASS HttpOnly/Lax web session, Logout 401, no uncaught errors or credential exposure detected in Console or storage
OBSERVED Explicit Cache-Control on private learning responses: 0/4. Vary Cookie: 4/4
```

## Các xác nhận bổ sung

| Lệnh hoặc kiểm tra | Kết quả |
| --- | --- |
| `npm run lint` | PASS |
| `npm run build` | PASS |
| `npm run check:api` qua Vite và Django | PASS 12/12. Lần gọi ban đầu diễn ra sau khi runner đã dừng server QA nên health thất bại. Sau khi mở lại hai server, toàn bộ kiểm tra chạy thành công. |
| `python scripts/verify.py` | PASS 254/254. Bao gồm Django check, không phát hiện migration drift, áp dụng migrations trong DB tạm và import production WSGI/ASGI. |
| Production `SECRET_KEY` guard | Từ chối cả trường hợp thiếu biến môi trường và dùng giá trị mặc định dành cho phát triển. |
| `node --check` cho hai script browser QA | PASS |
| `git diff --check` | PASS |
