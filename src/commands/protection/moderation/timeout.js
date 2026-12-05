'use strict';
const { SlashCommandBuilder, PermissionsBitField } = require('discord.js');
const { getGuildConfig } = require('../../../protection/store');
const { checkBotPermission, checkStaff, canModerate } = require('../../../protection/utils/permissions');
const { successEmbed, errorEmbed } = require('../../../protection/utils/embeds');
const { sendLog } = require('../../../protection/utils/logger');
const { parseDuration, formatDuration } = require('../../../protection/utils/time');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('timeout')
    .setDescription('Timeout (mute) một user — ví dụ: 10m, 1h, 1d')
    .addUserOption((o) => o.setName('user').setDescription('User cần timeout').setRequired(true))
    .addStringOption((o) => o.setName('duration').setDescription('Thời gian: 30s, 10m, 1h, 1d, 1w').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Lý do')),
  async execute(interaction) {
    const cfg = getGuildConfig(interaction.guild.id);
    if (!(await checkStaff(interaction, cfg))) return;
    if (!(await checkBotPermission(interaction, PermissionsBitField.Flags.ModerateMembers))) return;
    const member = interaction.options.getMember('user');
    const durationStr = interaction.options.getString('duration', true);
    const reason = interaction.options.getString('reason') || 'Không có lý do';
    const ms = parseDuration(durationStr);
    if (!ms) return interaction.reply({ embeds: [errorEmbed('Sai format', 'Dùng format: `30s`, `10m`, `1h`, `1d`, `1w`.')], ephemeral: true });
    if (ms > 28 * 24 * 60 * 60 * 1000) return interaction.reply({ embeds: [errorEmbed('Lỗi', 'Timeout tối đa 28 ngày (giới hạn Discord).')], ephemeral: true });
    if (!member) return interaction.reply({ embeds: [errorEmbed('Lỗi', 'User không có trong server.')], ephemeral: true });
    if (!canModerate(interaction, member)) return interaction.reply({ embeds: [errorEmbed('Lỗi', 'Không thể timeout user này.')], ephemeral: true });
    try {
      await member.timeout(ms, `${interaction.user.tag}: ${reason}`);
      await sendLog(interaction.guild, cfg, '🔇 Timeout', `**${member.user.tag}** (\`${member.user.id}\`)\n**Thời gian:** ${formatDuration(ms)}\n**Bởi:** ${interaction.user}\n**Lý do:** ${reason}`, 0xfee75c);
      await interaction.reply({ embeds: [successEmbed('Đã timeout', `Đã timeout **${member.user.tag}** trong **${formatDuration(ms)}**.\nLý do: ${reason}`)] });
    } catch (e) {
      await interaction.reply({ embeds: [errorEmbed('Lỗi', e.message)], ephemeral: true });
    }
  },
};
