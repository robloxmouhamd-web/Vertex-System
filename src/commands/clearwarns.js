
const {
  SlashCommandBuilder,
  PermissionFlagsBits
} = require('discord.js');

const { clearUserWarnings, getUserWarnings } = require('../systems/warnings');
const { logAction } = require('../systems/actionLogs');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('clearwarns')
    .setDescription('مسح جميع تحذيرات عضو')
    .addUserOption(option =>
      option.setName('user')
        .setDescription('العضو')
        .setRequired(true)
    ),

  async execute(interaction) {
    const trusted = (process.env.TRUSTED_ADMIN_IDS || '')
      .split(',').map(id => id.trim());

    const allowed =
      interaction.guild.ownerId === interaction.user.id ||
      trusted.includes(interaction.user.id) ||
      interaction.memberPermissions.has(PermissionFlagsBits.ModerateMembers);

    if (!allowed) {
      return interaction.reply({
        content: 'ليس لديك صلاحية استخدام هذا الأمر.',
        ephemeral: true
      });
    }

    const user = interaction.options.getUser('user');
    const warnings = getUserWarnings(interaction.guildId, user.id);

    if (warnings.length === 0) {
      return interaction.reply({
        content: 'هذا العضو لا يملك أي تحذيرات.',
        ephemeral: true
      });
    }

    clearUserWarnings(interaction.guildId, user.id);

    await interaction.reply({
      content: `تم مسح جميع تحذيرات ${user}.\nعدد التحذيرات المحذوفة: ${warnings.length}`,
      ephemeral: true
    });

    await logAction(interaction.guild, {
      action: 'Clear Warns',
      actor: interaction.user,
      target: user,
      details: `Deleted ${warnings.length} warnings`
    });
  }
};
