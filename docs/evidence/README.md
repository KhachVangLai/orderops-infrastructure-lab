# Bằng chứng OrderOps · 31/12/2026 · UTC+7

## Sáu sự cố trên VM

Ảnh VirtualBox chụp console tty3 khi diễn tập lại. Ngoại lệ là ảnh INC-004, chụp khi hiển thị lại transcript lần đầu đã ẩn tên nhóm. Các hàm health và post kiểm tra HTTPS qua CA lab.

| Hồ sơ | Ảnh console | Dấu hiệu và kết quả |
|---|---|---|
| [INC-001](../incidents/INC-001.md) | [17:52:30–39](INC-001.png) | JVM dừng, upstream refused, 502 → 200 |
| [INC-002](../incidents/INC-002.md) | [17:51:18–24](INC-002.png) | PostgreSQL dừng, POST 500 → 200, đơn 10003 |
| [INC-003](../incidents/INC-003.md) | [17:51:26–28](INC-003.png) | SAN wrong.lab, curl 60 → SAN đúng, 200 |
| [INC-004](../incidents/INC-004.md) | [17:30:29–36 · transcript](INC-004.png) | Timer gặp Permission denied, khôi phục quyền và restore 258 ms |
| [INC-005](../incidents/INC-005.md) | [17:51:40–41](INC-005.png) | Loopback 100% → 1%, ổ gốc 11% |
| [INC-006](../incidents/INC-006.md) | [17:51:43–17:52:19](INC-006.png) | JAR chạy port 8081, rollback đúng đường dẫn ban đầu, 200 |

## Giao diện

Ảnh toàn trang của ứng dụng đã triển khai. Playwright chạy Chromium headless trên Windows, chuyển yêu cầu tới Nginx qua HTTPS bằng Node với CA lab. Không dùng dữ liệu giả lập trong trình duyệt. Các bản ghi do script seed và các lần kiểm thử tạo ra.

[Desktop sáng](ui-1440.png) · [Desktop tối](ui-1280.png) · [Điện thoại](ui-390.png)

![Danh sách và lịch sử đơn 10004](ui-1440.png)

### Kiểm thử giao diện

Thiết kế tham khảo cách lọc danh sách của [Vantra trên Awwwards](https://www.awwwards.com/sites/vantra-featured-template).

- Bỏ các thành phần trang quảng cáo, biểu đồ và KPI không phục vụ thao tác. Dùng mã đơn thật, tổng tiền, thời điểm và lịch sử làm trọng tâm.
- Trạng thái có nhãn chữ, các nút có tên truy cập, hộp thoại có nút quay lại, hỗ trợ Escape và focus bàn phím. Chuyển trạng thái phải xác nhận.
- Kiểm tra 320, 390, 768, 1024, 1280 và 1440 px. Không thấy tràn ngang ở trang danh sách. axe-core không báo vi phạm theo các tag wcag2a, wcag2aa, wcag21aa trên ba ảnh giao diện chính. Kết quả này chưa bao phủ mọi hộp thoại hoặc mọi công nghệ hỗ trợ.
- Kiểm thử chuyển trang, tìm kiếm, lọc, thêm và bỏ dòng, tạo/sửa/xóa khách và vật tư thử, đặt đơn 10004 rồi hoàn tất. Các bản ghi danh mục thử đã xóa, đơn được giữ lại để đối chiếu.

## Rà soát và dashboard

[Dashboard bình thường](operations-1440.png) · [Màn hình nhỏ](operations-390.png) · [Khi JVM dừng](operations-outage.png) · [Phương pháp kiểm tra](../OPERATIONS.md)

[Kiểm tra phục hồi lúc 18:16](closure.png) · [Sổ phân loại và quy tắc chuyển cấp](../incidents/README.md). Đây là kiểm tra sau nâng cấp, không phải một lần gây lại cả sáu lỗi.
