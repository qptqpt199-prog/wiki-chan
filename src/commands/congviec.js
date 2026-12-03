const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { getProfile, highestDegree, profileFields } = require('../utils/career');
const JobContract = require('../models/JobContract');
const { contractFields } = require('../utils/career');
const { card, editCard } = require('../utils/ui');
const { jobs: cfg } = require('../config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('congviec')
    .setDescription('Xem hồ sơ nghề nghiệp và hợp đồng làm việc của bạn'),

  async execute(interaction) {
    await interaction.deferReply();
    const userId = interaction.user.id;

    const profile = await getProfile(interaction.user);
    const contract = await JobContract.findOne({ userId, status: 'active' });

    const fields = profileFields(profile);
    if (contract) {
      fields.push(...contractFields(contract));
    }

    return editCard(
      interaction,
      card('info', {
        title: '📋 Hồ sơ nghề nghiệp',
        description: `Xin chào **${interaction.user.globalName || interaction.user.username}**! Dưới đây là hồ sơ làm việc của bạn qua ${cfg.agency}.`,
        fields,
        footer: 'Dùng /timviec để xem việc đang tuyển, /lamviec để làm việc.',
      })
    );
  },
};
