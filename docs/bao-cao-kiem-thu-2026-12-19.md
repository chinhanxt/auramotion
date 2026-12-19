# Báo Cáo Kiểm Thử Toàn Diện Hệ Thống AuraMotion (Playwright E2E)

- **Ngày thực hiện**: `2026-12-19` (`12:06 – 12:40 GMT+7`)
- **Máy chủ mục tiêu**: `luongluu@10.15.85.84` (`luongluu-Predator-PHN16-71`, cổng nội bộ `http://10.15.85.84:3000`, cổng công khai `https://dainty-tactical-plywood.ngrok-free.dev`)
- **Phiên bản mã nguồn**: Nhánh `v2`, commit `d0f70ee` (đồng bộ trên cả 3 nơi: Máy local `/home/chinhan/projects/auramotion`, GitHub `origin/v2` và Server `luongluu`)
- **Công cụ kiểm thử**: Python Playwright (`Google Chrome Headless 151.0.7922.137`, độ phân giải `1440×900`, múi giờ `Asia/Ho_Chi_Minh`, ngôn ngữ `vi-VN`) kết hợp đối chiếu trực tiếp cơ sở dữ liệu PostgreSQL, Redis, `muse2api` log và `ffprobe`.
- **Thư mục lưu ảnh chụp bằng chứng**: [`docs/screenshots/test-2026-12-19/`](./screenshots/test-2026-12-19/) (**52 ảnh chụp màn hình thực tế**).

---

## 1. Bảng tổng hợp kết quả kiểm thử

| STT | Hạng mục / Luồng kiểm thử | Mã đối tượng thực tế (DB) | Thời gian đo | Kết quả | Ghi chú thực tế |
|---|---|---|---|---|---|
| 1 | Trang công khai (`/`, `/pricing`, `/login`, `/register`, `/forgot-password`) | — | `< 1.2s / trang` | **ĐẠT (PASS)** | Toàn bộ trang tải HTTP `200`, giao diện hiển thị đúng. |
| 2 | Tự nạp & Cập nhật thủ công Cookie Muse lúc 12:06 (`/admin/muse`) | `acc_4b8da458b7` (`Muse`) | Cron `< 1p` · UI `19.63s` | **ĐẠT (PASS)** | File `cookies-muse.ai-2026-12-19.json` được cron tự nạp lúc `12:06:59` và test nạp lại qua modal UI thành công (`Hoạt động`, hạn `30 ngày`, `Free plan 0%`). |
| 3 | **[Luồng Muse]** Chạy thử `Muse Chat` trên Admin TestBench | `POST /api/admin/ai/test` | `7.20s` (`7202 ms`) | **ĐẠT (PASS)** | `Muse Chat` sinh JSON prompt chuẩn cho ý tưởng tiếng Việt. |
| 4 | **[Luồng Muse]** Tạo ảnh đơn hoàn toàn bằng Muse (`Muse Chat` → `Muse Image`) | Job `cmxtz0h480001tihy6rgzww9m` | `114s` (`writer 10.2s`, `engine 20.2s`) | **ĐẠT (PASS)** | Tắt fallback để ép 100% Muse; xuất ảnh WebP thật (`23.6 KB`), trừ đúng `1 Credit`. |
| 5 | **[Luồng Muse]** Tính năng F1: Tạo **3 ảnh khung đầu** bằng Muse (`/studio/video`) | `cmxtz37tp0004tihy8i0kgix9`<br>`cmxtz37ty0007tihyg9m4rpvz`<br>`cmxtz37u5000atihybkstrvzt` | `53.9s` (cả 3 ảnh song song) | **ĐẠT (PASS)** | Cả 3/3 ảnh trà sen hoàn tất `SUCCEEDED` bằng `Muse Image`, lưới chọn khung đầu hoạt động mượt. |
| 6 | **[Luồng Muse]** Chọn ảnh 1 → Quay Video bằng `Muse Video` | Job `cmxtz4fi6000dtihydne1pb34` | `208.9s` (`writer 7.55s`) | **CHẶN VÙNG UPSTREAM (`REGION_BLOCKED`)** | `Muse Chat` viết prompt và gửi `POST /v1/videos` thành công, nhưng `muse.ai` từ chối tạo video do IP máy chủ ở VN (`loc=VN`, `warp=off`). Cơ chế bảo vệ của AuraMotion hoạt động **ĐÚNG 100%**: tự hoàn trả đủ `3 Credit`, bật cờ `Video đang bị chặn` để chặn lỗi dây chuyền ở `/studio/video` & `/studio/sales`, và nút **Gỡ chặn** ở `/admin/muse` hoạt động chuẩn. |
| 7 | **[Luồng Muse]** Lập kịch bản Story 2 cảnh bằng `Muse Chat` (`/studio/story`) | Story `st60905359842c4ffdb06ada` | `6.8s` | **ĐẠT (PASS)** | Lập xong kịch bản *"Giọt sương trên lá sen hồ Tây"* (`READY`, 2 cảnh, trừ `0.5 Credit`). |
| 8 | **[Luồng agy]** Cấu hình `agy` ACP, kiểm tra pool 3 tài khoản Google & TestBench | `geminipro15102005` + 2 TK phụ | `5.12s` (`5121 ms`) | **ĐẠT (PASS)** | Tiến trình ACP sống (`1 tiến trình · 1 phiên`), cả 3 tài khoản Google hiện thanh quota trực tiếp. |
| 9 | **[Luồng agy]** Tạo ảnh bằng Google `Hydrogen` + **Viết trước (Prewrite Cache)** | Job `cmxtzdvme000htihy9r43igje` | `26.1s` (`cache: true`, `engine 21.5s`) | **ĐẠT (PASS)** | Prewrite hoàn tất ngay khi gõ xong; bấm **Tạo** lấy thẳng prompt từ cache, xuất ảnh JPEG sắc nét. |
| 10 | **[Luồng agy]** Tính năng F4: Bắt chước phong cách **Video mẫu** (`rea-video` + `agy` Vision) | Story `st6b9b2c0f7a9f4d7bb36ba7` | `13.0s` | **ĐẠT (PASS)** | Tải video mẫu `2.34 MB` → `rea-video decompose` tách cảnh → Gateway tự chuyển từ `Muse Chat` sang `agy` ACP Vision đọc khung hình → sinh kịch bản *"Giày Trắng Nắng Sớm"* đúng nhịp kéo lùi máy của video mẫu. |
| 11 | **[Luồng agy]** Tính năng F2: **AI cắt video theo câu lệnh** (`/studio/edit`) | Clip từ `cmxnc7tqf000dtifsy9i323ka` | `8.2s` | **ĐẠT (PASS)** | `rea-video tiles` + `agy` Vision tự điền `1.5s → 3.5s` kèm giải thích tiếng Việt chính xác nội dung cảnh đèn lồng & cầu đá. |
| 12 | **[Hậu kỳ]** Nghe thử giọng **VieNeu-TTS** khớp mốc giờ & Xuất video ghép có phụ đề + nhạc | Job `cmxtzjqky000ltihymrcd1utj` | Nghe thử `9.19s` · Xuất `13.3s` | **ĐẠT (PASS)** | `ffprobe` xác nhận file MP4 đầu ra: `H.264 1080×1920 + AAC audio, dài 5.40s, 2.35 MB`, không treo FFmpeg. |
| 13 | Các trang User còn lại (`/explore`, `/library`, `/credits`, VietQR, `/profile`) | Đơn thử `cmxtzkehy000otihycf3mads0` | `< 1.5s / trang` | **ĐẠT (PASS)** | Tạo đơn `100 Credit` (`49.000đ`) hiện đúng mã QR Vietcombank & mã nội dung `AMK1NEVHWJ` (đã hủy dọn sạch sau khi chụp). |
| 14 | Toàn bộ **16 trang Quản trị Admin** (`/admin/*`) | 16 route + chi tiết User | `< 1.8s / trang` | **ĐẠT (PASS)** | 16/16 trang trả HTTP `200`, cả 5 engine trên Dashboard (`Muse`, `Google`, `OpenAI`, `VieNeu`, `ffmpeg`) đều xanh **`OK`**. |

---

## 2. Chi tiết quá trình kiểm thử & Bằng chứng ảnh chụp màn hình

### 2.1. Kiểm tra các trang Công khai & Xác thực

Toàn bộ các trang không cần đăng nhập tải nhanh, bố cục và phông chữ tiếng Việt hiển thị chuẩn:

| Trang chủ (`/`) | Bảng giá (`/pricing`) |
|---|---|
| ![Landing](./screenshots/test-2026-12-19/01-public-landing.png) | ![Pricing](./screenshots/test-2026-12-19/02-public-pricing.png) |

| Đăng nhập (`/login`) | Đăng ký (`/register`) | Quên mật khẩu (`/forgot-password`) |
|---|---|---|
| ![Login](./screenshots/test-2026-12-19/03-public-login.png) | ![Register](./screenshots/test-2026-12-19/03b-public-register.png) | ![Forgot](./screenshots/test-2026-12-19/03c-public-forgot-password.png) |

---

### 2.2. Cập nhật & Xác minh Cookie Muse lúc 12:06 trên máy `luongluu`

- **Phát hiện file**: Tìm thấy `/home/luongluu/Downloads/cookies-muse.ai-2026-12-19.json` (`12.719 bytes`, xuất lúc `12:06` ngày `19/12/2026`, chứa đủ `hatch_sess` hạn `1800248794` = 30 ngày và `hatch_native_auth_device`).
- **Kiểm chứng cơ chế tự động (Cron 5 phút)**: Đúng `12:06:59`, tiến trình `auramotion-worker` đã tự động phát hiện và nạp file này vào tài khoản `Muse (acc_4b8da458b7)`, đưa trạng thái từ `invalid (HTTP 401)` về `active`.
- **Kiểm chứng cơ chế nạp thủ công trên UI (`/admin/muse`)**: Dùng Playwright mở menu `Thao tác (⋯)` → **Cập nhật cookie** → dán nội dung file JSON → bấm **Cập nhật**. Sau `19,63 giây` làm mới phiên với `muse.ai`, hệ thống báo toast xanh **`"Đã cập nhật cookie, phiên hoạt động"`**, `muse2api 0.4.0` báo **Sẵn sàng** (`1/1 tài khoản khả dụng`, `Phiên: còn 30 ngày`, `Quota: Free plan 0% · reset Dec 21`).

| Hộp thoại dán JSON cập nhật Cookie | Trạng thái sau khi cập nhật thành công |
|---|---|
| ![Modal Cookie](./screenshots/test-2026-12-19/05-admin-muse-update-cookie-modal.png) | ![Muse Active](./screenshots/test-2026-12-19/06-admin-muse-cookie-updated.png) |

---

### 2.3. Kiểm thử LUỒNG 1 — Hệ thống dựa hoàn toàn vào MUSE

Để đảm bảo kết quả của Luồng 1 hoàn toàn do **Muse** xử lý từ khâu ngôn ngữ đến khâu sinh media (không có bất kỳ bước nào rơi sang Google `agy` hay OpenAI `codex`), Playwright đã cấu hình trên Admin:
1. Tại **`/admin/ai`**: Đặt chuỗi `AI viết prompt (writer)` và `Lập kịch bản Story (story)` chỉ gồm duy nhất 1 mắt xích **`Muse Chat`**. Chạy kiểm tra API TestBench với `provider="muse"` trả về prompt hoàn chỉnh sau **`7.202 ms`**.
2. Tại **`/admin/settings`**: Bật **`Muse trước`**, đồng thời **tắt tạm công tắc dự phòng** (`Muse lỗi thì chạy lại bằng model khác = Tắt`) để nếu Muse lỗi hệ thống sẽ báo lỗi ngay chứ không âm thầm chuyển sang `agy`.

| Cấu hình Vai trò AI thuần Muse (`/admin/ai`) | Cấu hình Định tuyến ảnh thuần Muse (`/admin/settings`) |
|---|---|
| ![Pure Muse Roles](./screenshots/test-2026-12-19/07-admin-ai-pure-muse-roles.png) | ![Pure Muse Settings](./screenshots/test-2026-12-19/08-admin-settings-pure-muse.png) |

#### Bước M1 — Tạo ảnh đơn bằng Muse (`/studio/image`)
- **Đầu vào**: Ý tưởng *"Chai nước hoa thủy tinh hổ phách sang trọng đặt trên phiến đá đen nhám, tia nắng hoàng hôn chiếu xiên"*, bật `Muse viết · Tự chọn`, model `Muse Image`, tỷ lệ `1:1`.
- **Kết quả thực tế**: Job `cmxtz0h480001tihy6rgzww9m` hoàn tất **`SUCCEEDED`**. Thẻ **Luồng xử lý (Trace)** tại `/library/cmxtz0h480001tihy6rgzww9m` ghi nhận:
  - Chọn skill: `image-product-hero` (`5,1s`)
  - AI viết: **`Muse Chat`** (`10,2s` xử lý chữ + chờ slot)
  - Engine thực thi: **`Muse Image`** (`20,2s`) → Xuất file `/media/results/.../0.webp`.

| Soạn ý tưởng trên `/studio/image` | Chi tiết ảnh thành phẩm & Trace 100% Muse |
|---|---|
| ![Muse Image Composer](./screenshots/test-2026-12-19/09a-muse-image-composer.png) | ![Muse Image Trace](./screenshots/test-2026-12-19/10-muse-image-detail-trace.png) |

#### Bước M2 — Tính năng F1: Tạo 3 ảnh khung đầu → Chọn 1 ảnh để Muse quay Video (`/studio/video`)
- **Giai đoạn sinh 3 ảnh khung đầu**: Bật nút **`3 ảnh trước`**, nhập ý tưởng *"Tách trà sen sứ trắng bốc khói nhẹ trên bàn gỗ bên cửa sổ nắng sớm, máy quay tiến chậm"*, tỷ lệ `9:16`, bấm **`3 ảnh (3 Credit)`**.
  - Hệ thống tạo đồng thời 3 job `Muse Image` (`cmxtz37tp0004tihy8i0kgix9`, `cmxtz37ty0007tihyg9m4rpvz`, `cmxtz37u5000atihybkstrvzt`).
  - Sau **`53,9 giây`**, cả **3/3 ảnh đều `SUCCEEDED`** và hiển thị sắc nét trong khung **"Chọn 1 ảnh làm khung đầu"**.
- **Giai đoạn chọn ảnh 1 → Quay Video Muse**: Playwright bấm trực tiếp vào ảnh số 1 (`"Tạo video từ ảnh này"`).
  - Hệ thống tạo job `Muse Video` mã `cmxtz4fi6000dtihydne1pb34` gắn đúng `inputUrl` là bức ảnh số 1; `Muse Chat` chọn skill `video-animate-still` và viết xong prompt tiếng Anh trong **`7,55 giây`**, sau đó `muse2api` gửi yêu cầu tạo video (`task_5416e825b90f4893`).
  - **Phản hồi thực tế từ máy chủ `muse.ai`**: Do máy chủ `luongluu` đang truy cập trực tiếp từ IP Việt Nam (`cloudflare trace: loc=VN, warp=off`), `muse.ai` trả tin nhắn văn bản từ chối tính năng tạo video theo vùng địa lý:
    > *"I can't attach a final video file, chinhan — no video was generated, because video generation isn't available for your account in your country or region."*
  - **Kiểm chứng cơ chế tự bảo vệ của AuraMotion**:
    1. Worker bắt đúng mã lỗi **`REGION_BLOCKED`**, hiển thị thông báo tiếng Việt rõ ràng tại trang chi tiết: *"Tạo thất bại: tài khoản Muse không được tạo video ở khu vực này. Credit đã được hoàn."* và **hoàn trả đủ 3 Credit** về ví người dùng (`674 Credit` giữ nguyên).
    2. Hệ thống tự động bật cờ khóa an toàn `videoBlocked` để hiển thị cảnh báo *"Video Muse tạm không khả dụng"* tại `/studio/video` và `/studio/sales` (vô hiệu hóa nút `Tạo video bán hàng` để khách không bấm mất thời gian chờ vô ích).
    3. Tại `/admin/muse`, biểu ngữ đỏ **"Video đang bị chặn"** hiện rõ nguyên nhân gốc kèm nút **`Gỡ chặn`**; Playwright bấm **`Gỡ chặn`** đã xóa cờ thành công ngay lập tức.

| 3 ảnh khung đầu do Muse tạo thành công (`53.9s`) | Chi tiết job Video ghi nhận `REGION_BLOCKED` & hoàn Credit |
|---|---|
| ![3 Keyframes Ready](./screenshots/test-2026-12-19/11b-muse-video-3keyframes-ready.png) | ![Muse Video Region Blocked](./screenshots/test-2026-12-19/13-muse-video-detail-trace.png) |

| Cảnh báo tự động bảo vệ tại `/studio/sales` | Cảnh báo & Nút `Gỡ chặn` tại `/admin/muse` |
|---|---|
| ![Sales Blocked Guard](./screenshots/test-2026-12-19/14-muse-sales-composer-filled.png) | ![Admin Muse Video Blocked](./screenshots/test-2026-12-19/15a-admin-muse-video-blocked-alert.png) |

#### Bước M3 — Lập kịch bản Story đa cảnh bằng Muse Chat (`/studio/story`)
- Ngay cả khi video bị giới hạn vùng, trang `/studio/story` vẫn cho phép lập kịch bản bình thường.
- Nhập ý tưởng *"Hành trình giọt sương buổi sớm trên lá sen hồ Tây khi nắng lên"* (2 cảnh, `9:16`) → **`Muse Chat`** lập xong kịch bản Story `st60905359842c4ffdb06ada` (**"Giọt sương trên lá sen hồ Tây"**) chuyển sang trạng thái **`Sẵn sàng quay (READY)`** chỉ trong **`6,8 giây`**.

![Pure Muse Story Plan](./screenshots/test-2026-12-19/16-muse-story-plan-ready.png)

---

### 2.4. Kiểm thử LUỒNG 2 — Hệ thống dựa vào Google `agy` (Antigravity) & Tổ hợp Đa phương thức / Hậu kỳ

Playwright chuyển cấu hình hệ thống sang luồng vận hành chuẩn kết hợp **`agy` ACP** và cơ chế dự phòng **Muse → `agy`**:
- Chuỗi `writer` & `story`: `Google (gemini-4-hydrogen-low)` → `OpenAI (gpt-6-luna)` → `Muse Chat`.
- Định tuyến ảnh (`/admin/settings`): Bật **`Muse trước`** + Bật **`Muse lỗi thì chạy lại bằng model khác`** (`Model dự phòng: Tự chọn Google đầu tiên hợp tỷ lệ`).
- Kiểm tra `/admin/ai`: Pool 3 tài khoản Google (`geminipro15102005@gmail.com` **Đang dùng** 100% quota tuần, `tuananhce004@gmail.com` 99% quota, `aichat15102005@gmail.com`) hoạt động qua tiến trình `ACP` thường trực; chạy thử trên khung **Chạy thử** đạt tốc độ **`5,3 giây`** (`Phiên 29 ms · Model 5,2 s`).

| Quản trị Đa tài khoản Google `agy` & TestBench (`/admin/ai`) | Cấu hình Định tuyến ảnh Muse → `agy` (`/admin/settings`) |
|---|---|
| ![Admin AI agy](./screenshots/test-2026-12-19/17-admin-ai-agy-accounts-and-testbench.png) | ![Admin Settings Routing](./screenshots/test-2026-12-19/18-admin-settings-default-routing.png) |

#### Bước A1 — Tạo ảnh bằng Google `Hydrogen` kết hợp Viết trước (Prewrite Cache) (`/studio/image`)
- Mở danh sách Model tại `/studio/image`, chọn model Google **`Hydrogen · Nhanh`** (`agy:gemini-4-hydrogen-low:IMAGE`).
- Nhập ý tưởng *"Ly cà phê sữa đá phin nhôm trên bàn gỗ ngoài ban công Sài Gòn, nắng mai trong trẻo"* và dừng gõ ~6 giây: mở menu `Google viết` thấy bản prompt tiếng Anh đã ở trạng thái **`Sẵn sàng`** (viết trước thành công).
- Bấm **`Tạo`**: Job `cmxtzdvme000htihy9r43igje` hoàn tất **`SUCCEEDED` sau `26 giây`**. Trang chi tiết `/library/cmxtzdvme000htihy9r43igje` chứng minh thẻ `AI viết` gắn nhãn **`cache`** (lấy tức thì từ Prewrite không phải viết lại) và `Engine: Google · Hydrogen · Nhanh` vẽ ra bức ảnh cà phê phin Sài Gòn cực kỳ chi tiết.

| Xem trước bản thảo Prewrite `Sẵn sàng` ngay trong Popover | Ảnh thành phẩm & Trace xác nhận `cache` + `Google Hydrogen` |
|---|---|
| ![agy Prewrite](./screenshots/test-2026-12-19/19b-agy-prewrite-popover.png) | ![agy Image Detail](./screenshots/test-2026-12-19/20-agy-image-detail-trace.png) |

#### Bước A2 — Tính năng F4: Bắt chước phong cách Video mẫu (`rea-video decompose` + `agy` Vision) (`/studio/story`)
- Tại `/studio/story`, bấm nút **`Video mẫu`** và tải lên file video MP4 thật (`2,34 MB`, cảnh chiếc đèn lồng đỏ với chuyển động máy quay kéo lùi mượt qua thành cầu đá).
- Nhập chủ đề mới hoàn toàn khác: *"Đôi giày sneaker trắng đặt trên bậc thềm đá sáng sớm, nắng chiếu mềm"*, chọn `2 cảnh`, bấm **`Lập kịch bản`**.
- Sau **`13,0 giây`**, `rea-video decompose` tách cảnh video mẫu và AI Gateway tự động chuyển qua **`agy` ACP Vision** để đọc dải khung hình mẫu, trả về Story `st6b9b2c0f7a9f4d7bb36ba7` (**"Giày Trắng Nắng Sớm"** — `READY`) với Cảnh 1 *"Cận cảnh kéo lùi (Slow dolly out)"* và Cảnh 2 *"Lướt ngang ánh nắng (Slow pan right)"* tái hiện đúng chuyển động máy quay và tương phản sáng-tối của video gốc.

| Đính kèm `Theo mẫu: sample_ref_video.mp4` trên Composer | Kịch bản 2 cảnh sinh ra từ phong cách video mẫu (`13.0s`) |
|---|---|
| ![Ref Story Composer](./screenshots/test-2026-12-19/21a-agy-story-ref-composer.png) | ![Ref Story Ready](./screenshots/test-2026-12-19/21b-agy-story-ref-ready.png) |

#### Bước A3 — Tính năng F2: AI cắt video theo câu lệnh + Lồng tiếng VieNeu + Ghép hậu kỳ (`/studio/edit`)
1. **AI cắt video theo câu lệnh (`rea-video tiles` + `agy` Vision)**:
   - Đưa clip video đèn lồng vào timeline, nhập câu lệnh *"lấy đoạn chuyển động đẹp và rõ nét nhất ở giữa clip"* rồi bấm **`Cắt`**.
   - Sau **`8,2 giây`**, AI tự động điền **`Từ giây: 1.5` → `Đến giây: 3.5`** kèm nhận xét: *"1.5s → 3.5s · Đoạn giữa clip có chuyển động lùi máy mượt mà, chiếc đèn lồng và khung cảnh cầu đá hiện ra rõ nét."*
2. **Soạn lời thoại & Nghe thử giọng đọc VieNeu-TTS trực tiếp**:
   - Chọn giọng nữ miền Bắc **`Trúc Ly`**, nhập 2 câu thoại vào tab `Lời` và bấm **`Nghe thử giọng đọc`** trên khung xem trước.
   - Sau **`9,19 giây`**, VieNeu-TTS tổng hợp xong âm thanh thật (`✓ Có giọng đọc`) đồng bộ với phụ đề trên khung Preview.
3. **Xuất video hậu kỳ hoàn chỉnh (`ASSEMBLE`)**:
   - Chọn nhạc nền **`Lofi Chill`**, bật **`Phụ đề`**, bấm **`Xuất (4 Credit)`**.
   - Job `cmxtzjqky000ltihymrcd1utj` hoàn tất **`SUCCEEDED` chỉ trong `13,3 giây`** (không còn lỗi treo FFmpeg khi ghép giọng đọc). Kết quả `ffprobe` trên file `/media/results/.../cmxtzjqky000ltihymrcd1utj/0.mp4`: video **`H.264 1080×1920`** + âm thanh **`AAC`**, thời lượng **`5,40 giây`**, dung lượng **`2,35 MB`**.

| Kết quả `AI cắt theo câu lệnh` (`1.5s → 3.5s` trong `8.2s`) | Nghe thử giọng đọc VieNeu khớp phụ đề (`✓ Có giọng đọc`) |
|---|---|
| ![AI Cut Result](./screenshots/test-2026-12-19/22a-agy-edit-aicut-result.png) | ![VieNeu Preview](./screenshots/test-2026-12-19/22d-agy-edit-voice-preview-ready.png) |

| Danh sách Video đã ghép hoàn tất trên `/studio/edit` | Trang chi tiết Video ghép MP4 (`/library/cmxtzjqky000ltihymrcd1utj`) |
|---|---|
| ![Assembled Feed](./screenshots/test-2026-12-19/22f-agy-edit-assembled-feed.png) | ![Assembled Detail](./screenshots/test-2026-12-19/23-agy-edit-detail.png) |

---

### 2.5. Kiểm thử các phân hệ Người dùng (User) còn lại

Tất cả các màn hình phụ trợ của Người dùng đều hoạt động trơn tru, số liệu đồng bộ chính xác với sổ cái giao dịch:

| Khám phá (`/explore`) | Thư viện cá nhân (`/library`) |
|---|---|
| ![Explore](./screenshots/test-2026-12-19/24-user-explore.png) | ![Library](./screenshots/test-2026-12-19/25-user-library.png) |

| Ví Credit & Lịch sử giao dịch (`/credits`) | Hóa đơn nạp 100 Credit qua mã QR Vietcombank (`/credits/pay/...`) |
|---|---|
| ![Credits](./screenshots/test-2026-12-19/26a-user-credits.png) | ![VietQR Payment](./screenshots/test-2026-12-19/26b-user-payment-vietqr.png) |

| Hồ sơ cá nhân & Đổi mật khẩu (`/profile`) |
|---|
| ![Profile](./screenshots/test-2026-12-19/27-user-profile.png) |

---

### 2.6. Kiểm thử toàn bộ 16 màn hình Quản trị (Admin)

Playwright đã đi qua toàn bộ 16/16 mục trên thanh điều hướng Admin (cùng trang chi tiết người dùng `/admin/users/[id]`). Tất cả đều trả mã HTTP `200`, không phát sinh lỗi runtime:

| Tổng quan Dashboard (`/admin` — cả 5 Engine đều xanh `OK`) | Sơ đồ Luồng xử lý trực tiếp (`/admin/flow`) |
|---|---|
| ![Admin Dashboard](./screenshots/test-2026-12-19/28-admin-dashboard.png) | ![Admin Flow](./screenshots/test-2026-12-19/34-admin-flow-diagram.png) |

| Thư viện 50+ Skill (`/admin/skills`) | Theme & Camera Preset (`/admin/presets`) |
|---|---|
| ![Admin Skills](./screenshots/test-2026-12-19/29-admin-skills.png) | ![Admin Presets](./screenshots/test-2026-12-19/30-admin-presets.png) |

| Quản lý Story (`/admin/stories`) | Tuyển chọn Nổi bật (`/admin/featured`) |
|---|---|
| ![Admin Stories](./screenshots/test-2026-12-19/31-admin-stories.png) | ![Admin Featured](./screenshots/test-2026-12-19/32-admin-featured.png) |

| Danh mục Model (`/admin/models`) | Hàng đợi BullMQ (`/admin/queues`) |
|---|---|
| ![Admin Models](./screenshots/test-2026-12-19/33-admin-models.png) | ![Admin Queues](./screenshots/test-2026-12-19/35-admin-queues.png) |

| Nhật ký Tác vụ (`/admin/jobs`) | Danh sách Người dùng (`/admin/users`) |
|---|---|
| ![Admin Jobs](./screenshots/test-2026-12-19/36-admin-jobs.png) | ![Admin Users](./screenshots/test-2026-12-19/37a-admin-users.png) |

| Chi tiết Người dùng (`/admin/users/[id]`) | Cấu hình Gói thuê bao (`/admin/plans`) |
|---|---|
| ![Admin User Detail](./screenshots/test-2026-12-19/37b-admin-user-detail.png) | ![Admin Plans](./screenshots/test-2026-12-19/38-admin-plans.png) |

| Quy tắc Giá Credit (`/admin/credit-rules`) | Duyệt đơn Thanh toán (`/admin/payments`) |
|---|---|
| ![Admin Credit Rules](./screenshots/test-2026-12-19/39-admin-credit-rules.png) | ![Admin Payments](./screenshots/test-2026-12-19/40-admin-payments.png) |

| Kho Nhạc nền (`/admin/music`) |
|---|
| ![Admin Music](./screenshots/test-2026-12-19/41-admin-music.png) |

---

## 3. Kết luận & Khuyến nghị vận hành

1. **Trạng thái hệ thống sau kiểm thử**:
   - Đã khôi phục đầy đủ cấu hình vận hành tối ưu trên máy chủ `luongluu@10.15.85.84`: chuỗi AI ưu tiên `Google agy (ACP)` → `OpenAI codex` → `Muse Chat`; Định tuyến ảnh bật **`Muse trước`** kèm **`Muse lỗi thì chạy lại bằng model khác (Google agy)`**; cờ `videoBlocked` đã được gỡ sạch và đơn thanh toán VietQR tạo thử (`cmxtzkehy000otihycf3mads0`) đã được chuyển sang trạng thái `CANCELED` để không làm sai lệch báo cáo doanh thu.
2. **Độ ổn định của Cookie Muse mới (`cookies-muse.ai-2026-12-19.json`)**:
   - Cookie phiên `hatch_sess` còn hiệu lực đủ **30 ngày** (tới khoảng `18/01/2027`), cơ chế tự nạp từ `~/Downloads` và nạp tay qua `/admin/muse` đều hoạt động chính xác. `Muse Chat` và `Muse Image` (gồm cả tạo ảnh lẻ lẫn bộ 3 ảnh khung đầu) chạy ổn định, nhanh và chất lượng ảnh rất tốt.
3. **Lưu ý cần xử lý về vùng địa lý để quay `Muse Video`**:
   - Với IP mạng trực tiếp tại Việt Nam (`loc=VN`, không qua VPN/Proxy), phía `muse.ai` hiện chặn riêng tính năng xuất file Video (`REGION_BLOCKED`), trong khi Chat và Ảnh vẫn mở bình thường. Để mở khóa bước xuất Video từ `muse.ai` trên máy chủ `luongluu`, cần cho lưu lượng của dịch vụ `auramotion-muse2api` (hoặc máy chủ) đi qua VPN / Cloudflare WARP / Proxy tại quốc gia được `muse.ai` hỗ trợ tạo video (ví dụ Mỹ), sau đó bấm **`Gỡ chặn`** trong `/admin/muse`.
