# Assets — Home / Login / Register

Ngày14/11/2026. **Manifest chuẩn bị xuất; chưa có asset gốc được export.**

Source: Figma được dẫn trong [mapping.md](../mapping.md): https://www.figma.com/design/7Z0gBaqUE3W6tWMFcRgnUP/Untitled?node-id=18-388 .

Figma chưa kết nối; URL không đọc được bằng web tool. Ba ảnh HomePage.png/Login.png/Register.png cũng không có trong workspace. Cần quyền đọc/export source để kiểm tra đúng layer, kích thước và quyền sử dụng; không thay bằng logo/illustration tự đoán.

## Inventory dự kiến để đối chiếu source

| Asset | Khi cần | Output đề xuất | Kích thước/alt | Status |
|---|---|---|---|---|
| Logo chính | Header/Home/auth | logo-primary.svg | Giữ viewBox nguồn; alt tên sản phẩm | Chờ source |
| Logo mark/favicon | Tab/mobile nếu thiết kế có | logo-mark.svg + favicon theo target TV2 | Xác nhận source/kích thước | Chờ xác nhận source |
| Hero illustration | Home nếu thiết kế có | home-hero.svg hoặc .webp từ nguồn raster | Giữ tỷ lệ; alt rỗng nếu trang trí | Chờ xác nhận source |
| Feature icons | Các thẻ tính năng nếu nguồn dùng icon riêng | feature-*.svg | Thống nhất bộ/style; decorative nếu title đủ nghĩa | Chờ xác nhận source |
| Auth illustration | Login/Register nếu nguồn có | auth-illustration.svg hoặc .webp | Cùng source, giữ tỷ lệ, không mang nội dung bắt buộc | Chờ xác nhận source |

Danh sách là checklist, không xác nhận các layer này thực sự tồn tại trong Figma.

## Quy tắc export/bàn giao

- Logo/icon/vector xuất SVG có viewBox; kiểm tra crop, màu và font phụ thuộc. Không đổi thương hiệu hoặc trộn icon family chưa duyệt.
- Raster xuất file riêng theo kích thước dùng thật; nếu cần PNG thì có1x/2x và alpha đúng nguồn. Ghi kích thước pixel/dung lượng thực sau export.
- Không xuất nguyên màn hình PNG để thay implementation. Input/button/layout/loading là component, không phải ảnh chụp.
- Tên file lowercase-kebab-case, không space. Mỗi file có source node, format, dimensions, alt, quyền sử dụng và trạng thái review.
- Không kèm API keys, token hoặc nội dung người học vào asset.
- TV2 xác nhận thư mục assets thuộc frontend; TV4 bàn giao source export riêng, không sửa file frontend của TV2.

## Điều kiện hoàn tất

- [ ] Truy cập được Figma hoặc asset nguồn.
- [ ] Đối chiếu inventory với layer thật, bỏ mục không tồn tại.
- [ ] Export riêng các file được duyệt.
- [ ] Kiểm tra SVG/raster trên mobile và desktop, alt và độ sắc nét.
- [ ] TV2 xác nhận nhận đủ file và mapping component sử dụng.

Tài liệu này chưa thay thế việc export thực tế. Đặc tả luồng/components: [TV4_HOME_AUTH_HANDOFF.md](../../handover/TV4_HOME_AUTH_HANDOFF.md).
