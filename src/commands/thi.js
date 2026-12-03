const {
  SlashCommandBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
  MessageFlags,
} = require('discord.js');
const career = require('../utils/career');
const { DEGREES, DEGREE_BY_KEY, QUESTIONS, rankOf, prevDegree } = require('../data/education');
const { card, editCard, editNotice } = require('../utils/ui');
const { formatCoin } = require('../utils/format');
const { jobs: cfg } = require('../config');

// Phiên làm bài thi tạm thời trong bộ nhớ (mất khi bot khởi động lại)
const examSessions = new Map(); // userId => { key, questions, index, answers, startAt }

function newExam(key) {
  const bank = career.buildExam(key);
  return { key, questions: bank, index: 0, answers: [], startAt: Date.now() };
}

function examCard(session, user) {
  const q = session.questions[session.index];
  const degree = DEGREE_BY_KEY.get(session.key);
  const rows = q.options.map((opt, i) => `${String.fromCharCode(65 + i)}. ${opt}`).join('\n');
  return card('info', {
    title: `📝 Thi bằng ${degree.emoji} ${degree.name}`,
    description: `Câu ${session.index + 1}/${session.questions.length}:\n${q.q}\n\n${rows}`,
    footer: `Hết hạn làm bài: ${cfg.examTimeMs / 1000} giây • Bạn đã trả lời ${session.answers.length}/${session.questions.length} câu`,
  });
}

const examButtons = () =>
  new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('exam_ans_0').setLabel('A').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('exam_ans_1').setLabel('B').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('exam_ans_2').setLabel('C').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('exam_ans_3').setLabel('D').setStyle(ButtonStyle.Primary)
  );

module.exports = {
  data: new SlashCommandBuilder()
    .setName('thi')
    .setDescription('Thi lấy bằng cấp sau khi đã học đủ số buổi yêu cầu'),

  async execute(interaction) {
    await interaction.deferReply();
    const userId = interaction.user.id;
    const profile = await career.getProfile(interaction.user);

    const wait = career.waitOf(profile, 'lastExamAt', cfg.examCooldownMs);
    if (wait > 0) {
      return editNotice(
        interaction,
        'warning',
        `Bạn vừa thi gần đây. Hãy chờ thêm ${career.formatDurationMs(wait)} nữa nhé.`,
        { title: '⏳ Chưa đến giờ thi' }
      );
    }

    // Danh bằng có thể thi (đã học đủ, chưa có bằng)
    const canExam = DEGREES.filter((d) => {
      const check = career.checkExam(profile, d.key);
      return check.ok;
    });

    if (!canExam.length) {
      const next = DEGREES.find((d) => !career.hasDegree(profile, d.key));
      if (!next) {
        return editCard(interaction, card('success', { title: '🎓 Đã có tất cả bằng', description: 'Bạn đã sở hữu mọi bằng cấp.' }));
      }
      const check = career.checkExam(profile, next.key);
      return editCard(interaction, card('warning', { title: '🔒 Chưa đủ điều kiện thi', description: check.reason || '' }));
    }

    const choices = canExam.map((d) => {
      const done = career.studyDone(profile, d.key);
      const fails = career.examFails(profile, d.key);
      return {
        label: `${d.emoji} ${d.name}`,
        value: d.key,
        description: `Đã học ${done}/${d.sessions} buổi${fails ? ` • đã trượt ${fails} lần` : ''}`,
      };
    });

    const row = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('thi_select')
        .setPlaceholder('Chọn bằng để thi…')
        .addChoices(...choices)
    );

    return interaction.editReply({
      embeds: [
        card('info', {
          title: '📝 Thi lấy bằng cấp',
          description: `Chọn bằng bạn muốn thi. Mỗi lần thi có ${cfg.examQuestions} câu hỏi, cần đúng tối thiểu ${cfg.examPassCount} câu để đỗ.\nThời gian làm bài: ${cfg.examTimeMs / 1000} giây.`,
          footer: `Lệ phí thi: tùy bằng • Cooldown ${cfg.examCooldownMs / 60000} phút/lần`,
        }),
      ],
      components: [row],
    });
  },

  // Xử lý nút bấm đáp án (gọi từ interactionCreate)
  async handleButton(interaction) {
    const customId = interaction.customId;
    if (!customId.startsWith('exam_ans_')) return false;

    const userId = interaction.user.id;
    const session = examSessions.get(userId);
    if (!session) {
      await interaction.reply({ embeds: [card('warning', { title: '⏰ Phiên thi đã hết hạn', description: 'Vui lòng dùng `/thi` để bắt đầu lại.' })], flags: MessageFlags.Ephemeral });
      return true;
    }

    // Kiểm tra hết giờ
    if (Date.now() - session.startAt > cfg.examTimeMs) {
      examSessions.delete(userId);
      return interaction.update({
        embeds: [card('error', { title: '⏰ Hết giờ làm bài', description: 'Bạn đã hết thời gian thi. Vui lòng dùng `/thi` để bắt đầu lại.' })],
        components: [],
      });
    }

    const answerIndex = Number(customId.split('_')[2]);
    const q = session.questions[session.index];
    session.answers.push(answerIndex === q.correct);
    session.index++;

    await interaction.deferUpdate();

    // Còn câu hỏi
    if (session.index < session.questions.length) {
      return interaction.editReply({ embeds: [examCard(session, interaction.user)], components: [examButtons()] });
    }

    // Hết bài: chấm điểm
    const correct = session.answers.filter((x) => x).length;
    examSessions.delete(userId);

    await career.getProfile(interaction.user); // ensure profile exists
    await (require('../models/JobProfile')).findOneAndUpdate(
      { userId },
      { $set: { lastExamAt: new Date() } }
    );

    const result = await career.recordExamResult(userId, session.key, correct);
    const degree = DEGREE_BY_KEY.get(session.key);

    if (result.passed) {
      return interaction.editReply({
        embeds: [
          card('success', {
            title: '🎉 Đã đỗ!',
            description: `Bạn đã thi bằng **${degree.emoji} ${degree.name}** với ${correct}/${session.questions.length} câu đúng. Bằng cấp đã được thêm vào hồ sơ của bạn.`,
            footer: 'Dùng /hoc để học bằng tiếp theo, hoặc /ungtuyen để ứng tuyển việc yêu cầu bằng này.',
          }),
        ],
        components: [],
      });
    }

    if (result.relearn > 0) {
      return interaction.editReply({
        embeds: [
          card('warning', {
            title: '📖 Trượt - phải học bù',
            description: `Bạn đạt ${correct}/${session.questions.length} câu đúng (cần ${cfg.examPassCount} câu để đỗ).\nBạn đã trượt quá ${cfg.examMaxFails} lần liên tiếp, nên phải **học lại ${result.relearn} buổi** bằng ${degree.name} trước khi được thi lại.`,
            footer: `Lần sau cần ${cfg.examPassCount} câu đúng để đỗ.`,
          }),
        ],
        components: [],
      });
    }

    return interaction.editReply({
      embeds: [
        card('warning', {
          title: '❌ Chưa đạt',
          description: `Bạn đạt ${correct}/${session.questions.length} câu đúng (cần ${cfg.examPassCount} câu để đỗ).\nBạn còn thể thi lại ${result.failsLeft} lần trước khi phải học bù.`,
          footer: 'Học thêm bằng /hoc rồi thử lại nhé!',
        }),
      ],
      components: [],
    });
  },

  // Xử lý select menu chọn bằng (gọi từ interactionCreate)
  async handleSelect(interaction) {
    if (interaction.customId !== 'thi_select') return false;

    const userId = interaction.user.id;
    const key = interaction.values[0];
    const degree = DEGREE_BY_KEY.get(key);
    if (!degree) {
      await interaction.reply({ embeds: [card('error', { title: 'Không có bằng này' })], flags: MessageFlags.Ephemeral });
      return true;
    }

    const profile = await career.getProfile(interaction.user);
    const check = career.checkExam(profile, key);
    if (!check.ok) {
      await interaction.reply({ embeds: [card('warning', { title: '🔒 ' + check.title, description: check.reason })], flags: MessageFlags.Ephemeral });
      return true;
    }

    const wait = career.waitOf(profile, 'lastExamAt', cfg.examCooldownMs);
    if (wait > 0) {
      await interaction.reply({ embeds: [card('warning', { title: '⏳ Chưa đến giờ thi', description: `Chờ thêm ${career.formatDurationMs(wait)} nữa.` })], flags: MessageFlags.Ephemeral });
      return true;
    }

    // Tạo phiên thi mới
    examSessions.set(userId, newExam(key));

    await interaction.deferUpdate();
    return interaction.editReply({ embeds: [examCard(examSessions.get(userId), interaction.user)], components: [examButtons()] });
  },
};

module.exports.examSessions = examSessions;
