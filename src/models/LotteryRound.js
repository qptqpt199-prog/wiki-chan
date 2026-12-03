const mongoose = require('mongoose');

// Mỗi kỳ xổ số là 1 bản ghi. Vé của kỳ nào lưu ở LotteryTicket.
const prizeSummarySchema = new mongoose.Schema(
  {
    prizeKey: String,
    count: { type: Number, default: 0 }, // số vé trúng
    amount: { type: Number, default: 0 }, // tổng tiền đã trả cho giải này
  },
  { _id: false }
);

const lotteryRoundSchema = new mongoose.Schema(
  {
    roundNo: { type: Number, required: true, unique: true },
    drawAt: { type: Date, required: true, index: true }, // giờ xổ dự kiến
    status: { type: String, enum: ['open', 'drawn'], default: 'open', index: true },

    jackpot: { type: Number, required: true }, // giá trị Jackpot của kỳ này
    ticketCount: { type: Number, default: 0 },
    revenue: { type: Number, default: 0 }, // tổng tiền bán vé

    numbers: { type: [Number], default: [] }, // 6 số trúng thưởng
    drawnAt: { type: Date, default: null },
    settledAt: { type: Date, default: null }, // đã trả thưởng xong
    announcedAt: { type: Date, default: null }, // đã gửi thông báo kết quả cho người chơi xong

    totalPaid: { type: Number, default: 0 },
    winnerCount: { type: Number, default: 0 }, // số vé trúng
    jackpotWon: { type: Boolean, default: false },
    prizeSummary: { type: [prizeSummarySchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('LotteryRound', lotteryRoundSchema);
