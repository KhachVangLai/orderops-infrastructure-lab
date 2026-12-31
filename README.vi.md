# OrderOps · Sales Order Operations

Hướng dẫn vận hành OrderOps trên **Rocky Linux 10.3** (VirtualBox, 2 vCPU, RAM 4 GB, ổ 30 GB, bridged). Hệ thống dùng dữ liệu mô phỏng để kiểm thử Linux, HTTPS và phục hồi PostgreSQL.

[Dashboard](docs/OPERATIONS.md) · [Sổ sự cố](docs/incidents/README.md) · [Bằng chứng](docs/evidence/README.md)

```mermaid
flowchart LR
    W[Windows] -->|SSH key 22| V[Rocky Linux]
    W -->|HTTP 80 chuyển 308| N[Nginx]
    W -->|HTTPS 443 orderops.lab| N
    N -->|127.0.0.1:8080| A[Spring Boot 3 / Java 21]
    A -->|SCRAM 127.0.0.1:5432| P[(PostgreSQL 16)]
    T[systemd timers] --> H[Health / disk / TLS]
    H --> J[journal]
    T --> R[Daily report]
    R --> P
    R --> J
    T --> B[pg_dump + SHA-256]
    P --> B
    B --> D[(DB kiểm thử riêng)]
    D -->|đối chiếu đạt| M[Metrics + bản lưu 7 ngày]
    M -->|Windows kéo bằng scp| W
```

## [Mở OrderOps](https://orderops.lab/) · [Swagger](https://orderops.lab/swagger-ui/index.html) · [Ảnh 6 incident và GUI](docs/evidence/README.md)

![OrderOps ở chế độ tối](docs/evidence/ui-1280.png)

Chọn đơn theo mã hoặc tên khách, lọc theo trạng thái và mở chi tiết để xem dòng hàng, lịch sử hoặc chuyển bước. Trang Khách hàng và Vật tư hỗ trợ thêm, sửa và xóa. API GET /orders nhận q, status và page (từ 0), trả count và rows, tối đa 12 đơn mỗi trang.

## Truy cập lab đang chạy

Chỉ dùng trong LAN tin cậy. API cho phép thay đổi dữ liệu mà không cần đăng nhập. Không forward cổng ra Internet.

Tạo file orderops.local.json ở thư mục gốc, thay tên tài khoản và IPv4 mẫu bằng cấu hình lab. File này được Git bỏ qua.

```json
{"operator":"labadmin","server":"192.0.2.10"}
```

```powershell
. ./scripts/lab-config.ps1
./scripts/health.ps1
./scripts/pull.ps1
ssh "$vm"
```

Ánh xạ orderops.lab tới IP máy ảo trong hosts của Windows. Dùng hồ sơ trình duyệt riêng tin cậy CA công khai của lab. Nếu DHCP đổi IP, cập nhật hosts, cấu hình local và danh sách IP được phép xem dashboard.

```bash
curl --cacert /etc/orderops/ca.crt https://orderops.lab/actuator/health
curl --cacert /etc/orderops/ca.crt https://orderops.lab/orders/10002
systemctl list-timers 'orderops*'
sudo journalctl -u orderops-report -n 10
sudo journalctl -p err -b
```

## Nghiệp vụ và kiểm thử

- GET/POST `/customers` và `/materials`. PUT/DELETE theo `/{id}`. Khóa ngoại chặn xóa dữ liệu đang được dùng.
- POST `/orders` nhận `{"customerId":1,"items":[{"materialId":1,"quantity":2}]}`. GET `/orders/{id}` trả items, tổng theo đơn giá đã chốt và lịch sử.
- PATCH `/orders/{id}/status?status=CONFIRMED`. DRAFT → CONFIRMED → DELIVERED → COMPLETED. Chỉ DRAFT và CONFIRMED được CANCELLED. Đơn trống không được xác nhận. Không có API sửa dòng hàng sau khi tạo.
- Tại `app/` dùng JDK 21 và `./mvnw clean package` (Windows dùng `.\mvnw.cmd clean package`). Bảy test H2 kiểm tra sáu luật và truy vấn danh sách. Trên VM chạy `python3 scripts/smoke.py` sau seed để thử HTTPS với PostgreSQL thật. Mỗi lần chạy giữ lại một đơn hoàn tất.

## Dựng lại trên VM lab trống

Dùng Rocky Linux 10 với múi giờ Việt Nam. Chạy sudo từ tài khoản vận hành có nhóm chính riêng cùng tên. Xác nhận đăng nhập bằng SSH key ở phiên thứ hai trước khi chỉnh sshd. Giữ LF cho Bash và chỉ initdb, seed trên VM trống.

```bash
sudo dnf install -y nginx postgresql-server sysstat java-21-openjdk-devel git tar unzip openssl python3
sudo postgresql-setup --initdb
sudo systemctl enable --now postgresql nginx sysstat
sudo bash infra/bootstrap.sh
sudo bash infra/ssh-key.sh
sudo bash infra/network.sh
sudo bash infra/ops.sh
sudo systemctl enable orderops
/opt/orderops/scripts/deploy.sh app
sudo -u postgres psql orderops < scripts/seed.sql
sudo systemctl start orderops-backup
sudo systemctl start orderops-watch orderops-report
```

bootstrap tạo user nologin, role riêng và /etc/orderops/app.env của root (600). Không đưa file này hoặc khóa CA vào Git. network thay đổi zone public riêng cho VM. `sudo bash infra/renew.sh` cấp lại chứng chỉ 90 ngày và reload Nginx. `sudo /opt/orderops/scripts/rollback.sh` yêu cầu có bản trước. Rollback chỉ đổi JAR, cần kiểm tra tương thích migration.

## Lịch và phục hồi

| Giờ Việt Nam | Công việc | Bằng chứng |
|---|---|---|
| 00:05 | Tổng đơn chuyển COMPLETED ngày hôm trước | journal orderops-report |
| 00:10 và 12:10 | Snapshot → dump → restore → kiểm tra → retention | journal orderops-backup và metrics |
| Sau boot 2 phút, mỗi 5 phút | Dịch vụ, HTTP/S, DB, block/inode, TLS, backup | journal orderops-watch và tag orderops-health |
| 00:25 và 12:25, Windows OrderOps-Pull | Kéo bản mới nhất, kiểm SHA-256 | backups/ trên Windows, ngoài Git |

```bash
cd /var/backups/orderops
id=$(ls -1 | grep -E '^[0-9]{8}T[0-9]{6}Z$' | tail -1)
cat "$id/metrics"
sudo -u postgres /opt/orderops/scripts/restore.sh "$PWD/$id"
```

Tên thư mục theo UTC. Restore tạo DB tạm riêng rồi drop đúng DB đó. Bản chưa kiểm chứng nằm trong thư mục ẩn. Chỉ cập nhật `last` sau khi khớp số hàng năm bảng, tổng giá trị và không có orphan. Ngưỡng lỗi là mất kết nối, HTTP bất thường, service lỗi, dung lượng hoặc inode trên 80%, thời hạn TLS dưới 14 ngày hoặc 24 giờ chưa có backup tốt.

## Giới hạn

Task Scheduler chạy scripts/pull.ps1 trong phiên đăng nhập Windows. Kiểm tra LastRunTime, LastTaskResult và độ mới của bản sao. Bản sao trên cùng máy vật lý không bảo vệ được khi mất cả máy. Lab không có PITR, HA hay SLA.

## Dashboard vận hành

Mở [Vận hành](https://orderops.lab/ops/) từ máy Windows lab. Mỗi 30 giây systemd tạo mẫu độc lập với JVM. Chỉ cho phép địa chỉ Windows đã khai báo và loopback. Cảnh báo cũ vẫn hiện sau phục hồi. Khi dựng lại, thực hiện [các bước cài dashboard](docs/OPERATIONS.md) sau phần cài VM. Nếu không mở được, kiểm tra IP máy Windows, Nginx và journal của orderops-snapshot.
