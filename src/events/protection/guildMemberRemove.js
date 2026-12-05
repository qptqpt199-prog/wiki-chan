'use strict';
const { onMemberLeave } = require('../../protection/automod/protection');
const { getGuildConfig } = require('../../protection/store');
const { sendLog } = require('../../protection/utils/logger');

module.exports = {
  name: 'guildMemberRemove',
  once: false,
  async execute(member) {
    const cfg = getGuildConfig(member.guild.id);
    await sendLog(member.guild, cfg, '➖ Member Leave', `**${member.user.tag}** (\`${member.user.id}\`)`, 0xed4245);
    try { await onMemberLeave(member); } catch {}
  },
};
