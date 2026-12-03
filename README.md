# 🌸 Wiki Chan Bot

Bot Discord mini game, tiền tệ **Wiki Chan Coin (WCC)**. Một service Node.js chạy cả bot, API và trang web.

**Lệnh:** `/daily` · `/top` · `/balance` · `/tx` (tung xu) · `/qs` (quay số 3 ô) — cooldown 5 giây · `/veso` (xổ số)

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

**Giờ xổ:** 16:00 mỗi ngày (giờ Việt Nam). Bot tự xổ, trả thưởng vào ví, rồi nhắn riêng cho tất cả người chơi dãy số trúng thưởng và lần xổ thứ mấy. Người trúng giải được nhắn riêng thêm về giải thưởng.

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
  notifyAudience: 'all',      // 'all' = mọi người chơi, 'buyers' = chỉ người mua vé kỳ đó
  prizes: [ /* ... */ ],
}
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

Tạo file trong `src/commands/`, xuất ra `{ data, execute }` giống `daily.js`. Khởi động lại bot là lệnh tự được đăng ký.
