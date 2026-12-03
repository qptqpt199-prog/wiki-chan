const {
  SlashCommandBuilder,
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
} = require('discord.js');

const LotteryRound = require('../models/LotteryRound');
const LotteryTicket = require('../models/LotteryTicket');
const { lottery: cfg, colors } = require('../config');
const { getOrCreateUser } = require('../utils/users');
const { checkCooldown } = require('../utils/cooldown');
const { formatCoin, formatNumber } = require('../utils/format');
const {
  PRIZES,
  JACKPOT,
  unix,
  scheduleLabel,
  formatNumbers,
  parseNumbers,
  oddsFor,
  getOpenRound,
  buyTickets,
  syncLottery,
  drawOpenRound,
  notifyPlayers,
  getHistory,
  getUserStats,
  buildResultEmbed,
  ticketResultLine,
} = require('../utils/lottery');

const EPHEMERAL_SUBS = new Set(['xem', 'thongke', 'quay']);
const ADMIN_SUBS = new Set(['quay']);

const author = (user) => ({
  name: user.globalName || user.username,
  iconURL: user.displayAvatarURL({ size: 64 }),
});

/** Giới hạn số dòng và độ dài của một field trong embed */
function clip(lines, max, unit = 'vé') {
  const shown = lines.slice(0, max);
  if (lines.length > max) shown.push(`...và ${lines.length - max} ${unit} nữa`);
  return shown.join('\n').slice(0, 1024);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('veso')
    .setDescription('Xổ số Wiki Chan: mua vé, xem kết quả và giải thưởng')
    .addSubcommand((sub) =>
      sub
        .setName('mua')
        .setDescription(`Mua vé xổ số (${formatNumber(cfg.ticketPrice)} WCC mỗi vé)`)
        .addStringOption((o) =>
          o
            .setName('so')
            .setDescription(
              `Tự chọn ${cfg.pick} số từ 1 đến ${cfg.maxNumber}, cách nhau dấu phẩy (bỏ trống = máy chọn)`
            )
            .setMaxLength(100)
        )
        .addIntegerOption((o) =>
          o
            .setName('so_luong')
            .setDescription(`Số vé muốn mua khi máy chọn (tối đa ${cfg.maxPerBuy})`)
            .setMinValue(1)
            .setMaxValue(cfg.maxPerBuy)
        )
    )
    .addSubcommand((sub) =>
      sub.setName('xem').setDescription('Xem vé của bạn ở kỳ đang mở và kết quả kỳ trước')
    )
    .addSubcommand((sub) =>
      sub
        .setName('kq')
        .setDescription('Xem kết quả xổ số')
        .addIntegerOption((o) =>
          o
            .setName('ky')
            .setDescription('Số thứ tự kỳ muốn xem (bỏ trống = kỳ mới nhất)')
            .setMinValue(1)
        )
    )
    .addSubcommand((sub) => sub.setName('lichsu').setDescription('Lịch sử các kỳ xổ số gần đây'))
    .addSubcommand((sub) =>
      sub.setName('giai').setDescription('Xem cơ cấu giải thưởng, giá vé và cách chơi')
    )
    .addSubcommand((sub) => sub.setName('thongke').setDescription('Thống kê xổ số của bạn'))
    .addSubcommand((sub) =>
      sub
        .setName('quay')
        .setDescription('Xổ số ngay lập tức, không cần chờ đến giờ (cần quyền Quản lý server)')
    ),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    await interaction.deferReply(EPHEMERAL_SUBS.has(sub) ? { flags: MessageFlags.Ephemeral } : {});

    if (ADMIN_SUBS.has(sub)) {
      if (!interaction.inGuild()) {
        return interaction.editReply('Lệnh này chỉ dùng được trong server thôi nhé.');
      }
      if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
        return interaction.editReply('Bạn cần quyền **Quản lý server** để dùng lệnh này.');
      }
    }

    if (sub === 'mua') return buy(interaction);
    if (sub === 'xem') return view(interaction);
    if (sub === 'kq') return result(interaction);
    if (sub === 'lichsu') return history(interaction);
    if (sub === 'giai') return prizes(interaction);
    if (sub === 'thongke') return stats(interaction);
    return forceDraw(interaction);
  },
};

// ---------- /veso mua ----------
async function buy(interaction) {
  const userId = interaction.user.id;
  const raw = interaction.options.getString('so');
  const qty = interaction.options.getInteger('so_luong') || 1;
  let numbers = null;

  // Kiểm tra đầu vào trước để nhập sai không bị tính cooldown
  if (raw) {
    if (qty > 1) {
      return interaction.editReply(
        'Khi tự chọn số thì mỗi lần chỉ mua được 1 vé. Bỏ trống ô `so` để máy chọn nhiều vé nhé.'
      );
    }
    const parsed = parseNumbers(raw);
    if (parsed.error) {
      return interaction.editReply(`❌ ${parsed.error}\nVí dụ hợp lệ: \`1, 5, 9, 13, 25, 44\``);
    }
    numbers = parsed.numbers;
  }

  const wait = checkCooldown('veso-mua', userId, cfg.cooldownMs);
  if (wait > 0) {
    return interaction.editReply(`Từ từ thôi! Chờ ${Math.ceil(wait / 1000)} giây nữa rồi mua tiếp nhé ⏳`);
  }

  // Kỳ đã quá giờ xổ thì xổ trước, không bán vé vào kỳ đã qua
  await syncLottery(interaction.client);

  const user = await getOrCreateUser(interaction.user);
  const result = await buyTickets({
    userId,
    username: user.username,
    numbers,
    quantity: qty,
  });
  if (!result.ok) return interaction.editReply(`❌ ${result.error}`);

  const { round, tickets, total, balance } = result;
  const embed = new EmbedBuilder()
    .setColor(colors.success)
    .setAuthor(author(interaction.user))
    .setTitle(`🎟️ Đã mua ${tickets.length} vé xổ số kỳ #${round.roundNo}`)
    .setDescription(tickets.map((t) => `🎟️ \`${formatNumbers(t.numbers)}\``).join('\n'))
    .addFields(
      { name: 'Chi phí', value: formatCoin(total), inline: true },
      { name: 'Số dư', value: formatCoin(balance), inline: true },
      { name: 'Giờ xổ', value: `<t:${unix(round.drawAt)}:F>\n(<t:${unix(round.drawAt)}:R>)` }
    )
    .setFooter({
      text: `Tối đa ${cfg.maxTicketsPerRound} vé mỗi kỳ • Xem lại vé bằng /veso xem`,
    });

  return interaction.editReply({ embeds: [embed] });
}

// ---------- /veso xem ----------
async function view(interaction) {
  const userId = interaction.user.id;
  await syncLottery(interaction.client);

  const round = await getOpenRound();
  const tickets = await LotteryTicket.find({ roundNo: round.roundNo, userId }).sort({ createdAt: 1 }).lean();

  const embed = new EmbedBuilder()
    .setColor(colors.primary)
    .setAuthor(author(interaction.user))
    .setTitle('🎟️ Vé xổ số của bạn')
    .addFields(
      {
        name: `Kỳ #${round.roundNo} (đang mở) — ${tickets.length}/${cfg.maxTicketsPerRound} vé`,
        value: tickets.length
          ? clip(
              tickets.map((t) => `🎟️ \`${formatNumbers(t.numbers)}\``),
              25
            )
          : 'Bạn chưa mua vé nào ở kỳ này. Dùng `/veso mua` để thử vận may nhé!',
      },
      {
        name: 'Giờ xổ',
        value: `<t:${unix(round.drawAt)}:F> (<t:${unix(round.drawAt)}:R>)`,
      }
    );

  const prev = await LotteryRound.findOne({ status: 'drawn', settledAt: { $ne: null } })
    .sort({ roundNo: -1 })
    .lean();
  if (prev) {
    const prevTickets = await LotteryTicket.find({ roundNo: prev.roundNo, userId }).sort({ createdAt: 1 }).lean();
    embed.addFields({
      name: `Kỳ trước #${prev.roundNo} — kết quả: ${formatNumbers(prev.numbers)}`,
      value: prevTickets.length
        ? clip(
            prevTickets.map((t) => ticketResultLine(t, prev.numbers)),
            20
          )
        : 'Bạn không mua vé ở kỳ này.',
    });
  }

  return interaction.editReply({ embeds: [embed] });
}

// ---------- /veso kq ----------
async function result(interaction) {
  const ky = interaction.options.getInteger('ky');
  const round = ky
    ? await LotteryRound.findOne({ roundNo: ky, status: 'drawn' }).lean()
    : await LotteryRound.findOne({ status: 'drawn' }).sort({ roundNo: -1 }).lean();

  if (!round) {
    if (ky) return interaction.editReply(`Không tìm thấy kỳ #${ky}, hoặc kỳ này chưa xổ.`);
    const open = await getOpenRound();
    return interaction.editReply(
      `Chưa có kỳ nào được xổ. Kỳ **#${open.roundNo}** sẽ xổ lúc <t:${unix(open.drawAt)}:F> (<t:${unix(open.drawAt)}:R>).`
    );
  }

  const embed = await buildResultEmbed(round);
  return interaction.editReply({ embeds: [embed] });
}

// ---------- /veso lichsu ----------
async function history(interaction) {
  const rounds = await getHistory();
  if (!rounds.length) {
    const open = await getOpenRound();
    return interaction.editReply(
      `Chưa có kỳ nào được xổ. Kỳ **#${open.roundNo}** sẽ xổ lúc <t:${unix(open.drawAt)}:F> (<t:${unix(open.drawAt)}:R>).`
    );
  }

  const lines = rounds.map(
    (r) =>
      `**#${r.roundNo}** · <t:${unix(r.drawnAt)}:d> · \`${formatNumbers(r.numbers)}\` · ${formatNumber(r.ticketCount)} vé · ${formatNumber(r.winnerCount)} vé trúng`
  );

  const embed = new EmbedBuilder()
    .setColor(colors.primary)
    .setTitle('📜 Lịch sử xổ số')
    .setDescription(lines.join('\n'))
    .setFooter({ text: 'Xem chi tiết từng kỳ bằng /veso kq ky:<số kỳ>' });

  return interaction.editReply({ embeds: [embed] });
}

// ---------- /veso giai ----------
async function prizes(interaction) {
  const round = await getOpenRound();

  const table = PRIZES.map((p) => {
    const amount = p === JACKPOT ? round.jackpot : p.reward;
    const odds = Math.ceil(oddsFor(p.matches));
    return `${p.emoji} **${p.name}** — trùng ${p.matches} số: ${formatCoin(amount)}\n└ Cơ hội: khoảng 1/${formatNumber(odds)} vé`;
  });

  const embed = new EmbedBuilder()
    .setColor(colors.primary)
    .setTitle('🎰 Xổ số Wiki Chan')
    .setDescription(
      `Mỗi vé gồm **${cfg.pick} số** từ **1 đến ${cfg.maxNumber}**. Xổ số dùng chung cho mọi server.\n` +
        `⏰ Xổ lúc **${scheduleLabel()}** (giờ Việt Nam)\n` +
        `🎟️ Giá vé ${formatCoin(cfg.ticketPrice)} • tối đa ${cfg.maxTicketsPerRound} vé mỗi người mỗi kỳ`
    )
    .addFields(
      { name: 'Cơ cấu giải thưởng', value: table.join('\n') },
      {
        name: 'Cách chơi',
        value: [
          '• `/veso mua` — máy chọn số ngẫu nhiên (thêm `so_luong` để mua nhiều vé)',
          '• `/veso mua so:1,5,9,13,25,44` — tự chọn 6 số',
          '• `/veso xem` — xem vé đã mua',
          '• `/veso kq` — kết quả kỳ gần nhất',
          '• `/veso lichsu` — lịch sử các kỳ',
          '• `/veso thongke` — thống kê của riêng bạn',
        ].join('\n'),
      },
      {
        name: 'Lưu ý',
        value: [
          '• Sau mỗi lần xổ, Wiki Chan nhắn riêng cho tất cả người chơi dãy số trúng thưởng.',
          '• Trúng giải được cộng thẳng vào ví và Wiki Chan nhắn riêng cho bạn.',
          cfg.jackpotSplit ? '• Nếu có nhiều vé cùng trúng Jackpot thì chia đều giải đó.' : '• Mỗi vé trúng Jackpot nhận trọn giải.',
        ].join('\n'),
      },
      {
        name: 'Kỳ tiếp theo',
        value: `Kỳ **#${round.roundNo}** xổ lúc <t:${unix(round.drawAt)}:F> (<t:${unix(round.drawAt)}:R>)`,
      }
    );

  return interaction.editReply({ embeds: [embed] });
}

// ---------- /veso thongke ----------
async function stats(interaction) {
  const [s, user] = await Promise.all([getUserStats(interaction.user.id), getOrCreateUser(interaction.user)]);
  const net = s.reward - s.spent;

  const lines = PRIZES.map((p) => {
    const row = s.byPrize.get(p.key);
    return `${p.emoji} **${p.name}**: ${row ? `${formatNumber(row.count)} vé — ${formatCoin(row.total)}` : 'chưa trúng'}`;
  });

  const embed = new EmbedBuilder()
    .setColor(colors.primary)
    .setAuthor(author(interaction.user))
    .setTitle('📊 Thống kê xổ số của bạn')
    .addFields(
      { name: 'Số vé đã mua', value: formatNumber(s.tickets), inline: true },
      { name: 'Tiền mua vé', value: formatCoin(s.spent), inline: true },
      { name: 'Tiền thưởng', value: formatCoin(s.reward), inline: true },
      { name: 'Số vé trúng', value: formatNumber(s.wins), inline: true },
      { name: 'Lãi/lỗ', value: `${net >= 0 ? '+' : '-'}${formatCoin(Math.abs(net))}`, inline: true },
      { name: 'Trúng lớn nhất', value: formatCoin(s.best), inline: true },
      { name: 'Theo từng giải', value: lines.join('\n') },
      { name: 'Số dư hiện tại', value: formatCoin(user.balance) }
    );

  return interaction.editReply({ embeds: [embed] });
}

// ---------- /veso quay ----------
async function forceDraw(interaction) {
  const drawn = await drawOpenRound(interaction.client, { force: true });
  if (!drawn) return interaction.editReply('Không có kỳ xổ số nào đang mở để quay.');

  const round = await LotteryRound.findById(drawn._id).lean();
  if (!round.settledAt) {
    return interaction.editReply(
      `Kỳ **#${round.roundNo}** đã xổ nhưng chưa trả thưởng xong. Wiki Chan sẽ tự xử lý lại sau ít phút.`
    );
  }

  // Gửi thông báo cho tất cả người chơi rồi báo lại cho người vừa bấm lệnh
  const report = await notifyPlayers(interaction.client, round);
  const embed = await buildResultEmbed(round);
  const tail = report.failed ? ` (${report.failed} người đang chặn tin nhắn riêng)` : '';
  return interaction.editReply({
    content: `Đã xổ kỳ **#${round.roundNo}** và gửi thông báo cho ${report.sent}/${report.total} người chơi${tail}.`,
    embeds: [embed],
  });
}
