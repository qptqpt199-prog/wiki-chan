'use strict';

/**
 * Store cấu hình theo từng guild — CHỈ LƯU TRONG RAM, KHÔNG DÙNG DATABASE.
 * Restart bot = reset cấu hình về mặc định.
 * Module bảo vệ KHÔNG dùng MongoDB (dù bot game có dùng DB cho kinh tế).
 */

const config = require('./config');

function defaultGuildConfig() {
  return {
    // --- AutoMod ---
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
      antiMentionSpam:  { enabled: false, action: 'delete+timeout', timeout: 600, limit: 5 },
      antiDuplicate:   { enabled: false, action: 'delete+timeout', timeout: 600, limit: 3, window: 30000 },
    },

    // --- Chống Raid / Join-Leave / Alt / Nuke ---
    raid:      { enabled: false, maxJoins: 5, window: 10000, action: 'lockdown' },
    joinLeave: { enabled: false, maxCycles: 2, window: 60000, action: 'ban' },
    antiAlt:   { enabled: false, minAccountAgeDays: 7, action: 'kick' },
    antiNuke:  { enabled: false, limit: 3, window: 10000, action: 'ban' },

    // --- Captcha / Verification ---
    captcha: {
      enabled: false,
      unverifiedRoleId: null,
      verifiedRoleId: null,
      channelId: null,
      timeout: 60, // giây, quá hạn kick
    },

    // --- Chung ---
    logChannelId: null,
    modRoleId: null,
    whitelist: { channels: [], users: [] },

    // Warns lưu trong RAM: Map<userId, Array<{reason, moderatorId, date}>>
    warnings: new Map(),
    // Strike đếm cho AutoMod: Map<userId, number>
    strikes: new Map(),
  };
}

const guildConfigs = new Map();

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

module.exports = { getGuildConfig, defaultGuildConfig, isWhitelisted, isStaff };
