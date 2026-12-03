const {
  SlashCommandBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  MessageFlags,
} = require('discord.js');
const career = require('../utils/career');
const JobContract = require('../models/JobContract');
const { JOBS, JOB_BY_KEY, COMPANY_BY_KEY, jobLabel, typeLabel, termLabel, jobChoiceName } = require('../data/jobs');
const { card, editCard, editNotice } = require('../utils/ui');
const { formatCoin, formatNumber } = require('../utils/format');
const { jobs: cfg } = require('../config');

const DAY = 24 * 60 * 60 * 1000;

module.exports = {
  data: new SlashCommandBuilder()
    .setName('lamviec')
    .setDescription('Làm việc: chọn một việc để làm và nhận lương'),

  async execute(interaction) {
    await interaction.deferReply();
    const userId = interaction.user.id;

    // Kết thúc hợp đồng đã hết hạn trước
    await career.syncContracts(interaction.client, userId);

    const profile = await career.getProfile(interaction.user);
    const contract = await JobContract.findOne({ userId, status: 'active' });

    // Nếu đang có hợp đồng: làm ca trong hợp đồng ngay
    if (contract) {
      const job = JOB_BY_KEY.get(contract.jobKey);
      if (!job) {
        return editNotice(interaction, 'error', 'Hợp đồng của bạn bị lỗi, vui lòng liên hệ quản trị viên.');
      }

      const wait = career.waitOf(profile, 'lastShiftAt', cfg.shiftCooldownMs);
      if (wait > 0) {
        return editNotice(
          interaction,
          'warning',
          `Bạn vừa làm việc gần đây. Hãy chờ thêm ${career.formatDurationMs(wait)} nữa nhé.`,
          { title: '⏳ Chưa đến giờ làm ca' }
        );
      }

      await career.claimSlot(userId, 'lastShiftAt', cfg.shiftCooldownMs);
      const result = await career.workShift(userId, profile, job, contract);

      const eventsText = result.events.length
        ? result.events.map((e) => (e.good ? '✅' : e.bad ? '⚠️' : '📋') + ' ' + e.label + ` (${e.pct >= 0 ? '+' : ''}${e.pct}%)`).join('\n')
        : 'Không có biến cố gì đặc biệt.';

      return editCard(
        interaction,
        card(result.pay >= 0 ? 'success' : 'warning', {
          title: '🏗️ Kết quả ca làm',
          description: `Bạn đã làm ca tại **${jobLabel(job)}**.`,
          fields: [
            { name: 'Lương cơ sở', value: formatCoin(result.base), inline: true },
            { name: 'Thực lĩnh', value: formatCoin(result.pay), inline: true },
            { name: 'Số ca trong hợp đồng', value: `${result.contract?.shifts || 1} ca`, inline: true },
            { name: 'Ví hiện tại', value: formatCoin(result.balance?.balance || 0), inline: true },
            { name: 'Biến cố', value: eventsText, inline: false },
          ],
          footer: result.waived ? 'Không đủ tiền phạt nên đã bị bỏ qua.' : '',
        })
      );
    }

    // Không có hợp đồng: hiển thị select menu chọn việc để làm tự do
    const eligible = career.qualifiedJobs(profile);
    if (!eligible.length) {
      return editCard(
        interaction,
        card('warning', {
          title: '🔒 Chưa có việc nào phù hợp',
          description: 'Bạn chưa đủ điều kiện ứng tuyển việc nào. Hãy học bằng bằng cấp bằng `/hoc` và thi bằng bằng `/thi` để mở khóa thêm việc làm.',
        })
      );
    }

    const choices = eligible.slice(0, 25).map((j) => ({
      label: jobChoiceName(j),
      value: j.key,
      description: `${typeLabel(j)} • ${termLabel(j)} • ${formatNumber(career.salaryOf(j, profile))} WCC/ca`,
    }));

    const row = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('lamviec_select')
        .setPlaceholder('Chọn một việc để làm ca tự do…')
        .addOptions(...choices)
    );

    return interaction.editReply({
      embeds: [
        card('info', {
          title: '💼 Chọn việc để làm',
          description: 'Bạn chưa có hợp đồng. Chọn một việc dưới đây để làm ca tự do (lương 50% mức đăng tuyển).',
          footer: `Kinh nghiệm: ${profile.shifts} ca • ${eligible.length} việc phù hợp`,
        }),
      ],
      components: [row],
    });
  },
};
