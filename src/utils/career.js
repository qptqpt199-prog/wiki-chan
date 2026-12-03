// Tiện ích cho hệ thống việc làm của KJT: hồ sơ, bằng cấp, học, thi, ứng tuyển, ca làm, hợp đồng.
// Phần dữ liệu (công ty, việc, bằng, câu hỏi) nằm trong src/data/jobs.js và src/data/education.js.

const { randomInt } = require('node:crypto');

const User = require('../models/User');
const JobProfile = require('../models/JobProfile');
const JobContract = require('../models/JobContract');
const { jobs: cfg } = require('../config');
const { DEGREES, DEGREE_BY_KEY, QUESTIONS, rankOf, prevDegree } = require('../data/education');
const { JOBS, JOB_BY_KEY, COMPANIES, COMPANY_BY_KEY, jobLabel, typeLabel, termLabel } = require('../data/jobs');
const { formatCoin, formatNumber } = require('./format');
const { card, table, truncate, EMPTY } = require('./ui');

const DAY = 24 * 60 * 60 * 1000;
const unix = (d) => Math.floor(new Date(d).getTime() / 1000);

// ---------- Hồ sơ ----------
async function getProfile(discordUser) {
  const username = discordUser.globalName || discordUser.username || 'Người chơi ẩn danh';
  return JobProfile.findOneAndUpdate(
    { userId: discordUser.id },
    { $set: { username } },
    { upsert: true, new: true }
  );
}

const degreeKeys = (profile) => (profile?.degrees || []).map((d) => d.key);
const hasDegree = (profile, key) => degreeKeys(profile).includes(key);

/** Bằng cao nhất đã có (null nếu chưa có bằng nào) */
function highestDegree(profile) {
  let best = null;
  for (const key of degreeKeys(profile)) {
    const d = DEGREE_BY_KEY.get(key);
    if (d && (!best || d.rank > best.rank)) best = d;
  }
  return best;
}

/** Bằng tiếp theo nên học: bằng đầu tiên chưa có (null nếu đã có đủ) */
function nextDegree(profile) {
  return DEGREES.find((d) => !hasDegree(profile, d.key)) || null;
}

const studyDone = (profile, key) => Number(profile?.study?.[key] || 0);
const examFails = (profile, key) => Number(profile?.examFails?.[key] || 0);

/**
 * Kiểm tra có được học bằng này không.
 * @returns {{ ok: boolean, title?: string, reason?: string }}
 */
function checkStudy(profile, key) {
  const degree = DEGREE_BY_KEY.get(key);
  if (!degree) return { ok: false, title: 'Không có bằng này', reason: 'Bằng cấp bạn chọn không tồn tại.' };
  if (hasDegree(profile, key)) {
    return { ok: false, title: '🎓 Đã có bằng này', reason: `Bạn đã có bằng **${degree.name}** rồi.` };
  }

  const prev = prevDegree(key);
  if (prev && !hasDegree(profile, prev.key)) {
    return {
      ok: false,
      title: '🔒 Chưa đủ điều kiện học',
      reason: `Muốn học **${degree.name}** thì phải có bằng **${prev.name}** trước đã.\nHãy học bằng \`/hoc\` và thi bằng \`/thi\`.`,
    };
  }

  if (studyDone(profile, key) >= degree.sessions) {
    return {
      ok: false,
      title: '📝 Đủ điều kiện thi rồi',
      reason: `Bạn đã học đủ ${degree.sessions} buổi của bằng **${degree.name}**. Dùng \`/thi\` để thi lấy bằng nhé!`,
    };
  }

  return { ok: true };
}

/**
 * Kiểm tra có được thi bằng này không.
 * @returns {{ ok: boolean, title?: string, reason?: string }}
 */
function checkExam(profile, key) {
  const degree = DEGREE_BY_KEY.get(key);
  if (!degree) return { ok: false, title: 'Không có bằng này', reason: 'Bằng cấp bạn chọn không tồn tại.' };
  if (hasDegree(profile, key)) {
    return { ok: false, title: '🎓 Đã có bằng này', reason: `Bạn đã có bằng **${degree.name}** rồi.` };
  }

  const prev = prevDegree(key);
  if (prev && !hasDegree(profile, prev.key)) {
    return {
      ok: false,
      title: '🔒 Chưa đủ điều kiện thi',
      reason: `Muốn thi bằng **${degree.name}** thì phải có bằng **${prev.name}** trước đã.`,
    };
  }

  const done = studyDone(profile, key);
  if (done < degree.sessions) {
    return {
      ok: false,
      title: '📖 Chưa học đủ buổi',
      reason: `Bạn mới học ${done}/${degree.sessions} buổi của bằng **${degree.name}**. Hãy học thêm bằng \`/hoc\` nhé.`,
    };
  }

  return { ok: true };
}

// ---------- Lương & điều kiện ----------
/** Lương mỗi ca: lương gốc + phụ cấp cho mỗi bậc bằng cao hơn yêu cầu */
function salaryOf(job, profile) {
  const extra = Math.max(0, (highestDegree(profile)?.rank || 0) - rankOf(job.degree));
  return Math.round(job.salary * (1 + (cfg.degreeBonusPct / 100) * extra));
}

/** Lương ca tự do (chưa ký hợp đồng) */
const freelanceSalary = (job, profile) => Math.max(1, Math.round(salaryOf(job, profile) * cfg.freelanceRate));

/** Những điều còn thiếu để ứng tuyển (mảng rỗng = đủ điều kiện) */
function checkApply(profile, job) {
  const problems = [];

  // Việc không yêu cầu bằng (degree = null) thì bỏ qua kiểm tra bằng cấp
  if (job.degree && !hasDegree(profile, job.degree)) {
    const degree = DEGREE_BY_KEY.get(job.degree);
    problems.push(`Chưa có bằng **${degree?.name || job.degree}** — học bằng \`/hoc\` rồi thi bằng \`/thi\`.`);
  }
  if ((profile?.shifts || 0) < job.exp) {
    problems.push(
      `Kinh nghiệm ${formatNumber(profile?.shifts || 0)}/${formatNumber(job.exp)} ca — làm thêm ca tự do bằng \`/lamviec\`.`
    );
  }

  return problems;
}

const qualifiedJobs = (profile) => JOBS.filter((job) => checkApply(profile, job).length === 0);

/** Số ca tối thiểu để được thưởng khi hết hạn hợp đồng */
const minShiftsOf = (job) => (job.type === 'short' ? cfg.shortMinShifts : cfg.shiftMinShifts);

// ---------- Chống spam bằng mốc thời gian trong DB ----------
/**
 * Giành lượt thao tác (học, thi, làm ca...) một cách nguyên tử.
 * @param {string} field tên trường Date trong JobProfile
 * @returns {Promise<object|null>} hồ sơ mới nếu giành được, null nếu còn trong thời gian chờ
 */
async function claimSlot(userId, field, durationMs) {
  const now = new Date();
  const until = new Date(now.getTime() - durationMs);
  return JobProfile.findOneAndUpdate(
    { userId, $or: [{ [field]: null }, { [field]: { $lte: until } }] },
    { $set: { [field]: now } },
    { new: true }
  );
}

/** Trả lại lượt vừa giành (khi bước sau thất bại) */
const releaseSlot = (userId, field, previous) =>
  JobProfile.updateOne({ userId }, { $set: { [field]: previous || null } });

/** Số ms còn phải chờ (0 nếu đã sẵn sàng) */
const waitOf = (profile, field, durationMs) => {
  const last = profile?.[field] ? new Date(profile[field]).getTime() : 0;
  return Math.max(0, last + durationMs - Date.now());
};

// ---------- Ca làm ----------
const SHIFT_EVENTS = [
  { label: 'Ca làm suôn sẻ', range: null, weight: 30 },
  { label: 'Làm tốt, được thưởng nóng', range: [10, 25], weight: 12, good: true },
  { label: 'Tăng ca', range: [15, 30], weight: 8, good: true },
  { label: 'Khách khen ngợi', range: [5, 10], weight: 8, good: true },
  { label: 'Làm hỏng hàng, bị phạt', range: [-20, -10], weight: 10, bad: true },
  { label: 'Đi trễ, bị trừ lương', range: [-15, -5], weight: 10, bad: true },
  { label: 'Máy móc trục trặc', range: [-25, -10], weight: 6, bad: true },
  { label: 'Mệt mỏi, năng suất giảm', range: [-10, -5], weight: 6, bad: true },
];

function pickWeighted(items) {
  const total = items.reduce((sum, item) => sum + item.weight, 0);
  let roll = randomInt(0, total);
  for (const item of items) {
    roll -= item.weight;
    if (roll < 0) return item;
  }
  return items[0];
}

/** Tung biến cố trong ca: mỗi biến cố làm lương thay đổi theo phần trăm */
function rollShiftEvents() {
  const count = randomInt(0, cfg.maxEventsPerShift + 1);
  const events = [];
  for (let i = 0; i < count; i++) {
    const picked = pickWeighted(SHIFT_EVENTS);
    if (!picked.range) continue;
    const pct = randomInt(picked.range[0], picked.range[1] + 1);
    events.push({ label: picked.label, pct, good: !!picked.good, bad: !!picked.bad });
  }
  return events;
}

/**
 * Làm một ca.
 * @param {object} profile hồ sơ đã giành lượt (claimSlot) của người chơi
 * @param {object|null} contract hợp đồng đang hiệu lực, nếu có
 */
async function workShift(userId, profile, job, contract) {
  const onContract = !!contract && contract.jobKey === job.key;
  const base = onContract ? contract.salary : freelanceSalary(job, profile);
  const events = rollShiftEvents();
  const pct = events.reduce((sum, e) => sum + e.pct, 0);

  let pay = Math.round(base * (1 + pct / 100));
  let balance;
  let waived = false; // không đủ tiền nộp phạt nên được bỏ qua

  if (pay >= 0) {
    balance = await User.findOneAndUpdate({ userId }, { $inc: { balance: pay, totalEarned: pay } }, { new: true });
  } else {
    balance = await User.findOneAndUpdate(
      { userId, balance: { $gte: -pay } },
      { $inc: { balance: pay } },
      { new: true }
    );
    if (!balance) {
      pay = 0;
      waived = true;
      balance = await User.findOne({ userId });
    }
  }

  await JobProfile.updateOne({ userId }, { $inc: { shifts: cfg.expPerShift, earned: pay } });

  let progress = null;
  if (onContract) {
    progress = await JobContract.findOneAndUpdate(
      { _id: contract._id, status: 'active' },
      { $inc: { shifts: 1, earned: pay }, $set: { lastShiftAt: new Date() } },
      { new: true }
    );
  }

  return { job, onContract, base, events, pay, waived, balance, contract: progress };
}

// ---------- Ứng tuyển ----------
/**
 * Nộp hồ sơ ứng tuyển và ký hợp đồng.
 * @returns {{ ok: boolean, contract?, salary?, need?, problems?, wait?, title?, reason? }}
 */
async function applyJob(discordUser, job) {
  const userId = discordUser.id;
  const profile = await getProfile(discordUser);

  const active = await JobContract.findOne({ userId, status: 'active' });
  if (active) {
    return {
      ok: false,
      title: '📄 Bạn đang có hợp đồng',
      reason: `Bạn đang làm **${jobLabel(JOB_BY_KEY.get(active.jobKey) || { company: active.companyKey, title: active.jobKey })}**. Bỏ việc bằng \`/nghiviec\` trước khi ứng tuyển việc khác.`,
    };
  }

  const problems = checkApply(profile, job);
  if (problems.length) return { ok: false, problems };

  const waitQuit = waitOf(profile, 'lastQuitAt', cfg.quitCooldownMs);
  if (waitQuit > 0) {
    return {
      ok: false,
      title: '⏳ Chưa được ứng tuyển lại',
      reason: `Bạn vừa bỏ việc gần đây. Hãy chờ thêm ${formatDurationMs(waitQuit)} nữa nhé.`,
      wait: waitQuit,
    };
  }

  const waitApply = waitOf(profile, 'lastApplyAt', cfg.applyCooldownMs);
  if (waitApply > 0) {
    return {
      ok: false,
      title: '⏳ Từ từ thôi',
      reason: `Bạn vừa nộp hồ sơ gần đây. Hãy chờ thêm ${formatDurationMs(waitApply)} nữa nhé.`,
      wait: waitApply,
    };
  }

  const balance = await User.findOne({ userId });
  // Phí hồ sơ = 0 thì không cần kiểm tra số dư (miễn phí nộp)
  if (job.fee > 0 && (!balance || balance.balance < job.fee)) {
    return {
      ok: false,
      title: '💸 Không đủ phí hồ sơ',
      reason: `Nộp hồ sơ **${job.title}** cần ${formatCoin(job.fee)}, ví bạn đang có ${formatCoin(balance?.balance || 0)}.`,
      need: job.fee,
    };
  }

  // Trừ phí hồ sơ nguyên tử, chỉ thành công khi đủ tiền
  if (job.fee > 0) {
    const paid = await User.findOneAndUpdate(
      { userId, balance: { $gte: job.fee } },
      { $inc: { balance: -job.fee } },
      { new: true }
    );
    if (!paid) return { ok: false, title: '💸 Không đủ phí hồ sơ', reason: 'Số dư của bạn không đủ để nộp phí hồ sơ.', need: job.fee };
  }

  const now = new Date();
  const salary = salaryOf(job, profile);
  let contract;
  try {
    contract = await JobContract.create({
      userId,
      jobKey: job.key,
      companyKey: job.company,
      type: job.type,
      salary,
      bonus: job.bonus,
      minShifts: minShiftsOf(job),
      startedAt: now,
      endsAt: new Date(now.getTime() + job.termDays * DAY),
    });
  } catch (err) {
    if (job.fee > 0) await User.updateOne({ userId }, { $inc: { balance: job.fee } }); // hoàn phí
    if (err.code === 11000) {
      return { ok: false, title: '📄 Bạn đang có hợp đồng', reason: 'Bạn đã có một hợp đồng đang hiệu lực rồi.' };
    }
    throw err;
  }

  await JobProfile.updateOne({ userId }, { $set: { lastApplyAt: now } });
  return { ok: true, contract, salary };
}

/** Bỏ việc: kết thúc hợp đồng sớm, không có thưởng */
async function quitJob(userId) {
  const now = new Date();
  const contract = await JobContract.findOneAndUpdate(
    { userId, status: 'active' },
    { $set: { status: 'quit', endedAt: now } },
    { new: true }
  );
  if (!contract) return null;

  await JobProfile.updateOne({ userId }, { $set: { lastQuitAt: now } });
  return contract;
}

// ---------- Kết thúc hợp đồng ----------
async function sendCareerDM(client, userId, embed) {
  if (!client || !userId) return false;
  try {
    const user = await client.users.fetch(userId);
    await user.send({ embeds: [embed] });
    return true;
  } catch (err) {
    return false; // người chơi chặn tin nhắn riêng
  }
}

/**
 * Kết thúc hợp đồng (hết hạn hoặc bỏ việc), trả thưởng nếu đủ điều kiện và nhắn riêng cho người chơi.
 * @param {'ended'|'quit'|'fired'} status
 */
async function endContract(client, contract, status = 'ended') {
  const claimed = await JobContract.findOneAndUpdate(
    { _id: contract._id, status: 'active' },
    { $set: { status, endedAt: new Date() } },
    { new: true }
  );
  if (!claimed) return null; // đã được xử lý ở nơi khác

  const job = JOB_BY_KEY.get(claimed.jobKey);
  const eligible = status === 'ended' && claimed.shifts >= claimed.minShifts;
  const bonus = eligible ? claimed.bonus : 0;

  if (bonus > 0) {
    await User.updateOne({ userId: claimed.userId }, { $inc: { balance: bonus, totalEarned: bonus } });
    await JobContract.updateOne({ _id: claimed._id }, { $set: { bonusPaid: bonus } });
    await JobProfile.updateOne({ userId: claimed.userId }, { $inc: { contractsDone: 1, earned: bonus } });
  } else if (status === 'ended') {
    await JobProfile.updateOne({ userId: claimed.userId }, { $inc: { contractsDone: 1 } });
  }

  sendCareerDM(client, claimed.userId, contractEndEmbed(claimed, job, bonus)).catch(() => {});
  return { contract: claimed, bonus, job };
}

/** Hợp đồng đã quá hạn thì kết thúc ngay (gọi trước khi người chơi làm việc/ứng tuyển) */
async function syncContracts(client, userId) {
  const due = await JobContract.find({ userId, status: 'active', endsAt: { $lte: new Date() } });
  for (const contract of due) await endContract(client, contract, 'ended');
}

function startCareerSweeper(client) {
  const run = async () => {
    try {
      const due = await JobContract.find({ status: 'active', endsAt: { $lte: new Date() } }).limit(50);
      for (const contract of due) await endContract(client, contract, 'ended');
    } catch (err) {
      console.error('[Việc làm] Lỗi khi quét hợp đồng hết hạn:', err.message);
    }
  };
  run(); // bù hợp đồng đã hết hạn lúc bot tắt
  setInterval(run, cfg.sweeperIntervalMs);
}

// ---------- Thi ----------
function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Chọn ngẫu nhiên câu hỏi của bằng, xáo trộn cả thứ tự đáp án */
function buildExam(key) {
  const bank = QUESTIONS[key] || [];
  return shuffle(bank)
    .slice(0, cfg.examQuestions)
    .map((item) => {
      const order = shuffle(item.a.map((_, i) => i));
      return {
        q: item.q,
        options: order.map((i) => item.a[i]),
        correct: order.indexOf(item.c),
      };
    });
}

/**
 * Ghi nhận kết quả thi.
 * @returns {{ passed: boolean, degree: object, relearn: number }} relearn = số buổi phải học bù (0 nếu không)
 */
async function recordExamResult(userId, key, correct) {
  const degree = DEGREE_BY_KEY.get(key);
  const passed = correct >= cfg.examPassCount;

  if (passed) {
    await JobProfile.updateOne(
      { userId, 'degrees.key': { $ne: key } },
      { $push: { degrees: { key, at: new Date() } }, $set: { [`examFails.${key}`]: 0 } }
    );
    return { passed: true, degree, relearn: 0 };
  }

  const profile = await JobProfile.findOne({ userId });
  const fails = examFails(profile, key) + 1;

  if (fails >= cfg.examMaxFails) {
    // Trượt quá nhiều lần: phải học bù rồi mới được thi lại
    const relearn = Math.min(cfg.examRelearnSessions, degree.sessions);
    const done = Math.max(0, studyDone(profile, key) - relearn);
    await JobProfile.updateOne(
      { userId },
      { $set: { [`study.${key}`]: done, [`examFails.${key}`]: 0 } }
    );
    return { passed: false, degree, relearn };
  }

  await JobProfile.updateOne({ userId }, { $set: { [`examFails.${key}`]: fails } });
  return { passed: false, degree, relearn: 0, failsLeft: cfg.examMaxFails - fails };
}

// ---------- Hiển thị ----------
function formatDurationMs(ms) {
  const totalMinutes = Math.max(1, Math.ceil(ms / 60000));
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h && m) return `${h} giờ ${m} phút`;
  if (h) return `${h} giờ`;
  return `${m} phút`;
}

const degreeName = (key) => DEGREE_BY_KEY.get(key)?.name || key;
const degreeShort = (key) => (key ? DEGREE_BY_KEY.get(key)?.short || key : 'Không yêu cầu bằng');
const companyOf = (job) => COMPANY_BY_KEY.get(job.company);
const companyName = (job) => companyOf(job)?.name || job.company;

/** Thanh tiến độ: ▰▰▰▱▱▱ */
function progressBar(done, total, size = 10) {
  const filled = Math.max(0, Math.min(size, Math.round((done / Math.max(1, total)) * size)));
  return '▰'.repeat(filled) + '▱'.repeat(size - filled);
}

/** Bảng danh sách việc đang tuyển */
function jobTable(jobs, start = 0) {
  const rows = jobs.map((job, i) => [
    start + i + 1,
    truncate(job.title, 26),
    truncate(companyName(job), 24),
    typeLabel(job),
    termLabel(job),
    formatNumber(job.salary),
    degreeShort(job.degree),
  ]);
  return table(
    ['#', 'Việc', 'Công ty', 'Loại', 'Hạn', 'Lương/ca', 'Bằng yêu cầu'],
    rows,
    ['right', 'left', 'left', 'left', 'left', 'right', 'left']
  );
}

function jobDetailEmbed(job, profile) {
  const company = companyOf(job);
  const problems = profile ? checkApply(profile, job) : [];
  const salary = profile ? salaryOf(job, profile) : job.salary;

  const fields = [
    { name: 'Công ty', value: `${company?.emoji || ''} ${companyName(job)}`.trim(), inline: true },
    { name: 'Ngành', value: company?.industry || '—', inline: true },
    { name: 'Loại hợp đồng', value: typeLabel(job), inline: true },
    { name: 'Thời hạn', value: `${termLabel(job)} (${job.termDays} ngày)`, inline: true },
    { name: 'Lương mỗi ca', value: formatCoin(salary), inline: true },
    { name: 'Thưởng hoàn thành', value: `${formatCoin(job.bonus)} (tối thiểu ${minShiftsOf(job)} ca)`, inline: true },
    { name: 'Bằng yêu cầu', value: job.degree ? degreeName(job.degree) : 'Không yêu cầu', inline: true },
    { name: 'Kinh nghiệm', value: `${formatNumber(job.exp)} ca`, inline: true },
    { name: 'Phí hồ sơ KJT', value: job.fee > 0 ? formatCoin(job.fee) : 'Miễn phí', inline: true },
  ];

  if (profile) {
    fields.push({
      name: problems.length ? '❌ Chưa đủ điều kiện' : '✅ Đủ điều kiện ứng tuyển',
      value: problems.length ? problems.join('\n') : 'Dùng `/ungtuyen` để nộp hồ sơ cho việc này.',
    });
  }

  return card('info', {
    title: `💼 ${job.title}`,
    description: `${job.desc}\n${EMPTY}`,
    fields,
    footer: `Đăng tuyển qua ${cfg.agency} • Mã việc: ${job.key}`,
  });
}

/** Bảng bằng cấp và tiến độ học */
function degreeTable(profile) {
  const rows = DEGREES.map((d) => {
    const owned = hasDegree(profile, d.key);
    const prev = prevDegree(d.key);
    const done = studyDone(profile, d.key);
    let status;
    if (owned) status = 'Đã có bằng';
    else if (prev && !hasDegree(profile, prev.key)) status = `Cần bằng ${prev.short}`;
    else if (done >= d.sessions) status = 'Đủ điều kiện thi';
    else status = `Đang học ${done}/${d.sessions}`;

    return [d.emoji, d.name, status, `${formatNumber(d.tuition)}/buổi`, formatNumber(d.examFee)];
  });
  return table(['Bằng', 'Tên bằng', 'Trạng thái', 'Học phí', 'Phí thi'], rows, ['left', 'left', 'left', 'right', 'right']);
}

function profileFields(profile) {
  const best = highestDegree(profile);
  return [
    { name: 'Bằng cao nhất', value: best ? `${best.emoji} ${best.name}` : 'Chưa có bằng nào', inline: true },
    { name: 'Kinh nghiệm', value: `${formatNumber(profile.shifts)} ca`, inline: true },
    { name: 'Hợp đồng đã xong', value: formatNumber(profile.contractsDone), inline: true },
    { name: 'Tổng thu nhập', value: formatCoin(profile.earned), inline: true },
  ];
}

function contractFields(contract) {
  const job = JOB_BY_KEY.get(contract.jobKey);
  const left = new Date(contract.endsAt).getTime() - Date.now();
  const enough = contract.shifts >= contract.minShifts;

  return [
    { name: 'Công việc', value: job ? jobLabel(job) : contract.jobKey, inline: false },
    { name: 'Loại hợp đồng', value: job ? typeLabel(job) : contract.type, inline: true },
    { name: 'Lương mỗi ca', value: formatCoin(contract.salary), inline: true },
    { name: 'Đã làm', value: `${formatNumber(contract.shifts)} ca`, inline: true },
    { name: 'Hết hạn', value: `<t:${unix(contract.endsAt)}:F> (<t:${unix(contract.endsAt)}:R>)`, inline: false },
    {
      name: 'Thưởng hoàn thành',
      value: `${formatCoin(contract.bonus)} — ${enough ? '✅ đã đủ số ca' : `còn thiếu ${contract.minShifts - contract.shifts} ca`}\nCòn lại: ${formatDurationMs(Math.max(left, 0))}`,
      inline: false,
    },
  ];
}

function contractEndEmbed(contract, job, bonus) {
  const name = job ? jobLabel(job) : contract.jobKey;
  if (contract.status === 'quit') {
    return card('warning', {
      title: '👋 Đã bỏ việc',
      description: `Hợp đồng **${name}** đã kết thúc sớm. Bạn đã làm ${formatNumber(contract.shifts)} ca và nhận ${formatCoin(contract.earned)}.\nHợp đồng bỏ dở không có thưởng hoàn thành.`,
    });
  }

  return card(bonus > 0 ? 'success' : 'info', {
    title: bonus > 0 ? '🎉 Hoàn thành hợp đồng' : '📄 Hợp đồng hết hạn',
    description: `Hợp đồng **${name}** đã hết hạn.`,
    fields: [
      { name: 'Số ca đã làm', value: `${formatNumber(contract.shifts)} ca`, inline: true },
      { name: 'Lương đã nhận', value: formatCoin(contract.earned), inline: true },
      { name: 'Thưởng hoàn thành', value: bonus > 0 ? formatCoin(bonus) : 'Không đủ số ca tối thiểu', inline: true },
    ],
    footer: `Cảm ơn bạn đã làm việc qua ${cfg.agency}!`,
  });
}

/** Bảng lịch sử hợp đồng gần đây */
function contractHistoryTable(contracts) {
  const statusLabel = { active: 'Đang làm', ended: 'Hết hạn', quit: 'Bỏ việc', fired: 'Sa thải' };
  const rows = contracts.map((c) => {
    const job = JOB_BY_KEY.get(c.jobKey);
    return [
      truncate(job ? job.title : c.jobKey, 24),
      typeLabel(job || { type: c.type }),
      formatNumber(c.shifts),
      formatNumber(c.earned),
      formatNumber(c.bonusPaid),
      statusLabel[c.status] || c.status,
    ];
  });
  return table(['Việc', 'Loại', 'Số ca', 'Lương', 'Thưởng', 'Trạng thái'], rows, ['left', 'left', 'right', 'right', 'right', 'left']);
}

module.exports = {
  DAY,
  unix,
  getProfile,
  degreeKeys,
  hasDegree,
  highestDegree,
  nextDegree,
  studyDone,
  examFails,
  checkStudy,
  checkExam,
  salaryOf,
  freelanceSalary,
  checkApply,
  qualifiedJobs,
  minShiftsOf,
  claimSlot,
  releaseSlot,
  waitOf,
  rollShiftEvents,
  workShift,
  applyJob,
  quitJob,
  endContract,
  syncContracts,
  startCareerSweeper,
  sendCareerDM,
  buildExam,
  recordExamResult,
  formatDurationMs,
  degreeName,
  degreeShort,
  companyName,
  progressBar,
  jobTable,
  jobDetailEmbed,
  degreeTable,
  profileFields,
  contractFields,
  contractEndEmbed,
  contractHistoryTable,
  COMPANIES,
  JOBS,
  JOB_BY_KEY,
};
