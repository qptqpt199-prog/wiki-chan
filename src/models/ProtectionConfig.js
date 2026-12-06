'use strict';
const mongoose = require('mongoose');

// Một document nhỏ cho mỗi guild.
// c = cấu hình (chỉ lưu phần khác mặc định), w = warns dạng mảng gọn.
const schema = new mongoose.Schema(
  {
    _id: { type: String }, // guildId
    c: { type: mongoose.Schema.Types.Mixed, default: undefined },
    w: { type: mongoose.Schema.Types.Mixed, default: undefined },
  },
  {
    versionKey: false,
    timestamps: false,
    minimize: true,
    collection: 'protection_configs',
  }
);

module.exports = mongoose.models.ProtectionConfig || mongoose.model('ProtectionConfig', schema);
