'use strict';
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require('../../../protection/config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ping')
    .setDescription('Kiểm tra độ trễ của bot'),
  async execute(interaction) {
    const sent = await interaction.reply({ content: '🏓 Pong!', fetchReply: true });
    const latency = sent.createdTimestamp - interaction.createdTimestamp;
    const embed = new EmbedBuilder()
      .setTitle('🏓 Pong!')
      .setColor(config.colors.success)
      .addFields(
        { name: 'Độ trễ API', value: `${latency}ms`, inline: true },
        { name: 'WebSocket', value: `${interaction.client.ws.ping}ms`, inline: true },
        { name: 'Uptime', value: `${Math.floor(interaction.client.uptime / 1000)}s`, inline: true },
      )
      .setTimestamp();
    await interaction.editReply({ content: null, embeds: [embed] });
  },
};
