'use strict';
/**
 * AutoMod Engine — chép nhóm Anti-Abuse của ECHO:
 * Anti Ad, Anti Link, Anti Swear, Anti Spam, Anti Everyone, Anti Ping,
 * Anti Ghost Ping, Anti Bot Add, Anti Compromised, Anti Emoji, Anti Caps,
 * Anti Attachment, Anti Mention Spam, Anti Duplicate.
 *
 * Không dùng database: tracker spam/duplicate chỉ giữ trong RAM.
 */

const { getGuildConfig, isWhitelisted, isStaff } = require('../store');
const { automodEmbed } = require('../utils/embeds');
const { sendLog, dmUser } = require('../utils/logger');

// Tracker trong RAM
const spamTracker = new Map();      // userId -> number[] timestamps
const duplicateTracker = new Map(); // userId -> { content, count, timestamps[] }
const ghostPingTracker = new Map(); // messageId -> { authorId, mentionedIds, content, guildId, channelId }

const INVITE_REGEX = /(discord\.gg\/|discord\.com\/invite\/|discordapp\.com\/invite\/)/i;
const LINK_REGEX = /(https?:\/\/|www\.)/i;
const EVERYONE_REGEX = /@everyone|@here/i;

/** Đếm emoji trong chuỗi (unicode + custom <:...>) */
function countEmojis(text) {
  const unicode = text.match(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu) || [];
  const custom = text.match(/<a?:\w+:\d+>/g) || [];
  return unicode.length + custom.length;
}

function containsSwear(content, words) {
  const lower = content.toLowerCase();
  return words.some((w) => {
    const word = w.toLowerCase().trim();
    if (!word) return false;
    // So khớp theo từ (tránh false positive trong từ khác) — với từ tiếng Việt có dấu vẫn OK
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}([^\\p{L}\\p{N}]|$)`, 'iu').test(lower);
  });
}

function capsPercent(text) {
  const letters = text.replace(/[^a-zA-ZÀ-Ỹà-ỹ]/g, '');
  if (letters.length === 0) return 0;
  const upper = letters.replace(/[^A-ZÀ-Ỹ]/g, '').length;
  return (upper / letters.length) * 100;
}

/** Thực thi hành động automod: delete / warn / timeout / ban / kick / dm */
async function applyAction(message, cfg, feature, reason) {
  const featureCfg = cfg.automod[feature] || {};
  const action = featureCfg.action || 'delete';
  const member = message.member;
  const user = message.author;

  // Đếm strike để leo thang (warn -> timeout -> ban)
  const strikeKey = `${feature}:${user.id}`;
  const strikes = (cfg.strikes.get(strikeKey) || 0) + 1;
  cfg.strikes.set(strikeKey, strikes);
  setTimeout(() => {
    const cur = cfg.strikes.get(strikeKey) || 0;
    if (cur > 0) cfg.strikes.set(strikeKey, cur - 1);
  }, 24 * 60 * 60 * 1000);

  let actionText = action;

  // Xóa tin nhắn nếu action có 'delete'
  if (action.includes('delete')) {
    await message.delete().catch(() => {});
  }

  // Timeout nếu action có 'timeout' hoặc strike vượt ngưỡng
  const shouldTimeout =
    action.includes('timeout') ||
    (featureCfg.maxWarnings && strikes >= featureCfg.maxWarnings && action.includes('warn'));

  if (shouldTimeout && member && member.moderatable) {
    const timeoutMs = (featureCfg.timeout || 600) * 1000;
    await member.timeout(timeoutMs, `AutoMod ${feature}: ${reason}`).catch(() => {});
    actionText += ` + timeout ${(featureCfg.timeout || 600)}s (strike ${strikes})`;
  } else if (action.includes('warn')) {
    actionText += ` (strike ${strikes})`;
    await dmUser(user, `⚠️ Bạn đã vi phạm **${feature}** trong **${message.guild.name}**: ${reason}. Strike hiện tại: ${strikes}.`).catch(() => {});
  }

  if (action === 'ban' && member && member.bannable) {
    await member.ban({ reason: `AutoMod ${feature}: ${reason}`, deleteMessageSeconds: 86400 }).catch(() => {});
    actionText = 'ban';
  }
  if (action === 'kick' && member && member.kickable) {
    await member.kick(`AutoMod ${feature}: ${reason}`).catch(() => {});
    actionText = 'kick';
  }

  // Gửi cảnh báo vào kênh
  try {
    await message.channel.send({
      embeds: [automodEmbed(feature, user, reason, actionText)],
    }).catch(() => {});
  } catch {}

  // Log
  await sendLog(message.guild, cfg, '🛡️ AutoMod', `**Tính năng:** ${feature}\n**Người vi phạm:** ${user} (\`${user.id}\`)\n**Kênh:** <#${message.channelId}>\n**Lý do:** ${reason}\n**Hành động:** ${actionText}`, 0xff8c00);
}

/** Kiểm tra 1 tin nhắn với tất cả Anti-xxx. Trả về true nếu đã xử lý (để dừng các check khác). */
async function checkMessage(message) {
  if (!message.guild || message.author.bot) return false;
  const cfg = getGuildConfig(message.guild.id);

  // Bỏ qua staff / whitelist / owner
  if (message.author.id === message.guild.ownerId) return false;
  if (isStaff(message.member, cfg)) return false;
  if (isWhitelisted(cfg, message)) return false;

  const content = message.content || '';
  const am = cfg.automod;

  // --- Anti Ad ---
  if (am.antiAd.enabled && INVITE_REGEX.test(content)) {
    await applyAction(message, cfg, 'antiAd', 'Gửi invite Discord (discord.gg)');
    return true;
  }

  // --- Anti Link ---
  if (am.antiLink.enabled && LINK_REGEX.test(content)) {
    await applyAction(message, cfg, 'antiLink', 'Gửi link');
    return true;
  }

  // --- Anti Swear ---
  if (am.antiSwear.enabled && content && containsSwear(content, am.antiSwear.words || [])) {
    await applyAction(message, cfg, 'antiSwear', 'Chứa từ tục');
    return true;
  }

  // --- Anti Everyone ---
  if (am.antiEveryone.enabled && EVERYONE_REGEX.test(content)) {
    await applyAction(message, cfg, 'antiEveryone', 'Ping @everyone/@here');
    return true;
  }

  // --- Anti Ping (ping người được bảo vệ) ---
  if (am.antiPing.enabled && am.antiPing.protectedUserId && message.mentions.users.has(am.antiPing.protectedUserId)) {
    await applyAction(message, cfg, 'antiPing', `Ping người được bảo vệ <@${am.antiPing.protectedUserId}>`);
    return true;
  }

  // --- Anti Emoji ---
  if (am.antiEmoji.enabled && content && countEmojis(content) > (am.antiEmoji.limit || 10)) {
    await applyAction(message, cfg, 'antiEmoji', `Spam emoji (${countEmojis(content)} emoji)`);
    return true;
  }

  // --- Anti Caps ---
  if (am.antiCaps.enabled && content && content.length >= (am.antiCaps.minLength || 10) && capsPercent(content) >= (am.antiCaps.percent || 70)) {
    await applyAction(message, cfg, 'antiCaps', `Viết HOA toàn bộ (${Math.round(capsPercent(content))}%)`);
    return true;
  }

  // --- Anti Attachment ---
  if (am.antiAttachment.enabled && message.attachments.size > 0) {
    const blocked = am.antiAttachment.blockedExtensions || [];
    for (const att of message.attachments.values()) {
      const ext = '.' + (att.name.split('.').pop() || '').toLowerCase();
      if (blocked.includes(ext)) {
        await applyAction(message, cfg, 'antiAttachment', `Gửi file nguy hiểm: ${att.name}`);
        return true;
      }
    }
  }

  // --- Anti Mention Spam ---
  if (am.antiMentionSpam.enabled && message.mentions.users.size > (am.antiMentionSpam.limit || 5)) {
    await applyAction(message, cfg, 'antiMentionSpam', `Spam mention (${message.mentions.users.size} người)`);
    return true;
  }

  // --- Anti Compromised Account ---
  if (am.antiCompromised.enabled && am.antiCompromised.channelId && message.channelId === am.antiCompromised.channelId) {
    await applyAction(message, cfg, 'antiCompromised', 'Nhắn vào kênh cảnh báo tài khoản bị hack');
    return true;
  }

  // --- Anti Spam (nhiều tin nhắn trong thời gian ngắn) ---
  if (am.antiSpam.enabled) {
    const now = Date.now();
    const windowMs = am.antiSpam.window || 5000;
    const limit = am.antiSpam.limit || 5;
    const trackerKey = `${message.guild.id}:${message.author.id}`;
    const arr = (spamTracker.get(trackerKey) || []).filter((t) => now - t < windowMs);
    arr.push(now);
    spamTracker.set(trackerKey, arr);
    if (arr.length > limit) {
      spamTracker.delete(trackerKey);
      await applyAction(message, cfg, 'antiSpam', `Spam ${arr.length} tin nhắn trong ${windowMs / 1000}s`);
      return true;
    }
  }

  // --- Anti Duplicate (gửi trùng tin nhắn) ---
  if (am.antiDuplicate.enabled && content) {
    const now = Date.now();
    const windowMs = am.antiDuplicate.window || 30000;
    const limit = am.antiDuplicate.limit || 3;
    const trackerKey = `${message.guild.id}:${message.author.id}`;
    const prev = duplicateTracker.get(trackerKey);
    if (prev && prev.content === content && now - prev.lastTime < windowMs) {
      prev.count += 1;
      prev.lastTime = now;
      if (prev.count >= limit) {
        duplicateTracker.delete(trackerKey);
        await applyAction(message, cfg, 'antiDuplicate', `Gửi trùng tin nhắn ${prev.count} lần`);
        return true;
      }
    } else {
      duplicateTracker.set(trackerKey, { content, count: 1, lastTime: now });
    }
  }

  // --- Anti Ghost Ping: lưu lại tin nhắn có mention để check khi edit ---
  if (am.antiGhostPing.enabled && message.mentions.users.size > 0) {
    ghostPingTracker.set(message.id, {
      authorId: message.author.id,
      mentionedIds: [...message.mentions.users.keys()],
      guildId: message.guild.id,
      channelId: message.channelId,
      time: Date.now(),
    });
    // Tự xoá sau 60s nếu không bị edit
    setTimeout(() => ghostPingTracker.delete(message.id), 60000);
  }

  return false;
}

/** Gửi DM báo ghost ping + log */
async function reportGhostPing(client, guild, cfg, authorId, mentionedIds, channelId) {
  for (const id of mentionedIds) {
    if (id === authorId) continue;
    const user = await client.users.fetch(id).catch(() => null);
    if (user && !user.bot) {
      await dmUser(user, `👻 Bạn vừa bị **ghost ping** bởi <@${authorId}> trong **${guild.name}** (kênh <#${channelId}>). Người đó đã xoá mention/tin nhắn sau khi ping bạn.`);
    }
  }
  await sendLog(guild, cfg, '👻 Ghost Ping', `**Người ghost ping:** <@${authorId}> (\`${authorId}\`)\n**Nạn nhân:** ${mentionedIds.map((id) => `<@${id}>`).join(', ')}\n**Kênh:** <#${channelId}>`, 0xff8c00);
}

/** Xử lý khi tin nhắn được edit — phát hiện ghost ping (xoá mention sau khi ping). */
async function checkMessageUpdate(oldMessage, newMessage) {
  try {
    const guild = newMessage.guild || oldMessage.guild;
    if (!guild) return;
    if (newMessage.partial) {
      try { newMessage = await newMessage.fetch(); } catch { return; }
    }
    const cfg = getGuildConfig(guild.id);
    if (!cfg.automod.antiGhostPing.enabled) return;

    const tracked = ghostPingTracker.get(oldMessage.id);
    if (!tracked) return;
    ghostPingTracker.delete(oldMessage.id);

    const author = oldMessage.author || newMessage.author;
    if (!author || author.bot) return;

    // Nếu tin nhắn mới không còn mention người cũ -> ghost ping
    const stillMentioned = tracked.mentionedIds.some((id) => newMessage.mentions?.users?.has(id));
    if (!stillMentioned) {
      await reportGhostPing(newMessage.client, guild, cfg, tracked.authorId, tracked.mentionedIds, tracked.channelId);
    }
  } catch {
    // bỏ qua
  }
}

/** Xử lý khi tin nhắn bị xoá — ghost ping kiểu xoá tin nhắn sau khi ping. */
async function checkMessageDelete(message) {
  try {
    if (!message.guild) return;
    const cfg = getGuildConfig(message.guild.id);
    if (!cfg.automod.antiGhostPing.enabled) return;

    const tracked = ghostPingTracker.get(message.id);
    if (!tracked) return;
    ghostPingTracker.delete(message.id);

    if (message.author?.bot) return;
    await reportGhostPing(message.client, message.guild, cfg, tracked.authorId, tracked.mentionedIds, tracked.channelId);
  } catch {
    // bỏ qua
  }
}

/** Anti Bot Add — gọi khi có bot mới được thêm vào server. */
async function checkBotAdd(guild, botMember, executor) {
  const cfg = getGuildConfig(guild.id);
  if (!cfg.automod.antiBotAdd.enabled) return;
  if (!executor) return;
  if (executor.id === guild.ownerId) return; // owner được phép thêm bot
  if (botMember.user.bot) {
    try {
      await botMember.ban({ reason: `Anti Bot Add: bot ${botMember.user.tag} do ${executor.tag} thêm`, deleteMessageSeconds: 0 });
      await sendLog(guild, cfg, '🤖 Anti Bot Add', `Đã ban bot **${botMember.user.tag}** (\`${botMember.user.id}\`) vì do **${executor.tag}** thêm (chỉ owner được thêm bot).`, 0xed4245);
    } catch {}
  }
}

module.exports = { checkMessage, checkMessageUpdate, checkMessageDelete, checkBotAdd };
