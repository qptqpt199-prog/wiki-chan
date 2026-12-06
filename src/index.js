require('dotenv').config();
const { startLoanSweeper } = require('./utils/loans');
const { startCompanySweeper } = require('./utils/company');
const { startLotterySweeper } = require('./utils/lottery');
const { Client, GatewayIntentBits, Collection, Partials } = require('discord.js');
const fs = require('node:fs');
const path = require('node:path');

const { connectDatabase } = require('./database');
const { loadCommands } = require('./commands');
const { registerCommands } = require('./deploy-commands');
const { startServer } = require('./server');
const { loadProtectionConfigs, flushProtectionConfigs } = require('./protection/store');

// Không để lỗi vặt làm sập bot
process.on('unhandledRejection', (err) => console.error('[unhandledRejection]', err));
process.on('uncaughtException', (err) => console.error('[uncaughtException]', err));

// Lưu nốt cấu hình bảo vệ trước khi Render tắt/restart.
process.on('SIGTERM', () => {
  flushProtectionConfigs().finally(() => process.exit(0));
});

function loadEvents(client, dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      loadEvents(client, fullPath);
      continue;
    }
    if (!entry.name.endsWith('.js')) continue;
    const event = require(fullPath);
    if (!event.name || !event.execute) {
      console.warn(`[Event] Bỏ qua ${fullPath}: thiếu "name" hoặc "execute"`);
      continue;
    }
    if (event.once) client.once(event.name, (...args) => event.execute(...args));
    else client.on(event.name, (...args) => event.execute(...args));
  }
}

async function main() {
  if (!process.env.DISCORD_TOKEN) {
    throw new Error('Thiếu biến môi trường DISCORD_TOKEN');
  }

  // Mở web trước để Render nhận được cổng ngay
  startServer();

  await connectDatabase();
  await loadProtectionConfigs();

  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMembers,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.GuildBans,
      GatewayIntentBits.GuildVoiceStates,
      GatewayIntentBits.GuildEmojisAndStickers,
      GatewayIntentBits.GuildInvites,
      GatewayIntentBits.MessageContent,
    ],
    partials: [Partials.Message, Partials.Channel, Partials.GuildMember],
  });
  client.commands = new Collection(loadCommands());

  // Nạp events (kể cả module bảo vệ trong events/protection)
  loadEvents(client, path.join(__dirname, 'events'));

  // Tự đăng ký slash command mỗi lần khởi động (Render free không có shell)
  try {
    await registerCommands();
  } catch (err) {
    console.error('[Lệnh] Đăng ký thất bại:', err.message);
  }

  await client.login(process.env.DISCORD_TOKEN);  
  startLoanSweeper(client);
  startCompanySweeper(client);
  startLotterySweeper(client);
}

main().catch((err) => {
  console.error('[Khởi động thất bại]', err);
  process.exit(1);
});
