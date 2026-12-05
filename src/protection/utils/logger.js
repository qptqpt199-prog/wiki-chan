'use strict';
const { logEmbed } = require('./embeds');

/** Gửi log vào kênh log đã cấu hình (nếu có). Không lưu database. */
async function sendLog(guild, cfg, title, description, color) {
  if (!cfg.logChannelId) return;
  try {
    const channel = await guild.channels.fetch(cfg.logChannelId).catch(() => null);
    if (!channel || !channel.isTextBased()) return;
    await channel.send({ embeds: [logEmbed(title, description, color)] }).catch(() => {});
  } catch {
    // bỏ qua lỗi log
  }
}

/** Gửi DM cho user, bỏ qua nếu user đóng DM. */
async function dmUser(user, content) {
  try {
    await user.send(content);
  } catch {
    // user không nhận DM được
  }
}

module.exports = { sendLog, dmUser };
