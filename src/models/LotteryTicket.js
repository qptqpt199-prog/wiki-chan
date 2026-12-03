const mongoose = require('mongoose');

const lotteryTicketSchema = new mongoose.Schema(
  {
    roundNo: { type: Number, required: true },
    userId: { type: String, required: true },
    username: { type: String, default: 'Người chơi ẩn danh' },
    numbers: { type: [Number], required: true },
    price: { type: Number, required: true },

    status: { type: String, enum: ['pending', 'won', 'lost'], default: 'pending' },
    matches: { type: Number, default: null },
    prizeKey: { type: String, default: null },
    reward: { type: Number, default: 0 },
  },
  { timestamps: true }
);

lotteryTicketSchema.index({ roundNo: 1, userId: 1 });
lotteryTicketSchema.index({ roundNo: 1, status: 1 });
lotteryTicketSchema.index({ userId: 1, status: 1 });

module.exports = mongoose.model('LotteryTicket', lotteryTicketSchema);
