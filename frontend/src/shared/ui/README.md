# UI dùng chung

Thư mục chứa các component nhận dữ liệu qua props. Mỗi feature quyết định khi nào tải dữ liệu, hiển thị lỗi và cho phép thao tác.

- `PageBanner` cung cấp tiêu đề trang, mô tả, icon và chỗ đặt một hành động chính.
- `ProgressDisplay` nhận phần trăm đã xác thực. Thanh tiến độ native giữ nhãn đọc được bằng công nghệ hỗ trợ. Vòng tròn minh họa cùng giá trị.
- `LoadingState` giữ thông báo tải bằng `role="status"`. Các dòng trang trí được ẩn khỏi trình đọc màn hình.
- `FormField` và `PasswordField` quản lý label, mô tả trường và lỗi nhập liệu cho các form đang sử dụng.
- Dùng lớp `.tracker-button` cho CTA trên banner và `.learning-action` cho thao tác dữ liệu. Banner, card và nút dùng palette trong `shared/styles/tokens.css`.

Xem [quy tắc UI-01](../../../../docs/design/UI-01.md) để chọn token và hiệu ứng.
