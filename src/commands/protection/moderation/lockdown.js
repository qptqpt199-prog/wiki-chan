'use strict';
const { SlashCommandBuilder, PermissionsBitField } = require('discord.js');
const { getGuildConfig } = require('../../../protection/store');
const { checkBotPermission, checkStaff } = require('../../../protection/utils/permissions');
const { successEmbed, errorEmbed } = require('../../../protection/utils/embeds');
const { lockdownGuild, unlockAllGuild } = require('../../../protection/automod/protection');
const { sendLog } = require('../../../protection/utils/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('lockdown')
    .setDescription('Lockdown toàn server (khoá tất cả kênh text)')
    .addStringOption((o) => o.setName('reason').setDescription('Lý do')),
  async execute(interaction) {
    const cfg = getGuildConfig(interaction.guild.id);
    if (!(await checkStaff(interaction, cfg))) return;
    if (!(await checkBotPermission(interaction, PermissionsBitField.Flags.ManageChannels))) return;
    const reason = interaction.options.getString('reason') || 'Lockdown thủ công';
    await interaction.deferReply();
    await lockdownGuild(interaction.guild, `Lockdown bởi ${interaction.user.tag}: ${reason}`);
    await sendLog(interaction.guild, cfg, '🔒 Lockdown', `**Bởi:** ${interaction.user}\n**Lý do:** ${reason}`, 0xed4245);
    await interaction.editReply({ embeds: [successEmbed('Đã lockdown', `Đã khoá toàn bộ kênh text.\nLý do: ${reason}\nDùng \`/unlockall\` để mở lại.`)] });
  },
};
