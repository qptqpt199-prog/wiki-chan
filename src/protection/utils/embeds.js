'use strict';
const { EmbedBuilder } = require('discord.js');
const config = require('../config');

function baseEmbed(title, color = config.colors.info) {
  return new EmbedBuilder()
    .setTitle(title)
    .setColor(color)
    .setTimestamp()
    .setFooter({ text: 'Wiki Chan • Bảo vệ máy chủ' });
}

function successEmbed(title, description) {
  return baseEmbed(title, config.colors.success).setDescription(description);
}

function errorEmbed(title, description) {
  return baseEmbed(title, config.colors.error).setDescription(description);
}

function warnEmbed(title, description) {
  return baseEmbed(title, config.colors.warn).setDescription(description);
}

function automodEmbed(feature, user, reason, action) {
  return baseEmbed('🛡️ AutoMod — ' + feature, config.colors.automod)
    .setDescription(
      `**Người vi phạm:** ${user} (\`${user.id}\`)\n` +
      `**Lý do:** ${reason}\n` +
      `**Hành động:** ${action}`
    );
}

function logEmbed(title, description, color = config.colors.info) {
  return baseEmbed(title, color).setDescription(description);
}

module.exports = { baseEmbed, successEmbed, errorEmbed, warnEmbed, automodEmbed, logEmbed };
