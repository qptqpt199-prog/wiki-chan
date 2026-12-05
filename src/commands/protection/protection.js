'use strict';
const { SlashCommandBuilder, PermissionsBitField } = require('discord.js');
const { getGuildConfig } = require('../../protection/store');
const { checkStaff } = require('../../protection/utils/permissions');
const { baseEmbed } = require('../../protection/utils/embeds');
const config = require('../../protection/config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('protection')
    .setDescription('Xem trạng thái bảo vệ máy chủ')
    .addSubcommand((s) => s.setName('status').setDescription('Xem tổng quan bảo vệ')),

  async execute(interaction) {
    const cfg = getGuildConfig(interaction.guild.id);
    const automodOn = config.automodFeatures.filter((f) => cfg.automod[f].enabled).length;
    const embed = baseEmbed('🛡️ Trạng thái bảo vệ', config.colors.protection)
      .setDescription(`**${interaction.guild.name}**`)
      .addFields(
        { name: 'AutoMod', value: `${automodOn}/${config.automodFeatures.length} tính năng đang bật` },
        { name: 'Chống Raid', value: cfg.raid.enabled ? `✅ Bật — ${cfg.raid.maxJoins} join/${cfg.raid.window / 1000}s -> lockdown` : '❌ Tắt' },
        { name: 'Chống Nuke', value: cfg.antiNuke.enabled ? `✅ Bật — ${cfg.antiNuke.limit} hành động/${cfg.antiNuke.window / 1000}s -> ban + lockdown` : '❌ Tắt' },
        { name: 'Chống Alt', value: cfg.antiAlt.enabled ? `✅ Bật — tài khoản < ${cfg.antiAlt.minAccountAgeDays} ngày -> ${cfg.antiAlt.action}` : '❌ Tắt' },
        { name: 'Chống Join/Leave', value: cfg.joinLeave.enabled ? `✅ Bật — > ${cfg.joinLeave.maxCycles} vòng -> ban` : '❌ Tắt' },
        { name: 'Captcha', value: cfg.captcha.enabled ? '✅ Bật' : '❌ Tắt' },
        { name: 'Log / Mod role', value: `Log: ${cfg.logChannelId ? `<#${cfg.logChannelId}>` : 'chưa đặt'}\nMod role: ${cfg.modRoleId ? `<@&${cfg.modRoleId}>` : 'chưa đặt'}` },
      )
      .setFooter({ text: 'Dùng /setup để cấu hình • Cấu hình bảo vệ chỉ lưu RAM, restart bot sẽ reset' });
    await interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
