'use strict';
const { SlashCommandBuilder, PermissionsBitField } = require('discord.js');
const { getGuildConfig } = require('../../../protection/store');
const { checkBotPermission, checkStaff } = require('../../../protection/utils/permissions');
const { successEmbed, errorEmbed } = require('../../../protection/utils/embeds');
const { sendLog } = require('../../../protection/utils/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('softban')
    .setDescription('Softban: ban rồi unban ngay để xoá tin nhắn của user')
    .addUserOption((o) => o.setName('user').setDescription('User cần softban').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Lý do')),
  async execute(interaction) {
    const cfg = getGuildConfig(interaction.guild.id);
    if (!(await checkStaff(interaction, cfg))) return;
    if (!(await checkBotPermission(interaction, PermissionsBitField.Flags.BanMembers))) return;
    const user = interaction.options.getUser('user', true);
    const reason = interaction.options.getString('reason') || 'Softban';
    try {
      await interaction.guild.bans.create(user.id, { reason: `Softban bởi ${interaction.user.tag}: ${reason}`, deleteMessageSeconds: 86400 });
      await interaction.guild.bans.remove(user.id, 'Softban — unban ngay').catch(() => {});
      await sendLog(interaction.guild, cfg, '🧹 Softban', `**${user.tag}** (\`${user.id}\`)\n**Bởi:** ${interaction.user}\n**Lý do:** ${reason}`, 0xfee75c);
      await interaction.reply({ embeds: [successEmbed('Đã softban', `Đã softban **${user.tag}** (đã xoá tin nhắn 1 ngày qua).`)] });
    } catch (e) {
      await interaction.reply({ embeds: [errorEmbed('Lỗi', e.message)], ephemeral: true });
    }
  },
};
