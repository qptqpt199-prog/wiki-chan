'use strict';

/** Parse "10m", "1h", "2d", "30s" -> milliseconds. Trả về null nếu sai format. */
function parseDuration(str) {
  if (!str) return null;
  const m = String(str).trim().toLowerCase().match(/^(\d+)\s*(s|m|h|d|w)$/);
  if (!m) return null;
  const num = parseInt(m[1], 10);
  const unit = m[2];
  const mult = { s: 1000, m: 60 * 1000, h: 60 * 60 * 1000, d: 24 * 60 * 60 * 1000, w: 7 * 24 * 60 * 60 * 1000 }[unit];
  return num * mult;
}

/** Format milliseconds -> chuỗi dễ đọc "10 phút" */
function formatDuration(ms) {
  if (!ms || ms <= 0) return 'vĩnh viễn';
  const sec = Math.floor(ms / 1000);
  if (sec < 60) return `${sec} giây`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} phút`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} giờ`;
  const day = Math.floor(hr / 24);
  return `${day} ngày`;
}

module.exports = { parseDuration, formatDuration };
