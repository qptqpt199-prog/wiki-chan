'use strict';
const { PermissionsBitField } = require('discord.js');
const { errorEmbed } = require('./embeds');
const { isStaff } = require('../store');
const { inviteUrl } = require('./invite');

/** Kiểm tra bot có quyền không, nếu không thì báo lỗi. Trả về true nếu OK. */
async function checkBotPermission(interaction, permission) {
  const me = interaction.guild.members.me;
  if (!me.permissions.has(permission)) {
    await interaction.reply({
      embeds: [errorEmbed('Thiếu quyền', `Bot cần quyền **${new PermissionsBitField(permission).toString()}** để làm việc này.\n\nNếu bot thiếu nhiều quyền, mời lại bot bằng link này để cấp **Administrator** (gồm mọi quyền AutoMod):\n${inviteUrl(interaction.client.user.id)}`)],
      ephemeral: true,
    }).catch(() => {});
    return false;
  }
  return true;
}

/** Kiểm tra người dùng có phải staff/mod không. */
async function checkStaff(interaction, cfg) {
  const member = interaction.member;
  if (!isStaff(member, cfg)) {
    await interaction.reply({
      embeds: [errorEmbed('Không có quyền', 'Lệnh này chỉ dành cho **Ban quản trị / Moderator**.')],
      ephemeral: true,
    }).catch(() => {});
    return false;
  }
  return true;
}

/** Kiểm tra bot có thể tác động lên target không (role hierarchy). */
function canModerate(interaction, targetMember) {
  const me = interaction.guild.members.me;
  if (!targetMember) return false;
  if (targetMember.id === interaction.guild.ownerId) return false;
  if (targetMember.id === me.id) return false;
  // Không thể tác động người có role cao hơn hoặc bằng bot
  if (targetMember.roles.highest.position >= me.roles.highest.position) return false;
  // Không thể tác động người có role cao hơn hoặc bằng người gọi (trừ owner)
  if (interaction.guild.ownerId !== interaction.user.id) {
    if (targetMember.roles.highest.position >= interaction.member.roles.highest.position) return false;
  }
  return true;
}

module.exports = { checkBotPermission, checkStaff, canModerate };
