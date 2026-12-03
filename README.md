# 🌸 Wiki Chan Bot

Bot Discord mini game, tiền tệ **Wiki Chan Coin (WCC)**. Một service Node.js chạy cả bot, API và trang web.

**Lệnh:** `/daily` · `/top` · `/balance` · `/tx` (tung xu) · `/qs` (quay số 3 ô) — cooldown 5 giây · `/veso` (xổ số) · `/congviec` · `/timviec` · `/lamviec` · `/ungtuyen` · `/hoc` · `/thi` · `/nghiviec` (làm việc)

## Chạy thử trên máy

```bash
npm install
cp .env.example .env     # rồi điền DISCORD_TOKEN, MONGODB_URI
npm start
```

## Biến môi trường

| Biến | Ý nghĩa |
|---|---|
| `DISCORD_TOKEN` | Token bot (Developer Portal → Bot → Reset Token) |
| `CLIENT_ID` | `1566673824563339266` |
| `MONGODB_URI` | `mongodb+srv://USER:PASS@CLUSTER.mongodb.net/wikichan?retryWrites=true&w=majority` |
| `GUILD_ID` | (tùy chọn) ID server test để lệnh có hiệu lực ngay |

⚠️ Không commit file `.env`. Nếu mật khẩu có ký tự đặc biệt (`@ : / ?`), phải mã hóa bằng `encodeURIComponent`.

## Xổ số (`/veso`)

Mỗi vé gồm 6 số từ 1 đến 45 (giống Vietlott Mega 6/45), giá 500 WCC. Xổ số dùng chung cho mọi server.

| Giải | Số trùng | Thưởng |
|---|---|---|
| 💎 Jackpot | 6 | 2.000.000.000 WCC |
| 🥇 Giải nhất | 5 | 500.000 WCC |
| 🥈 Giải nhì | 4 | 15.000 WCC |
| 🥉 Giải ba | 3 | 1.500 WCC |

**Giờ xổ:** 16:00 mỗi ngày (giờ Việt Nam). Bot tự xổ, trả thưởng vào ví, rồi nhắn riêng cho những người đã mua vé của kỳ đó dãy số trúng thưởng và lần xổ thứ mấy. Người trúng giải được nhắn riêng thêm về giải thưởng.

| Lệnh | Ý nghĩa |
|---|---|
| `/veso mua` | Mua vé: bỏ trống `so` thì máy chọn, thêm `so_luong` để mua nhiều vé |
| `/veso mua so:1,5,9,13,25,44` | Mua 1 vé tự chọn 6 số |
| `/veso xem` | Xem vé của bạn ở kỳ đang mở và kết quả kỳ trước |
| `/veso kq [ky]` | Kết quả kỳ mới nhất (hoặc kỳ chỉ định) |
| `/veso lichsu` | 10 kỳ xổ gần nhất |
| `/veso giai` | Cơ cấu giải thưởng, giá vé, cách chơi |
| `/veso thongke` | Thống kê xổ số cá nhân |
| `/veso quay` | (Quản lý server) Xổ ngay, không cần chờ đến giờ |

Mỗi người mua tối đa 50 vé/kỳ, mỗi lần mua tối đa 10 vé. Nếu có nhiều vé cùng trúng Jackpot thì chia đều.

Chỉnh giờ xổ, giá vé, giải thưởng và đối tượng nhận thông báo trong `src/config.js` (mục `lottery`):

```js
lottery: {
  drawHours: [16],            // 16:00 mỗi ngày. Xổ mỗi 4 tiếng: [0, 4, 8, 12, 16, 20]
  ticketPrice: 500,
  notifyAudience: 'buyers',   // 'buyers' = chỉ người đã mua vé kỳ đó, 'all' = mọi người chơi
  prizes: [ /* ... */ ],
}
```

## Làm việc & Ứng tuyển (/congviec, /timviec, /lamviec, /ungtuyen, /hoc, /thi, /nghiviec)

KJT là trung tâm giới thiệu việc làm, quảng bá đơn tuyển cho các công ty đối tác (tối thiểu 10 công ty, tự đặt tên). Mỗi người chơi có hồ sơ nghề nghiệp: bằng cấp, kinh nghiệm (số ca đã làm), tổng thu nhập.

### Bằng cấp

Có 7 bằng: Tiểu học → THCS → THPT → Cao đẳng → Đại học → Thạc sĩ → Tiến sĩ. Phải học bằng cấp trước (bằng `/hoc`), rồi thi lấy bằng (bằng `/thi`). Mỗi bằng có học phí và lệ phí thi riêng. Một số công việc yêu cầu bằng tối thiểu để ứng tuyển.

| Lệnh | Ý nghĩa |
|---|---|
| `/hoc` | Chọn bằng để học một buổi (có cooldown) |
| `/thi` | Chọn bằng để thi lấy bằng (cần học đủ buổi, trượt quá nhiều lần phải học lại) |
| `/congviec` | Xem hồ sơ nghề nghiệp: bằng cấp, kinh nghiệm, tổng thu nhập |

### Việc làm

KJT công bố đơn tuyển từ các công ty đối tác. Mỗi việc có loại (ngắn hạn vài tuần / dài hạn tới 1 năm), lương mỗi ca, bằng yêu cầu, kinh nghiệm yêu cầu, phí hồ sơ và thưởng hoàn thành.

| Lệnh | Ý nghĩa |
|---|---|
| `/timviec` | Xem danh sách việc làm đang tuyển (tìm kiếm theo tên việc/công ty) |
| `/lamviec` | Làm việc: nếu chưa có hợp đồng, chọn việc làm ca tự do (lương 50% mức đăng tuyển); nếu đã có hợp đồng, làm ca trong hợp đồng |
| `/ungtuyen` | Chọn việc để nộp hồ sơ ký hợp đồng (phải đủ bằng và kinh nghiệm) |
| `/nghiviec` | Bỏ việc hiện tại (kết thúc hợp đồng sớm, không có thưởng, chờ 1 giờ mới được ứng tuyển lại) |

### Công ty đối tác (≥10, do KJT quảng bá)

1. 🌾 Lúa Gạo VinaRice (tập đoàn VinaFTY) — Nông sản
2. 🐟 JinFPS (tập đoàn VinaFTY) — Chế biến thủy sản
3. 🧵 Tập Đoàn Công Nghiệp Thủ Công Tây Tạng — Dệt may
4. ☕ CFFood (tập đoàn VinaFTY) — Đồ uống
5. 🏗️ Tập đoàn xây dựng Thạnh Thế — Xây dựng
6. 🏦 BankVina — Tài chính
7. 🏥 Bệnh Viện Dương 1 (số la mã) — Y tế
8. 🏫 Trường liên cấp Bình Thành Tây Lạc — Giáo dục
9. 💻 Tập đoàn đa quốc gia FPC — Chi nhánh Khu công nghiệp công nghệ cao FPC — Phần mềm
10. 🚢 Vận Tải Công minh — Logistics
11. 🏨 Mường Thanh — Du lịch
12. 📺 Điện máy Hồng hà — Bán lẻ
13. 🏪 Công ty LLK (công ty vô danh) — Bán lẻ

**Công việc ngắn hạn không yêu cầu bằng cấp** (phù hợp người chưa có tiền học bằng): Dệt mai thủ công nghiệp gian gian, Bắt óc vít linh kiện (FPC), Thu ngân (LLK), Thủ kho gạo, Đóng lốp thủy sản, Shipper giao hàng, Nhân viên kho vật tư, Lái tải nội bộ, Nhân viên đậu phòng, Nhân viên giao hàng, Nhân viên kho hàng. Mọi công việc này miễn phí hồ sơ và không yêu cầu bằng cấp. Các công việc này được đánh dấu **🆓 Không yêu cầu bằng** và đặt lên đầu danh sách khi dùng `/timviec` và `/ungtuyen`.

Mọi công việc khác đều hiển thị rõ **bằng cấp yêu cầu** (Tiểu học, THCS, THPT, Cao đẳng, Đại học, Thạc sĩ, Tiến sĩ) ở mỗi mục, để bạn biết trước cần học bằng gì trước khi ứng tuyển.

## Giao diện tin nhắn

Mọi tin nhắn của bot (kể cả tin nhắn riêng và thông báo lỗi) đều là **thẻ embed**, không dùng tin nhắn văn bản thường. Dữ liệu nhiều dòng (bảng xếp hạng, khoản vay, lịch sử bill, lịch sử xổ số, cơ cấu giải thưởng…) được xếp thành **bảng căn cột** trong code block, vì Discord không hiển thị bảng markdown.

Bộ dựng giao diện chung nằm ở `src/utils/ui.js`:

| Hàm | Công dụng |
|---|---|
| `card(kind, { title, description, fields, footer, author, thumbnail })` | Thẻ embed chuẩn, `kind` là `info` / `success` / `warning` / `error` |
| `notice(kind, text, { title, fields, footer })` | Thẻ thông báo ngắn: lỗi, hết cooldown, chưa đủ tiền… |
| `table(headers, rows, align)` | Bảng căn cột đặt trong code block (`align[i] = 'right'` để căn phải) |
| `truncate(text, max)` | Cắt chuỗi cho vừa ô của bảng |
| `replyCard` / `editCard` / `followUpCard` | Gửi thẻ embed qua `reply`, `editReply`, `followUp` |
| `replyNotice` / `editNotice` / `followUpNotice` | Gửi thẻ thông báo ngắn |

```js
const { card, table, replyCard } = require('../utils/ui');

return replyCard(interaction, card('info', {
  title: '👑 Top 10 người giàu nhất',
  description: table(['Hạng', 'Người chơi', 'Số dư'], rows, ['right', 'left', 'right']),
}));
```

## Đưa lên GitHub

1. Tạo repo mới, ví dụ `wiki-chan-bot`.
2. Đưa **toàn bộ nội dung thư mục này** lên (kể cả `public/`), trừ `node_modules` và `.env`.

## Deploy lên Render (miễn phí)

1. Render → **New → Web Service** → chọn repo GitHub.
2. Cài đặt:
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** Free
3. Thêm 3 biến môi trường ở mục **Environment**: `DISCORD_TOKEN`, `CLIENT_ID`, `MONGODB_URI`.
4. Bấm **Deploy**. Khi log hiện `Đã đăng nhập: ...` là bot online.

### Giữ bot không bị ngủ
Render free ngủ sau ~15 phút không có truy cập. Hãy tạo monitor miễn phí trên [UptimeRobot](https://uptimerobot.com):
- Type: HTTP(s)
- URL: `https://TEN-APP.onrender.com/health`
- Interval: 5 phút

## Cấu trúc

```
src/
├─ index.js              khởi động bot + web
├─ deploy-commands.js    đăng ký slash command (tự chạy khi khởi động)
├─ config.js             số tiền thưởng, màu, tên tiền
├─ database.js           kết nối MongoDB
├─ server.js             Express: /api/leaderboard, /health, trang web
├─ models/               User, Loan, Company, LotteryRound, LotteryTicket
├─ commands/             mỗi lệnh một file (thả file mới vào là có lệnh mới)
├─ events/
└─ utils/
public/                  trang web đã build
```

## Thêm lệnh mới

Tạo file trong `src/commands/`, xuất ra `{ data, execute }` giống `daily.js`. Khởi động lại bot là lệnh tự được đăng ký. Trả lời người chơi bằng `src/utils/ui.js` (xem mục **Giao diện tin nhắn**), không dùng `interaction.reply('văn bản')`.
