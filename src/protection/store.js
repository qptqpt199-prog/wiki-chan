'use strict';

/**
 * Store cấu hình bảo vệ theo từng guild.
 * Bản Wiki Chan: lưu vào MongoDB của bot, chỉ giữ những phần khác mặc định
 * để tiết kiệm dung lượng. Warnings cũng được lưu; trackers/captcha pending
 * vẫn nằm trong RAM vì là dữ liệu tạm.
 */

const config = require('./config');
const ProtectionConfig = require('../models/ProtectionConfig');

function defaultGuildConfig() {
  return {
    automod: {
      antiAd:          { enabled: false, action: 'delete+warn', timeout: 600, maxWarnings: 3 },
      antiLink:        { enabled: false, action: 'delete', timeout: 600, maxWarnings: 3 },
      antiSwear:       { enabled: false, action: 'delete+timeout', timeout: 600, maxWarnings: 3, words: [...config.defaultSwearWords] },
      antiSpam:        { enabled: false, action: 'delete+timeout', timeout: 600, limit: 5, window: 5000 },
      antiEveryone:    { enabled: false, action: 'delete+timeout', timeout: 600 },
      antiPing:        { enabled: false, action: 'delete+timeout', timeout: 600, protectedUserId: null },
      antiGhostPing:   { enabled: false, action: 'dm' },
      antiBotAdd:      { enabled: false, action: 'ban' },
      antiCompromised: { enabled: false, action: 'timeout', timeout: 600, channelId: null },
      antiEmoji:       { enabled: false, action: 'delete+timeout', timeout: 600, limit: 10 },
      antiCaps:        { enabled: false, action: 'delete+warn', timeout: 600, percent: 70, minLength: 10 },
      antiAttachment:  { enabled: false, action: 'delete+timeout', timeout: 600, blockedExtensions: [...config.blockedExtensions] },
      antiMentionSpam: { enabled: false, action: 'delete+timeout', timeout: 600, limit: 5 },
      antiDuplicate:   { enabled: false, action: 'delete+timeout', timeout: 600, limit: 3, window: 30000 },
    },
    raid:      { enabled: false, maxJoins: 5, window: 10000, action: 'lockdown' },
    joinLeave: { enabled: false, maxCycles: 2, window: 60000, action: 'ban' },
    antiAlt:   { enabled: false, minAccountAgeDays: 7, action: 'kick' },
    antiNuke:  { enabled: false, limit: 3, window: 10000, action: 'ban' },
    captcha: {
      enabled: false,
      unverifiedRoleId: null,
      verifiedRoleId: null,
      channelId: null,
      timeout: 60,
    },
    logChannelId: null,
    modRoleId: null,
    whitelist: { channels: [], users: [] },
    warnings: new Map(),
    strikes: new Map(), // tạm, không lưu DB
  };
}

const guildConfigs = new Map();
const saveTimers = new Map();
const dirtyGuilds = new Set();
let loaded = false;

function isPlainObject(value) {
  return value && Object.prototype.toString.call(value) === '[object Object]';
}

// Chỉ lấy phần khác mặc định để document nhỏ nhất có thể.
function diff(base, current) {
  if (Array.isArray(current)) {
    return JSON.stringify(base) === JSON.stringify(current) ? undefined : current;
  }
  if (isPlainObject(current)) {
    const out = {};
    let changed = false;
    for (const key of Object.keys(current)) {
      const value = diff(base ? base[key] : undefined, current[key]);
      if (value !== undefined) {
        out[key] = value;
        changed = true;
      }
    }
    return changed ? out : undefined;
  }
  return Object.is(base, current) ? undefined : current;
}

function merge(base, patch) {
  if (!isPlainObject(patch)) return base;
  for (const [key, value] of Object.entries(patch)) {
    if (isPlainObject(value) && isPlainObject(base[key])) {
      base[key] = merge(base[key], value);
    } else if (Array.isArray(value)) {
      base[key] = [...value];
    } else {
      base[key] = value;
    }
  }
  return base;
}

function serializableConfig(cfg) {
  const { warnings, strikes, ...rest } = cfg;
  return rest;
}

function serializeWarnings(cfg) {
  const out = {};
  for (const [userId, list] of cfg.warnings) {
    if (!Array.isArray(list) || list.length === 0) continue;
    out[userId] = list.map((w) => [
      w.reason,
      w.moderatorId,
      typeof w.date === 'number' ? w.date : new Date(w.date).getTime(),
    ]);
  }
  return out;
}

function hydrate(doc) {
  const cfg = merge(defaultGuildConfig(), doc.c || {});
  cfg.warnings = new Map();
  cfg.strikes = new Map();
  for (const [userId, list] of Object.entries(doc.w || {})) {
    if (!Array.isArray(list)) continue;
    cfg.warnings.set(
      userId,
      list.map(([reason, moderatorId, date]) => ({
        reason,
        moderatorId,
        date: new Date(date).toISOString(),
      }))
    );
  }
  return cfg;
}

async function persistGuildConfig(guildId) {
  const cfg = guildConfigs.get(guildId);
  if (!cfg) return;
  const base = serializableConfig(defaultGuildConfig());
  const current = serializableConfig(cfg);
  const patch = diff(base, current) || {};
  const warnings = serializeWarnings(cfg);

  if (Object.keys(patch).length === 0 && Object.keys(warnings).length === 0) {
    await ProtectionConfig.deleteOne({ _id: guildId }).catch(() => {});
    return;
  }

  await ProtectionConfig.updateOne(
    { _id: guildId },
    { $set: { c: patch, w: warnings } },
    { upsert: true }
  );
}

function saveGuildConfig(guildId) {
  if (!guildId) return;
  dirtyGuilds.add(guildId);
  if (saveTimers.has(guildId)) clearTimeout(saveTimers.get(guildId));
  // Gộp nhiều thay đổi liên tiếp thành 1 lần ghi DB.
  saveTimers.set(
    guildId,
    setTimeout(() => {
      saveTimers.delete(guildId);
      persistGuildConfig(guildId)
        .then(() => dirtyGuilds.delete(guildId))
        .catch((err) => console.error(`[ProtectionStore] Lưu guild ${guildId} lỗi:`, err.message));
    }, 1000)
  );
}

async function loadProtectionConfigs() {
  if (loaded) return;
  loaded = true;
  try {
    const docs = await ProtectionConfig.find({}).lean();
    for (const doc of docs) {
      if (doc && doc._id) guildConfigs.set(String(doc._id), hydrate(doc));
    }
    console.log(`[ProtectionStore] Đã nạp ${docs.length} cấu hình bảo vệ từ MongoDB`);
  } catch (err) {
    console.error('[ProtectionStore] Không nạp được cấu hình, tạm dùng RAM:', err.message);
  }
}

async function flushProtectionConfigs() {
  for (const timer of saveTimers.values()) clearTimeout(timer);
  saveTimers.clear();
  const ids = [...dirtyGuilds];
  await Promise.all(ids.map((id) => persistGuildConfig(id).catch(() => {})));
  dirtyGuilds.clear();
}

function getGuildConfig(guildId) {
  if (!guildConfigs.has(guildId)) {
    guildConfigs.set(guildId, defaultGuildConfig());
  }
  return guildConfigs.get(guildId);
}

function isWhitelisted(cfg, message) {
  if (cfg.whitelist.channels.includes(message.channelId)) return true;
  if (cfg.whitelist.users.includes(message.author.id)) return true;
  return false;
}

function isStaff(member, cfg) {
  if (!member) return false;
  if (member.permissions.has('Administrator')) return true;
  if (member.permissions.has('ManageMessages') || member.permissions.has('ModerateMembers')) return true;
  if (cfg.modRoleId && member.roles.cache.has(cfg.modRoleId)) return true;
  return false;
}

module.exports = {
  getGuildConfig,
  defaultGuildConfig,
  isWhitelisted,
  isStaff,
  saveGuildConfig,
  loadProtectionConfigs,
  flushProtectionConfigs,
};
