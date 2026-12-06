'use strict';
const { SlashCommandBuilder } = require('discord.js');
const { getGuildConfig, saveGuildConfig } = require('../../../protection/store');
const { checkStaff } = require('../../../protection/utils/permissions');
const { successEmbed, errorEmbed } = require('../../../protection/utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('clearwarn')
    .setDescription('Xoá toàn bộ warn của một user')
    .addUserOption((o) => o.setName('user').setDescription('User cần xoá warn').setRequired(true)),
  async execute(interaction) {
    const cfg = getGuildConfig(interaction.guild.id);
    if (!(await checkStaff(interaction, cfg))) return;
    const user = interaction.options.getUser('user', true);
    const count = (cfg.warnings.get(user.id) || []).length;
    cfg.warnings.delete(user.id);
    saveGuildConfig(interaction.guild.id);
    await interaction.reply({ embeds: [successEmbed('Đã xoá warn', `Đã xoá **${count}** warn của **${user.tag}**.`)] });
  },
};
