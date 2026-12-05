'use strict';
const { SlashCommandBuilder, PermissionsBitField } = require('discord.js');
const { getGuildConfig } = require('../../../protection/store');
const { checkBotPermission, checkStaff, canModerate } = require('../../../protection/utils/permissions');
const { successEmbed, errorEmbed } = require('../../../protection/utils/embeds');
const { sendLog } = require('../../../protection/utils/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Kick một user khỏi server')
    .addUserOption((o) => o.setName('user').setDescription('User cần kick').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Lý do')),
  async execute(interaction) {
    const cfg = getGuildConfig(interaction.guild.id);
    if (!(await checkStaff(interaction, cfg))) return;
    if (!(await checkBotPermission(interaction, PermissionsBitField.Flags.KickMembers))) return;
    const member = interaction.options.getMember('user');
    const reason = interaction.options.getString('reason') || 'Không có lý do';
    if (!member) return interaction.reply({ embeds: [errorEmbed('Lỗi', 'User không có trong server.')], ephemeral: true });
    if (!canModerate(interaction, member)) return interaction.reply({ embeds: [errorEmbed('Lỗi', 'Không thể kick user này (role cao hơn bot/bạn).')], ephemeral: true });
    try {
      await member.kick(`${interaction.user.tag}: ${reason}`);
      await sendLog(interaction.guild, cfg, '👢 Kick', `**${member.user.tag}** (\`${member.user.id}\`)\n**Bởi:** ${interaction.user}\n**Lý do:** ${reason}`, 0xfee75c);
      await interaction.reply({ embeds: [successEmbed('Đã kick', `Đã kick **${member.user.tag}**.\nLý do: ${reason}`)] });
    } catch (e) {
      await interaction.reply({ embeds: [errorEmbed('Lỗi', e.message)], ephemeral: true });
    }
  },
};
