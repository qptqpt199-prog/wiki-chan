const mongoose = require('mongoose');

// Hồ sơ nghề nghiệp của mỗi người chơi: bằng cấp, tiến độ học, kinh nghiệm.
const degreeSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const jobProfileSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    username: { type: String, default: 'Người chơi ẩn danh' },

    shifts: { type: Number, default: 0 }, // tổng số ca đã làm = kinh nghiệm
    earned: { type: Number, default: 0 }, // tổng lương đã nhận
    contractsDone: { type: Number, default: 0 }, // số hợp đồng đã hoàn thành

    degrees: { type: [degreeSchema], default: [] }, // các bằng đã có
    study: { type: mongoose.Schema.Types.Mixed, default: () => ({}) }, // số buổi đã học theo từng bằng
    examFails: { type: mongoose.Schema.Types.Mixed, default: () => ({}) }, // số lần thi trượt theo từng bằng

    lastShiftAt: { type: Date, default: null },
    lastStudyAt: { type: Date, default: null },
    lastExamAt: { type: Date, default: null },
    lastApplyAt: { type: Date, default: null },
    lastQuitAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('JobProfile', jobProfileSchema);
