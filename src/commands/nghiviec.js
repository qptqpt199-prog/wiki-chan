const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const career = require('../utils/career');
const JobContract = require('../models/JobContract');
const { JOB_BY_KEY, jobLabel } = require('../data/jobs');
const { card, editCard } = require('../utils/ui');

module.exports = {
  data: new SlashCommandBuilder().setName('nghiviec').setDescription('Bỏ việc hiện tại và kết thúc hợp đồng sớm'),

  async execute(interaction) {
    await interaction.deferReply();
    const userId = interaction.user.id;

    const contract = await JobContract.findOne({ userId, status: 'active' });
    if (!contract) {
      return editCard(interaction, card('warning', { title: '📄 Không có việc nào', description: 'Bạn hiện không có hợp đồng làm việc nào.' }));
    }

    const job = JOB_BY_KEY.get(contract.jobKey);

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`quit_ok_${interaction.id}`).setLabel('Bỏ việc').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId(`quit_no_${interaction.id}`).setLabel('Hủy').setStyle(ButtonStyle.Secondary)
    );

    return interaction.editReply({
      embeds: [
        card('warning', {
          title: '👋 Bạn chắc chắn muốn bỏ việc?',
          description: `Hợp đồng **${job ? jobLabel(job) : contract.jobKey}** sẽ bị kết thúc sớm.\nBạn đã làm ${contract.shifts} ca, nhận ${contract.earned}. Hợp đồng bỏ dở **không có thưởng hoàn thành**.\nSau khi bỏ việc, bạn phải chờ 1 giờ trước khi ứng tuyển lại.`,
        }),
      ],
      components: [row],
    });
  },

  async handleButton(interaction) {
    const { customId } = interaction;
    if (!customId.startsWith('quit_ok_') && !customId.startsWith('quit_no_')) return false;

    const userId = interaction.user.id;
    const contract = await (require('../models/JobContract')).findOne({ userId, status: 'active' });
    if (!contract) {
      return interaction.update({ embeds: [card('warning', { title: '📄 Không còn hợp đồng' })], components: [] });
    }

    if (customId.startsWith('quit_no_')) {
      return interaction.update({ embeds: [card('info', { title: 'Đã hủy', description: 'Bạn vẫn đang làm việc như thường.' })], components: [] });
    }

    // quit_ok
    await interaction.deferUpdate();
    const result = await career.quitJob(userId);
    if (!result) {
      return interaction.editReply({ embeds: [card('error', { title: 'Không thể bỏ việc' })], components: [] });
    }

    const job = JOB_BY_KEY.get(result.jobKey);
    return interaction.editReply({
      embeds: [
        card('success', {
          title: '👋 Đã bỏ việc',
          description: `Bạn đã bỏ việc **${job ? jobLabel(job) : result.jobKey}**.\nSố ca đã làm: ${result.shifts} ca • Tiền đã nhận: ${require('../utils/format').formatCoin(result.earned)}.\nBạn có thể ứng tuyển lại sau 1 giờ.`,
        }),
      ],
      components: [],
    });
  },
};
