'use strict';
const { SlashCommandBuilder } = require('discord.js');
const { getGuildConfig } = require('../../../protection/store');
const { checkStaff } = require('../../../protection/utils/permissions');
const { baseEmbed, errorEmbed } = require('../../../protection/utils/embeds');
const config = require('../../../protection/config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('warnings')
    .setDescription('Xem danh sách warn của một user (lưu RAM, restart mất)')
    .addUserOption((o) => o.setName('user').setDescription('User cần xem').setRequired(true)),
  async execute(interaction) {
    const cfg = getGuildConfig(interaction.guild.id);
    if (!(await checkStaff(interaction, cfg))) return;
    const user = interaction.options.getUser('user', true);
    const arr = cfg.warnings.get(user.id) || [];
    if (arr.length === 0) return interaction.reply({ embeds: [errorEmbed('Không có warn', `**${user.tag}** chưa có warn nào.`)], ephemeral: true });
    const desc = arr.map((w, i) => `**${i + 1}.** ${w.reason}\n*Bởi <@${w.moderatorId}> • ${new Date(w.date).toLocaleString('vi-VN')}`).join('\n\n');
    const embed = baseEmbed(`⚠️ Warn của ${user.tag} (${arr.length})`, config.colors.warn).setDescription(desc);
    await interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
