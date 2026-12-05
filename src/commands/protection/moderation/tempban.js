'use strict';
const { SlashCommandBuilder, PermissionsBitField } = require('discord.js');
const { getGuildConfig } = require('../../../protection/store');
const { checkBotPermission, checkStaff } = require('../../../protection/utils/permissions');
const { successEmbed, errorEmbed } = require('../../../protection/utils/embeds');
const { sendLog } = require('../../../protection/utils/logger');
const { parseDuration, formatDuration } = require('../../../protection/utils/time');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('tempban')
    .setDescription('Ban tạm thời một user (tự unban sau thời gian)')
    .addUserOption((o) => o.setName('user').setDescription('User cần ban').setRequired(true))
    .addStringOption((o) => o.setName('duration').setDescription('Thời gian: 1h, 1d, 7d').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Lý do')),
  async execute(interaction) {
    const cfg = getGuildConfig(interaction.guild.id);
    if (!(await checkStaff(interaction, cfg))) return;
    if (!(await checkBotPermission(interaction, PermissionsBitField.Flags.BanMembers))) return;
    const user = interaction.options.getUser('user', true);
    const ms = parseDuration(interaction.options.getString('duration', true));
    const reason = interaction.options.getString('reason') || 'Không có lý do';
    if (!ms) return interaction.reply({ embeds: [errorEmbed('Sai format', 'Dùng: `1h`, `1d`, `7d`.')], ephemeral: true });
    try {
      await interaction.guild.bans.create(user.id, { reason: `Tempban bởi ${interaction.user.tag}: ${reason}`, deleteMessageSeconds: 86400 });
      await sendLog(interaction.guild, cfg, '⏱️ Tempban', `**${user.tag}** (\`${user.id}\`)\n**Thời gian:** ${formatDuration(ms)}\n**Bởi:** ${interaction.user}\n**Lý do:** ${reason}`, 0xed4245);
      await interaction.reply({ embeds: [successEmbed('Đã tempban', `Đã ban **${user.tag}** trong **${formatDuration(ms)}**.\nBot sẽ tự unban sau thời gian này.`)] });
      setTimeout(async () => {
        try { await interaction.guild.bans.remove(user.id, 'Hết thời gian tempban'); } catch {}
      }, ms);
    } catch (e) {
      await interaction.reply({ embeds: [errorEmbed('Lỗi', e.message)], ephemeral: true });
    }
  },
};
