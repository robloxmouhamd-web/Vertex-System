const {
  SlashCommandBuilder,
  PermissionFlagsBits
} = require('discord.js');

const { unwarn, getUserWarnings } = require('../systems/warnings');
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
    const warningId = interaction.options.getInteger('id');

    const warnings = getUserWarnings(interaction.guildId, user.id);
    const exists = warnings.some(w => w.id === warningId);

    if (!exists) {
      return interaction.reply({
        content: 'لم يتم العثور على هذا التحذير.',
        ephemeral: true
      });
    }

    unwarn(interaction.guildId, user.id, warningId);

    await interaction.reply({
      content: `تمت إزالة التحذير رقم ${warningId} من ${user}.`,
      ephemeral: true
    });

    await logAction(interaction.guild, {
      action: 'Unwarn',
      actor: interaction.user,
      target: user,
      details: `Warning ID: ${warningId}`
    });
  }
};
