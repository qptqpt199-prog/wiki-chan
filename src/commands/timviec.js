const {
  SlashCommandBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  MessageFlags,
} = require('discord.js');
const { JOBS, COMPANY_BY_KEY, jobTable, jobChoiceName, jobLabel, fold } = require('../data/jobs');
const { getProfile, checkApply } = require('../utils/career');
const { card, editCard, replyCard } = require('../utils/ui');
const { jobs: cfg } = require('../config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('timviec')
    .setDescription('Xem danh sách việc làm đang tuyển của các công ty đối tác')
    .addStringOption((o) =>
      o.setName('timkiem').setDescription('Tìm kiếm theo tên công việc hoặc công ty').setRequired(false)
    ),

  async execute(interaction) {
    await interaction.deferReply();
    const userId = interaction.user.id;
    const profile = await (require('../utils/career').getProfile)(interaction.user);

    const search = fold(interaction.options.getString('timkiem'));
    let list = JOBS;
    if (search) {
      list = JOBS.filter(
        (j) =>
          fold(j.title).includes(search) ||
          fold(COMPANY_BY_KEY.get(j.company)?.name || '').includes(search) ||
          fold(j.key).includes(search)
      );
    }

    if (!list.length) {
      return editCard(
        interaction,
        card('warning', {
          title: '🔍 Không tìm thấy việc nào',
          description: `Không có việc làm nào khớp với từ khóa "${interaction.options.getString('timkiem')}".`,
        })
      );
    }

    const embed = card('info', {
      title: '💼 Danh sách việc làm đang tuyển',
      description: `Có **${list.length}** việc làm. Dùng các mục dưới để chọn việc xem chi tiết, hoặc dùng \`/ungtuyen\` để nộp hồ sơ.\nKinh nghiệm của bạn: ${profile.shifts} ca.`,
      footer: `Dữ liệu từ ${cfg.agency} • ${new Date().toLocaleDateString('vi-VN')}`,
    });

    // Select menu chọn việc (tối đa 25 mục do giới hạn Discord)
    const choices = list.slice(0, 25).map((j) => ({
      label: jobChoiceName(j),
      value: j.key,
      description: `${COMPANY_BY_KEY.get(j.company)?.name || j.company} • ${j.salary.toLocaleString('en-US')} WCC/ca`,
    }));

    const row = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('timviec_select')
        .setPlaceholder('Chọn một việc để xem chi tiết…')
        .addOptions(...choices)
    );

    return interaction.editReply({ embeds: [embed], components: [row] });
  },
};
