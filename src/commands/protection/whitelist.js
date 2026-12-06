'use strict';
const { SlashCommandBuilder, PermissionsBitField } = require('discord.js');
const { getGuildConfig, saveGuildConfig } = require('../../protection/store');
const { checkStaff } = require('../../protection/utils/permissions');
const { successEmbed, errorEmbed, baseEmbed } = require('../../protection/utils/embeds');
const config = require('../../protection/config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('whitelist')
    .setDescription('Quản lý whitelist (miễn AutoMod)')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator)
    .addSubcommand((s) => s
      .setName('add')
      .setDescription('Thêm kênh/user vào whitelist')
      .addStringOption((o) => o.setName('type').setDescription('Loại').setRequired(true).addChoices({ name: 'Kênh', value: 'channel' }, { name: 'User', value: 'user' }))
      .addChannelOption((o) => o.setName('channel').setDescription('Kênh'))
      .addUserOption((o) => o.setName('user').setDescription('User')))
    .addSubcommand((s) => s
      .setName('remove')
      .setDescription('Xoá kênh/user khỏi whitelist')
      .addStringOption((o) => o.setName('type').setDescription('Loại').setRequired(true).addChoices({ name: 'Kênh', value: 'channel' }, { name: 'User', value: 'user' }))
      .addChannelOption((o) => o.setName('channel').setDescription('Kênh'))
      .addUserOption((o) => o.setName('user').setDescription('User')))
    .addSubcommand((s) => s.setName('list').setDescription('Xem whitelist')),

  async execute(interaction) {
    const cfg = getGuildConfig(interaction.guild.id);
    if (!(await checkStaff(interaction, cfg))) return;
    const sub = interaction.options.getSubcommand();

    if (sub === 'list') {
      const embed = baseEmbed('📋 Whitelist', config.colors.info)
        .addFields(
          { name: 'Kênh miễn AutoMod', value: cfg.whitelist.channels.length ? cfg.whitelist.channels.map((id) => `<#${id}>`).join('\n') : 'Chưa có' },
          { name: 'User miễn AutoMod', value: cfg.whitelist.users.length ? cfg.whitelist.users.map((id) => `<@${id}>`).join('\n') : 'Chưa có' },
        );
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    const type = interaction.options.getString('type', true);
    let id = null;
    let label = '';
    if (type === 'channel') {
      const ch = interaction.options.getChannel('channel');
      if (!ch) return interaction.reply({ embeds: [errorEmbed('Thiếu kênh', 'Hãy chọn kênh.')], ephemeral: true });
      id = ch.id; label = `<#${ch.id}>`;
    } else {
      const user = interaction.options.getUser('user');
      if (!user) return interaction.reply({ embeds: [errorEmbed('Thiếu user', 'Hãy chọn user.')], ephemeral: true });
      id = user.id; label = `${user}`;
    }

    const list = type === 'channel' ? cfg.whitelist.channels : cfg.whitelist.users;
    if (sub === 'add') {
      if (!list.includes(id)) list.push(id);
      saveGuildConfig(interaction.guild.id);
      return interaction.reply({ embeds: [successEmbed('Đã thêm whitelist', `${label} đã được miễn AutoMod.`)] });
    }
    if (sub === 'remove') {
      const idx = list.indexOf(id);
      if (idx === -1) return interaction.reply({ embeds: [errorEmbed('Không tìm thấy', `${label} không có trong whitelist.`)], ephemeral: true });
      list.splice(idx, 1);
      saveGuildConfig(interaction.guild.id);
      return interaction.reply({ embeds: [successEmbed('Đã xoá whitelist', `${label} đã bị xoá khỏi whitelist.`)] });
    }
  },
};
