'use strict';
const { checkMessage } = require('../../protection/automod/engine');

module.exports = {
  name: 'messageCreate',
  once: false,
  async execute(message) {
    if (message.author.bot) return;
    try {
      await checkMessage(message);
    } catch (err) {
      console.error('[AutoMod] messageCreate error:', err);
    }
  },
};
