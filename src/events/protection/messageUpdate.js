'use strict';
const { checkMessageUpdate } = require('../../protection/automod/engine');

module.exports = {
  name: 'messageUpdate',
  once: false,
  async execute(oldMessage, newMessage) {
    try {
      await checkMessageUpdate(oldMessage, newMessage);
    } catch (err) {
      console.error('[AutoMod] messageUpdate error:', err);
    }
  },
};
