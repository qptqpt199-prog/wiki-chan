const { EmbedBuilder, MessageFlags } = require('discord.js');
const { colors } = require('../config');

/**
 * Bộ dựng giao diện chung: mọi tin nhắn của Wiki Chan đều là thẻ embed,
 * dữ liệu nhiều dòng thì xếp thành bảng căn cột trong code block
 * (Discord không hỗ trợ bảng markdown).
 */

/** Ô trống: Discord không chấp nhận name/value rỗng */
const EMPTY = '\u200b';

const KINDS = {
  info: { color: colors.primary, icon: '🌸', title: 'Thông báo' },
  success: { color: colors.success, icon: '✅', title: 'Thành công' },
  warning: { color: colors.warning, icon: '⚠️', title: 'Lưu ý' },
  error: { color: colors.error, icon: '❌', title: 'Không thực hiện được' },
};

/**
 * Thẻ embed chuẩn của Wiki Chan.
 * @param {'info'|'success'|'warning'|'error'} kind
 * @param {{ title?, description?, fields?, footer?, author?, thumbnail? }} data
 */
function card(kind = 'info', { title, description, fields, footer, author, thumbnail } = {}) {
  const k = KINDS[kind] || KINDS.info;
  const embed = new EmbedBuilder().setColor(k.color);

  if (title) embed.setTitle(title);
  if (description) embed.setDescription(description);
  if (author) embed.setAuthor(author);
  if (thumbnail) embed.setThumbnail(thumbnail);
  if (fields && fields.length) embed.addFields(fields);
  if (footer) embed.setFooter(typeof footer === 'string' ? { text: footer } : footer);

  return embed;
}

/** Thẻ thông báo ngắn: lỗi, cảnh báo, hết cooldown... (thay cho tin nhắn văn bản thường) */
function notice(kind, text, { title, fields, footer } = {}) {
  const k = KINDS[kind] || KINDS.info;
  return card(kind, {
    title: title || `${k.icon} ${k.title}`,
    description: text,
    fields,
    footer,
  });
}

/** Làm sạch ô dữ liệu để không phá code block và không làm lệch cột */
const cleanCell = (v) => String(v ?? '').normalize('NFC').replace(/[`\r\n]+/g, ' ').trim();
const cellWidth = (v) => [...v].length;

/** Cắt chuỗi theo số ký tự hiển thị, thêm dấu … nếu bị cắt */
function truncate(text, max) {
  const chars = [...cleanCell(text)];
  return chars.length > max ? `${chars.slice(0, Math.max(1, max - 1)).join('')}…` : chars.join('');
}

/**
 * Bảng căn cột đặt trong code block.
 * @param {string[]} headers tiêu đề cột
 * @param {Array<Array<string|number>>} rows các dòng dữ liệu
 * @param {Array<'left'|'right'>} align căn từng cột (mặc định căn trái)
 */
function table(headers, rows, align = []) {
  const body = [headers, ...rows].map((row) => headers.map((_, i) => cleanCell(row[i])));
  const widths = headers.map((_, i) => Math.max(...body.map((row) => cellWidth(row[i]))));

  const line = (cells) =>
    cells
      .map((cell, i) => {
        const pad = ' '.repeat(Math.max(0, widths[i] - cellWidth(cell)));
        return align[i] === 'right' ? pad + cell : cell + pad;
      })
      .join('  ')
      .trimEnd();

  const divider = widths.map((w) => '─'.repeat(w)).join('──');
  return ['```', line(body[0]), divider, ...body.slice(1).map(line), '```'].join('\n');
}

/** Nhận sẵn EmbedBuilder, hoặc (loại thẻ + dữ liệu) */
const toEmbed = (embedOrKind, data) => (embedOrKind instanceof EmbedBuilder ? embedOrKind : card(embedOrKind, data));

/** Trả lời lần đầu bằng thẻ embed */
function replyCard(interaction, embedOrKind, data, { ephemeral = false } = {}) {
  const payload = { embeds: [toEmbed(embedOrKind, data)] };
  if (ephemeral) payload.flags = MessageFlags.Ephemeral;
  return interaction.reply(payload);
}

/** Sửa tin nhắn đã defer bằng thẻ embed */
function editCard(interaction, embedOrKind, data) {
  return interaction.editReply({ embeds: [toEmbed(embedOrKind, data)] });
}

/** Gửi thêm một thẻ embed sau tin nhắn đã trả lời */
function followUpCard(interaction, embedOrKind, data, { ephemeral = false } = {}) {
  const payload = { embeds: [toEmbed(embedOrKind, data)] };
  if (ephemeral) payload.flags = MessageFlags.Ephemeral;
  return interaction.followUp(payload);
}

/** Trả lời lần đầu bằng thẻ thông báo ngắn */
const replyNotice = (interaction, kind, text, opts = {}) =>
  replyCard(interaction, notice(kind, text, opts), undefined, { ephemeral: opts.ephemeral });

/** Sửa tin nhắn đã defer bằng thẻ thông báo ngắn */
const editNotice = (interaction, kind, text, opts = {}) => editCard(interaction, notice(kind, text, opts));

/** Gửi thêm thẻ thông báo ngắn */
const followUpNotice = (interaction, kind, text, opts = {}) =>
  followUpCard(interaction, notice(kind, text, opts), undefined, { ephemeral: opts.ephemeral });

module.exports = {
  EMPTY,
  KINDS,
  card,
  notice,
  table,
  truncate,
  replyCard,
  editCard,
  followUpCard,
  replyNotice,
  editNotice,
  followUpNotice,
};
