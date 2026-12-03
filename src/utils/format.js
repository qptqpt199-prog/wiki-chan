const { currency } = require('../config');

/** 1234567 -> "1.234.567" */
function formatNumber(n) {
  return new Intl.NumberFormat('vi-VN').format(Math.floor(n || 0));
}

/** 1234 -> "🪙 1.234 WCC" */
function formatCoin(n) {
  return `${currency.emoji} **${formatNumber(n)}** ${currency.short}`;
}

/** Số mili giây -> "5 giờ 20 phút" */
function formatDuration(ms) {
  const totalSeconds = Math.max(1, Math.ceil(ms / 1000));
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;

  const parts = [];
  if (h) parts.push(`${h} giờ`);
  if (m) parts.push(`${m} phút`);
  if (!h && !m) parts.push(`${s} giây`);
  return parts.join(' ');
}

const vnParts = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Ngày giờ Việt Nam dạng ngắn để xếp vào bảng: "12/12 16:00" */
function formatDateVN(date) {
  const p = Object.fromEntries(vnParts.formatToParts(new Date(date)).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month} ${p.hour}:${p.minute}`;
}

module.exports = { formatNumber, formatCoin, formatDuration, formatDateVN };
