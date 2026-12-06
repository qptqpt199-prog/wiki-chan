'use strict';
const { Events, PermissionFlagsBits } = require('discord.js');
const { inviteUrl } = require('../../protection/utils/invite');

// Khi bot được thêm vào server, nhắn chủ server link cấp Administrator
// (Discord không cho bot tự nâng quyền, nên đây là cách "xin quyền" tự động).
module.exports = {
  name: Events.GuildCreate,
  once: false,
  async execute(guild) {
    try {
      const me = await guild.members.fetchMe().catch(() => null);
      if (me && me.permissions.has(PermissionFlagsBits.Administrator)) return;
      const owner = await guild.fetchOwner().catch(() => null);
      if (!owner) return;
      const url = inviteUrl(guild.client.user.id);
      await owner
        .send(
          `🛡️ Bot **${guild.client.user.tag}** cần quyền để bảo vệ **${guild.name}**.\n` +
            `Bấm link này, chọn lại server và cấp **Administrator** (gồm mọi quyền AutoMod):\n${url}`
        )
        .catch(() => {});
    } catch {
      // bỏ qua nếu không nhắn được cho chủ server
    }
  },
};
