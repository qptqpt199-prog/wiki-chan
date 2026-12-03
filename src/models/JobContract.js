const mongoose = require('mongoose');

// Hợp đồng lao động giữa người chơi và một công ty (đăng tuyển qua KJT).
// Mỗi người chỉ có tối đa một hợp đồng đang hiệu lực.
const jobContractSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    jobKey: { type: String, required: true },
    companyKey: { type: String, required: true },
    type: { type: String, enum: ['short', 'long'], required: true },

    salary: { type: Number, required: true }, // lương mỗi ca, chốt lúc ký
    bonus: { type: Number, default: 0 }, // thưởng hoàn thành hợp đồng
    minShifts: { type: Number, default: 0 }, // số ca tối thiểu để được thưởng

    startedAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    shifts: { type: Number, default: 0 }, // số ca đã làm trong hợp đồng này
    earned: { type: Number, default: 0 }, // tổng lương đã nhận trong hợp đồng này
    lastShiftAt: { type: Date, default: null },

    status: { type: String, enum: ['active', 'ended', 'quit', 'fired'], default: 'active', index: true },
    endedAt: { type: Date, default: null },
    bonusPaid: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Không cho hai hợp đồng đang hiệu lực của cùng một người
jobContractSchema.index({ userId: 1, status: 1 }, { unique: true, partialFilterExpression: { status: 'active' } });
jobContractSchema.index({ status: 1, endsAt: 1 });

module.exports = mongoose.model('JobContract', jobContractSchema);
