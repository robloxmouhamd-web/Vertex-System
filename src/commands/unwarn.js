

const {
  SlashCommandBuilder,
  PermissionFlagsBits
} = require('discord.js');

const {
  unwarn,
  getUserWarnings,
  syncWarningRoles
} = require('../systems/warnings');

const { logAction } = require('../systems/actionLogs');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unwarn')
    .setDescription('إزالة تحذير من عضو')
    .addUserOption(option =>
      option.setName('user')
        .setDescription('العضو')
        .setRequired(true)
    )
    .addIntegerOption(option =>
      option.setName('id')
        .setDescription('رقم التحذير')
        .setMinValue(1)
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
    const warningId = interaction.options.getInteger('id');

    const warnings = getUserWarnings(
      interaction.guildId,
      user.id
    );

    const warning = warnings.find(w => w.id === warningId);

    if (!warning || warning.status !== 'active') {
      return interaction.reply({
        content: 'لم يتم العثور على تحذير فعال بهذا الرقم.',
        ephemeral: true
      });
    }

    const member = await interaction.guild.members
      .fetch(user.id)
      .catch(() => null);

    if (!member) {
      return interaction.reply({
        content: 'العضو غير موجود في السيرفر.',
        ephemeral: true
      });
    }

    await interaction.deferReply({ ephemeral: true });

    try {
      unwarn(interaction.guildId, user.id, warningId);

      await syncWarningRoles(interaction.guild, user.id);

      await interaction.editReply(
        `تمت إزالة التحذير رقم ${warningId} من ${user} بنجاح.`
      );

      await logAction(interaction.guild, {
        action: 'Unwarn',
        actor: interaction.user,
        target: user,
        reason: warning.reason,
        details: `Warning ID: ${warningId}`
      });
    } catch (error) {
      console.error('Unwarn error:', error);

      await interaction.editReply(
        'تمت محاولة إزالة التحذير، لكن تعذّر تحديث الرتب. راجع صلاحيات البوت وسجل Render.'
      );
    }
  }
};
