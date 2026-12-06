'use strict';

// Discord không cho bot tự nâng quyền sau khi đã vào server.
// Link mời này xin Administrator (quyền cao nhất, bao gồm mọi quyền AutoMod).
function inviteUrl(clientId) {
  return `https://discord.com/oauth2/authorize?client_id=${clientId}&permissions=8&scope=bot%20applications.commands`;
}

module.exports = { inviteUrl };
