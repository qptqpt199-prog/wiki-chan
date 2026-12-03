const {
  SlashCommandBuilder,
  MessageFlags,
  PermissionFlagsBits,
} = require('discord.js');

const LotteryRound = require('../models/LotteryRound');
const LotteryTicket = require('../models/LotteryTicket');
const { lottery: cfg } = require('../config');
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
  ticketResultRow,
} = require('../utils/lottery');
const { card, table, editCard, editNotice } = require('../utils/ui');

const EPHEMERAL_SUBS = new Set(['xem', 'thongke', 'quay']);
const ADMIN_SUBS = new Set(['quay']);

const author = (user) => ({
  name: user.globalName || user.username,
  iconURL: user.displayAvatarURL({ size: 64 }),
});

/** Cắt một đoạn văn bản để vừa field của embed */
const fit = (text, max = 1024) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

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
        return editNotice(interaction, 'error', 'Lệnh này chỉ dùng được trong server thôi nhé.');
      }
      if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
        return editNotice(interaction, 'error', 'Bạn cần quyền **Quản lý server** để dùng lệnh này.', {
          title: '🔒 Không đủ quyền',
        });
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
      return editNotice(
        interaction,
        'error',
        'Khi tự chọn số thì mỗi lần chỉ mua được 1 vé. Bỏ trống ô `so` để máy chọn nhiều vé nhé.'
      );
    }
    const parsed = parseNumbers(raw);
    if (parsed.error) {
      return editNotice(interaction, 'error', `${parsed.error}\nVí dụ hợp lệ: \`1, 5, 9, 13, 25, 44\``, {
        title: '❌ Dãy số không hợp lệ',
      });
    }
    numbers = parsed.numbers;
  }

  const wait = checkCooldown('veso-mua', userId, cfg.cooldownMs);
  if (wait > 0) {
    return editNotice(interaction, 'warning', `Chờ ${Math.ceil(wait / 1000)} giây nữa rồi mua tiếp nhé.`, {
      title: '⏳ Từ từ thôi!',
    });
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
  if (!result.ok) return editNotice(interaction, 'error', result.error);

  const { round, tickets, total, balance } = result;
  const rows = tickets.map((t, i) => [i + 1, formatNumbers(t.numbers)]);

  return editCard(
    interaction,
    card('success', {
      author: author(interaction.user),
      title: `🎟️ Đã mua ${tickets.length} vé xổ số kỳ #${round.roundNo}`,
      description: fit(table(['#', 'Dãy số'], rows, ['right', 'left'])),
      fields: [
        { name: 'Chi phí', value: formatCoin(total), inline: true },
        { name: 'Số dư', value: formatCoin(balance), inline: true },
        { name: 'Giờ xổ', value: `<t:${unix(round.drawAt)}:F>\n(<t:${unix(round.drawAt)}:R>)`, inline: true },
      ],
      footer: `Tối đa ${cfg.maxTicketsPerRound} vé mỗi kỳ • Xem lại vé bằng /veso xem`,
    })
  );
}

// ---------- /veso xem ----------
async function view(interaction) {
  const userId = interaction.user.id;
  await syncLottery(interaction.client);

  const round = await getOpenRound();
  const tickets = await LotteryTicket.find({ roundNo: round.roundNo, userId }).sort({ createdAt: 1 }).lean();

  const embed = card('info', {
    author: author(interaction.user),
    title: '🎟️ Vé xổ số của bạn',
    fields: [
      {
        name: `Kỳ #${round.roundNo} (đang mở) — ${tickets.length}/${cfg.maxTicketsPerRound} vé`,
        value: tickets.length
          ? fit(table(['#', 'Dãy số'], tickets.map((t, i) => [i + 1, formatNumbers(t.numbers)]), ['right', 'left']))
          : 'Bạn chưa mua vé nào ở kỳ này. Dùng `/veso mua` để thử vận may nhé!',
      },
      {
        name: 'Giờ xổ',
        value: `<t:${unix(round.drawAt)}:F> (<t:${unix(round.drawAt)}:R>)`,
      },
    ],
  });

  const prev = await LotteryRound.findOne({ status: 'drawn', settledAt: { $ne: null } })
    .sort({ roundNo: -1 })
    .lean();
  if (prev) {
    const prevTickets = await LotteryTicket.find({ roundNo: prev.roundNo, userId }).sort({ createdAt: 1 }).lean();
    embed.addFields({
      name: `Kỳ trước #${prev.roundNo} — kết quả: ${formatNumbers(prev.numbers)}`,
      value: prevTickets.length
        ? fit(
            table(
              ['Dãy số', 'Số trùng', 'Kết quả'],
              prevTickets.slice(0, 15).map((t) => ticketResultRow(t, prev.numbers)),
              ['left', 'left', 'left']
            ) + (prevTickets.length > 15 ? `\n...và ${prevTickets.length - 15} vé nữa` : '')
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
    if (ky) return editNotice(interaction, 'error', `Không tìm thấy kỳ #${ky}, hoặc kỳ này chưa xổ.`);
    const open = await getOpenRound();
    return editNotice(
      interaction,
      'info',
      `Chưa có kỳ nào được xổ. Kỳ **#${open.roundNo}** sẽ xổ lúc <t:${unix(open.drawAt)}:F> (<t:${unix(open.drawAt)}:R>).`,
      { title: '🎰 Chưa có kết quả' }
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
    return editNotice(
      interaction,
      'info',
      `Chưa có kỳ nào được xổ. Kỳ **#${open.roundNo}** sẽ xổ lúc <t:${unix(open.drawAt)}:F> (<t:${unix(open.drawAt)}:R>).`,
      { title: '📜 Lịch sử còn trống' }
    );
  }

  const rows = rounds.map((r) => [
    `#${r.roundNo}`,
    formatNumbers(r.numbers),
    formatNumber(r.ticketCount),
    formatNumber(r.winnerCount),
    formatNumber(r.totalPaid || 0),
  ]);

  return editCard(
    interaction,
    card('info', {
      title: '📜 Lịch sử xổ số',
      description: fit(table(['Kỳ', 'Kết quả', 'Vé', 'Trúng', 'Đã trả (WCC)'], rows, ['right', 'left', 'right', 'right', 'right'])),
      footer: 'Xem chi tiết từng kỳ bằng /veso kq ky:<số kỳ>',
    })
  );
}

// ---------- /veso giai ----------
async function prizes(interaction) {
  const round = await getOpenRound();

  const rows = PRIZES.map((p) => {
    const amount = p === JACKPOT ? round.jackpot : p.reward;
    return [p.name, `trùng ${p.matches}`, formatNumber(amount), `1/${formatNumber(Math.ceil(oddsFor(p.matches)))}`];
  });

  return editCard(
    interaction,
    card('info', {
      title: '🎰 Xổ số An Giang',
      description:
        `Mỗi vé gồm **${cfg.pick} số** từ **1 đến ${cfg.maxNumber}**. Xổ số dùng chung cho mọi server.\n` +
        `⏰ Xổ lúc **${scheduleLabel()}** (giờ Việt Nam)\n` +
        `🎟️ Giá vé ${formatCoin(cfg.ticketPrice)} • tối đa ${cfg.maxTicketsPerRound} vé mỗi người mỗi kỳ`,
      fields: [
        { name: 'Cơ cấu giải thưởng', value: table(['Giải', 'Điều kiện', 'Thưởng (WCC)', 'Cơ hội'], rows, ['left', 'left', 'right', 'right']) },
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
            '• Sau mỗi lần xổ, Wiki Chan nhắn riêng cho những người đã mua vé kỳ đó dãy số trúng thưởng.',
            '• Trúng giải được cộng thẳng vào ví và Wiki Chan nhắn riêng cho bạn.',
            cfg.jackpotSplit ? '• Nếu có nhiều vé cùng trúng Jackpot thì chia đều giải đó.' : '• Mỗi vé trúng Jackpot nhận trọn giải.',
          ].join('\n'),
        },
        {
          name: 'Kỳ tiếp theo',
          value: `Kỳ **#${round.roundNo}** xổ lúc <t:${unix(round.drawAt)}:F> (<t:${unix(round.drawAt)}:R>)`,
        },
      ],
    })
  );
}

// ---------- /veso thongke ----------
async function stats(interaction) {
  const [s, user] = await Promise.all([getUserStats(interaction.user.id), getOrCreateUser(interaction.user)]);
  const net = s.reward - s.spent;

  const rows = PRIZES.map((p) => {
    const row = s.byPrize.get(p.key);
    return [p.name, row ? formatNumber(row.count) : '0', row ? formatNumber(row.total) : '—'];
  });

  return editCard(
    interaction,
    card('info', {
      author: author(interaction.user),
      title: '📊 Thống kê xổ số của bạn',
      fields: [
        { name: 'Số vé đã mua', value: formatNumber(s.tickets), inline: true },
        { name: 'Tiền mua vé', value: formatCoin(s.spent), inline: true },
        { name: 'Tiền thưởng', value: formatCoin(s.reward), inline: true },
        { name: 'Số vé trúng', value: formatNumber(s.wins), inline: true },
        { name: 'Lãi/lỗ', value: `${net >= 0 ? '+' : '-'}${formatCoin(Math.abs(net))}`, inline: true },
        { name: 'Trúng lớn nhất', value: formatCoin(s.best), inline: true },
        { name: 'Theo từng giải (vé • tổng thưởng WCC)', value: table(['Giải', 'Vé', 'Thưởng'], rows, ['left', 'right', 'right']) },
        { name: 'Số dư hiện tại', value: formatCoin(user.balance) },
      ],
    })
  );
}

// ---------- /veso quay ----------
async function forceDraw(interaction) {
  const drawn = await drawOpenRound(interaction.client, { force: true });
  if (!drawn) return editNotice(interaction, 'error', 'Không có kỳ xổ số nào đang mở để quay.');

  const round = await LotteryRound.findById(drawn._id).lean();
  if (!round.settledAt) {
    return editNotice(
      interaction,
      'warning',
      `Kỳ **#${round.roundNo}** đã xổ nhưng chưa trả thưởng xong. Wiki Chan sẽ tự xử lý lại sau ít phút.`
    );
  }

  // Gửi thông báo cho những người đã mua vé rồi báo lại cho người vừa bấm lệnh
  const report = await notifyPlayers(interaction.client, round);
  const embed = await buildResultEmbed(round);
  embed.addFields({
    name: 'Đã gửi thông báo',
    value: `${report.sent}/${report.total} người mua vé${report.failed ? ` (${report.failed} người đang chặn tin nhắn riêng)` : ''}`,
  });
  return interaction.editReply({ embeds: [embed] });
}
