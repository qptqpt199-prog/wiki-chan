'use strict';
const { SlashCommandBuilder } = require('discord.js');
const { getGuildConfig, saveGuildConfig } = require('../../../protection/store');
const { checkStaff } = require('../../../protection/utils/permissions');
const { successEmbed, errorEmbed, baseEmbed } = require('../../../protection/utils/embeds');
const { sendLog } = require('../../../protection/utils/logger');
const config = require('../../../protection/config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Warn một user')
    .addUserOption((o) => o.setName('user').setDescription('User cần warn').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Lý do').setRequired(true)),
  async execute(interaction) {
    const cfg = getGuildConfig(interaction.guild.id);
    if (!(await checkStaff(interaction, cfg))) return;
    const user = interaction.options.getUser('user', true);
    const reason = interaction.options.getString('reason', true);
    if (!cfg.warnings.has(user.id)) cfg.warnings.set(user.id, []);
    const arr = cfg.warnings.get(user.id);
    arr.push({ reason, moderatorId: interaction.user.id, date: new Date().toISOString() });
    saveGuildConfig(interaction.guild.id);
    await sendLog(interaction.guild, cfg, '⚠️ Warn', `**${user.tag}** (\`${user.id}\`)\n**Bởi:** ${interaction.user}\n**Lý do:** ${reason}\n**Tổng warn:** ${arr.length}`, 0xfee75c);
    await interaction.reply({ embeds: [successEmbed('Đã warn', `Đã warn **${user.tag}** (tổng ${arr.length} warn).\nLý do: ${reason}`)] });
  },
};
