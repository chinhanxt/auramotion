# Máy dev1 (server chạy thử)

Repo: `~/projects/auramotion`, nhánh `v2`. Code lấy từ GitHub, không có bí mật nào trong repo.

## Dịch vụ (systemd, tự chạy khi mở máy)
- `auramotion-muse2api`: muse2api của Muse (cổng 18610).
- `auramotion-muse-vpn`: VPN ra Nhật hoặc Mỹ, chỉ cho Muse (`scripts/muse-vpn.sh run`, proxy `127.0.0.1:18615`). Muse không cho tạo video từ IP Việt Nam.
- `auramotion-app`: Next.js (cổng 3000).
- `auramotion-worker`: worker BullMQ.
- `auramotion-ngrok`: tunnel ngrok với domain cố định.
- Unit nằm ở `~/deploy/`. Docker (Postgres, Redis) chạy với `restart: unless-stopped`.

## Đăng nhập và công cụ AI
- **Google (agy):** server đọc token từ `AGY_HOME=data/agy-home` (tệp `antigravity-oauth-token`, `installation_id`, `settings.json`), không dùng `~/.gemini` vì agy chạy trên desktop (keyring) có thể xóa tệp token ở đó. Đăng nhập lại: chép 3 tệp trên từ `~/.gemini/antigravity-cli` (hoặc `data/agy-acp/gemini-0/antigravity-cli`) vào `data/agy-home` rồi restart app + worker.
- `~/deploy/agy-wrapper.sh` đặt `SSH_CONNECTION` (token dạng tệp) và `AGY_CLI_DISABLE_AUTO_UPDATE=true`: bản agy mới có thể đổi tên model (1.5.25 chỉ còn `gemini-4-hydrogen-*`), cập nhật thì sửa `ai_roles` và model ảnh agy ở trang admin.
- **IPv6:** đã tắt trong `/etc/sysctl.d/99-noipv6.conf` vì agy không gọi được Google qua IPv6.
- **Giọng đọc (VieNeu):** môi trường ở `~/Apps/vieneu-tts`, lệnh `~/.local/bin/vieneu-say`. Cần `onnxruntime<1.23`.
- **Muse:** tài khoản nạp qua `/admin/muse`, không lưu trong repo. muse2api tự gia hạn phiên 10 phút/lần (máy tắt bao lâu cũng được, bật lại tự gia hạn). Phiên chết khi `hatch_sess` hết hạn: 30 ngày kể từ lần đăng nhập muse.ai, không gia hạn được → mỗi tháng xuất cookie mới:
  - Tự nạp: lưu file `cookies-muse.ai-*.json` vào `~/Downloads` (đổi bằng `MUSE_COOKIE_DIR`), cron 5 phút nạp file mới nhất vào tài khoản khớp cookie thiết bị (1 tài khoản thì nạp vào nó). Kết quả hiện ở `/admin/muse`.
  - Nạp tay: `/admin/muse` → menu tài khoản → Cập nhật cookie.
  - `/admin/muse` báo khi phiên còn dưới 5 ngày, hết hạn hoặc hỏng.
- **Đồng hồ:** máy chạy cả Windows (RTC theo giờ địa phương) nên lúc bật máy nhanh 7 tiếng tới khi NTP đồng bộ; cron của worker tự lập lịch lại khi khởi động và khi đồng hồ nhảy.

## Cấu hình `.env` (không commit)
- `APP_URL`: domain ngrok của máy.
- `AGY_BIN`: `~/deploy/agy-wrapper.sh`.
- `CODEX_BIN`: `~/.local/bin/codex`.
- `VIENEU_BIN`: `~/.local/bin/vieneu-say`.
- `AGY_HOME`: `/home/luongluu/projects/auramotion/data/agy-home`.

## Ngrok
- Authtoken nằm ở `~/.config/ngrok/ngrok.yml`, quyền chỉ chủ sở hữu đọc được. Không đưa vào repo.

## VPN cho Muse
`.env` của AuraMotion và môi trường của `auramotion-muse2api` cần cùng các biến `MUSE2API_BROWSER_PROXY=http://127.0.0.1:18615`, `MUSE2API_VIDEO_COUNTRY=JP,US` (kèm `MUSE_VPN_PORT=18615`, `MUSE_VPN_COUNTRIES=JP,US`). Unit `/etc/systemd/system/auramotion-muse-vpn.service`:
```ini
[Unit]
Description=AuraMotion: VPN cho Muse
After=docker.service network-online.target
Wants=network-online.target
Before=auramotion-muse2api.service

[Service]
User=luongluu
WorkingDirectory=/home/luongluu/projects/auramotion
ExecStart=/usr/bin/bash scripts/muse-vpn.sh run
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```
Xem: `journalctl -u auramotion-muse-vpn -n 20`, `bash scripts/muse-vpn.sh status`. Có WireGuard riêng (máy chủ Nhật hoặc Mỹ) thì lưu vào `data/vpn/us.conf` rồi restart dịch vụ này.

Relay miễn phí giới hạn số phiên theo IP mạng: nối lại dồn dập sẽ bị `AUTH_FAILED` một lúc. Tránh restart dịch vụ này liên tục, và máy cùng mạng nên dùng chung 1 đường ra.

## Cập nhật code
```bash
cd ~/projects/auramotion
git pull --ff-only
npx next build
sudo systemctl restart auramotion-app auramotion-worker
```
