'use strict';
/**
 * Captcha / Verification kiểu ECHO:
 * - Member mới được gắn role "chưa xác thực"
 * - Phải bấm nút Verify trong kênh verify -> hiện modal toán học -> nhập đúng mới được cấp role verified
 * - Quá hạn (mặc định 60s) chưa verify -> kick
 * Chỉ dùng RAM, không database.
 */

const { ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, EmbedBuilder } = require('discord.js');
const { getGuildConfig } = require('../store');
const { sendLog } = require('../utils/logger');

const pending = new Map(); // userId -> { guildId, channelId, answer, attempts, timer }

function makeQuestion() {
  const a = Math.floor(Math.random() * 20) + 2;
  const b = Math.floor(Math.random() * 20) + 2;
  const ops = [
    { q: `${a} + ${b}`, ans: a + b },
    { q: `${a} - ${b}`, ans: a - b },
    { q: `${a} x ${b}`, ans: a * b },
  ];
  return ops[Math.floor(Math.random() * ops.length)];
}

async function onMemberJoinCaptcha(member) {
  const guild = member.guild;
  const cfg = getGuildConfig(guild.id);
  if (!cfg.captcha.enabled) return;
  if (!cfg.captcha.unverifiedRoleId || !cfg.captcha.channelId) return;
  if (member.user.bot) return;

  try {
    await member.roles.add(cfg.captcha.unverifiedRoleId, 'Captcha: chờ xác thực').catch(() => {});
  } catch {}

  const channel = await guild.channels.fetch(cfg.captcha.channelId).catch(() => null);
  if (!channel || !channel.isTextBased()) return;

  const { q, ans } = makeQuestion();
  const timeoutSec = cfg.captcha.timeout || 60;

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`verify:${member.user.id}`)
      .setLabel('✅ Verify')
      .setStyle(ButtonStyle.Success)
  );

  const msg = await channel.send({
    content: `<@${member.user.id}> Chào mừng! Bấm nút **Verify** trong ${timeoutSec} giây để vào server.`,
    components: [row],
  }).catch(() => null);

  const timer = setTimeout(async () => {
    pending.delete(member.user.id);
    try {
      await msg?.delete().catch(() => {});
      const m = await guild.members.fetch(member.user.id).catch(() => null);
      if (m) {
        await m.kick('Captcha: quá hạn không xác thực').catch(() => {});
        await sendLog(guild, cfg, '🤖 Captcha', `Đã kick **${member.user.tag}** (\`${member.user.id}\`) vì quá hạn ${timeoutSec}s không verify.`, 0xfee75c);
      }
    } catch {}
  }, timeoutSec * 1000);

  pending.set(member.user.id, { guildId: guild.id, channelId: channel.id, answer: ans, question: q, attempts: 0, timer, messageId: msg?.id });
}

/** Xử lý khi user bấm nút Verify */
async function handleVerifyButton(interaction) {
  const userId = interaction.customId.split(':')[1];
  if (interaction.user.id !== userId) {
    await interaction.reply({ content: '❌ Nút này không dành cho bạn.', ephemeral: true }).catch(() => {});
    return;
  }
  const rec = pending.get(userId);
  if (!rec) {
    await interaction.reply({ content: '❌ Phiên verify đã hết hạn hoặc bạn đã verify rồi.', ephemeral: true }).catch(() => {});
    return;
  }

  const modal = new ModalBuilder()
    .setCustomId(`verify_modal:${userId}`)
    .setTitle('Xác thực — Captcha');
  const input = new TextInputBuilder()
    .setCustomId('answer')
    .setLabel(`Tính: ${rec.question} = ?`)
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('Nhập đáp án...')
    .setRequired(true)
    .setMaxLength(10);
  modal.addComponents(new ActionRowBuilder().addComponents(input));
  await interaction.showModal(modal).catch(() => {});
}

/** Xử lý khi user nộp modal captcha */
async function handleVerifyModal(interaction) {
  const userId = interaction.customId.split(':')[1];
  const rec = pending.get(userId);
  if (!rec) {
    await interaction.reply({ content: '❌ Phiên verify đã hết hạn.', ephemeral: true }).catch(() => {});
    return;
  }
  const answer = parseInt(interaction.fields.getTextInputValue('answer'), 10);
  const guild = interaction.guild;
  const cfg = getGuildConfig(guild.id);

  if (answer === rec.answer) {
    clearTimeout(rec.timer);
    pending.delete(userId);
    try {
      const member = await guild.members.fetch(userId).catch(() => null);
      if (member) {
        if (cfg.captcha.unverifiedRoleId) await member.roles.remove(cfg.captcha.unverifiedRoleId).catch(() => {});
        if (cfg.captcha.verifiedRoleId) await member.roles.add(cfg.captcha.verifiedRoleId).catch(() => {});
      }
      if (rec.messageId) {
        const ch = await guild.channels.fetch(rec.channelId).catch(() => null);
        const msg = await ch?.messages.fetch(rec.messageId).catch(() => null);
        await msg?.delete().catch(() => {});
      }
    } catch {}
    await interaction.reply({ content: '✅ Xác thực thành công! Chào mừng bạn vào server.', ephemeral: true }).catch(() => {});
    await sendLog(guild, cfg, '✅ Verified', `**${interaction.user.tag}** (\`${interaction.user.id}\`) đã qua captcha.`, 0x57f287);
  } else {
    rec.attempts += 1;
    if (rec.attempts >= 3) {
      clearTimeout(rec.timer);
      pending.delete(userId);
      try {
        const member = await guild.members.fetch(userId).catch(() => null);
        if (member) await member.kick('Captcha: nhập sai 3 lần').catch(() => {});
      } catch {}
      await interaction.reply({ content: '❌ Nhập sai 3 lần, bạn đã bị kick khỏi server.', ephemeral: true }).catch(() => {});
    } else {
      await interaction.reply({ content: `❌ Sai đáp án (${rec.attempts}/3). Thử lại! Câu hỏi: **${rec.question} = ?**`, ephemeral: true }).catch(() => {});
    }
  }
}

module.exports = { onMemberJoinCaptcha, handleVerifyButton, handleVerifyModal };
