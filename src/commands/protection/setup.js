'use strict';
const { SlashCommandBuilder, PermissionsBitField, EmbedBuilder } = require('discord.js');
const { getGuildConfig, saveGuildConfig } = require('../../protection/store');
const { checkStaff } = require('../../protection/utils/permissions');
const { successEmbed, errorEmbed, baseEmbed } = require('../../protection/utils/embeds');
const config = require('../../protection/config');

const FEATURE_CHOICES = config.automodFeatures.map((f) => ({ name: config.automodFeatureLabels[f], value: f }));

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setup')
    .setDescription('Cấu hình bảo vệ máy chủ (kiểu /setup của ECHO)')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator)
    .addSubcommand((s) => s
      .setName('automod')
      .setDescription('Bật/tắt một tính năng Anti-xxx')
      .addStringOption((o) => o.setName('feature').setDescription('Tính năng').setRequired(true).addChoices(...FEATURE_CHOICES))
      .addBooleanOption((o) => o.setName('enabled').setDescription('Bật hay tắt').setRequired(true)))
    .addSubcommand((s) => s
      .setName('logchannel')
      .setDescription('Đặt kênh log (mod log)')
      .addChannelOption((o) => o.setName('channel').setDescription('Kênh log').setRequired(true)))
    .addSubcommand((s) => s
      .setName('modrole')
      .setDescription('Đặt role moderator (được miễn AutoMod)')
      .addRoleOption((o) => o.setName('role').setDescription('Role mod').setRequired(true)))
    .addSubcommand((s) => s
      .setName('captcha')
      .setDescription('Cấu hình Captcha/Verification')
      .addBooleanOption((o) => o.setName('enabled').setDescription('Bật/tắt captcha').setRequired(true))
      .addRoleOption((o) => o.setName('unverified').setDescription('Role chưa verify'))
      .addRoleOption((o) => o.setName('verified').setDescription('Role sau khi verify'))
      .addChannelOption((o) => o.setName('channel').setDescription('Kênh verify'))
      .addIntegerOption((o) => o.setName('timeout').setDescription('Giây chờ verify (mặc định 60)').setMinValue(10).setMaxValue(600)))
    .addSubcommand((s) => s
      .setName('raid')
      .setDescription('Cấu hình Anti Raid')
      .addBooleanOption((o) => o.setName('enabled').setDescription('Bật/tắt').setRequired(true))
      .addIntegerOption((o) => o.setName('maxjoins').setDescription('Số join tối đa trong cửa sổ').setMinValue(2).setMaxValue(50))
      .addIntegerOption((o) => o.setName('window').setDescription('Cửa sổ giây (mặc định 10)').setMinValue(3).setMaxValue(120)))
    .addSubcommand((s) => s
      .setName('antinuke')
      .setDescription('Cấu hình Anti Nuke')
      .addBooleanOption((o) => o.setName('enabled').setDescription('Bật/tắt').setRequired(true))
      .addIntegerOption((o) => o.setName('limit').setDescription('Số hành động phá hoại tối đa trong cửa sổ').setMinValue(1).setMaxValue(20))
      .addIntegerOption((o) => o.setName('window').setDescription('Cửa sổ giây (mặc định 10)').setMinValue(3).setMaxValue(120)))
    .addSubcommand((s) => s
      .setName('antialt')
      .setDescription('Cấu hình Anti Alt (tài khoản mới)')
      .addBooleanOption((o) => o.setName('enabled').setDescription('Bật/tắt').setRequired(true))
      .addIntegerOption((o) => o.setName('minage').setDescription('Tuổi tài khoản tối thiểu (ngày)').setMinValue(0).setMaxValue(365))
      .addStringOption((o) => o.setName('action').setDescription('Hành động').addChoices({ name: 'Kick', value: 'kick' }, { name: 'Ban', value: 'ban' })))
    .addSubcommand((s) => s
      .setName('joinleave')
      .setDescription('Cấu hình Anti Join Leave')
      .addBooleanOption((o) => o.setName('enabled').setDescription('Bật/tắt').setRequired(true))
      .addIntegerOption((o) => o.setName('maxcycles').setDescription('Số vòng join-leave tối đa').setMinValue(1).setMaxValue(10)))
    .addSubcommand((s) => s
      .setName('compromised')
      .setDescription('Cấu hình Anti Compromised Account')
      .addBooleanOption((o) => o.setName('enabled').setDescription('Bật/tắt').setRequired(true))
      .addChannelOption((o) => o.setName('channel').setDescription('Kênh cảnh báo tài khoản bị hack')))
    .addSubcommand((s) => s
      .setName('status')
      .setDescription('Xem cấu hình hiện tại')),

  async execute(interaction) {
    const cfg = getGuildConfig(interaction.guild.id);
    if (!(await checkStaff(interaction, cfg))) return;
    const sub = interaction.options.getSubcommand();
    const save = () => saveGuildConfig(interaction.guild.id);

    if (sub === 'automod') {
      const feature = interaction.options.getString('feature', true);
      const enabled = interaction.options.getBoolean('enabled', true);
      cfg.automod[feature].enabled = enabled;
      save();
      return interaction.reply({ embeds: [successEmbed('Đã cập nhật', `${config.automodFeatureLabels[feature]}: **${enabled ? 'BẬT ✅' : 'TẮT ❌'}**`)] });
    }
    if (sub === 'logchannel') {
      const ch = interaction.options.getChannel('channel', true);
      cfg.logChannelId = ch.id;
      save();
      return interaction.reply({ embeds: [successEmbed('Đã đặt kênh log', `Kênh log: <#${ch.id}>`)] });
    }
    if (sub === 'modrole') {
      const role = interaction.options.getRole('role', true);
      cfg.modRoleId = role.id;
      save();
      return interaction.reply({ embeds: [successEmbed('Đã đặt mod role', `Role mod: ${role} — role này được miễn AutoMod.`)] });
    }
    if (sub === 'captcha') {
      cfg.captcha.enabled = interaction.options.getBoolean('enabled', true);
      const unverified = interaction.options.getRole('unverified');
      const verified = interaction.options.getRole('verified');
      const channel = interaction.options.getChannel('channel');
      const timeout = interaction.options.getInteger('timeout');
      if (unverified) cfg.captcha.unverifiedRoleId = unverified.id;
      if (verified) cfg.captcha.verifiedRoleId = verified.id;
      if (channel) cfg.captcha.channelId = channel.id;
      if (timeout) cfg.captcha.timeout = timeout;
      save();
      return interaction.reply({ embeds: [successEmbed('Đã cập nhật Captcha', `Captcha: **${cfg.captcha.enabled ? 'BẬT' : 'TẮT'}**\nChưa verify: ${cfg.captcha.unverifiedRoleId ? `<@&${cfg.captcha.unverifiedRoleId}>` : 'chưa đặt'}\nĐã verify: ${cfg.captcha.verifiedRoleId ? `<@&${cfg.captcha.verifiedRoleId}>` : 'chưa đặt'}\nKênh: ${cfg.captcha.channelId ? `<#${cfg.captcha.channelId}>` : 'chưa đặt'}\nTimeout: ${cfg.captcha.timeout}s`)] });
    }
    if (sub === 'raid') {
      cfg.raid.enabled = interaction.options.getBoolean('enabled', true);
      const maxjoins = interaction.options.getInteger('maxjoins');
      const window = interaction.options.getInteger('window');
      if (maxjoins) cfg.raid.maxJoins = maxjoins;
      if (window) cfg.raid.window = window * 1000;
      save();
      return interaction.reply({ embeds: [successEmbed('Đã cập nhật Anti Raid', `Anti Raid: **${cfg.raid.enabled ? 'BẬT' : 'TẮT'}**\n> ${cfg.raid.maxJoins} join / ${cfg.raid.window / 1000}s -> lockdown`)] });
    }
    if (sub === 'antinuke') {
      cfg.antiNuke.enabled = interaction.options.getBoolean('enabled', true);
      const limit = interaction.options.getInteger('limit');
      const window = interaction.options.getInteger('window');
      if (limit) cfg.antiNuke.limit = limit;
      if (window) cfg.antiNuke.window = window * 1000;
      save();
      return interaction.reply({ embeds: [successEmbed('Đã cập nhật Anti Nuke', `Anti Nuke: **${cfg.antiNuke.enabled ? 'BẬT' : 'TẮT'}**\n> ${cfg.antiNuke.limit} hành động phá hoại / ${cfg.antiNuke.window / 1000}s -> ban + lockdown`)] });
    }
    if (sub === 'antialt') {
      cfg.antiAlt.enabled = interaction.options.getBoolean('enabled', true);
      const minage = interaction.options.getInteger('minage');
      const action = interaction.options.getString('action');
      if (minage !== null) cfg.antiAlt.minAccountAgeDays = minage;
      if (action) cfg.antiAlt.action = action;
      save();
      return interaction.reply({ embeds: [successEmbed('Đã cập nhật Anti Alt', `Anti Alt: **${cfg.antiAlt.enabled ? 'BẬT' : 'TẮT'}**\n> Tài khoản < ${cfg.antiAlt.minAccountAgeDays} ngày -> ${cfg.antiAlt.action}`)] });
    }
    if (sub === 'joinleave') {
      cfg.joinLeave.enabled = interaction.options.getBoolean('enabled', true);
      const maxcycles = interaction.options.getInteger('maxcycles');
      if (maxcycles) cfg.joinLeave.maxCycles = maxcycles;
      save();
      return interaction.reply({ embeds: [successEmbed('Đã cập nhật Anti Join Leave', `Anti Join Leave: **${cfg.joinLeave.enabled ? 'BẬT' : 'TẮT'}**\n> Quá ${cfg.joinLeave.maxCycles} vòng join-leave -> ban`)] });
    }
    if (sub === 'compromised') {
      const enabled = interaction.options.getBoolean('enabled', true);
      const channel = interaction.options.getChannel('channel');
      cfg.automod.antiCompromised.enabled = enabled;
      if (channel) cfg.automod.antiCompromised.channelId = channel.id;
      save();
      return interaction.reply({ embeds: [successEmbed('Đã cập nhật Anti Compromised', `Anti Compromised: **${enabled ? 'BẬT' : 'TẮT'}**\nKênh cảnh báo: ${cfg.automod.antiCompromised.channelId ? `<#${cfg.automod.antiCompromised.channelId}>` : 'chưa đặt'}`)] });
    }
    if (sub === 'status') {
      const lines = config.automodFeatures.map((f) => `${cfg.automod[f].enabled ? '✅' : '❌'} **${f}**`);
      const embed = baseEmbed('⚙️ Cấu hình bảo vệ', config.colors.info)
        .setDescription(lines.join('\n'))
        .addFields(
          { name: 'Raid / Nuke / Alt / JoinLeave', value: `Raid: ${cfg.raid.enabled ? '✅' : '❌'} (${cfg.raid.maxJoins}/${cfg.raid.window / 1000}s)\nNuke: ${cfg.antiNuke.enabled ? '✅' : '❌'} (${cfg.antiNuke.limit}/${cfg.antiNuke.window / 1000}s)\nAlt: ${cfg.antiAlt.enabled ? '✅' : '❌'} (<${cfg.antiAlt.minAccountAgeDays} ngày)\nJoinLeave: ${cfg.joinLeave.enabled ? '✅' : '❌'} (>${cfg.joinLeave.maxCycles} vòng)` },
          { name: 'Khác', value: `Captcha: ${cfg.captcha.enabled ? '✅' : '❌'}\nCompromised: ${cfg.automod.antiCompromised.enabled ? '✅' : '❌'} (${cfg.automod.antiCompromised.channelId ? `<#${cfg.automod.antiCompromised.channelId}>` : 'chưa đặt kênh'})\nLog: ${cfg.logChannelId ? `<#${cfg.logChannelId}>` : 'chưa đặt'}\nMod role: ${cfg.modRoleId ? `<@&${cfg.modRoleId}>` : 'chưa đặt'}` },
        );
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
  },
};
