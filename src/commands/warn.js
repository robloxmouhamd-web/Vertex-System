const {
  SlashCommandBuilder,
  PermissionFlagsBits
} = require('discord.js');

const { warn } = require('../systems/warnings');
const { logAction } = require('../systems/actionLogs');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('warn')
    .setDescription('إعطاء عضو تحذيراً')
    .addUserOption(option =>
      option.setName('user')
        .setDescription('العضو')
        .setRequired(true)
    )
    .addStringOption(option =>
      option.setName('reason')
        .setDescription('سبب التحذير')
        .setMaxLength(500)
        .setRequired(true)
    ),

  async execute(interaction) {
    const trusted = (
      process.env.TRUSTED_ADMIN_IDS || ''
    ).split(',').map(id => id.trim());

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
    const reason = interaction.options.getString('reason');

    if (user.bot || user.id === interaction.user.id) {
      return interaction.reply({
        content: 'لا يمكنك تحذير نفسك أو البوتات.',
        ephemeral: true
      });
    }

    const member = await interaction.guild.members.fetch(user.id).catch(() => null);

    if (!member) {
      return interaction.reply({
        content: 'هذا العضو غير موجود في السيرفر.',
        ephemeral: true
      });
    }

    if (user.id === interaction.guild.ownerId ||
        user.id === interaction.client.user.id) {
      return interaction.reply({
        content: 'لا يمكن تحذير هذا العضو.',
        ephemeral: true
      });
    }

    const result = warn(
      interaction.guildId,
      user.id,
      interaction.user.id,
      reason
    );

    await interaction.reply({
      content: `⚠️ تم تسجيل التحذير.\nالعضو: ${user}\nالسبب: ${reason}\nعدد التحذيرات: ${result.count}`,
      ephemeral: true
    });

    await logAction(interaction.guild, {
      action: 'Warn',
      actor: interaction.user,
      target: user,
      reason,
      details: `Warning ID: ${result.id}`
    });
  }
};
