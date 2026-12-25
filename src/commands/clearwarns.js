
const {
  SlashCommandBuilder,
  PermissionFlagsBits
} = require('discord.js');

const {
  clearUserWarnings,
  getUserWarnings,
  syncWarningRoles
} = require('../systems/warnings');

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
      .split(',')
      .map(id => id.trim())
      .filter(Boolean);

    const allowed =
      interaction.guild.ownerId === interaction.user.id ||
      trusted.includes(interaction.user.id) ||
      interaction.memberPermissions.has(
        PermissionFlagsBits.ModerateMembers
      );

    if (!allowed) {
      return interaction.reply({
        content: 'ليس لديك صلاحية استخدام هذا الأمر.',
        ephemeral: true
      });
    }

    const user = interaction.options.getUser('user');

    const warnings = getUserWarnings(
      interaction.guildId,
      user.id
    );

    if (warnings.length === 0) {
      return interaction.reply({
        content: 'هذا العضو لا يملك أي تحذيرات.',
        ephemeral: true
      });
    }

    await interaction.deferReply({ ephemeral: true });

    try {
      clearUserWarnings(interaction.guildId, user.id);

      await syncWarningRoles(interaction.guild, user.id);

      await interaction.editReply(
        `تم مسح جميع تحذيرات ${user}.\nعدد التحذيرات المحذوفة: ${warnings.length}`
      );

      await logAction(interaction.guild, {
        action: 'Clear Warnings',
        actor: interaction.user,
        target: user,
        details: `Deleted ${warnings.length} warnings`
      });
    } catch (error) {
      console.error('Clear warnings error:', error);

      await interaction.editReply(
        'تعذر إكمال العملية. تحقق من صلاحيات البوت وسجل Render.'
      );
    }
  }
};

