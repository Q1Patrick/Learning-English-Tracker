# Minh chứng FE-02.7 — 18/11/2026

Xem [báo cáo chính và checklist từng giai đoạn](../../FE-02.7-QA.md). Các file này phục vụ QA, không được import vào frontend runtime.

## Kết quả trước–sau

| Nội dung | Trước sửa, GĐ4 | Sau sửa, GĐ6–7 |
|---|---|---|
| Route/viewport | [81 case](before-baseline-results.json) | [81 case](after-baseline-results.json) |
| Menu history / Ctrl-click / alias / title | [Tái hiện lỗi](before-edge-results.json) | [15 nhóm regression PASS](after-regressions.json) |
| Zoom trình duyệt200% | [9 route](before-zoom-results.json) | [9 route](after-zoom-results.json) |
| Header không chồng/clipping | Đã kiểm tra18 case ở GĐ4 | [18 case sau sửa](after-layout-results.json) |
| Dashboard desktop | [Ảnh trước](before-desktop.png) | [Ảnh sau](after-desktop.png), [so sánh trùng byte](visual-comparison.json) |
| Menu sau Back/Forward | [Ảnh lỗi trước](before-menu-history.png) | [Ảnh sau](after-menu-history.png) |
| Ctrl-click search | [Trước thao tác](before-ctrl-search.png), [query bị xóa](before-ctrl-search-result.png) | [Tab gốc giữ query](after-ctrl-search.png) |
| `/daily-goals` | [NotFound trước](before-daily-goals.png) | [Trang Goals sau](after-daily-goals.png) |
| Responsive menu / zoom | Theo baseline GĐ4 | [Menu hẹp đang mở](after-mobile-menu-open.png), [zoom200%](after-native-zoom-200.png) |

## Review source và kết quả lệnh

- [implementation.patch](implementation.patch): diff trước–sau của bảy file source, gồm hai file mới. Không bao gồm README/tài liệu. Được tạo từ nội dung trước sửa đã đọc và nội dung sau kiểm thử, vì frontend chưa được Git track.
- [verification-summary.json](verification-summary.json): tổng hợp kết quả lệnh và phạm vi QA; đọc cùng raw JSON phía trên.
- [scope-check.json](scope-check.json): đối chiếu hash baseline235 file, xác nhận chỉ các file được duyệt thay đổi; không so node_modules/dist/profile QA.

Tại gốc repository, có thể chạy lệnh **chỉ kiểm tra** sau:

```powershell
git apply --reverse --check .\docs\qa\fe-02.7\implementation.patch
Get-Content .\docs\qa\fe-02.7\after-regressions.json -Encoding UTF8
```

Không bỏ `--check` để tránh vô tình sửa source. Checklist thao tác thủ công và lint/build/preview nằm trong báo cáo chính. Các script CDP chạy một lần bằng Node/Chrome sẵn có; project chưa có `npm run test`. JSON không phải script test để thực thi.

## Phạm vi bằng chứng

Chạy trên bản production build local tại127.0.0.1:4178 trong Chrome profile QA riêng, không dùng tài khoản thật, không gọi backend và không lưu token. Profile và server QA được đóng sau kiểm tra. Ảnh trước–sau so trong cùng máy/font/viewport; không thay cho đối chiếu TV4 trên mọi môi trường.

Raw JSON trước sửa có đường dẫn Temp và cổng4177 lịch sử; ảnh cần xem đã copy vào đây với tiền tố before-. Không cần tồn tại thư mục Temp cũ để đọc bằng chứng. Ảnh after-native-zoom-200.png dùng browser zoom thật, không phải CSS scale.

Chưa kiểm thử screen reader thực tế, Safari/Firefox, thao tác Cmd-click trên macOS hoặc API integration. Phần Meta/Alt/target của helper đã review source; runtime modified-click ở lượt này là Ctrl/Shift trên Windows. Phương án responsive chưa có Figma mobile được duyệt.
