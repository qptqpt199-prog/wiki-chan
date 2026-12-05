'use strict';
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require('../../../protection/config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('invite')
    .setDescription('Lấy link mời bot vào server'),
  async execute(interaction) {
    const clientId = interaction.client.user.id;
    const url = `https://discord.com/oauth2/authorize?client_id=${clientId}&permissions=8&scope=bot%20applications.commands`;
    const embed = new EmbedBuilder()
      .setTitle('📩 Mời Wiki Chan')
      .setColor(config.colors.info)
      .setDescription(`[Bấm vào đây để mời bot](${url})\n\nBot cần các quyền: Manage Messages, Moderate Members, Ban Members, Kick Members, Manage Roles, Manage Channels, View Audit Log.`)
      .setTimestamp();
    await interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
