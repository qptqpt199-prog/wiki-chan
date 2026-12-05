'use strict';
const { SlashCommandBuilder, PermissionsBitField } = require('discord.js');
const { getGuildConfig } = require('../../../protection/store');
const { checkBotPermission, checkStaff } = require('../../../protection/utils/permissions');
const { successEmbed, errorEmbed } = require('../../../protection/utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('untimeout')
    .setDescription('Gỡ timeout của một user')
    .addUserOption((o) => o.setName('user').setDescription('User cần gỡ timeout').setRequired(true)),
  async execute(interaction) {
    const cfg = getGuildConfig(interaction.guild.id);
    if (!(await checkStaff(interaction, cfg))) return;
    if (!(await checkBotPermission(interaction, PermissionsBitField.Flags.ModerateMembers))) return;
    const member = interaction.options.getMember('user');
    if (!member) return interaction.reply({ embeds: [errorEmbed('Lỗi', 'User không có trong server.')], ephemeral: true });
    try {
      await member.timeout(null, `Untimeout bởi ${interaction.user.tag}`);
      await interaction.reply({ embeds: [successEmbed('Đã gỡ timeout', `Đã gỡ timeout của **${member.user.tag}**.`)] });
    } catch (e) {
      await interaction.reply({ embeds: [errorEmbed('Lỗi', e.message)], ephemeral: true });
    }
  },
};
