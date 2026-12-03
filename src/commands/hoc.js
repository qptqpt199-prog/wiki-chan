const {
  SlashCommandBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  MessageFlags,
} = require('discord.js');
const career = require('../utils/career');
const { DEGREES, DEGREE_BY_KEY, rankOf, prevDegree } = require('../data/education');
const { card, editCard, editNotice } = require('../utils/ui');
const { formatCoin, formatNumber } = require('../utils/format');
const { jobs: cfg } = require('../config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('hoc')
    .setDescription('Học một bằng cấp để ứng tuyển việc làm yêu cầu bằng cao hơn'),

  async execute(interaction) {
    await interaction.deferReply();
    const userId = interaction.user.id;
    const profile = await career.getProfile(interaction.user);

    const wait = career.waitOf(profile, 'lastStudyAt', cfg.studyCooldownMs);
    if (wait > 0) {
      return editNotice(
        interaction,
        'warning',
        `Bạn vừa học gần đây. Hãy chờ thêm ${career.formatDurationMs(wait)} nữa nhé.`,
        { title: '⏳ Chưa đến giờ học' }
      );
    }

    // Danh bằng có thể học (chưa có và đủ bằng trước)
    const canStudy = DEGREES.filter((d) => {
      const check = career.checkStudy(profile, d.key);
      return check.ok;
    });

    if (!canStudy.length) {
      const next = career.nextDegree(profile);
      if (!next) {
        return editCard(
          interaction,
          card('success', {
            title: '🎓 Đã học đủ mọi bằng',
            description: 'Bạn đã sở hữu tất cả bằng cấp trong hệ thống. Chúc mừng bạn!',
          })
        );
      }
      const check = career.checkStudy(profile, next.key);
      return editCard(
        interaction,
        card('warning', {
          title: '🔒 Chưa đủ điều kiện học',
          description: check.reason || `Bạn cần học bằng trước đó trước.`,
        })
      );
    }

    // Tính tiền hiện tại để hiển thị
    const User = require('../models/User');
    const user = await User.findOne({ userId });

    const choices = canStudy.map((d) => {
      const done = career.studyDone(profile, d.key);
      return {
        label: `${d.emoji} ${d.name} (${done}/${d.sessions})`,
        value: d.key,
        description: `${formatNumber(d.tuition)} WCC/buổi • ${formatNumber(d.sessions - done)} buổi còn lại`,
      };
    });

    const row = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('hoc_select')
        .setPlaceholder('Chọn bằng để học một buổi…')
        .addChoices(...choices)
    );

    return interaction.editReply({
      embeds: [
        card('info', {
          title: '📚 Học bằng cấp',
          description: 'Chọn bằng bạn muốn học. Mỗi buổi học tăng tiến độ của bằng đó.\nVí hiện tại: ' + formatCoin(user?.balance || 0),
          footer: `Phí học: ${formatNumber(canStudy[0].tuition)} WCC/buổi (tùy bằng) • Cooldown ${cfg.studyCooldownMs / 60000} phút/buổi`,
        }),
      ],
      components: [row],
    });
  },
};
