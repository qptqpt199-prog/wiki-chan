'use strict';
const { SlashCommandBuilder, PermissionsBitField } = require('discord.js');
const { getGuildConfig } = require('../../../protection/store');
const { checkBotPermission, checkStaff } = require('../../../protection/utils/permissions');
const { successEmbed, errorEmbed } = require('../../../protection/utils/embeds');
const { sendLog } = require('../../../protection/utils/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('purge')
    .setDescription('Xoá nhiều tin nhắn trong kênh')
    .addIntegerOption((o) => o.setName('amount').setDescription('Số tin nhắn (1-100)').setRequired(true).setMinValue(1).setMaxValue(100))
    .addUserOption((o) => o.setName('user').setDescription('Chỉ xoá tin nhắn của user này (tuỳ chọn)')),
  async execute(interaction) {
    const cfg = getGuildConfig(interaction.guild.id);
    if (!(await checkStaff(interaction, cfg))) return;
    if (!(await checkBotPermission(interaction, PermissionsBitField.Flags.ManageMessages))) return;
    const amount = interaction.options.getInteger('amount', true);
    const filterUser = interaction.options.getUser('user');
    await interaction.deferReply({ ephemeral: true });
    try {
      let deleted = 0;
      if (filterUser) {
        const messages = await interaction.channel.messages.fetch({ limit: 100 });
        const filtered = messages.filter((m) => m.author.id === filterUser.id).first(amount);
        const res = await interaction.channel.bulkDelete(filtered, true).catch(() => null);
        deleted = res ? res.size : 0;
      } else {
        const res = await interaction.channel.bulkDelete(amount, true);
        deleted = res.size;
      }
      await sendLog(interaction.guild, cfg, '🧹 Purge', `Đã xoá **${deleted}** tin nhắn trong <#${interaction.channelId}> bởi ${interaction.user}${filterUser ? ` (chỉ của ${filterUser})` : ''}`, 0x5865f2);
      await interaction.editReply({ embeds: [successEmbed('Đã purge', `Đã xoá **${deleted}** tin nhắn.`)] });
    } catch (e) {
      await interaction.editReply({ embeds: [errorEmbed('Lỗi', e.message)] });
    }
  },
};
