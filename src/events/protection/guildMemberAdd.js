'use strict';
const { onMemberJoin } = require('../../protection/automod/protection');
const { onMemberJoinCaptcha } = require('../../protection/automod/captcha');
const { checkBotAdd } = require('../../protection/automod/engine');
const { getGuildConfig } = require('../../protection/store');
const { sendLog } = require('../../protection/utils/logger');
const { AuditLogEvent } = require('discord.js');

module.exports = {
  name: 'guildMemberAdd',
  once: false,
  async execute(member) {
    const guild = member.guild;
    const cfg = getGuildConfig(guild.id);

    // Log join
    await sendLog(guild, cfg, '➕ Member Join', `**${member.user.tag}** (\`${member.user.id}\`)\nTài khoản tạo: ${member.user.createdAt.toLocaleDateString('vi-VN')}`, 0x57f287);

    // Anti Bot Add: nếu là bot, kiểm tra ai đã thêm (qua audit log BotAdd)
    if (member.user.bot) {
      try {
        const logs = await guild.fetchAuditLogs({ type: AuditLogEvent.BotAdd, limit: 1 });
        const entry = logs.entries.first();
        const executor = entry?.executor || null;
        await checkBotAdd(guild, member, executor);
      } catch {}
      return;
    }

    // Anti Raid / Alt / JoinLeave
    try {
      const handled = await onMemberJoin(member);
      if (handled) return; // đã bị kick/ban vì Anti Alt hoặc Anti JoinLeave
    } catch (e) {
      console.error('[Protection] join error:', e);
    }

    // Captcha
    try { await onMemberJoinCaptcha(member); } catch (e) { console.error('[Captcha] join error:', e); }
  },
};
