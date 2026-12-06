'use strict';
const { SlashCommandBuilder, PermissionsBitField } = require('discord.js');
const { getGuildConfig, saveGuildConfig } = require('../../protection/store');
const { checkStaff } = require('../../protection/utils/permissions');
const { successEmbed, errorEmbed, baseEmbed } = require('../../protection/utils/embeds');
const config = require('../../protection/config');

const FEATURE_CHOICES = config.automodFeatures.map((f) => ({ name: config.automodFeatureLabels[f], value: f }));

module.exports = {
  data: new SlashCommandBuilder()
    .setName('automod')
    .setDescription('Quản lý AutoMod (Anti-xxx)')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator)
    .addSubcommand((s) => s
      .setName('toggle')
      .setDescription('Bật/tắt một tính năng Anti-xxx')
      .addStringOption((o) => o.setName('feature').setDescription('Tính năng').setRequired(true).addChoices(...FEATURE_CHOICES))
      .addBooleanOption((o) => o.setName('enabled').setDescription('Bật/tắt').setRequired(true)))
    .addSubcommand((s) => s
      .setName('status')
      .setDescription('Xem trạng thái AutoMod'))
    .addSubcommand((s) => s
      .setName('words')
      .setDescription('Quản lý từ cấm (Anti Swear)')
      .addStringOption((o) => o.setName('action').setDescription('Hành động').setRequired(true).addChoices({ name: 'Thêm từ', value: 'add' }, { name: 'Xoá từ', value: 'remove' }, { name: 'Danh sách', value: 'list' }))
      .addStringOption((o) => o.setName('word').setDescription('Từ cần thêm/xoá')))
    .addSubcommand((s) => s
      .setName('protecteduser')
      .setDescription('Đặt user được Anti Ping bảo vệ')
      .addUserOption((o) => o.setName('user').setDescription('User được bảo vệ (để trống để xoá)'))),

  async execute(interaction) {
    const cfg = getGuildConfig(interaction.guild.id);
    if (!(await checkStaff(interaction, cfg))) return;
    const sub = interaction.options.getSubcommand();
    const save = () => saveGuildConfig(interaction.guild.id);

    if (sub === 'toggle') {
      const feature = interaction.options.getString('feature', true);
      const enabled = interaction.options.getBoolean('enabled', true);
      cfg.automod[feature].enabled = enabled;
      save();
      return interaction.reply({ embeds: [successEmbed('Đã cập nhật', `${config.automodFeatureLabels[feature]}: **${enabled ? 'BẬT ✅' : 'TẮT ❌'}**`)] });
    }
    if (sub === 'status') {
      const lines = config.automodFeatures.map((f) => `${cfg.automod[f].enabled ? '✅' : '❌'} **${f}** — ${config.automodFeatureLabels[f]}`);
      const embed = baseEmbed('🛡️ Trạng thái AutoMod', config.colors.automod).setDescription(lines.join('\n'));
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
    if (sub === 'words') {
      const action = interaction.options.getString('action', true);
      const word = (interaction.options.getString('word') || '').trim().toLowerCase();
      const words = cfg.automod.antiSwear.words;
      if (action === 'list') {
        return interaction.reply({ embeds: [baseEmbed('📝 Từ cấm (Anti Swear)', config.colors.automod).setDescription(words.length ? words.map((w) => `\`${w}\``).join(' ') : 'Chưa có từ nào.')], ephemeral: true });
      }
      if (!word) return interaction.reply({ embeds: [errorEmbed('Thiếu từ', 'Hãy nhập `word`.')], ephemeral: true });
      if (action === 'add') {
        if (!words.includes(word)) words.push(word);
        save();
        return interaction.reply({ embeds: [successEmbed('Đã thêm từ cấm', `\`${word}\``)] });
      }
      if (action === 'remove') {
        const idx = words.indexOf(word);
        if (idx === -1) return interaction.reply({ embeds: [errorEmbed('Không tìm thấy', `\`${word}\` không có trong danh sách.`)] , ephemeral: true });
        words.splice(idx, 1);
        save();
        return interaction.reply({ embeds: [successEmbed('Đã xoá từ cấm', `\`${word}\``)] });
      }
    }
    if (sub === 'protecteduser') {
      const user = interaction.options.getUser('user');
      cfg.automod.antiPing.protectedUserId = user ? user.id : null;
      save();
      return interaction.reply({ embeds: [successEmbed('Đã cập nhật Anti Ping', user ? `User được bảo vệ: ${user}` : 'Đã xoá user được bảo vệ.')] });
    }
  },
};
