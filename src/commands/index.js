const fs = require('node:fs');
const path = require('node:path');

/** Tự động nạp mọi file lệnh trong thư mục này (kể cả thư mục con). Thêm lệnh mới chỉ cần thả file vào. */
function loadCommands(dir = __dirname) {
  const commands = new Map();

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      for (const [name, command] of loadCommands(fullPath)) commands.set(name, command);
      continue;
    }
    if (!entry.name.endsWith('.js') || entry.name === 'index.js') continue;
    const command = require(fullPath);
    if (!command.data || !command.execute) {
      console.warn(`[Lệnh] Bỏ qua ${fullPath}: thiếu "data" hoặc "execute"`);
      continue;
    }
    commands.set(command.data.name, command);
  }

  return commands;
}

module.exports = { loadCommands };
