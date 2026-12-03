const { SlashCommandBuilder } = require('discord.js');
const User = require('../models/User');
const { daily, currency } = require('../config');
const { getOrCreateUser } = require('../utils/users');
const { formatCoin, formatDuration } = require('../utils/format');
const { card, replyCard, replyNotice } = require('../utils/ui');

module.exports = {
  data: new SlashCommandBuilder().setName('daily').setDescription(`Nhận ${currency.name} miễn phí mỗi ngày`),

  async execute(interaction) {
    const user = await getOrCreateUser(interaction.user);
    const now = Date.now();
    const last = user.lastDaily ? user.lastDaily.getTime() : null;

    // Chưa đủ 24 giờ
    if (last && now - last < daily.cooldownMs) {
      const remaining = daily.cooldownMs - (now - last);
      return replyNotice(interaction, 'warning', 'Wiki Chan đã phát quà cho bạn rồi nè. Hãy quay lại sau nhé!', {
        title: '⏳ Chưa đến giờ nhận thưởng',
        fields: [{ name: 'Còn lại', value: formatDuration(remaining), inline: true }],
      });
    }

    // Tính chuỗi ngày liên tiếp
    const keepStreak = last && now - last <= daily.streakExpireMs;
    const streak = keepStreak ? user.dailyStreak + 1 : 1;
    const streakDays = Math.min(streak, daily.maxStreakDays);
    const bonus = (streakDays - 1) * daily.streakBonus;
    const reward = daily.baseReward + bonus;

    // Cập nhật có điều kiện (chống bấm 2 lần cùng lúc)
    const updated = await User.findOneAndUpdate(
      { userId: user.userId, lastDaily: user.lastDaily },
      {
        $set: { lastDaily: new Date(now), dailyStreak: streak },
        $inc: { balance: reward, totalEarned: reward },
      },
      { new: true }
    );

    if (!updated) {
      return replyNotice(interaction, 'error', 'Có gì đó chưa ổn, bạn thử lại sau vài giây nhé!', { ephemeral: true });
    }

    return replyCard(
      interaction,
      card('info', {
        title: '🎁 Quà hằng ngày từ Wiki Chan',
        thumbnail: interaction.user.displayAvatarURL({ size: 128 }),
        description: `Bạn nhận được ${formatCoin(reward)}!`,
        fields: [
          { name: 'Thưởng cơ bản', value: formatCoin(daily.baseReward), inline: true },
          { name: 'Thưởng chuỗi', value: formatCoin(bonus), inline: true },
          { name: '🔥 Chuỗi ngày', value: `**${streak}** ngày`, inline: true },
          { name: 'Số dư hiện tại', value: formatCoin(updated.balance) },
        ],
        footer: 'Quay lại sau 24 giờ để giữ chuỗi nhé!',
      })
    );
  },
};
