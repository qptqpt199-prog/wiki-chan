'use strict';
/**
 * Anti Nuke — lắng nghe audit log các hành động phá hoại:
 * Ban, Kick, Xoá kênh, Xoá role, Tạo kênh, Tạo role, Webhook...
 * Nếu 1 người làm quá ngưỡng trong cửa sổ -> ban + lockdown.
 */
const { Events, AuditLogEvent } = require('discord.js');
const { onDestructiveAction } = require('../../protection/automod/protection');
const { getGuildConfig } = require('../../protection/store');
const { sendLog } = require('../../protection/utils/logger');

const DESTRUCTIVE_EVENTS = new Set([
  AuditLogEvent.MemberBanAdd,
  AuditLogEvent.MemberKick,
  AuditLogEvent.ChannelDelete,
  AuditLogEvent.RoleDelete,
  AuditLogEvent.ChannelCreate,
  AuditLogEvent.RoleCreate,
  AuditLogEvent.WebhookDelete,
  AuditLogEvent.WebhookCreate,
]);

module.exports = {
  name: Events.GuildAuditLogEntryCreate,
  once: false,
  async execute(entry, guild) {
    try {
      if (!guild) return;
      if (!DESTRUCTIVE_EVENTS.has(entry.action)) return;
      const cfg = getGuildConfig(guild.id);
      if (!cfg.antiNuke.enabled) return;
      const executor = entry.executor;
      if (!executor || executor.bot) return;
      if (executor.id === guild.ownerId) return;
      if (cfg.whitelist.users.includes(executor.id)) return;

      await onDestructiveAction(guild, executor, `hành động audit ${entry.action}`);
      await sendLog(
        guild,
        cfg,
        '📜 Audit Log',
        `**${executor.tag}** (\`${executor.id}\`) thực hiện hành động phá hoại (type: \`${entry.action}\`)`,
        0x5865f2
      );
    } catch (err) {
      console.error('[AntiNuke] auditLog error:', err);
    }
  },
};
