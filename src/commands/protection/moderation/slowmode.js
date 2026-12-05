'use strict';
const { SlashCommandBuilder, PermissionsBitField } = require('discord.js');
const { getGuildConfig } = require('../../../protection/store');
const { checkBotPermission, checkStaff } = require('../../../protection/utils/permissions');
const { successEmbed, errorEmbed } = require('../../../protection/utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('slowmode')
    .setDescription('Bật/tắt slowmode cho kênh hiện tại')
    .addIntegerOption((o) => o.setName('seconds').setDescription('Giây chờ giữa mỗi tin nhắn (0 = tắt, tối đa 21600)').setRequired(true).setMinValue(0).setMaxValue(21600)),
  async execute(interaction) {
    const cfg = getGuildConfig(interaction.guild.id);
    if (!(await checkStaff(interaction, cfg))) return;
    if (!(await checkBotPermission(interaction, PermissionsBitField.Flags.ManageChannels))) return;
    const seconds = interaction.options.getInteger('seconds', true);
    try {
      await interaction.channel.setRateLimitPerUser(seconds, `Slowmode bởi ${interaction.user.tag}`);
      await interaction.reply({ embeds: [successEmbed('Slowmode', seconds === 0 ? 'Đã tắt slowmode.' : `Đã bật slowmode **${seconds} giây**.`)] });
    } catch (e) {
      await interaction.reply({ embeds: [errorEmbed('Lỗi', e.message)], ephemeral: true });
    }
  },
};
