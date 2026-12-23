# Hướng Dẫn Sử Dụng & Vận Hành Hệ Thống AuraMotion (User & Admin)

Tài liệu này hướng dẫn toàn diện cách sử dụng và vận hành hệ thống **AuraMotion** (nhánh `v2`) cho cả hai vai trò **Người dùng (User)** và **Quản trị viên (Admin)**, kèm quy trình chuẩn để lấy, cập nhật và duy trì **Cookie Muse** ổn định lâu dài.

---

## Mục lục

1. [Tổng quan kiến trúc & cơ chế hoạt động](#1-tổng-quan-kiến-trúc--cơ-chế-hoạt-động)
2. [Danh mục đầy đủ các chức năng hệ thống](#2-danh-mục-đầy-đủ-các-chức-năng-hệ-thống)
3. [Hướng dẫn sử dụng Nhánh Người dùng (User)](#3-hướng-dẫn-sử-dụng-nhánh-người-dùng-user)
   - [3.1. Tạo ảnh AI (`/studio/image`)](#31-tạo-ảnh-ai-studioimage)
   - [3.2. Tạo video AI & Chế độ "3 ảnh trước" (`/studio/video`)](#32-tạo-video-ai--chế-độ-3-ảnh-trước-studiovideo)
   - [3.3. Story đa cảnh & Bắt chước phong cách video mẫu (`/studio/story`)](#33-story-đa-cảnh--bắt-chước-phong-cách-video-mẫu-studiostory)
   - [3.4. Video bán hàng một chạm (`/studio/sales`)](#34-video-bán-hàng-một-chạm-studiosales)
   - [3.5. Ghép hậu kỳ, Lồng tiếng VieNeu & AI cắt video theo câu lệnh (`/studio/edit`)](#35-ghép-hậu-kỳ-lồng-tiếng-vieneu--ai-cắt-video-theo-câu-lệnh-studioedit)
   - [3.6. Thư viện cá nhân & Đọc thẻ Luồng xử lý Trace (`/library`)](#36-thư-viện-cá-nhân--đọc-thẻ-luồng-xử-lý-trace-library)
   - [3.7. Quản lý Ví Credit, Mua gói & Thanh toán VietQR (`/credits`, `/pricing`)](#37-quản-lý-ví-credit-mua-gói--thanh-toán-vietqr-credits-pricing)
   - [3.8. Khám phá (`/explore`) & Hồ sơ cá nhân (`/profile`)](#38-khám-phá-explore--hồ-sơ-cá-nhân-profile)
4. [Hướng dẫn sử dụng Nhánh Quản trị (Admin)](#4-hướng-dẫn-sử-dụng-nhánh-quản-trị-admin)
   - [4.1. Tổng quan & Tìm kiếm nhanh `Ctrl + K` (`/admin`)](#41-tổng-quan--tìm-kiếm-nhanh-ctrl--k-admin)
   - [4.2. Quản trị Muse & Slot (`/admin/muse`)](#42-quản-trị-muse--slot-adminmuse)
   - [4.3. Quản trị AI, Đa tài khoản Google `agy` / OpenAI `codex` & Vai trò AI (`/admin/ai`)](#43-quản-trị-ai-đa-tài-khoản-google-agy--openai-codex--vai-trò-ai-adminai)
   - [4.4. Cài đặt hệ thống & Định tuyến ảnh Muse → agy (`/admin/settings`)](#44-cài-đặt-hệ-thống--định-tuyến-ảnh-muse--agy-adminsettings)
   - [4.5. Quản lý Danh mục Model (`/admin/models`) & Luồng xử lý (`/admin/flow`)](#45-quản-lý-danh-mục-model-adminmodels--luồng-xử-lý-adminflow)
   - [4.6. Hàng đợi BullMQ (`/admin/queues`) & Nhật ký Tác vụ (`/admin/jobs`)](#46-hàng-đợi-bullmq-adminqueues--nhật-ký-tác-vụ-adminjobs)
   - [4.7. Quản lý Nội dung: Skill, Theme & Camera, Story, Nổi bật](#47-quản-lý-nội-dung-skill-theme--camera-story-nổi-bật)
   - [4.8. Quản lý Kinh doanh: Người dùng, Gói, Giá Credit, Thanh toán, Nhạc](#48-quản-lý-kinh-doanh-người-dùng-gói-giá-credit-thanh-toán-nhạc)
5. [Hướng dẫn lấy, cập nhật và duy trì Cookie Muse](#5-hướng-dẫn-lấy-cập-nhật-và-duy-trì-cookie-muse)

---

## 1. Tổng quan kiến trúc & cơ chế hoạt động

AuraMotion là nền tảng sáng tạo Ảnh, Video AI và Dựng hậu kỳ tự động chạy tập trung gồm:

- **Ứng dụng Web (`auramotion-app`)**: Giao diện Studio cho Người dùng và cổng Quản trị `/admin` (Next.js 15, cập nhật tiến độ thời gian thực qua SSE `/api/events`).
- **Worker nền (`auramotion-worker`)**: Xử lý 4 hàng đợi BullMQ chuyên biệt (`muse`, `cli`, `post`, `story`) kèm tiến trình định kỳ (`cron`).
- **3 Nguồn AI kết hợp linh hoạt**:
  1. **Muse (`auramotion-muse2api`)**: Cầu nối trình duyệt Chromium headless tới `muse.ai`, đảm nhiệm tạo **Video AI** (`Muse Video`), tạo **Ảnh AI** (`Muse Image`) và viết kịch bản/prompt (`Muse Chat`).
  2. **Google Antigravity (`agy`)**: Chạy qua tiến trình **ACP thường trực** (tốc độ phản hồi ~3–5 giây, hỗ trợ đọc ảnh Vision) để chọn Skill, viết prompt, phân tích cắt video, phân tích video mẫu và vẽ ảnh dự phòng/trực tiếp (`Hydrogen`). Hỗ trợ xoay vòng nhiều tài khoản Google tự động.
  3. **OpenAI (`codex`)**: Kênh dự phòng viết prompt/kịch bản, đọc ảnh (`codex exec -i`) và tạo ảnh cho gói Pro trở lên.
- **Tổ hợp Hậu kỳ nội bộ**:
  - **VieNeu-TTS (`vieneu-say`)**: Tổng hợp giọng đọc tiếng Việt tự nhiên đa vùng miền và nhân bản giọng nói (Voice Cloning) từ mẫu âm thanh 3–8 giây.
  - **rea-video**: Phân tích khung hình có mốc thời gian (`tiles`) để cắt video bằng câu lệnh và tách cảnh tự động (`decompose`) để bắt chước phong cách video mẫu.
  - **HyperFrames + GSAP**: Dựng lớp đồ họa chữ chuyển động (tên sản phẩm, giá, điểm nổi bật, thẻ kêu gọi mua hàng) phủ lên video bán hàng.
  - **FFmpeg (`tools/post/assemble.py`)**: Cắt ghép cảnh, tự động nén nhỏ nhạc nền khi có giọng đọc (sidechain ducking), đóng phụ đề khớp mốc giờ và chuẩn hóa đầu ra MP4.
- **Cơ chế bảo toàn Credit**: Khi bấm **Tạo**, hệ thống chỉ **tạm giữ (`hold`)** số Credit tương ứng. Chỉ khi file media vượt qua bước kiểm định `ffprobe` và lưu thành công thì Credit mới bị **trừ thật (`charge`)**; nếu job lỗi ở bất kỳ khâu nào, Credit được **hoàn trả tự động (`release`)** 100%.

---

## 2. Danh mục đầy đủ các chức năng hệ thống

### 2.1. Các trang Công khai & Xác thực

| Đường dẫn | Tên chức năng | Mô tả ngắn gọn |
|---|---|---|
| `/` | Trang chủ (Landing) | Giới thiệu nền tảng, trình diễn tác phẩm mẫu và ô nhập ý tưởng nhanh để chuyển thẳng vào Studio. |
| `/pricing` | Bảng giá công khai | So sánh quyền lợi, giới hạn job đồng thời, độ dài video tối đa và giá tháng/năm của 3 gói `Free`, `Pro`, `Ultra`. |
| `/login` | Đăng nhập | Đăng nhập bằng Email/Mật khẩu hoặc tài khoản Google OAuth (nếu bật). |
| `/register` | Đăng ký | Tạo tài khoản mới và tự động kích hoạt gói `Free` kèm Credit khởi tạo hàng tháng. |
| `/forgot-password` | Quên mật khẩu | Gửi liên kết đặt lại mật khẩu qua email. |
| `/reset-password` | Đặt lại mật khẩu | Thiết lập mật khẩu mới từ mã xác thực trong email. |

### 2.2. Nhánh Người dùng (User — 10 phân mục)

| Đường dẫn | Tên chức năng | Mô tả ngắn gọn |
|---|---|---|
| `/explore` | Khám phá | Thư viện trưng bày các ảnh và video nổi bật do Admin tuyển chọn; cho phép xem chi tiết prompt để học hỏi hoặc làm lại. |
| `/studio/image` | Studio Tạo ảnh | Tạo ảnh AI từ ý tưởng tiếng Việt (AI tự chọn Skill & viết prompt tiếng Anh, có viết trước Prewrite), hỗ trợ chọn Phong cách, Ảnh tham chiếu, tỷ lệ khung và số lượng ảnh. |
| `/studio/video` | Studio Tạo video & **3 ảnh trước** | Tạo video chuyển động 5s/10s bằng Muse; tích hợp chế độ **3 ảnh trước** giúp sinh 3 ảnh khung đầu để người dùng chọn 1 ảnh ưng ý nhất trước khi quay thành video. |
| `/studio/story` | Studio Story & **Video mẫu** | Lập kịch bản video nhiều cảnh (2–8 cảnh), quay song song hoặc nối cảnh liên hoàn, tự ghép thành phim; có nút **Video mẫu** để AI bắt chước nhịp cắt, góc máy và ánh sáng của video tham chiếu. |
| `/studio/story/[id]` | Chi tiết & Điều phối Story | Xem tiến độ lập kịch bản, chỉnh sửa tiêu đề/prompt từng cảnh, bấm quay toàn bộ hoặc quay lại từng cảnh lỗi, ghép hậu kỳ và tải video hoàn chỉnh. |
| `/studio/sales` | **Video bán hàng một chạm** | Tạo video quảng cáo sản phẩm trọn gói chỉ từ 1 ảnh sản phẩm + Tên + Giá + Ý chính + CTA: tự lập kịch bản, quay các cảnh, lồng giọng đọc VieNeu và phủ đồ họa chữ bằng HyperFrames. |
| `/studio/edit` | Studio Ghép video & **AI cắt clip** | Dựng video từ các clip ảnh/video có sẵn trên timeline, dùng **AI cắt video theo câu lệnh**, thêm kịch bản thuyết minh giọng VieNeu (có sẵn hoặc giọng clone), nhạc nền, phụ đề và xem thử trực tiếp. |
| `/library` | Thư viện cá nhân | Quản lý toàn bộ Ảnh, Video và Video ghép đã tạo; lọc theo loại, tải xuống, dùng làm ảnh tham chiếu/khung đầu, tạo lại hoặc xóa. |
| `/library/[id]` | Chi tiết Tác phẩm & Trace | Xem media kích thước lớn, đối chiếu Ý tưởng gốc ↔ Prompt AI viết, xem sơ đồ thời gian **Luồng xử lý (Trace)** từng bước và thông số kỹ thuật. |
| `/credits` | Ví Credit & Thanh toán VietQR | Theo dõi số dư khả dụng, Credit đang giữ, Credit gói/mua lẻ, mua thêm gói Credit lẻ qua mã QR chuyển khoản (`/credits/pay/[id]`) và tra cứu lịch sử giao dịch. |
| `/profile` | Hồ sơ cá nhân | Cập nhật ảnh đại diện (Avatar), đổi tên hiển thị và đổi/đặt mật khẩu đăng nhập. |

### 2.3. Nhánh Quản trị (Admin — 16 phân mục quản lý)

| Nhóm | Đường dẫn | Tên chức năng | Mô tả ngắn gọn |
|---|---|---|---|
| **Tổng quan** | `/admin` | Bảng điều khiển (Dashboard) | Thống kê người dùng, tác vụ hôm nay, tỷ lệ thành công, doanh thu, biểu đồ lượt tạo theo ngày (1d/7d/30d), sức khỏe AI, hàng đợi và danh sách lỗi gần nhất. |
| **Nội dung** | `/admin/skills` | Quản lý Prompt Skill | Thêm/sửa/bật/tắt ~50 khuôn mẫu hướng dẫn AI viết prompt cho Ảnh, Video, Story và Kịch bản với biến động `{{idea}}`, `{{aspect}}`... |
| **Nội dung** | `/admin/presets` | Theme & Camera | Quản lý bộ lọc Phong cách ảnh (`STYLE`) và Chuyển động máy quay (`CAMERA`), hỗ trợ tạo ảnh bìa tự động bằng Muse không tốn Credit. |
| **Nội dung** | `/admin/stories` | Quản lý Story | Theo dõi toàn bộ dự án Story của người dùng trên hệ thống, trạng thái từng cảnh và kiểm tra lỗi lập kịch bản/ghép phim. |
| **Nội dung** | `/admin/featured` | Tuyển chọn Nổi bật | Gắn hoặc gỡ dấu sao **Nổi bật** cho các tác phẩm đẹp để hiển thị lên trang `/explore`. |
| **Engine** | `/admin/models` | Danh mục Model | Quản lý tất cả model Ảnh, Video, Ghép (`Muse`, `Google agy`, `OpenAI codex`, `Local`): sửa tên hiển thị, nhãn badge, giá gốc Credit, gói tối thiểu, bật/tắt và bấm kiểm chứng vẽ thật. |
| **Engine** | `/admin/muse` | Quản trị Muse | Theo dõi kết nối `muse2api`, danh sách tài khoản Muse, thời hạn phiên cookie, % quota tuần, tự nạp/cập nhật cookie, làm mới phiên, gỡ chặn video và chỉnh giới hạn Slot. |
| **Engine** | `/admin/ai` | AI & Model (Gateway) | Quản lý pool đa tài khoản Google `agy` (xem quota 5h/tuần, đổi tài khoản, bật proxy xoay), profile OpenAI `codex`, cấu hình chuỗi Vai trò AI (`writer`, `story`) và khung **Chạy thử / Đo nhanh** độ trễ. |
| **Engine** | `/admin/flow` | Sơ đồ Luồng xử lý | Bản đồ kiến trúc thời gian thực (ReactFlow) hiển thị job đang nằm ở nút nào trong pipeline và phát lại (replay) hành trình từng mili-giây của các job vừa chạy. |
| **Engine** | `/admin/queues` | Hàng đợi BullMQ | Giám sát số job đang chạy/chờ/hẹn/lỗi của 4 hàng đợi `muse`, `cli`, `post`, `story`; cho phép Tạm dừng (`Pause`) hoặc Chạy tiếp (`Resume`) từng hàng đợi. |
| **Engine** | `/admin/jobs` | Nhật ký Tác vụ | Tra cứu toàn bộ job toàn hệ thống theo email người dùng, loại job, trạng thái (`SUCCEEDED`, `FAILED`...) và mở xem Trace chi tiết để chẩn đoán sự cố. |
| **Kinh doanh** | `/admin/users` | Quản lý Người dùng | Danh sách tài khoản, lọc theo gói thuê bao/email; bấm vào từng người (`/admin/users/[id]`) để đổi gói, cộng/trừ Credit kèm lý do hoặc khóa/mở khóa tài khoản. |
| **Kinh doanh** | `/admin/plans` | Cấu hình Gói | Chỉnh sửa thông số 3 gói `Free`, `Pro`, `Ultra`: giá tháng, giá năm, Credit cấp hàng tháng, số job chạy đồng thời và độ dài video tối đa. |
| **Kinh doanh** | `/admin/credit-rules` | Quy tắc Giá Credit | Chỉnh nhanh giá gốc từng model và phí mỗi câu thoại lồng tiếng, kèm ô xem trước tự động chi phí cho từng trường hợp. |
| **Kinh doanh** | `/admin/payments` | Duyệt Thanh toán | Quản lý hóa đơn nạp Credit lẻ và mua gói qua VietQR; lọc đơn đang chờ và bấm **Xác nhận** khi đã nhận chuyển khoản để cộng Credit/kích hoạt gói tức thì. |
| **Hệ thống** | `/admin/music` | Kho Nhạc nền | Thêm, nghe thử, đổi tên hoặc xóa các bản nhạc nền dùng cho ghép video và Story. |
| **Hệ thống** | `/admin/settings` | Cài đặt Hệ thống | Bật/tắt chế độ Bảo trì, tải ảnh mã QR nhận thanh toán, cấu hình **Định tuyến ảnh** (ưu tiên Muse & dự phòng sang `agy`), cấu hình Story mặc định và các gói Credit mua lẻ. |

---

## 3. Hướng dẫn sử dụng Nhánh Người dùng (User)

Sau khi đăng nhập, thanh điều hướng trên cùng (hoặc thanh tab dưới cùng trên điện thoại) gồm 7 mục chính: **Khám phá · Ảnh · Video · Story · Bán hàng · Ghép · Thư viện**, cùng viên thuốc hiển thị **Số dư Credit** và menu tài khoản ở góc phải.

### 3.1. Tạo ảnh AI (`/studio/image`)

Đây là không gian tạo ảnh tĩnh cho sản phẩm, chân dung, bối cảnh hoặc minh họa:

1. **Nhập ý tưởng hoặc Prompt**:
   - Mặc định chế độ **AI viết prompt** được bật (nút hiển thị tên AI như `Google viết · Tự chọn` hoặc `Muse viết · Tự chọn`). Bạn chỉ cần gõ ý tưởng ngắn gọn bằng tiếng Việt (ví dụ: *"Chai nước hoa thủy tinh hổ phách đặt trên phiến đá đen, nắng chiều chiếu xiên"*).
   - **Cơ chế Viết trước (Prewrite)**: Ngay khi bạn tạm ngừng gõ khoảng 1–2 giây, một chấm sáng xuất hiện trên nút AI viết — hệ thống âm thầm chọn Skill phù hợp nhất (trong ~50 Skill) và viết sẵn bản prompt tiếng Anh chuẩn nhiếp ảnh ở hậu trường. Bạn có thể bấm vào nút **AI viết prompt** để xem trước bản thảo này, chọn cố định một Skill khác, bấm **"Đưa bản viết trước vào ô"** để tự biên tập lại, hoặc gạt tắt công tắc nếu muốn gửi nguyên văn câu lệnh của mình.
2. **Chọn Model tạo ảnh**:
   - Bấm vào nút tên Model (cạnh mũi tên `→`) để chọn giữa **Muse Image** hoặc các biến thể Google **Hydrogen** (`Nhanh` / `Cân bằng` / `Kỹ`) và OpenAI (gói Pro).
3. **Ghép thêm Ảnh tham chiếu & Phong cách (Tùy chọn)**:
   - Bấm ô vuông **Ảnh tham chiếu** bên trái ô nhập chữ để tải ảnh gốc lên (giữ bố cục/sản phẩm mẫu).
   - Bấm nút **Phong cách** để mở bộ sưu tập Theme ánh sáng/màu sắc (`Studio`, `Ngoài trời`, `Trên tay`, `Lifestyle`...).
4. **Chọn Tỷ lệ khung & Số lượng**:
   - Chọn tỷ lệ khung hình (`1:1` Vuông, `9:16` Dọc, `16:9` Ngang, `4:5` Dọc 4:5) và số lượng ảnh muốn sinh trong một lượt (`×1`, `×2`, `×4` tùy model).
5. **Bấm Tạo & Sử dụng kết quả**:
   - Nút **Tạo** luôn báo trước số Credit chính xác. Khi ảnh hoàn tất trên lưới kết quả, di chuột vào ảnh để dùng ngay các nút tắt: **Tải xuống**, **Dùng làm ảnh tham chiếu**, **Đưa sang làm khung đầu tạo Video**, **Tạo lại** (nạp lại toàn bộ tham số cũ) hoặc **Xóa**.

### 3.2. Tạo video AI & Chế độ "3 ảnh trước" (`/studio/video`)

Trang `/studio/video` hỗ trợ **2 quy trình** làm video chuyển động 5 giây hoặc 10 giây (gói Pro/Ultra mở khóa 10 giây):

#### Cách A — Tạo video trực tiếp (Tắt "3 ảnh trước")
1. (Tùy chọn) Bấm ô **Khung đầu** bên trái để tải lên một bức ảnh có sẵn làm khung hình mở đầu video, hoặc chọn từ một ảnh trong Thư viện bằng nút **"Làm khung đầu video"**. Nếu để trống, Muse sẽ tạo video trực tiếp từ văn bản.
2. Chọn **Camera** (chuyển động máy quay như `Zoom In`, `Zoom Out`, `Pan trái`, `Pan phải`, `Xoay 360`, `Tĩnh`), chọn tỷ lệ khung (`9:16`, `16:9`, `1:1`) và thời lượng (`5s` / `10s`).
3. Nhập mô tả chuyển động và bấm **Tạo** (ví dụ `3 Credit` cho video 5 giây).

#### Cách B — Chế độ "3 ảnh trước" (Khuyên dùng để kiểm soát bố cục đẹp nhất)
Khi chưa có sẵn ảnh khung đầu, việc quay thẳng thành video đôi khi ra bố cục chưa đúng ý. Tính năng **3 ảnh trước** giải quyết triệt để vấn đề này:
1. Đảm bảo ô **Khung đầu** đang để trống, sau đó bấm bật nút **`3 ảnh trước`** trên thanh công cụ (nút gửi sẽ đổi nhãn thành **`3 ảnh`** kèm chi phí tạo 3 ảnh, thường là `3 Credit`).
2. Nhập ý tưởng cảnh quay vào ô mô tả rồi bấm **`3 ảnh`**.
3. Hệ thống lập tức tạo song song **3 phương án ảnh tĩnh** theo quy tắc *Định tuyến ảnh* (mặc định ưu tiên **Muse Image**, nếu Muse bận/lỗi tự động chuyển sang **Google Hydrogen** mà không đổi giá) và mở khung **"Chọn 1 ảnh làm khung đầu"** ngay phía trên.
4. Khi 3 ảnh hiện lên:
   - **Nếu ưng ý một ảnh**: Chỉ cần bấm trực tiếp vào bức ảnh đó (`"Tạo video từ ảnh này"`). Hệ thống sẽ tự động lấy bức ảnh ấy làm khung hình đầu tiên (`inputUrl`) và giao cho **Muse Video** diễn hoạt thành video mượt mà, giữ đúng 100% nhân vật/sản phẩm trong ảnh.
   - **Nếu chưa ưng cả 3 ảnh**: Nhập điều chỉnh bổ sung vào ô *"Chưa ưng cả 3? Mô tả lại để tạo 3 ảnh mới…"* ở ngay chân khung rồi bấm **`3 ảnh mới`** — tiết kiệm thời gian và Credit hơn nhiều so với phải quay lại cả video.

### 3.3. Story đa cảnh & Bắt chước phong cách video mẫu (`/studio/story`)

Dành cho nhu cầu làm phim ngắn, vlog, kể chuyện hoặc quảng cáo gồm nhiều cảnh nối tiếp nhau:

1. **Lập kịch bản thường**:
   - Nhập ý tưởng câu chuyện vào ô lớn *"Kể ý tưởng câu chuyện của bạn…"*.
   - Tùy chỉnh thanh thiết lập:
     - **Skill / Phong cách / Camera**: Định hướng văn phong kịch bản và tông hình ảnh đồng nhất xuyên suốt các cảnh.
     - **Tỷ lệ khung**: `9:16` (TikTok/Reels/Shorts), `16:9` (YouTube) hoặc `1:1`.
     - **Số cảnh**: Tăng/giảm từ `2` đến `8` cảnh; thời lượng mỗi cảnh `5s` hoặc `10s`.
     - **Cách quay**:
       - **Song song (`PARALLEL`)**: Các cảnh được gửi quay cùng lúc trên nhiều luồng để hoàn thành nhanh nhất.
       - **Nối cảnh (`CHAIN`)**: Cảnh 1 quay xong sẽ trích khung hình cuối cùng làm khung hình đầu cho Cảnh 2, cứ thế nối tiếp tạo chuyển động liền mạch không đứt quãng.
     - **Tự ghép khi xong**: Tự động ghép toàn bộ các cảnh thành 1 file MP4 hoàn chỉnh ngay khi cảnh cuối quay xong.
     - **Quay luôn sau khi lập**: Nếu tắt (mặc định), AI chỉ lập kịch bản (`0.5 Credit`) rồi dừng ở trạng thái **Sẵn sàng (`READY`)** để bạn đọc và sửa từng câu prompt trước khi bấm quay. Nếu bật, hệ thống lập kịch bản xong sẽ tự động quay tất cả các cảnh luôn.
2. **Tính năng Bắt chước phong cách Video mẫu (Nút `Video mẫu`)**:
   - Khi bạn có một video TikTok/Reels mẫu có nhịp cắt cảnh, cỡ cảnh và ánh sáng rất đẹp muốn học theo cho sản phẩm/ý tưởng mới của mình:
   - Bấm nút **`Video mẫu`** trên thanh công cụ → chọn file video MP4/MOV/WebM trên máy (dài tối đa **90 giây**, dung lượng tối đa **40 MB**).
   - Khi nút hiện **`Theo mẫu: <tên_file>`**, hãy nhập ý tưởng chủ đề mới của bạn vào ô văn bản rồi bấm **`Lập kịch bản`**.
   - **Điều gì diễn ra bên dưới**: Công cụ `rea-video decompose` tự động tách video mẫu thành từng cảnh cắt thực tế và xuất dải 4 khung hình tiêu biểu kèm mốc giây cho mỗi cảnh; sau đó AI đa phương thức (`agy` / `codex` Vision) trực tiếp "nhìn" các dải khung hình đó để viết ra kịch bản mới cho ý tưởng của bạn nhưng bám sát nhịp độ, góc máy, bố cục và tông ánh sáng của video gốc.
3. **Trang điều phối Story (`/studio/story/[id]`)**:
   - Khi kịch bản ở trạng thái **Sẵn sàng**, bạn có thể bấm trực tiếp vào tiêu đề hoặc nội dung prompt tiếng Anh của bất kỳ thẻ `Cảnh 1`, `Cảnh 2`... nào để sửa tay (tự lưu khi rời ô).
   - Bấm **Quay tất cả** để bắt đầu render video cho các cảnh. Nếu có một cảnh lẻ bị lỗi hoặc chưa ưng ý, bạn có thể bấm **Quay lại** trên riêng thẻ cảnh đó mà không mất các cảnh khác, rồi bấm **Ghép lại** để xuất bản phim cuối.

### 3.4. Video bán hàng một chạm (`/studio/sales`)

Chức năng chuyên biệt giúp chủ shop / marketer tạo một video quảng cáo thương mại điện tử hoàn chỉnh (có hình sản phẩm chuyển động, giọng thuyết minh tiếng Việt, nhạc nền và chữ chuyển động báo giá/CTA sắc nét) chỉ trong **1 biểu mẫu duy nhất**:

> **Vì sao cần luồng riêng này?** Các model tạo video AI thường viết sai chính tả tiếng Việt nếu yêu cầu vẽ chữ trực tiếp vào trong video. AuraMotion tách bạch hai lớp: Muse chỉ quay cảnh sản phẩm sạch tuyệt đối không có chữ lạ, sau đó **HyperFrames** dựng lớp chữ đồ họa vector tiếng Việt sắc nét phủ lên trên cùng.

**Các bước thực hiện:**
1. Mở tab **Bán hàng** (`/studio/sales`).
2. **Ảnh sản phẩm**: Bấm tải lên ảnh chụp sản phẩm thật của bạn (AI sẽ dùng bức ảnh này làm khung hình đầu cho mọi cảnh quay để giữ đúng kiểu dáng, màu sắc và bao bì sản phẩm).
3. **Điền thông tin thương mại**:
   - **Tên sản phẩm \*** (bắt buộc): Ví dụ `Nước hoa Hổ Phách Aura 50ml`.
   - **Giá**: Ví dụ `399.000đ`.
   - **Lời kêu gọi (CTA)**: Mặc định `Đặt mua ngay` (sẽ xuất hiện trên màn chốt cuối video).
   - **Ý chính**: Nhập mỗi dòng 1 ưu điểm nổi bật, tối đa 4 dòng (ví dụ: *Lưu hương 12 giờ / Tinh dầu thiên nhiên / Miễn phí giao hàng*).
4. **Chọn Tỷ lệ khung & Số cảnh**: Chọn `9:16`, `16:9` hoặc `1:1`, và chọn số cảnh quay (`2` đến `4` cảnh, mỗi cảnh 5 giây).
5. **Chọn Giọng đọc & Nhạc nền**:
   - Cột **Giọng đọc**: Chọn giọng VieNeu theo giới tính / vùng miền (có nút ▶ nghe thử ngay), ví dụ giọng nữ `Trúc Ly`.
   - Cột **Nhạc nền**: Chọn giai điệu nền (`Cozy Acoustic`, `Lofi Chill`, `Funky House`...) hoặc để không nhạc.
6. Bấm **`Tạo video bán hàng`**:
   - Hệ thống tự động chuyển sang màn hình theo dõi Story và chạy liền mạch 4 chặng không cần can thiệp:
     1. **Lập kịch bản**: Sinh kịch bản góc máy studio cho từng cảnh sản phẩm.
     2. **Quay cảnh**: Muse Video quay song song các clip 5 giây từ ảnh sản phẩm.
     3. **Thu âm & Ghép**: VieNeu đọc lời thuyết minh giới thiệu tên, giá, các điểm nổi bật; FFmpeg ghép các cảnh với nhạc nền tự động hạ âm lượng khi có tiếng nói.
     4. **Phủ đồ họa HyperFrames**: Render lớp thẻ tiêu đề, huy hiệu giá, từng dòng ý chính xuất hiện lần lượt theo nhịp video và thẻ chốt **Đặt mua ngay** ở cuối, rồi xuất ra video MP4 thành phẩm có đầy đủ âm thanh.

### 3.5. Ghép hậu kỳ, Lồng tiếng VieNeu & AI cắt video theo câu lệnh (`/studio/edit`)

Khi bạn muốn tự biên tập thứ tự clip, cắt bỏ đoạn thừa bằng câu lệnh tự nhiên và lồng kịch bản thoại theo ý riêng:

1. **Đưa Clip vào Timeline**:
   - Mở tab **Ghép** (`/studio/edit`), bấm nút **`+ Thêm`** trên thanh timeline để chọn các Ảnh hoặc Video đã tạo từ kho Thư viện (có thể sắp xếp đổi vị trí bằng nút mũi tên hoặc phím tắt `Alt + ←/→`).
2. **Chỉnh thời lượng & Dùng "AI cắt theo câu lệnh" (Tab `Clip`)**:
   - Nếu chọn một **Clip Ảnh**: Kéo thanh trượt **Hiển thị** (từ `1s` đến `10s`, mặc định `3s`).
   - Nếu chọn một **Clip Video**: Ngoài việc nhập tay ô `Từ giây` – `Đến giây`, bạn sẽ thấy khung **`AI cắt theo câu lệnh`**:
     - Gõ yêu cầu tự nhiên bằng tiếng Việt, ví dụ: *"lấy đoạn chuyển động rõ nét nhất ở giữa clip"* hoặc *"lấy đoạn con mèo nhảy lên bàn"*, rồi bấm **`Cắt`**.
     - Hệ thống dùng `rea-video tiles` trích xuất lưới khung hình kèm nhãn giây chính xác của video đó, gửi cho AI Vision (`agy` / `codex`) quan sát và **tự động điền điểm `Từ giây` → `Đến giây`** kèm lời giải thích ngay bên dưới.
3. **Soạn kịch bản thuyết minh (Tab `Lời`)**:
   - Nhập từng câu thoại tiếng Việt vào danh sách ô **`Câu 1`, `Câu 2`…** (bấm `Enter` hoặc nút **`+ Thêm câu`** để thêm dòng mới, tối đa 20 câu, mỗi câu tối đa 200 ký tự; mỗi câu có nút ▶ nghe thử riêng và tương ứng với một dòng phụ đề).
   - Có thể bấm nút **`AI viết lời thoại`** ở góc trên khung để nhập mô tả sản phẩm và nhờ AI tự soạn trọn bộ câu thoại thuyết minh.
4. **Chọn Giọng đọc hoặc Nhân bản giọng nói (Tab `Giọng`)**:
   - **Giọng có sẵn**: Lọc theo giới tính (Nam/Nữ) và vùng miền (Bắc/Trung/Nam), bấm ▶ để nghe thử.
   - **Giọng của tôi (Voice Cloning — Gói Pro/Ultra)**: Tải lên một đoạn thu âm giọng thật dài **3–8 giây** (WAV/MP3/M4A/WebM, ≤ 10 MB), bấm **Nghe giọng clone** để kiểm tra trước khi ghép.
   - **Xem thử khớp tiếng & phụ đề**: Trên góc phải khung trình phát xem trước (Preview Player), bấm **`Nghe thử giọng đọc`** để VieNeu đọc thật toàn bộ kịch bản chạy khớp với hình ảnh và phụ đề theo đúng mốc giây trước khi xuất video.
5. **Nhạc nền & Tùy chọn âm thanh (Tab `Nhạc`)**:
   - Chọn bài nhạc nền, bật/tắt công tắc **Phụ đề** (đóng cứng phụ đề tiếng Việt lên video) và **Giữ tiếng gốc của clip**.
6. Bấm nút **`Xuất`** ở thanh công cụ dưới cùng để worker kết xuất video MP4 cuối cùng.

### 3.6. Thư viện cá nhân & Đọc thẻ Luồng xử lý Trace (`/library`)

- Tại `/library`, toàn bộ sản phẩm của bạn được gom theo bộ lọc **Tất cả · Ảnh · Video · Video ghép**.
- Bấm vào bất kỳ tác phẩm nào để mở trang chi tiết `/library/[id]`:
  - Chuyển đổi qua lại giữa tab **Ý tưởng** (câu tiếng Việt bạn gõ ban đầu) và **Prompt** (câu lệnh tiếng Anh hoàn chỉnh AI đã viết).
  - Thẻ **Luồng xử lý (Trace)** hiển thị minh bạch từng chặng xử lý thực tế kèm thời gian: `Chọn skill` (skill nào được chọn) → `AI viết` (do Google `agy`, `Codex` hay `Muse Chat` viết, có lấy từ cache Prewrite không) → `Kiểm prompt` (cổng kiểm duyệt tự động sửa lỗi tỷ lệ/chữ lạ) → `Engine` (model nào thực thi) → `Xong`.

### 3.7. Quản lý Ví Credit, Mua gói & Thanh toán VietQR (`/credits`, `/pricing`)

- Trang `/credits` phân tách rõ 4 con số:
  - **Khả dụng**: Tổng số Credit bạn có thể dùng ngay (`Credit gói + Credit mua − Đang giữ`).
  - **Đang giữ**: Khoản tạm khóa cho các job đang chạy (sẽ tự hoàn lại nếu job lỗi).
  - **Credit gói**: Cấp định kỳ hàng tháng theo gói (`Free`, `Pro`, `Ultra`), làm mới mỗi kỳ.
  - **Credit mua**: Mua từ các gói Credit lẻ (`100`, `500`, `1.000` Credit...), **không bao giờ hết hạn** (hệ thống luôn ưu tiên tiêu Credit gói trước rồi mới dùng đến Credit mua).
- **Cách nạp thêm Credit hoặc nâng cấp gói**:
  1. Chọn một gói Credit lẻ ở mục **Mua thêm Credit** tại `/credits` (hoặc chọn gói `Pro` / `Ultra` tại `/pricing`).
  2. Hệ thống tạo đơn thanh toán với **Mã đơn duy nhất** (ví dụ `AM-...`) và chuyển tới trang `/credits/pay/[id]` hiển thị mã **QR chuyển khoản** cùng số tiền chính xác.
  3. Quét mã QR chuyển khoản đúng nội dung mã đơn. Ngay khi webhook hoặc Admin xác nhận, Credit/gói sẽ được cộng tự động và cập nhật tức thì trên thanh số dư.

### 3.8. Khám phá (`/explore`) & Hồ sơ cá nhân (`/profile`)

- **Khám phá (`/explore`)**: Xem các ảnh và video mẫu xuất sắc nhất trên hệ thống để tham khảo cách mô tả ý tưởng.
- **Hồ sơ (`/profile`)**: Tải lên ảnh đại diện mới (JPEG/PNG/WebP ≤ 10 MB), đổi tên hiển thị và đổi mật khẩu bảo mật (tối thiểu 8 ký tự).

---

## 4. Hướng dẫn sử dụng Nhánh Quản trị (Admin)

Tài khoản có quyền `ADMIN` sẽ thấy mục **Quản trị** trong menu avatar góc phải (hoặc truy cập trực tiếp `/admin`). Từ cổng Admin có thể bấm **`Mở app` / `Về app`** ở góc trên hoặc cuối thanh bên trái để quay lại Studio bất kỳ lúc nào.

### 4.1. Tổng quan & Tìm kiếm nhanh `Ctrl + K` (`/admin`)

- **Bảng điều khiển `/admin`**: Cung cấp 5 thẻ chỉ số thời gian thực (**Người dùng**, **Tác vụ hôm nay**, **Tỷ lệ thành công %**, **Doanh thu**, **Credit đã tiêu**), dải trạng thái 4 hàng đợi trực tiếp, biểu đồ **Lượt tạo** (Ảnh / Video / Ghép) và **Doanh thu** theo bộ lọc `Hôm nay` · `7 ngày` · `30 ngày`, bảng sức khỏe các nhà cung cấp AI, mức sử dụng Slot Muse và danh sách 6 tác vụ lỗi gần nhất để xử lý nóng.
- **Bảng lệnh nhanh `Ctrl + K` (hoặc `⌘ + K`)**: Bấm ở bất kỳ trang Admin nào để nhảy tức thì tới một trang quản trị, hoặc gõ trực tiếp email / mã đơn để tìm thẳng Người dùng, Tác vụ hay Hóa đơn thanh toán của người đó.

### 4.2. Quản trị Muse & Slot (`/admin/muse`)

Đây là trung tâm giám sát cầu nối `muse2api` và tài khoản `muse.ai`:
- **4 ô chỉ số đầu trang**: Trạng thái `muse2api` (`Sẵn sàng` / driver `browser`), số **Tài khoản** khả dụng, số **Tab** Chromium đang mở/đang bận, và số **Task** đang thực thi.
- **Bảng Tài khoản Muse**:
  - Cho phép **Bật/Tắt** từng tài khoản.
  - **Loại việc (`Ảnh` · `Video` · `Chat`)**: Bấm chọn loại tác vụ mà từng tài khoản được phép nhận (ví dụ nếu có 2 tài khoản, có thể ghim 1 tài khoản chuyên quay `Video` và 1 tài khoản chuyên `Ảnh` + `Chat`).
  - Theo dõi cột **Phiên** (số ngày còn lại), cột **Quota** (% hạn mức tuần đã dùng + ngày reset, có nút ↻ lấy lại quota mới nhất) và tỷ lệ **OK / Lỗi**.
  - Menu `⋯` (**Thao tác**) cuối dòng: **Đổi tên**, **Cập nhật cookie**, **Làm mới phiên** (`/renew`), hoặc **Xóa** tài khoản.
- **Khung Slot**: Điều chỉnh giới hạn tác vụ Muse chạy đồng thời cho toàn hệ thống (`Ảnh`, `Video`, `Chat`), **Giãn cách video (giây)** giữa hai lần gửi quay liên tiếp để tránh bị `muse.ai` chặn tần suất, và công tắc **Gửi tỷ lệ khung khi tạo video** → bấm **Lưu**.

### 4.3. Quản trị AI, Đa tài khoản Google `agy` / OpenAI `codex` & Vai trò AI (`/admin/ai`)

Trang điều phối toàn bộ "đầu não" ngôn ngữ và đa phương thức của hệ thống:

1. **3 Thẻ trạng thái Provider đầu trang (`Google` · `OpenAI` · `Muse Chat`)**:
   - Trên thẻ **Google (`agy`)**: Chọn kênh gọi **`ACP`** (tiến trình chạy sẵn, phản hồi ~3–5 giây, bắt buộc cho tính năng AI xem ảnh) hoặc **`CLI`**, xem số tiến trình/phiên ACP đang sống và nút ↻ **Khởi động lại ACP**. Nếu một model tạm hết quota, huy hiệu đồng hồ đếm ngược thời gian nghỉ (`cooldown`) sẽ hiện ngay trên thẻ.
2. **Bảng Tài khoản Google (`agy`)**:
   - Hiển thị toàn bộ danh sách email Google trong pool kèm thanh phần trăm **Quota còn lại** cho cả 2 nhóm **Gemini** và **Claude** theo cửa sổ **5 giờ** và **Tuần** (kèm đồng hồ đếm ngược giờ reset).
   - **Đổi tài khoản thủ công**: Bấm nút **`Dùng`** ở dòng tài khoản còn nhiều quota (hệ thống tự cập nhật thẳng tệp token vào `AGY_HOME` cho cả chữ lẫn vẽ ảnh).
   - **Tự chọn nhanh**: Bấm nút **`Tự chọn`** để hệ thống tự chuyển sang tài khoản còn nhiều quota nhất.
   - **Thêm tài khoản mới**: Bấm **`+ Thêm`** → mở URL đăng nhập Google OAuth → dán URL callback trả về để nạp thêm tài khoản vào pool.
   - **Proxy xoay tài khoản**: Khi bật, các yêu cầu chữ qua ACP hết quota sẽ tự xoay sang tài khoản kế tiếp mà không rơi xuống OpenAI; riêng tạo ảnh bằng `agy` trên máy chủ đã có cờ `AGY_AUTO_SWITCH=1` tự động đổi tài khoản và thử lại khi chạm trần quota.
3. **Bảng Profile OpenAI (`codex`)**: Quản lý các profile đăng nhập ChatGPT/Codex (`default` hoặc tạo mới trên web bằng mã Device Auth) và danh mục model khả dụng.
4. **Khung Vai trò AI (`RolesPanel`)**:
   - Kéo-thả hoặc dùng nút Lên/Xuống để sắp xếp thứ tự mắt xích ưu tiên cho **AI viết prompt (`writer`)** và **Lập kịch bản Story (`story`)**.
   - Chọn chiến lược **`Lần lượt (fallback)`** (mắt xích 1 lỗi/hết giờ mới sang mắt xích 2) hoặc **`Đua song song (race)`** (chạy 2 mắt xích đầu cùng lúc, lấy kết quả trả về trước).
   - Bật/tắt **`Viết trước (Prewrite)`** và thời gian **`Giữ cache`** prompt (mặc định `72 giờ`). Nhớ bấm **Lưu** trên thanh tiêu đề sau khi chỉnh.
5. **Khung Chạy thử & Đo nhanh (`TestBench`)**:
   - Chế độ **Một model**: Chọn Ảnh/Video, Skill, Provider & Model rồi bấm **`Chạy`** để kiểm tra nội dung prompt sinh ra và biểu đồ phân rã thời gian (`Khởi động` · `Phiên` · `Model`).
   - Chế độ **Đo nhanh**: Tích chọn nhiều model rồi bấm **`Đo N model`** để hệ thống chạy benchmark tuần tự và xếp hạng model từ nhanh nhất đến chậm nhất.

### 4.4. Cài đặt hệ thống & Định tuyến ảnh Muse → agy (`/admin/settings`)

Trang `/admin/settings` gom các công tắc vận hành cốt lõi:

- **Định tuyến ảnh (`image_routing`) — Rất quan trọng**:
  - **Muse trước** *(mặc định: Bật)*: Bắt buộc tính năng **3 ảnh trước** ở Studio Video luôn chọn model ảnh của Muse làm mặc định (tránh hiện tượng chọn nhầm khi Muse Image và Google Hydrogen có cùng thứ tự sắp xếp).
  - **Muse lỗi thì chạy lại bằng model khác** *(mặc định: Bật)*: Áp dụng cho **mọi tác vụ tạo ảnh bằng Muse** trên toàn hệ thống (kể cả khi người dùng tự chọn Muse Image ở Studio Ảnh hay tạo 3 ảnh khung đầu). Nếu Muse gặp lỗi ở bất kỳ bước nào (phiên cookie hết hạn, không còn tài khoản khả dụng trong pool, task Muse báo lỗi hoặc không trả ảnh), worker sẽ **tự động chuyển job đó sang Model dự phòng và chạy lại ngay lập tức**, trong khi **giữ nguyên mức giá Credit đã báo ban đầu** cho người dùng.
  - **Model dự phòng**: Mặc định để **`Tự chọn (Google đầu tiên hợp tỷ lệ)`** — hệ thống sẽ tự lấy model ảnh Google `agy` đầu tiên đang bật có hỗ trợ tỷ lệ khung hình đó; hoặc Admin có thể chỉ định cứng một model dự phòng cụ thể trong danh sách thả xuống.
- **Bảo trì**: Gạt bật **Chế độ bảo trì** khi nâng cấp máy chủ để tạm chặn người dùng gửi tác vụ mới (các job đang chạy dở vẫn hoàn tất bình thường).
- **Mã QR Thanh toán**: Tải lên ảnh QR ngân hàng VietQR hiển thị trên trang thanh toán của khách.
- **Story mặc định**: Chỉnh phí lập kịch bản (mặc định `0.5 Credit`), số cảnh tối đa (`2–8`), engine lập kịch bản và cấu hình tự ghép mặc định (nhạc nền, phụ đề, giữ tiếng clip).
- **Gói Credit lẻ**: Thêm/xóa hoặc sửa số lượng Credit và đơn giá VNĐ của các gói nạp lẻ (tự tính đơn giá `đ/Cr` để dễ cân đối).

### 4.5. Quản lý Danh mục Model (`/admin/models`) & Luồng xử lý (`/admin/flow`)

- **`/admin/models`**: Sửa trực tiếp tại chỗ (inline) tên hiển thị thân thiện, gắn nhãn (`Nhanh`, `Cân bằng`, `Đẹp`, `Mới`, `Cao cấp`), giá gốc Credit, gói tối thiểu được phép dùng (`Free` / `Pro` / `Ultra`), ghim tài khoản Muse riêng cho model (nếu muốn) và gạt công tắc Bật/Tắt hiển thị ngoài Studio.
- **`/admin/flow`**: Hiển thị sơ đồ khối trực quan từ `User → API → Queue → Worker → AI Gateway (Skill → Router → Writer → Guard) → Executor (Muse / Google / OpenAI) → Validate (ffprobe) → Storage → Realtime SSE`. Bạn có thể chọn một job bất kỳ ở thanh trên cùng để xem phát lại (replay) từng bước xử lý của job đó trên sơ đồ.

### 4.6. Hàng đợi BullMQ (`/admin/queues`) & Nhật ký Tác vụ (`/admin/jobs`)

- **`/admin/queues`**: Xem số job `Chạy / Chờ / Hẹn / Lỗi` của 4 hàng đợi (`muse`, `cli`, `post`, `story`) cùng danh sách tác vụ đang chạy theo thời gian thực (% tiến độ). Khi bảo trì riêng Muse, có thể bấm **Tạm dừng** riêng hàng đợi `muse` mà không ảnh hưởng hàng đợi `cli` hay `post`.
- **`/admin/jobs`**: Lọc tác vụ lỗi (`Trạng thái = Lỗi`) hoặc tìm theo email khách hàng để đọc thông báo lỗi gốc và kiểm tra thẻ Trace.

### 4.7. Quản lý Nội dung: Skill, Theme & Camera, Story, Nổi bật

- **`/admin/skills`**: Chỉnh sửa hệ thống prompt chuyên sâu cho từng ngành hàng (Ẩm thực, Thời trang, Mỹ phẩm, Điện ảnh...); bấm vào một thẻ Skill để mở ngăn kéo sửa `Instructions`, `Template` (chèn nhanh các biến `{{idea}}`, `{{style}}`, `{{camera}}`, `{{aspect}}`, `{{duration}}`, `{{shots}}`) và chạy thử ngay bên trong ngăn kéo.
- **`/admin/presets`**: Thêm/sửa các mẫu Theme màu sắc và chuyển động Camera; có nút tạo ảnh bìa minh họa tự động bằng Muse (miễn phí Credit).
- **`/admin/stories` & `/admin/featured`**: Kiểm tra danh sách kịch bản toàn hệ thống và bật/tắt cờ **Nổi bật** đưa tác phẩm đẹp ra trang `/explore`.

### 4.8. Quản lý Kinh doanh: Người dùng, Gói, Giá Credit, Thanh toán, Nhạc

- **`/admin/users` & `/admin/users/[id]`**: Tra cứu người dùng, xem chi tiết 4 ví số dư, đổi gói thuê bao (`Free` / `Pro` / `Ultra` theo Tháng/Năm), **Cộng hoặc Trừ Credit thủ công** (nhập số âm để trừ, bắt buộc ghi lý do để lưu vào sổ cái giao dịch), hoặc **Khóa / Mở khóa** tài khoản vi phạm.
- **`/admin/plans` & `/admin/credit-rules`**: Điều chỉnh bảng giá gói thuê bao, giới hạn luồng đồng thời và công thức tính Credit (`Ảnh = gốc × số ảnh`, `Video = gốc × giây / 5`, `Ghép = gốc + số câu × giá câu`).
- **`/admin/payments`**: Khi khách chuyển khoản VietQR, lọc tab **`Chờ`**, đối chiếu đúng **Mã đơn (`refCode`)** và **Số tiền** trên sao kê ngân hàng rồi bấm **`Xác nhận`** → **`Đã nhận`** để hoàn tất đơn.
- **`/admin/music`**: Tải lên các bản nhạc MP3 không bản quyền (CC0) mới cho phòng dựng hậu kỳ.

---

## 5. Hướng dẫn lấy, cập nhật và duy trì Cookie Muse

Vì `muse.ai` không mở API công khai có khóa tĩnh, dịch vụ `auramotion-muse2api` vận hành bằng cách duy trì phiên trình duyệt đã đăng nhập thông qua Cookie. Nắm rõ cơ chế dưới đây sẽ giúp bạn giữ hệ thống chạy xuyên suốt không bị đứt quãng.

### 5.1. Cơ chế sống của phiên Cookie Muse (Cần biết)

1. **Hai cookie bắt buộc**: Một bộ cookie hợp lệ bắt buộc phải chứa **`hatch_sess`** và **`hatch_native_auth_device`** (các cookie phụ như `hatch_gw`, `hatch_vml` có thể có hoặc không, hệ thống tự xoay vòng được). Nếu thiếu 1 trong 2 khóa này, hệ thống sẽ báo lỗi `"Thiếu cookie phiên"` ngay khi nạp.
2. **Tự động giữ ấm 10 phút/lần (`keepalive`)**: Khi `auramotion-muse2api` đang chạy, cứ mỗi **10 phút (600 giây)** hệ thống tự động gọi làm mới phiên và ghi đè cookie xoay vòng mới vào thẳng phiên trình duyệt Chromium headless.
3. **Giới hạn cứng 30 ngày của `hatch_sess`**: Cookie gốc `hatch_sess` có tuổi thọ cứng **30 ngày kể từ lúc bạn đăng nhập vào `muse.ai`**. Lệnh `keepalive` 10 phút/lần giúp phiên không bị ngủ/chết giữa chừng nhưng **không kéo dài được mốc 30 ngày này**.
4. **Cảnh báo sớm tự động**: Khi thời hạn `hatch_sess` còn **dưới 5 ngày**, đã quá hạn, hoặc bị máy chủ `muse.ai` từ chối (`HTTP 401` — trạng thái **Hỏng phiên**), đầu trang `/admin/muse` sẽ tự động bật biểu ngữ cảnh báo màu vàng/đỏ nhắc bạn nạp cookie mới.

### 5.2. Quy trình lấy Cookie mới từ trình duyệt (Chuẩn 100%)

Thực hiện trên trình duyệt Chrome / Edge / Brave (khuyên dùng một Profile trình duyệt riêng hoặc cửa sổ Ẩn danh để phiên sạch và độc lập):

1. Cài đặt tiện ích mở rộng xuất cookie dạng JSON như **EditThisCookie** hoặc **Cookie-Editor** (hoặc tiện ích xuất ra file `cookies-muse.ai-*.json` như *Get cookies.txt LOCALLY / Export Cookies JSON*).
2. Truy cập **`https://muse.ai`** và đăng nhập vào tài khoản Muse của bạn.
3. Chờ trang vào hẳn màn hình làm việc chính (`https://muse.ai/thread/new` hoặc trang dự án) để chắc chắn cả `hatch_sess` và `hatch_native_auth_device` đã được cấp đầy đủ.
4. Mở tiện ích Cookie → bấm **Export (Xuất)** định dạng **JSON** (mảng `[{"name": "hatch_sess", "value": "...", "expirationDate": ...}, ...]`).
5. **QUY TẮC SỐNG CÒN**: Sau khi xuất cookie xong, bạn chỉ cần **đóng tab trình duyệt** (hoặc tắt cửa sổ Ẩn danh). **Tuyệt đối KHÔNG bấm nút "Log out / Đăng xuất" trên trang `muse.ai`**, vì bấm Đăng xuất sẽ hủy hiệu lực của `hatch_sess` ngay trên máy chủ `muse.ai`, làm cookie vừa xuất bị lỗi `HTTP 401` ngay lập tức!

*(Mẹo dự phòng không cần tiện ích: Mở DevTools `F12` → tab **Network** → tải lại trang `muse.ai` → bấm vào request `session` → copy toàn bộ giá trị dòng `Cookie:` trong mục Request Headers. Tuy nhiên nên ưu tiên xuất **JSON** vì JSON có kèm trường `expirationDate` giúp trang `/admin/muse` tính và đếm ngược chính xác số ngày còn lại của phiên).*

### 5.3. Hai cách nạp Cookie vào AuraMotion

Bạn có thể chọn **1 trong 2 cách** dưới đây tùy theo bạn đang ngồi trực tiếp trên máy chủ `luongluu` hay đang quản trị từ xa qua web:

#### Cách 1 — Tự động nạp qua thư mục `~/Downloads` trên máy chủ (Nhanh nhất khi thao tác trên máy chủ)
1. Trên máy chủ chạy AuraMotion (`luongluu`), lưu file JSON vừa xuất vào đúng thư mục `/home/luongluu/Downloads/` (hoặc thư mục khai báo trong biến môi trường `MUSE_COOKIE_DIR`) với tên file khớp mẫu:
   ```text
   cookies-muse.ai-YYYY-MM-DD.json
   ```
   *(Ví dụ: `/home/luongluu/Downloads/cookies-muse.ai-2026-12-19.json`)*.
2. **Không cần gõ thêm bất kỳ lệnh nào**: Tiến trình `cron` của `auramotion-worker` quét thư mục này **5 phút/lần**, tự phát hiện file mới nhất chưa từng nạp, đối chiếu tài khoản Muse khớp mã thiết bị (hoặc nạp vào tài khoản duy nhất hiện có), tự động gọi làm mới phiên (`/renew`) và tự gỡ khóa chặn video.
3. Mở trang `/admin/muse` để kiểm tra: sẽ có thông báo màu xanh **"Tự nạp cookie · cookies-muse.ai-...json → Muse · Đã nạp cookie và làm mới phiên"** và trạng thái tài khoản chuyển sang **`Hoạt động`** màu xanh lá.

#### Cách 2 — Cập nhật trực tiếp trên giao diện Web Admin (Tiện nhất khi quản trị từ xa)
1. Đăng nhập tài khoản Admin trên trình duyệt → vào **`Admin › Muse`** (`/admin/muse`).
2. Phân biệt rõ 2 nút trên màn hình:
   - **Muốn thay cookie mới cho tài khoản đang có** *(giữ nguyên ID, tên, thống kê và cấu hình loại việc)*: Bấm nút `⋯` (**Thao tác**) ở cuối dòng tài khoản đó (hoặc bấm nút **Cập nhật cookie** ngay trên khung cảnh báo đầu trang).
   - **Muốn thêm một tài khoản Muse thứ 2, thứ 3 mới vào pool**: Bấm nút màu vàng-xanh **`+ Nhập cookie`** ở góc trên bên phải.
3. Dán toàn bộ nội dung file JSON (hoặc chuỗi `Cookie:`) vào ô **Cookie** (góc dưới trái hộp thoại sẽ tự nhận diện `JSON (EditThisCookie)` hoặc `Chuỗi Cookie`).
4. Bấm **`Cập nhật`** (hoặc **`Nhập`**) và chờ khoảng 5–20 giây để hệ thống xác thực trực tiếp với `muse.ai`. Khi hiện thông báo **`"Đã cập nhật cookie, phiên hoạt động"`**, tài khoản đã sẵn sàng 100%.

### 5.4. Kinh nghiệm duy trì Muse ổn định & Xử lý sự cố thực tế

- **Đặt lịch thay cookie trước hạn 3–5 ngày**: Vì hạn cứng là 30 ngày, ngay khi thấy trang `/admin/muse` hiện cảnh báo màu vàng (*"phiên hết hạn trong X ngày"*), hãy đăng nhập lại bằng cửa sổ Ẩn danh để lấy bộ cookie 30 ngày mới và cập nhật trước khi phiên cũ chết hẳn.
- **Tránh tắt/ngủ máy chủ kéo dài quá 2 ngày khi đang dùng chung phiên**: Nếu laptop/máy chủ gập nắp ngủ (suspend) hoặc dual-boot sang Windows quá lâu, luồng `keepalive` không chạy được có thể làm cookie ngắn hạn bị lệch. Khi bật lại Linux, hãy mở `/admin/muse` kiểm tra: nếu trạng thái là `Hỏng phiên`, chỉ cần nạp lại cookie mới; nếu còn hạn nhưng video báo tạm khóa, bấm **`Làm mới phiên`** và **`Gỡ chặn`** (nếu có khung *"Video đang bị chặn"*).
- **Video Muse và VPN (`REGION_BLOCKED`)**:
  - `muse.ai` không cho tạo **video** khi thấy IP Việt Nam; **ảnh** và **chat** vẫn chạy. Máy chủ vì vậy có dịch vụ **`auramotion-muse-vpn`**: một VPN ra Nhật hoặc Mỹ **chỉ dành cho Muse**, tự bật khi mở máy. Bạn **không cần bật VPN tay**, và mạng của máy vẫn là mạng Việt Nam.
  - Xem trạng thái ở ô **Đường ra** trong **`Admin › Muse`**: `JP` hoặc `US` màu xanh là tạo được video. `Mất` hoặc `VN` màu đỏ là video đang tạm khóa.
  - Khi VPN mất, hệ thống tự nối lại hoặc đổi máy chủ. Trong lúc đó nút tạo video tạm khóa, job đang chạy lỗi thì **hoàn đủ Credit**, và video **tự mở lại** trong khoảng 1 phút sau khi VPN có lại.
  - Khi bị chặn vùng, Muse hay gửi kèm một MP4 "draft" làm từ ảnh tĩnh. Hệ thống nhận ra trường hợp này và báo lỗi, không tính đó là video thật.
  - **Muốn VPN ổn định hơn**: mặc định dùng máy chủ miễn phí của VPN Gate, có lúc chậm hoặc mất vài phút để đổi. Có file WireGuard máy chủ Nhật hoặc Mỹ (ví dụ tải từ trang tài khoản Proton VPN) thì chép vào `~/projects/auramotion/data/vpn/us.conf` rồi chạy `sudo systemctl restart auramotion-muse-vpn`.
  - Kiểm tra nhanh bằng lệnh: `bash scripts/muse-vpn.sh status`.
- **Theo dõi Quota tài khoản Free / trả phí của Muse**: Tài khoản `muse.ai` gói Free có hạn mức sử dụng theo tuần (hiển thị ở cột **Quota**, ví dụ `Free plan 0% · reset Dec 21`). Nếu nhu cầu quay video lớn, bạn nên dùng nút **`+ Nhập cookie`** nạp 2–3 tài khoản Muse vào pool để `muse2api` tự động chia tải luân phiên (LRU) và chuyển sang tài khoản khác khi một tài khoản chạm trần quota tuần.
- **Hết lượt tạo video (`VIDEO_LIMIT`)**: gói Free của Muse giới hạn số **video trong 7 ngày**, tính riêng, không nằm trong % ở cột **Quota**. Hết lượt thì trang **`Admin › Muse`** hiện khung *"Hết lượt tạo video"*, job lỗi được **hoàn đủ Credit**, còn **ảnh** và **chat** vẫn chạy. Muse không báo giờ mở lại. Muốn quay tiếp ngay: bấm **`+ Nhập cookie`** nạp tài khoản còn lượt, rồi bấm **`Gỡ chặn`**.
- **Máy chủ chỉ dùng Muse**: viết prompt, kịch bản, ảnh và video đều qua Muse, không cần Google hay OpenAI. Muốn có model ảnh dự phòng thì bật lại model Google trong **`Admin › Model`** và công tắc **`Muse lỗi thì chạy lại bằng model khác`** trong **`Admin › Cài đặt › Định tuyến ảnh`**. Muốn quay về chỉ dùng Muse: `npm run muse-only`.
