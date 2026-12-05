const { Events, MessageFlags } = require('discord.js');
const { notice } = require('../utils/ui');

// Import các component handler từ các lệnh (nếu có)
const thiModule = require('../commands/thi');
const nghiviecModule = require('../commands/nghiviec');
const career = require('../utils/career');
const { JOBS, JOB_BY_KEY, COMPANY_BY_KEY, jobLabel, typeLabel, termLabel, jobChoiceName, fold } = require('../data/jobs');
const { DEGREES, DEGREE_BY_KEY, rankOf, prevDegree } = require('../data/education');
const { card, editCard, editNotice } = require('../utils/ui');
const JobContract = require('../models/JobContract');
const { formatCoin } = require('../utils/format');
const User = require('../models/User');
const { handleVerifyButton, handleVerifyModal } = require('../protection/automod/captcha');

/**
 * Xử lý select menu: lamviec_select (chọn việc làm tự do)
 */
async function handleLamviecSelect(interaction) {
  if (interaction.customId !== 'lamviec_select') return false;

  const userId = interaction.user.id;
  const key = interaction.values[0];
  const job = JOB_BY_KEY.get(key);
  if (!job) {
    await interaction.reply({ embeds: [card('error', { title: 'Không có việc này' })], flags: MessageFlags.Ephemeral });
    return true;
  }

  const profile = await career.getProfile(interaction.user);

  // Kiểm tra cooldown
  const wait = career.waitOf(profile, 'lastShiftAt', require('../config').jobs.shiftCooldownMs);
  if (wait > 0) {
    await interaction.reply({ embeds: [card('warning', { title: '⏳ Chưa đến giờ làm ca', description: `Chờ thêm ${career.formatDurationMs(wait)} nữa.` })], flags: MessageFlags.Ephemeral });
    return true;
  }

  await career.claimSlot(userId, 'lastShiftAt', require('../config').jobs.shiftCooldownMs);
  const result = await career.workShift(userId, profile, job, null);

  const eventsText = result.events.length
    ? result.events.map((e) => (e.good ? '✅' : e.bad ? '⚠️' : '📋') + ' ' + e.label + ` (${e.pct >= 0 ? '+' : ''}${e.pct}%)`).join('\n')
    : 'Không có biến cố gì đặc biệt.';

  await interaction.update({
    embeds: [
      card(result.pay >= 0 ? 'success' : 'warning', {
        title: '🏗️ Kết quả ca làm (tự do)',
        description: `Bạn đã làm ca tự do tại **${jobLabel(job)}**.`,
        fields: [
          { name: 'Lương cơ sở', value: formatCoin(result.base), inline: true },
          { name: 'Thực lĩnh', value: formatCoin(result.pay), inline: true },
          { name: 'Kinh nghiệm', value: `${profile.shifts + 1} ca`, inline: true },
          { name: 'Ví hiện tại', value: formatCoin(result.balance?.balance || 0), inline: true },
          { name: 'Biến cố', value: eventsText, inline: false },
        ],
        footer: result.waived ? 'Không đủ tiền phạt nên đã bị bỏ qua.' : '',
      }),
    ],
    components: [],
  });
  return true;
}

/**
 * Xử lý select menu: ungtuyen_select (chọn việc để ứng tuyển)
 */
async function handleUngtuyenSelect(interaction) {
  if (interaction.customId !== 'ungtuyen_select') return false;

  const userId = interaction.user.id;
  const key = interaction.values[0];
  const job = JOB_BY_KEY.get(key);
  if (!job) {
    await interaction.reply({ embeds: [card('error', { title: 'Không có việc này' })], flags: MessageFlags.Ephemeral });
    return true;
  }

  const profile = await career.getProfile(interaction.user);
  const result = await career.applyJob(interaction.user, job);

  if (!result.ok) {
    await interaction.reply({ embeds: [card('warning', { title: '❌ ' + (result.title || 'Không thể ứng tuyển'), description: result.reason || '' })], flags: MessageFlags.Ephemeral });
    return true;
  }

  await interaction.update({
    embeds: [
      card('success', {
        title: '📝 Đã nộp hồ sơ thành công',
        description: `Bạn đã ứng tuyển **${jobLabel(job)}** tại ${COMPANY_BY_KEY.get(job.company)?.name || job.company} và ký hợp đồng ${typeLabel(job).toLowerCase()}.`,
        fields: [
          { name: 'Lương mỗi ca', value: formatCoin(result.salary), inline: true },
          { name: 'Thời hạn', value: termLabel(job), inline: true },
          { name: 'Thưởng hoàn thành', value: `${formatCoin(job.bonus)} (tối thiểu ${career.minShiftsOf(job)} ca)`, inline: true },
          { name: 'Hết hạn', value: `<t:${Math.floor(result.contract.endsAt.getTime() / 1000)}:R>`, inline: false },
        ],
        footer: 'Chúc mừng bạn! Dùng /lamviec để bắt đầu làm việc.',
      }),
    ],
    components: [],
  });
  return true;
}

/**
 * Xử lý select menu: hoc_select (chọn bằng để học)
 */
async function handleHocSelect(interaction) {
  if (interaction.customId !== 'hoc_select') return false;

  const userId = interaction.user.id;
  const key = interaction.values[0];
  const degree = DEGREE_BY_KEY.get(key);
  if (!degree) {
    await interaction.reply({ embeds: [card('error', { title: 'Không có bằng này' })], flags: MessageFlags.Ephemeral });
    return true;
  }

  const profile = await career.getProfile(interaction.user);

  // Kiểm tra cooldown học
  const wait = career.waitOf(profile, 'lastStudyAt', require('../config').jobs.studyCooldownMs);
  if (wait > 0) {
    await interaction.reply({ embeds: [card('warning', { title: '⏳ Chưa đến giờ học', description: `Chờ thêm ${career.formatDurationMs(wait)} nữa.` })], flags: MessageFlags.Ephemeral });
    return true;
  }

  const check = career.checkStudy(profile, key);
  if (!check.ok) {
    await interaction.reply({ embeds: [card('warning', { title: '🔒 ' + check.title, description: check.reason })], flags: MessageFlags.Ephemeral });
    return true;
  }

  // Kiểm tra tiền học phí
  const user = await User.findOne({ userId });
  if (!user || user.balance < degree.tuition) {
    await interaction.reply({
      embeds: [card('error', { title: '💸 Không đủ tiền học phí', description: `Học ${degree.name} cần ${formatCoin(degree.tuition)}/buổi, ví bạn có ${formatCoin(user?.balance || 0)}.` })],
      flags: MessageFlags.Ephemeral,
    });
    return true;
  }

  // Trừ học phí nguyên tử
  const paid = await User.findOneAndUpdate({ userId, balance: { $gte: degree.tuition } }, { $inc: { balance: -degree.tuition } }, { new: true });
  if (!paid) {
    await interaction.reply({ embeds: [card('error', { title: '💸 Không đủ tiền học phí' })], flags: MessageFlags.Ephemeral });
    return true;
  }

  // Gánh lượt học
  await career.claimSlot(userId, 'lastStudyAt', require('../config').jobs.studyCooldownMs);

  // Cập nhật tiến độ học
  const done = career.studyDone(profile, key) + 1;
  await (require('../models/JobProfile')).updateOne({ userId }, { $set: { [`study.${key}`]: done } });

  await interaction.update({
    embeds: [
      card('success', {
        title: '📚 Đã học một buổi',
        description: `Bạn đã học thêm một buổi bằng **${degree.emoji} ${degree.name}**.\nTiến độ: ${done}/${degree.sessions} buổi.`,
        fields: [
          { name: 'Học phí', value: formatCoin(degree.tuition), inline: true },
          { name: 'Ví hiện tại', value: formatCoin(paid.balance), inline: true },
          { name: 'Còn lại', value: `${degree.sessions - done} buổi`, inline: true },
        ],
        footer: done >= degree.sessions ? 'Đủ điều kiện thi! Dùng /thi để thi lấy bằng.' : '',
      }),
    ],
    components: [],
  });
  return true;
}

/**
 * Xử lý select menu: timviec_select (chọn việc xem chi tiết)
 */
async function handleTimviecSelect(interaction) {
  if (interaction.customId !== 'timviec_select') return false;

  const key = interaction.values[0];
  const job = JOB_BY_KEY.get(key);
  if (!job) {
    await interaction.reply({ embeds: [card('error', { title: 'Không có việc này' })], flags: MessageFlags.Ephemeral });
    return true;
  }

  const profile = await career.getProfile(interaction.user);

  await interaction.deferUpdate();
  return interaction.editReply({ embeds: [career.jobDetailEmbed(job, profile)], components: [] });
}

// Danh sách tất cả component handler, kiểm tra theo thứ tự
const componentHandlers = [
  handleLamviecSelect,
  handleUngtuyenSelect,
  handleHocSelect,
  handleTimviecSelect,
  // thi_select và exam_ans_* được xử lý trong thiModule
  // quit_ok_* và quit_no_* được xử lý trong nghiviecModule
];

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    // Slash command
    if (interaction.isChatInputCommand()) {
      const command = interaction.client.commands.get(interaction.commandName);
      if (!command) return;
      try {
        await command.execute(interaction);
      } catch (error) {
        console.error(`[Lệnh /${interaction.commandName}] Lỗi:`, error);
        const payload = { embeds: [notice('error', 'Ôi, Wiki Chan gặp lỗi rồi 😢 Bạn thử lại sau nhé!')], flags: MessageFlags.Ephemeral };
        try {
          if (interaction.deferred || interaction.replied) {
            await interaction.followUp(payload);
          } else {
            await interaction.reply(payload);
          }
        } catch (e) {
          console.error('[Lệnh] Không thể gửi thông báo lỗi:', e.message);
        }
      }
      return;
    }

    // Select menu
    if (interaction.isStringSelectMenu()) {
      for (const handler of componentHandlers) {
        if (await handler(interaction)) return;
      }
      if (thiModule.handleSelect && (await thiModule.handleSelect(interaction))) return;
      return;
    }

    // Button
    if (interaction.isButton()) {
      if (interaction.customId.startsWith('verify:')) {
        try { await handleVerifyButton(interaction); } catch (e) { console.error('[Captcha] button:', e.message); }
        return;
      }
      if (thiModule.handleButton && (await thiModule.handleButton(interaction))) return;
      if (nghiviecModule.handleButton && (await nghiviecModule.handleButton(interaction))) return;
      return;
    }

    // Modal (Captcha)
    if (interaction.isModalSubmit()) {
      if (interaction.customId.startsWith('verify_modal:')) {
        try { await handleVerifyModal(interaction); } catch (e) { console.error('[Captcha] modal:', e.message); }
      }
      return;
    }

    // Các loại interaction khác bỏ qua
  },
};
