const {
  SlashCommandBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  MessageFlags,
} = require('discord.js');
const career = require('../utils/career');
const { JOBS, JOB_BY_KEY, COMPANY_BY_KEY, jobLabel, typeLabel, termLabel, jobChoiceName, fold } = require('../data/jobs');
const { card, editCard, editNotice } = require('../utils/ui');
const { formatCoin, formatNumber } = require('../utils/format');
const { jobs: cfg } = require('../config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ungtuyen')
    .setDescription('Ứng tuyển một việc làm và ký hợp đồng qua KJT')
    .addStringOption((o) =>
      o.setName('timkiem').setDescription('Tìm kiếm theo tên công việc hoặc công ty').setRequired(false)
    ),

  async execute(interaction) {
    await interaction.deferReply();
    const userId = interaction.user.id;

    // Kết thúc hợp đồng đã hết hạn trước
    await career.syncContracts(interaction.client, userId);

    const profile = await career.getProfile(interaction.user);

    // Nếu đang có hợp đồng thì không được ứng tuyển
    const active = await (require('../models/JobContract')).findOne({ userId, status: 'active' });
    if (active) {
      const job = (require('../data/jobs').JOB_BY_KEY).get(active.jobKey);
      return editCard(
        interaction,
        card('warning', {
          title: '📄 Bạn đang có hợp đồng',
          description: `Bạn đang làm **${job ? jobLabel(job) : active.jobKey}**. Bỏ việc bằng \`/nghiviec\` trước khi ứng tuyển việc khác.`,
        })
      );
    }

    const search = fold(interaction.options.getString('timkiem'));
    let list = (require('../data/jobs').JOBS);
    if (search) {
      list = list.filter(
        (j) =>
          fold(j.title).includes(search) ||
          fold(COMPANY_BY_KEY.get(j.company)?.name || '').includes(search) ||
          fold(j.key).includes(search)
      );
    }

    // Lọc bỏ việc không đủ điều kiện (hiển thị nhưng đánh dấu)
    const listWithStatus = list.map((j) => ({
      job: j,
      problems: career.checkApply(profile, j),
    }));

    if (!listWithStatus.length) {
      return editCard(
        interaction,
        card('warning', {
          title: '🔍 Không tìm thấy việc nào',
          description: 'Không có việc làm nào khớp với từ khóa bạn tìm.',
        })
      );
    }

    // Select menu chọn việc (tối đa 25 mục)
    const choices = listWithStatus.slice(0, 25).map((item) => {
      const j = item.job;
      const enough = item.problems.length === 0;
      return {
        label: (enough ? '✅ ' : '❌ ') + jobChoiceName(j).slice(0, 90),
        value: j.key,
        description: enough
          ? `Đủ điều kiện • ${typeLabel(j)} • ${formatNumber(career.salaryOf(j, profile))} WCC/ca`
          : 'Chưa đủ điều kiện',
      };
    });

    const row = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('ungtuyen_select')
        .setPlaceholder('Chọn một việc để ứng tuyển…')
        .addOptions(...choices)
    );

    return interaction.editReply({
      embeds: [
        card('info', {
          title: '📝 Ứng tuyển việc làm',
          description: 'Chọn một việc dưới đây để nộp hồ sơ ký hợp đồng qua KJT.\nXanh = đủ điều kiện, Đỏ = chưa đủ điều kiện (xem lý do bằng cách chọn việc).',
          footer: `Kinh nghiệm: ${profile.shifts} ca • Bằng cao nhất: ${career.degreeName(career.highestDegree(profile)?.key || '') || 'Chưa có'}`,
        }),
      ],
      components: [row],
    });
  },
};
