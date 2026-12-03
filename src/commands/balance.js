const { SlashCommandBuilder } = require('discord.js');
const User = require('../models/User');
const { currency } = require('../config');
const { getOrCreateUser } = require('../utils/users');
const { formatCoin } = require('../utils/format');
const { replyCard, replyNotice } = require('../utils/ui');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('balance')
    .setDescription(`Xem số dư ${currency.name}`)
    .addUserOption((opt) =>
      opt.setName('nguoi_choi').setDescription('Người bạn muốn xem (bỏ trống để xem của mình)')
    ),

  async execute(interaction) {
    const target = interaction.options.getUser('nguoi_choi') || interaction.user;

    if (target.bot) {
      return replyNotice(interaction, 'error', 'Bot thì không có ví đâu nha.', {
        title: '🤖 Không có ví',
        ephemeral: true,
      });
    }

    // Chỉ ghi nhận người dùng khi xem ví của chính mình
    const data =
      target.id === interaction.user.id
        ? await getOrCreateUser(target)
        : await User.findOne({ userId: target.id });

    const balance = data ? data.balance : 0;
    const rank = data ? (await User.countDocuments({ balance: { $gt: balance } })) + 1 : null;
    const name = target.globalName || target.username;

    return replyCard(interaction, 'success', {
      title: `💰 Ví của ${name}`,
      author: { name, iconURL: target.displayAvatarURL({ size: 64 }) },
      fields: [
        { name: 'Số dư', value: formatCoin(balance), inline: true },
        { name: 'Hạng', value: rank ? `#${rank}` : 'Chưa có', inline: true },
      ],
    });
  },
};
