
const { SlashCommandBuilder } = require('discord.js');
const {
  activateAfk,
  getAfkUser,
  clearAfk
} = require('../systems/afk');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('afk')
    .setDescription('تفعيل حالة الغياب AFK')
    .addStringOption(option =>
      option
        .setName('reason')
        .setDescription('سبب الغياب')
        .setMaxLength(150)
        .setRequired(false)
    ),

  async execute(interaction) {
    const reason =
      interaction.options.getString('reason') || 'غير متوفر';

    const existing = getAfkUser(
      interaction.guildId,
      interaction.user.id
    );

    if (existing) {
      clearAfk(interaction.guildId, interaction.user.id);
      return interaction.reply({
        content: 'تم إلغاء حالة AFK الخاصة بك.',
        ephemeral: true
      });
    }

    activateAfk(
      interaction.guildId,
      interaction.user.id,
      reason
    );

    await interaction.reply({
      content: `💤 تم تفعيل AFK.\nالسبب: ${reason}`
    });
  }
};
