# 4 tính năng AI mới (nhánh v2)

| Tính năng | Ở đâu | Chạy bằng |
|---|---|---|
| Chọn 1 trong 3 ảnh trước khi ra video | `/studio/video`, nút **3 ảnh trước** | `POST /api/jobs/keyframes` (+ `/quote`): 3 job ảnh cùng `pickGroup`; chọn ảnh → job video với `inputUrl` = ảnh đó |
| AI cắt video theo câu lệnh | `/studio/edit` → chọn clip video → **AI cắt theo câu lệnh** | `POST /api/ai/cut`: `rea-video tiles` rút khung có mốc giây → AI Gateway (agy ACP / codex `-i`) xem ảnh → điểm vào/ra |
| Video bán hàng một chạm | `/studio/sales` (tab **Bán hàng**) | Story có `product`: ảnh sản phẩm làm khung đầu mọi cảnh, giọng đọc tên/giá/ý chính, lớp chữ HyperFrames phủ lên bản ghép |
| Bắt chước phong cách video mẫu | `/studio/story` → nút **Video mẫu** | Story có `reference`: `rea-video decompose` tách cảnh → AI xem 4 khung/cảnh → kịch bản cùng nhịp, góc máy, ánh sáng, màu |

AI xem ảnh: `aiText({ images: [đường dẫn] })`. Muse chat không nhận ảnh nên chuỗi tự chuyển sang agy/codex.
Chuỗi `writer` (AI cắt) và `story` (video mẫu) phải có ít nhất một mắt xích agy hoặc codex.

## Cài trên máy chủ (sau khi pull)

```bash
cd ~/projects/auramotion
git pull --rebase origin v2
npm ci                                   # thêm gsap (HyperFrames dùng bản offline)
tools/rea/install.sh                     # in ra REA_VIDEO_BIN=… → thêm vào .env
# HyperFrames cần Chrome: dùng google-chrome có sẵn, hoặc
#   npx @puppeteer/browsers install chrome-headless-shell@stable  rồi đặt HYPERFRAMES_BROWSER_PATH
npx -y hyperframes@0.10.33 --version     # tải sẵn CLI (bản ghim trong src/server/engines/overlay.ts)
NODE_OPTIONS=--max-old-space-size=2560 npx next build > data/logs/build.log
sudo -n systemctl restart auramotion-app auramotion-worker
```

`.env` mới: `REA_VIDEO_BIN` (trống = `rea-video` trong PATH), `HYPERFRAMES_BIN` (trống = `npx -y hyperframes@0.10.33`).

## Thông số đo trên máy dev

- AI cắt: video 6 giây → 25 khung, agy `gemini-4-hydrogen-low` trả điểm cắt sau khoảng 6 giây.
- Lớp chữ HyperFrames: 10 giây video 1080×1920 dựng mất khoảng 33 giây, đỉnh khoảng 650 MB RAM (2 worker Chrome).
- Video mẫu: 14 giây, 4 cảnh → `decompose` 35 giây (khoảng 300 MB RAM) + AI viết kịch bản khoảng 15 giây.
