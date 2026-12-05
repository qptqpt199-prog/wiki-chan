'use strict';
const { SlashCommandBuilder, PermissionsBitField } = require('discord.js');
const { getGuildConfig } = require('../../../protection/store');
const { checkBotPermission, checkStaff, canModerate } = require('../../../protection/utils/permissions');
const { successEmbed, errorEmbed } = require('../../../protection/utils/embeds');
const { sendLog } = require('../../../protection/utils/logger');
const { parseDuration, formatDuration } = require('../../../protection/utils/time');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Ban một user khỏi server')
    .addUserOption((o) => o.setName('user').setDescription('User cần ban').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Lý do'))
    .addIntegerOption((o) => o.setName('delete_days').setDescription('Xoá tin nhắn mấy ngày qua (0-7)').setMinValue(0).setMaxValue(7)),
  async execute(interaction) {
    const cfg = getGuildConfig(interaction.guild.id);
    if (!(await checkStaff(interaction, cfg))) return;
    if (!(await checkBotPermission(interaction, PermissionsBitField.Flags.BanMembers))) return;
    const user = interaction.options.getUser('user', true);
    const reason = interaction.options.getString('reason') || 'Không có lý do';
    const deleteDays = interaction.options.getInteger('delete_days') || 0;
    if (user.id === interaction.guild.ownerId) return interaction.reply({ embeds: [errorEmbed('Lỗi', 'Không thể ban chủ server.')], ephemeral: true });
    if (user.id === interaction.client.user.id) return interaction.reply({ embeds: [errorEmbed('Lỗi', 'Không thể tự ban bot.')], ephemeral: true });
    try {
      await interaction.guild.bans.create(user.id, { reason: `${interaction.user.tag}: ${reason}`, deleteMessageSeconds: deleteDays * 86400 });
      await sendLog(interaction.guild, cfg, '🔨 Ban', `**${user.tag}** (\`${user.id}\`)\n**Bởi:** ${interaction.user} (\`${interaction.user.id}\`)\n**Lý do:** ${reason}`, 0xed4245);
      await interaction.reply({ embeds: [successEmbed('Đã ban', `Đã ban **${user.tag}**.\nLý do: ${reason}`)] });
    } catch (e) {
      await interaction.reply({ embeds: [errorEmbed('Lỗi', e.message)], ephemeral: true });
    }
  },
};
