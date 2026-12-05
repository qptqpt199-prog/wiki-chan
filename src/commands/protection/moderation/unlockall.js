'use strict';
const { SlashCommandBuilder, PermissionsBitField } = require('discord.js');
const { getGuildConfig } = require('../../../protection/store');
const { checkBotPermission, checkStaff } = require('../../../protection/utils/permissions');
const { successEmbed, errorEmbed } = require('../../../protection/utils/embeds');
const { unlockAllGuild } = require('../../../protection/automod/protection');
const { sendLog } = require('../../../protection/utils/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unlockall')
    .setDescription('Mở khoá toàn server (sau lockdown/raid/nuke)'),
  async execute(interaction) {
    const cfg = getGuildConfig(interaction.guild.id);
    if (!(await checkStaff(interaction, cfg))) return;
    if (!(await checkBotPermission(interaction, PermissionsBitField.Flags.ManageChannels))) return;
    await interaction.deferReply();
    await unlockAllGuild(interaction.guild, `Unlockall bởi ${interaction.user.tag}`);
    await sendLog(interaction.guild, cfg, '🔓 Unlock All', `**Bởi:** ${interaction.user}`, 0x57f287);
    await interaction.editReply({ embeds: [successEmbed('Đã unlock all', 'Đã mở khoá toàn bộ kênh text.')] });
  },
};
