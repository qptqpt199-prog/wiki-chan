const { Events, MessageFlags } = require('discord.js');
const { notice } = require('../utils/ui');

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    if (!interaction.isChatInputCommand()) return;

    const command = interaction.client.commands.get(interaction.commandName);
    if (!command) return;

    try {
      await command.execute(interaction);
    } catch (error) {
      console.error(`[Lệnh /${interaction.commandName}] Lỗi:`, error);

      const payload = {
        embeds: [notice('error', 'Ôi, Wiki Chan gặp lỗi rồi 😢 Bạn thử lại sau nhé!')],
        flags: MessageFlags.Ephemeral,
      };
      try {
        if (interaction.deferred || interaction.replied) {
          await interaction.followUp(payload);
        } else {
          await interaction.reply(payload);
        }
      } catch (e) {
        console.error('[Lệnh] Không thể gửi thông báo lỗi:', e.message);
      }
    }
  },
};
