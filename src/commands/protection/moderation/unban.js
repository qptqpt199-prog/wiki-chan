'use strict';
const { SlashCommandBuilder, PermissionsBitField } = require('discord.js');
const { getGuildConfig } = require('../../../protection/store');
const { checkBotPermission, checkStaff } = require('../../../protection/utils/permissions');
const { successEmbed, errorEmbed } = require('../../../protection/utils/embeds');
const { sendLog } = require('../../../protection/utils/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unban')
    .setDescription('Unban một user')
    .addUserOption((o) => o.setName('user').setDescription('User cần unban').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Lý do')),
  async execute(interaction) {
    const cfg = getGuildConfig(interaction.guild.id);
    if (!(await checkStaff(interaction, cfg))) return;
    if (!(await checkBotPermission(interaction, PermissionsBitField.Flags.BanMembers))) return;
    const user = interaction.options.getUser('user', true);
    const reason = interaction.options.getString('reason') || 'Unban';
    try {
      await interaction.guild.bans.remove(user.id, `${interaction.user.tag}: ${reason}`);
      await sendLog(interaction.guild, cfg, '✅ Unban', `**${user.tag}** (\`${user.id}\`)\n**Bởi:** ${interaction.user}`, 0x57f287);
      await interaction.reply({ embeds: [successEmbed('Đã unban', `Đã unban **${user.tag}**.`)] });
    } catch (e) {
      await interaction.reply({ embeds: [errorEmbed('Lỗi', e.message)], ephemeral: true });
    }
  },
};
