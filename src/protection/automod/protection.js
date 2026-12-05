'use strict';
/**
 * Nhóm bảo vệ máy chủ của ECHO:
 * - Anti Raid: nhiều người join cùng lúc -> lockdown
 * - Anti Join Leave: join/leave/join/leave liên tục -> ban
 * - Anti Alt: tài khoản mới tạo -> kick
 * - Anti Nuke: ban/kick/xoá kênh/xoá role hàng loạt -> ban thủ phạm + lockdown
 * Tất cả chỉ dùng RAM, không database.
 */

const { getGuildConfig } = require('../store');
const { sendLog } = require('../utils/logger');

const joinTracker = new Map();      // guildId -> number[] timestamps
const joinLeaveTracker = new Map(); // userId -> { joins, leaves, lastTime }
const nukeTracker = new Map();      // executorId -> { count, timestamps[], timer }

/** Lock toàn bộ kênh text trong server */
async function lockdownGuild(guild, reason) {
  const channels = guild.channels.cache.filter((c) => c.isTextBased() && !c.isThread());
  for (const channel of channels.values()) {
    try {
      await channel.permissionOverwrites.edit(guild.id, {
        SendMessages: false,
        AddReactions: false,
        CreatePublicThreads: false,
        CreatePrivateThreads: false,
      }, { reason }).catch(() => {});
    } catch {}
  }
}

async function unlockAllGuild(guild, reason) {
  const channels = guild.channels.cache.filter((c) => c.isTextBased() && !c.isThread());
  for (const channel of channels.values()) {
    try {
      await channel.permissionOverwrites.edit(guild.id, {
        SendMessages: null,
        AddReactions: null,
        CreatePublicThreads: null,
        CreatePrivateThreads: null,
      }, { reason }).catch(() => {});
    } catch {}
  }
}

/** Xử lý khi member join — Anti Raid + Anti Alt + Anti JoinLeave (phần join).
 *  Trả về true nếu member đã bị kick/ban (để bỏ qua captcha).
 */
async function onMemberJoin(member) {
  const guild = member.guild;
  const cfg = getGuildConfig(guild.id);
  const now = Date.now();

  // --- Anti Alt ---
  if (cfg.antiAlt.enabled) {
    const ageDays = (now - member.user.createdTimestamp) / (1000 * 60 * 60 * 24);
    if (ageDays < (cfg.antiAlt.minAccountAgeDays || 7)) {
      try {
        if (cfg.antiAlt.action === 'ban') {
          await member.ban({ reason: `Anti Alt: tài khoản ${Math.floor(ageDays)} ngày tuổi`, deleteMessageSeconds: 0 });
        } else {
          await member.kick(`Anti Alt: tài khoản ${Math.floor(ageDays)} ngày tuổi`);
        }
        await sendLog(guild, cfg, '🛡️ Anti Alt', `Đã ${cfg.antiAlt.action} **${member.user.tag}** (\`${member.user.id}\`) — tài khoản chỉ ${Math.floor(ageDays)} ngày tuổi.`, 0xed4245);
        return true;
      } catch {}
    }
  }

  // --- Anti Join Leave (đếm vòng join-leave) ---
  if (cfg.joinLeave.enabled) {
    const rec = joinLeaveTracker.get(member.user.id) || { joins: 0, leaves: 0, lastTime: now };
    rec.joins += 1;
    rec.lastTime = now;
    joinLeaveTracker.set(member.user.id, rec);
    setTimeout(() => joinLeaveTracker.delete(member.user.id), cfg.joinLeave.window || 60000);
    if (rec.joins > (cfg.joinLeave.maxCycles || 2) && rec.leaves > 0) {
      try {
        await member.ban({ reason: 'Anti Join Leave: join/leave liên tục', deleteMessageSeconds: 0 });
        await sendLog(guild, cfg, '🛡️ Anti Join Leave', `Đã ban **${member.user.tag}** (\`${member.user.id}\`) vì join/leave liên tục (${rec.joins} lần join).`, 0xed4245);
        return true;
      } catch {}
    }
  }

  // --- Anti Raid ---
  if (cfg.raid.enabled) {
    const windowMs = cfg.raid.window || 10000;
    const arr = (joinTracker.get(guild.id) || []).filter((t) => now - t < windowMs);
    arr.push(now);
    joinTracker.set(guild.id, arr);
    if (arr.length > (cfg.raid.maxJoins || 5)) {
      joinTracker.delete(guild.id);
      if (cfg.raid.action === 'lockdown') {
        await lockdownGuild(guild, 'Anti Raid: phát hiện raid');
        await sendLog(guild, cfg, '🚨 Anti Raid', `Phát hiện **${arr.length}** người join trong ${windowMs / 1000}s — đã **lockdown** toàn server. Dùng \`/unlockall\` để mở lại.`, 0xed4245);
        if (cfg.logChannelId) {
          const ch = await guild.channels.fetch(cfg.logChannelId).catch(() => null);
          if (ch) await ch.send('🚨 **ANTI RAID:** Phát hiện raid! Server đã bị lockdown. Staff dùng `/unlockall` để mở lại.').catch(() => {});
        }
      }
    }
  }

  return false;
}

/** Xử lý khi member leave — Anti Join Leave (phần leave) */
async function onMemberLeave(member) {
  const cfg = getGuildConfig(member.guild.id);
  if (!cfg.joinLeave.enabled) return;
  const now = Date.now();
  const rec = joinLeaveTracker.get(member.user.id) || { joins: 0, leaves: 0, lastTime: now };
  rec.leaves += 1;
  rec.lastTime = now;
  joinLeaveTracker.set(member.user.id, rec);
  setTimeout(() => joinLeaveTracker.delete(member.user.id), cfg.joinLeave.window || 60000);
}

/**
 * Anti Nuke — gọi khi có hành động phá hoại (ban/kick/xoá kênh/xoá role/tạo kênh/tạo role).
 * @param {import('discord.js').Guild} guild
 * @param {import('discord.js').User} executor - người thực hiện (lấy từ audit log)
 * @param {string} actionLabel - mô tả hành động
 */
async function onDestructiveAction(guild, executor, actionLabel) {
  if (!executor || executor.bot) return;
  if (executor.id === guild.ownerId) return;
  const cfg = getGuildConfig(guild.id);
  if (!cfg.antiNuke.enabled) return;
  if (cfg.whitelist.users.includes(executor.id)) return;

  const now = Date.now();
  const windowMs = cfg.antiNuke.window || 10000;
  const limit = cfg.antiNuke.limit || 3;
  const trackerKey = `${guild.id}:${executor.id}`;
  const rec = nukeTracker.get(trackerKey) || { count: 0, timestamps: [], timer: null };
  if (rec.timer) clearTimeout(rec.timer);
  rec.timestamps = rec.timestamps.filter((t) => now - t < windowMs);
  rec.timestamps.push(now);
  rec.count = rec.timestamps.length;
  rec.timer = setTimeout(() => nukeTracker.delete(trackerKey), windowMs + 1000);
  nukeTracker.set(trackerKey, rec);

  if (rec.count > limit) {
    nukeTracker.delete(trackerKey);
    try {
      const member = await guild.members.fetch(executor.id).catch(() => null);
      if (member && member.bannable) {
        await member.ban({ reason: `Anti Nuke: ${actionLabel} hàng loạt (${rec.count} lần trong ${windowMs / 1000}s)`, deleteMessageSeconds: 86400 });
      }
      await lockdownGuild(guild, `Anti Nuke: ${executor.tag} phá hoại hàng loạt`);
      await sendLog(guild, cfg, '💥 Anti Nuke', `Đã **ban** **${executor.tag}** (\`${executor.id}\`) vì ${actionLabel} **${rec.count} lần** trong ${windowMs / 1000}s và **lockdown** server.`, 0xed4245);
      if (cfg.logChannelId) {
        const ch = await guild.channels.fetch(cfg.logChannelId).catch(() => null);
        if (ch) await ch.send(`💥 **ANTI NUKE:** Đã ban **${executor.tag}** vì phá hoại hàng loạt và lockdown server.`).catch(() => {});
      }
    } catch {}
  }
}

/** Lấy người thực hiện hành động gần nhất từ audit log */
async function fetchExecutor(guild, actionType) {
  try {
    const logs = await guild.fetchAuditLogs({ type: actionType, limit: 1 });
    return logs.entries.first()?.executor || null;
  } catch {
    return null;
  }
}

module.exports = {
  onMemberJoin,
  onMemberLeave,
  onDestructiveAction,
  fetchExecutor,
  lockdownGuild,
  unlockAllGuild,
};
