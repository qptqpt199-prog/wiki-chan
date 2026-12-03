const { SlashCommandBuilder } = require('discord.js');
const User = require('../models/User');
const Company = require('../models/Company');
const { company: cfg } = require('../config');
const { getOrCreateUser } = require('../utils/users');
const { formatCoin } = require('../utils/format');
const { checkCooldown } = require('../utils/cooldown');
const { settleCompany, levelOf, upgradeCost, calcStats, dayKey } = require('../utils/company');
const { card, editCard, editNotice } = require('../utils/ui');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('nangcapkn')
    .setDescription('Nâng cấp công ty của bạn')
    .addStringOption((o) =>
      o
        .setName('thuoc_tinh')
        .setDescription('Thuộc tính cần nâng cấp')
        .setRequired(true)
        .addChoices(...cfg.upgrades.map((u) => ({ name: `${u.emoji} ${u.name}`, value: u.key })))
    ),

  async execute(interaction) {
    await interaction.deferReply();
    const userId = interaction.user.id;

    const wait = checkCooldown('nangcapkn', userId, cfg.cooldownMs);
    if (wait > 0) {
      return editNotice(interaction, 'warning', `Chờ ${Math.ceil(wait / 1000)} giây nữa nhé.`, { title: '⏳ Từ từ thôi!' });
    }

    // Tính doanh thu/bill đến hiện tại trước khi đổi chỉ số
    await settleCompany(interaction.client, userId);

    const key = interaction.options.getString('thuoc_tinh');
    const up = cfg.upgrades.find((u) => u.key === key);
    if (!up) return editNotice(interaction, 'error', 'Thuộc tính không hợp lệ.');

    const company = await Company.findOne({ userId, status: 'active' });
    if (!company) return editNotice(interaction, 'error', 'Bạn chưa có công ty. Dùng `/kn` để khởi nghiệp nhé!');

    const level = levelOf(company, key);
    if (level >= cfg.maxLevel) {
      return editNotice(interaction, 'warning', `${up.emoji} ${up.name} đã đạt cấp tối đa (${cfg.maxLevel}) rồi!`, {
        title: 'Đã đạt cấp tối đa',
      });
    }

    const cost = upgradeCost(company, level);
    const paid = await User.findOneAndUpdate(
      { userId, balance: { $gte: cost } },
      { $inc: { balance: -cost } },
      { new: true }
    );
    if (!paid) {
      const u = await getOrCreateUser(interaction.user);
      return editNotice(
        interaction,
        'error',
        `Nâng ${up.emoji} ${up.name} lên cấp ${level + 1} cần ${formatCoin(cost)}, ví bạn đang có ${formatCoin(u.balance)}.`,
        {
          title: '💸 Không đủ tiền',
          fields: [
            { name: 'Chi phí', value: formatCoin(cost), inline: true },
            { name: 'Ví hiện có', value: formatCoin(u.balance), inline: true },
            { name: 'Còn thiếu', value: formatCoin(Math.max(0, cost - u.balance)), inline: true },
          ],
        }
      );
    }

    const field = `levels.${key}`;
    const res = await Company.updateOne(
      { _id: company._id, status: 'active', [field]: level === 0 ? { $in: [0, null] } : level },
      { $set: { [field]: level + 1, upgradedDay: dayKey(Date.now()), idleDays: 0 } }
    );
    if (res.modifiedCount === 0) {
      await User.updateOne({ userId }, { $inc: { balance: cost } }); // hoàn tiền
      return editNotice(interaction, 'error', 'Công ty vừa thay đổi, bạn thử lại nhé.');
    }

    const fresh = await Company.findById(company._id);
    const stats = calcStats(fresh);
    return editCard(
      interaction,
      card('success', {
        title: `Nâng cấp ${up.emoji} ${up.name} thành công ⬆️`,
        description: `Cấp ${level} → **${level + 1}/${cfg.maxLevel}** (tốn ${formatCoin(cost)}).\n${up.desc}`,
        fields: [
          { name: 'Doanh thu', value: `${formatCoin(Math.round(stats.dailyRevenue))}/ngày`, inline: true },
          { name: 'Bill', value: `${formatCoin(Math.round(stats.dailyBill))}/ngày`, inline: true },
          { name: 'Ví còn lại', value: formatCoin(paid.balance), inline: true },
        ],
        footer: 'Áp lực cạnh tranh đã được đặt lại về 0',
      })
    );
  },
};
