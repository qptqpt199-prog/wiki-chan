const { randomInt } = require('node:crypto');
const { setTimeout: sleep } = require('node:timers/promises');
const { EmbedBuilder } = require('discord.js');

const User = require('../models/User');
const LotteryRound = require('../models/LotteryRound');
const LotteryTicket = require('../models/LotteryTicket');
const { lottery: cfg, colors } = require('../config');
const { formatCoin, formatNumber } = require('./format');
const { table } = require('./ui');

const VN_OFFSET = 7 * 60 * 60 * 1000; // Việt Nam UTC+7, không có giờ mùa hè
const LOCK = 'lottery';

// ---------- Cấu hình đã chuẩn hóa ----------
// Giải xếp từ lớn xuống nhỏ (Jackpot đứng đầu)
const PRIZES = [...cfg.prizes].sort((a, b) => b.matches - a.matches);
const PRIZE_BY_KEY = new Map(PRIZES.map((p) => [p.key, p]));
const JACKPOT = PRIZE_BY_KEY.get('jackpot') || PRIZES[0];
const BASE_JACKPOT = JACKPOT ? JACKPOT.reward : 0;

const DRAW_HOURS = [
  ...new Set((cfg.drawHours || [16]).filter((h) => Number.isInteger(h) && h >= 0 && h <= 23)),
].sort((a, b) => a - b);
if (!DRAW_HOURS.length) DRAW_HOURS.push(16);
const DRAW_MINUTE = Number.isInteger(cfg.drawMinute) ? Math.min(59, Math.max(0, cfg.drawMinute)) : 0;

const pad2 = (n) => String(n).padStart(2, '0');
const unix = (d) => Math.floor(new Date(d).getTime() / 1000);

// ---------- Khóa trong bộ nhớ (tránh xổ và mua vé chồng chéo) ----------
const locks = new Map();
async function withLock(key, fn) {
  const prev = locks.get(key) || Promise.resolve();
  let release;
  const next = new Promise((r) => (release = r));
  const chain = prev.then(() => next);
  locks.set(key, chain);
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (locks.get(key) === chain) locks.delete(key);
  }
}

// ---------- Giờ xổ (theo giờ Việt Nam) ----------
/** Thời điểm xổ kế tiếp (ms), luôn lớn hơn fromMs. */
function nextDrawAt(fromMs) {
  // Đọc các trường UTC của mốc đã cộng 7 giờ => chính là giờ Việt Nam
  const vn = new Date(fromMs + VN_OFFSET);
  for (const h of DRAW_HOURS) {
    const at = Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate(), h, DRAW_MINUTE) - VN_OFFSET;
    if (at > fromMs) return at;
  }
  const tomorrow = new Date(vn.getTime() + 24 * 60 * 60 * 1000);
  return (
    Date.UTC(tomorrow.getUTCFullYear(), tomorrow.getUTCMonth(), tomorrow.getUTCDate(), DRAW_HOURS[0], DRAW_MINUTE) -
    VN_OFFSET
  );
}

/** "16:00 mỗi ngày" hoặc "00:00, 04:00, ... mỗi ngày" */
function scheduleLabel() {
  const times = DRAW_HOURS.map((h) => `${pad2(h)}:${pad2(DRAW_MINUTE)}`);
  return `${times.join(', ')} mỗi ngày`;
}

// ---------- Số liệu ----------
/** "01 05 09 13 25 44" */
const formatNumbers = (nums) => nums.map(pad2).join(' ');

function countMatches(a, b) {
  const set = new Set(b);
  return a.reduce((sum, n) => sum + (set.has(n) ? 1 : 0), 0);
}

/** Giải ứng với số lượng số trùng (không đủ thì không có giải) */
const prizeFor = (matches) => PRIZES.find((p) => p.matches === matches) || null;

/** Bốc ngẫu nhiên `pick` số khác nhau từ 1..maxNumber, sắp tăng dần */
function randomNumbers() {
  const pool = Array.from({ length: cfg.maxNumber }, (_, i) => i + 1);
  for (let i = 0; i < cfg.pick; i++) {
    const j = randomInt(i, pool.length);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, cfg.pick).sort((a, b) => a - b);
}

/** Kiểm tra một bộ số: đúng `pick` số nguyên khác nhau trong 1..maxNumber, trả về đã sắp tăng dần */
function normalizeNumbers(nums) {
  if (!Array.isArray(nums) || nums.length !== cfg.pick) {
    return { error: `Cần đúng ${cfg.pick} số.` };
  }
  if (nums.some((n) => !Number.isInteger(n) || n < 1 || n > cfg.maxNumber)) {
    return { error: `Mỗi số phải là số nguyên từ 1 đến ${cfg.maxNumber}.` };
  }
  if (new Set(nums).size !== nums.length) {
    return { error: 'Các số trên vé không được trùng nhau.' };
  }
  return { numbers: [...nums].sort((a, b) => a - b) };
}

/** Đọc chuỗi người chơi nhập: "1, 5, 9 13.25-44" -> [1,5,9,13,25,44] */
function parseNumbers(input) {
  const tokens = String(input || '')
    .trim()
    .split(/[\s,;.|\-/]+/)
    .filter(Boolean);

  if (tokens.length !== cfg.pick) {
    return { error: `Cần nhập đúng ${cfg.pick} số, bạn đang nhập ${tokens.length} số.` };
  }

  return normalizeNumbers(tokens.map((t) => (/^\d{1,3}$/.test(t) ? Number(t) : NaN)));
}

function combinations(n, k) {
  if (k < 0 || k > n) return 0;
  let result = 1;
  for (let i = 1; i <= k; i++) result = (result * (n - k + i)) / i;
  return Math.round(result);
}

/** Trung bình cần bao nhiêu vé để trúng giải có `matches` số trùng */
function oddsFor(matches) {
  const hit = combinations(cfg.pick, matches) * combinations(cfg.maxNumber - cfg.pick, cfg.pick - matches);
  return hit > 0 ? combinations(cfg.maxNumber, cfg.pick) / hit : Infinity;
}

// ---------- Kỳ xổ ----------
/** Lấy kỳ đang mở, chưa có thì tạo kỳ mới. */
async function ensureOpenRound() {
  const open = await LotteryRound.findOne({ status: 'open' }).sort({ roundNo: -1 });
  if (open) return open;

  const last = await LotteryRound.findOne().sort({ roundNo: -1 }).lean();
  const carry = last && cfg.jackpotRollover && last.settledAt && !last.jackpotWon;

  try {
    return await LotteryRound.create({
      roundNo: (last ? last.roundNo : 0) + 1,
      drawAt: new Date(nextDrawAt(Date.now())),
      jackpot: carry ? last.jackpot : BASE_JACKPOT,
    });
  } catch (err) {
    if (err.code === 11000) return LotteryRound.findOne({ status: 'open' }).sort({ roundNo: -1 });
    throw err;
  }
}

const getOpenRound = () => ensureOpenRound();

// ---------- Mua vé ----------
/**
 * Mua vé cho kỳ đang mở.
 * @param numbers  bộ số tự chọn (1 vé); null thì máy chọn ngẫu nhiên `quantity` vé
 * @returns {{ ok: true, round, tickets, total, balance } | { ok: false, error }}
 */
function buyTickets({ userId, username, numbers = null, quantity = 1 }) {
  let picks = null; // bộ số tự chọn đã chuẩn hóa
  if (numbers) {
    const parsed = normalizeNumbers(numbers);
    if (parsed.error) return Promise.resolve({ ok: false, error: parsed.error });
    picks = parsed.numbers;
  }

  let qty = 1;
  if (!picks) {
    qty = Math.floor(Number(quantity));
    if (!Number.isInteger(qty) || qty < 1 || qty > cfg.maxPerBuy) {
      return Promise.resolve({ ok: false, error: `Mỗi lần chỉ mua được từ 1 đến ${cfg.maxPerBuy} vé.` });
    }
  }

  return withLock(LOCK, async () => {
    const round = await ensureOpenRound();
    const total = qty * cfg.ticketPrice;

    const owned = await LotteryTicket.countDocuments({ roundNo: round.roundNo, userId });
    if (owned + qty > cfg.maxTicketsPerRound) {
      const left = Math.max(0, cfg.maxTicketsPerRound - owned);
      return {
        ok: false,
        error: `Mỗi người chỉ được mua tối đa ${cfg.maxTicketsPerRound} vé mỗi kỳ. Bạn đã có ${owned} vé ở kỳ #${round.roundNo}, chỉ còn mua được ${left} vé nữa.`,
      };
    }

    // Trừ tiền nguyên tử, chỉ thành công khi đủ số dư
    const paid = await User.findOneAndUpdate(
      { userId, balance: { $gte: total } },
      { $inc: { balance: -total } },
      { new: true }
    );
    if (!paid) {
      const u = await User.findOne({ userId }).select('balance').lean();
      return {
        ok: false,
        error: `Không đủ coin để mua ${qty} vé (cần ${formatCoin(total)}, ví đang có ${formatCoin(u ? u.balance : 0)}). Dùng \`/daily\` để nhận thêm coin nhé!`,
      };
    }

    let tickets = [];
    try {
      const list = picks ? [picks] : Array.from({ length: qty }, () => randomNumbers());
      tickets = await LotteryTicket.insertMany(
        list.map((nums) => ({
          roundNo: round.roundNo,
          userId,
          username,
          numbers: nums,
          price: cfg.ticketPrice,
        }))
      );

      const counted = await LotteryRound.updateOne(
        { _id: round._id, status: 'open' },
        { $inc: { ticketCount: qty, revenue: total } }
      );
      if (counted.modifiedCount === 0) throw new Error('Kỳ xổ số vừa đóng, không thể mua vé.');
    } catch (err) {
      // Hoàn tiền + xóa vé đã lỡ tạo để không mất tiền oan
      if (tickets.length) {
        await LotteryTicket.deleteMany({ _id: { $in: tickets.map((t) => t._id) } }).catch(() => {});
      }
      await User.updateOne({ userId }, { $inc: { balance: total } });
      throw err;
    }

    return { ok: true, round, tickets, total, balance: paid.balance };
  });
}

// ---------- Trả thưởng ----------
/** Gửi tin nhắn riêng, trả về false nếu người dùng chặn DM hoặc không còn trong server */
async function sendDM(client, userId, embed) {
  try {
    const user = await client.users.fetch(userId);
    await user.send({ embeds: [embed] });
    return true;
  } catch {
    return false;
  }
}

/** Trả thưởng cho mọi vé của kỳ. An toàn khi chạy lại nhiều lần. */
async function settleRound(client, round) {
  if (round.settledAt) return round;

  const numbers = round.numbers;
  const jackpotKey = JACKPOT ? JACKPOT.key : null;
  const pending = await LotteryTicket.find({ roundNo: round.roundNo, status: 'pending' }).lean();

  // Nhiều vé cùng trúng Jackpot thì chia đều
  const jackpotTickets = JACKPOT
    ? pending.filter((t) => countMatches(t.numbers, numbers) === JACKPOT.matches).length
    : 0;

  const claimedWinners = [];
  for (const t of pending) {
    const matches = countMatches(t.numbers, numbers);
    const prize = prizeFor(matches);
    let reward = prize ? prize.reward : 0;
    if (prize && prize.key === jackpotKey && jackpotTickets > 1 && cfg.jackpotSplit) {
      reward = Math.floor(round.jackpot / jackpotTickets);
    }

    // Đánh dấu vé trước, chỉ trả tiền khi đánh dấu thành công => không trả trùng
    const claimed = await LotteryTicket.findOneAndUpdate(
      { _id: t._id, status: 'pending' },
      { $set: { status: prize ? 'won' : 'lost', matches, prizeKey: prize ? prize.key : null, reward } },
      { new: true }
    );
    if (!claimed) continue;

    if (reward > 0) {
      await User.updateOne({ userId: t.userId }, { $inc: { balance: reward, totalEarned: reward } }, { upsert: true });
      claimedWinners.push(claimed);
    }
  }

  // Tổng hợp lại từ DB để số liệu đúng cả khi bot từng tắt giữa chừng
  const won = await LotteryTicket.find({ roundNo: round.roundNo, status: 'won' }).select('prizeKey reward').lean();
  const prizeSummary = PRIZES.map((p) => {
    const list = won.filter((t) => t.prizeKey === p.key);
    return { prizeKey: p.key, count: list.length, amount: list.reduce((s, t) => s + t.reward, 0) };
  }).filter((s) => s.count > 0);

  const settled = await LotteryRound.findOneAndUpdate(
    { _id: round._id, settledAt: null },
    {
      $set: {
        settledAt: new Date(),
        totalPaid: won.reduce((s, t) => s + t.reward, 0),
        winnerCount: won.length,
        jackpotWon: prizeSummary.some((s) => s.prizeKey === jackpotKey),
        prizeSummary,
      },
    },
    { new: true }
  );

  const finalRound = settled || (await LotteryRound.findById(round._id));
  await notifyWinners(client, finalRound, claimedWinners);
  return finalRound;
}

/** Nhắn riêng cho từng người trúng giải */
async function notifyWinners(client, round, tickets) {
  if (!client || !tickets.length) return;

  const byUser = new Map();
  for (const t of tickets) {
    const g = byUser.get(t.userId) || { total: 0, tickets: [] };
    g.total += t.reward;
    g.tickets.push(t);
    byUser.set(t.userId, g);
  }

  for (const [userId, g] of byUser) {
    const best = g.tickets.reduce((a, b) => (b.reward > a.reward ? b : a));
    const hitJackpot = !!JACKPOT && best.prizeKey === JACKPOT.key;

    const shown = g.tickets.slice(0, 10);
    const rows = shown.map((t) => {
      const p = PRIZE_BY_KEY.get(t.prizeKey);
      return [formatNumbers(t.numbers), p ? p.name : 'Trúng giải', `+${formatNumber(t.reward)}`];
    });
    let board = table(['Dãy số', 'Giải', 'Thưởng (WCC)'], rows, ['left', 'left', 'right']);
    if (g.tickets.length > shown.length) board += `\n...và ${g.tickets.length - shown.length} vé trúng khác`;

    const u = await User.findOne({ userId }).select('balance').lean();
    const embed = new EmbedBuilder()
      .setColor(colors.success)
      .setTitle(hitJackpot ? '💎 JACKPOT! Bạn trúng giải lớn nhất rồi!' : '🎉 Bạn đã trúng xổ số Wiki Chan!')
      .setDescription(
        `Kỳ **#${round.roundNo}** vừa xổ ra: \`${formatNumbers(round.numbers)}\`\n` +
          `Bạn trúng **${g.tickets.length} vé**, tổng thưởng ${formatCoin(g.total)}.`
      )
      .addFields(
        { name: 'Vé trúng thưởng', value: board.slice(0, 1024) },
        { name: 'Số dư hiện tại', value: formatCoin(u ? u.balance : g.total) }
      );
    await sendDM(client, userId, embed);
  }
}

// ---------- Hiển thị ----------
const getWinners = (roundNo, limit = 40) =>
  LotteryTicket.find({ roundNo, status: 'won' }).sort({ reward: -1, _id: 1 }).limit(limit).lean();

/** Một dòng kết quả của vé để xếp vào bảng: [dãy số, các số trùng, kết quả] */
function ticketResultRow(ticket, drawn) {
  const set = new Set(drawn);
  const hit = ticket.numbers.filter((n) => set.has(n));
  const prize = PRIZE_BY_KEY.get(ticket.prizeKey);
  const result = prize
    ? `${prize.name} +${formatNumber(ticket.reward)}`
    : ticket.status === 'pending'
      ? 'chờ xổ'
      : 'không trúng';
  return [formatNumbers(ticket.numbers), hit.length ? formatNumbers(hit) : '—', result];
}

/** Embed kết quả của 1 kỳ đã xổ (dùng khi người chơi bấm /veso kq) */
async function buildResultEmbed(round, winners = null) {
  const list = winners || (await getWinners(round.roundNo));
  const next = await LotteryRound.findOne({ status: 'open' }).sort({ roundNo: -1 }).lean();

  const rows = PRIZES.map((p) => {
    const sum = (round.prizeSummary || []).find((s) => s.prizeKey === p.key);
    const count = sum ? sum.count : 0;
    // Không có ai trúng thì hiện giá trị giải của kỳ đó (Jackpot có thể được cộng dồn)
    const amount = count ? sum.amount : p === JACKPOT ? round.jackpot : p.reward;
    return [p.name, String(p.matches), formatNumber(amount), formatNumber(count)];
  });

  const winnersByPrize = PRIZES.map((p) => {
    const who = list.filter((w) => w.prizeKey === p.key);
    if (!who.length) return null;
    const names = who
      .slice(0, 5)
      .map((w) => `<@${w.userId}>`)
      .join(', ');
    const more = who.length > 5 ? ` và ${who.length - 5} vé khác` : '';
    return `${p.emoji} **${p.name}**: ${names}${more}`;
  }).filter(Boolean);

  const embed = new EmbedBuilder()
    .setColor(round.winnerCount ? colors.success : colors.primary)
    .setTitle(`🎰 Kết quả xổ số kỳ #${round.roundNo}`)
    .setDescription(`## ${formatNumbers(round.numbers)}\nXổ lúc <t:${unix(round.drawnAt)}:F> (<t:${unix(round.drawnAt)}:R>)`)
    .addFields(
      { name: 'Vé tham gia', value: formatNumber(round.ticketCount), inline: true },
      { name: 'Vé trúng giải', value: formatNumber(round.winnerCount), inline: true },
      { name: 'Tổng giải thưởng', value: formatCoin(round.totalPaid), inline: true },
      {
        name: 'Cơ cấu giải thưởng kỳ này',
        value: table(['Giải', 'Trùng', 'Thưởng (WCC)', 'Vé trúng'], rows, ['left', 'right', 'right', 'right']),
      },
      {
        name: 'Người trúng giải',
        value: winnersByPrize.length ? winnersByPrize.join('\n').slice(0, 1024) : 'Kỳ này chưa có vé nào trúng giải.',
      }
    );

  if (next) {
    embed.addFields({
      name: 'Kỳ tiếp theo',
      value: `Kỳ **#${next.roundNo}** xổ lúc <t:${unix(next.drawAt)}:F> (<t:${unix(next.drawAt)}:R>)`,
    });
  }
  return embed;
}

// ---------- Thông báo kết quả ----------
/** Tin nhắn gửi cho người đã mua vé sau mỗi lần xổ: xổ lần thứ mấy + dãy số trúng thưởng */
function buildNotifyEmbed(round) {
  return new EmbedBuilder()
    .setColor(colors.primary)
    .setTitle(`🎰 Xổ số Wiki Chan — xổ lần thứ ${round.roundNo}`)
    .setDescription(`Dãy số trúng thưởng:\n## ${formatNumbers(round.numbers)}`);
}

const inflight = new Map();

/**
 * Gửi thông báo kết quả qua tin nhắn riêng cho người đã mua vé của kỳ đó
 * (theo `notifyAudience` trong config). Người trúng giải đã được nhắn riêng lúc trả thưởng nên không gửi trùng.
 * @returns {{ total: number, sent: number, failed: number }}
 */
function notifyPlayers(client, round) {
  if (!client || !round || round.announcedAt) return Promise.resolve({ total: 0, sent: 0, failed: 0 });

  const key = String(round._id);
  if (inflight.has(key)) return inflight.get(key); // đang gửi dở thì chờ chung kết quả

  const job = sendNotifications(client, round).finally(() => inflight.delete(key));
  inflight.set(key, job);
  return job;
}

async function sendNotifications(client, round) {
  // Kiểm tra lại trong DB vì nơi gọi có thể đang cầm bản ghi cũ
  const fresh = await LotteryRound.findById(round._id).select('announcedAt').lean();
  if (!fresh || fresh.announcedAt) return { total: 0, sent: 0, failed: 0 };

  const winners = new Set(await LotteryTicket.distinct('userId', { roundNo: round.roundNo, status: 'won' }));
  const audience =
    cfg.notifyAudience === 'buyers'
      ? await LotteryTicket.distinct('userId', { roundNo: round.roundNo })
      : await User.distinct('userId');

  const embed = buildNotifyEmbed(round);
  const userIds = [...new Set(audience)].filter((id) => id && !winners.has(id));

  let sent = 0;
  for (const userId of userIds) {
    if (await sendDM(client, userId, embed)) sent++;
    if (cfg.notifyDelayMs > 0) await sleep(cfg.notifyDelayMs); // tránh bị Discord giới hạn tốc độ
  }

  await LotteryRound.updateOne({ _id: round._id }, { $set: { announcedAt: new Date() } });
  console.log(`[Xổ số] Kỳ #${round.roundNo}: đã thông báo cho ${sent}/${userIds.length} người chơi`);
  return { total: userIds.length, sent, failed: userIds.length - sent };
}

// ---------- Xổ số ----------
/**
 * Xổ kỳ đang mở khi đến giờ (hoặc ngay lập tức nếu force = true), trả thưởng và mở kỳ mới.
 * Gửi thông báo cho người chơi là việc của nơi gọi (xem notifyPlayers).
 * @returns kỳ vừa xổ, hoặc null nếu chưa đến giờ / không có kỳ nào.
 *          Nếu trả thưởng gặp lỗi thì kỳ trả về chưa có settledAt, lần quét sau sẽ làm nốt.
 */
function drawOpenRound(client, { force = false } = {}) {
  return withLock(LOCK, async () => {
    const now = new Date();
    const open = await LotteryRound.findOne({ status: 'open' }).sort({ roundNo: 1 });
    if (!open) return null;
    if (!force && open.drawAt > now) return null;

    // Chốt kỳ trước, không cho mua thêm vé
    const claimed = await LotteryRound.findOneAndUpdate(
      { _id: open._id, status: 'open' },
      { $set: { status: 'drawn', numbers: randomNumbers(), drawnAt: now } },
      { new: true }
    );
    if (!claimed) return null;

    let settled = null;
    try {
      settled = await settleRound(client, claimed);
    } catch (err) {
      console.error(`[Xổ số] Lỗi khi trả thưởng kỳ #${claimed.roundNo}:`, err.message);
    }

    // Mở kỳ mới ngay để mọi người tiếp tục mua được
    await ensureOpenRound();

    return settled || claimed;
  });
}

/** Kỳ đã quá giờ xổ thì xổ ngay (gọi trước khi bán vé để không mua nhầm kỳ quá hạn). */
async function syncLottery(client) {
  const due = await LotteryRound.exists({ status: 'open', drawAt: { $lte: new Date() } });
  if (!due) return null;

  const drawn = await drawOpenRound(client);
  // Gửi thông báo ở nền để không bắt người chơi phải chờ
  if (drawn && drawn.settledAt) {
    notifyPlayers(client, drawn).catch((err) => console.error('[Xổ số] Lỗi khi gửi thông báo:', err.message));
  }
  return drawn;
}

/** Làm nốt các kỳ xổ dở tay (bot tắt giữa chừng) */
function finishPendingRounds(client) {
  return withLock(LOCK, async () => {
    const since = new Date(Date.now() - cfg.announceWithinMs);
    // Chưa trả thưởng thì luôn phải trả (dù bot tắt bao lâu).
    // Còn thông báo kết quả thì chỉ gửi lại trong 1 giờ đầu để tránh spam.
    const pending = await LotteryRound.find({
      status: 'drawn',
      $or: [{ settledAt: null }, { announcedAt: null, drawnAt: { $gte: since } }],
    }).sort({ roundNo: 1 });

    for (const round of pending) {
      const settled = round.settledAt ? round : await settleRound(client, round);
      await notifyPlayers(client, settled);
    }
  });
}

let sweeping = false;
function startLotterySweeper(client) {
  const run = async () => {
    if (sweeping) return;
    sweeping = true;
    try {
      await finishPendingRounds(client);
    } catch (err) {
      console.error('[Xổ số] Lỗi khi xử lý kỳ dở tay:', err.message);
    }
    try {
      const drawn = await drawOpenRound(client);
      if (drawn && drawn.settledAt) await notifyPlayers(client, drawn);
      await ensureOpenRound();
    } catch (err) {
      console.error('[Xổ số] Lỗi khi quét:', err.message);
    } finally {
      sweeping = false;
    }
  };
  run(); // chạy ngay khi bật bot để bù kỳ đã quá giờ lúc bot tắt
  setInterval(run, cfg.sweepIntervalMs);
}

// ---------- Truy vấn phụ trợ ----------
/** Thống kê cá nhân: số vé, tiền mua, tiền thưởng, số lần trúng theo giải */
async function getUserStats(userId) {
  const [overall] = await LotteryTicket.aggregate([
    { $match: { userId } },
    {
      $group: {
        _id: null,
        tickets: { $sum: 1 },
        spent: { $sum: '$price' },
        reward: { $sum: '$reward' },
        wins: { $sum: { $cond: [{ $eq: ['$status', 'won'] }, 1, 0] } },
        best: { $max: '$reward' },
      },
    },
  ]);

  const byPrize = await LotteryTicket.aggregate([
    { $match: { userId, status: 'won' } },
    { $group: { _id: '$prizeKey', count: { $sum: 1 }, total: { $sum: '$reward' } } },
  ]);

  return {
    tickets: overall ? overall.tickets : 0,
    spent: overall ? overall.spent : 0,
    reward: overall ? overall.reward : 0,
    wins: overall ? overall.wins : 0,
    best: overall ? overall.best : 0,
    byPrize: new Map(byPrize.map((r) => [r._id, r])),
  };
}

const getHistory = (limit = cfg.historySize) =>
  LotteryRound.find({ status: 'drawn' }).sort({ roundNo: -1 }).limit(limit).lean();

module.exports = {
  PRIZES,
  PRIZE_BY_KEY,
  JACKPOT,
  BASE_JACKPOT,
  DRAW_HOURS,
  DRAW_MINUTE,
  unix,
  pad2,
  nextDrawAt,
  scheduleLabel,
  formatNumbers,
  countMatches,
  prizeFor,
  randomNumbers,
  normalizeNumbers,
  parseNumbers,
  oddsFor,
  ensureOpenRound,
  getOpenRound,
  buyTickets,
  settleRound,
  drawOpenRound,
  syncLottery,
  finishPendingRounds,
  startLotterySweeper,
  getWinners,
  getHistory,
  getUserStats,
  buildResultEmbed,
  buildNotifyEmbed,
  notifyPlayers,
  ticketResultRow,
};
