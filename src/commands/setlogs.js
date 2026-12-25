const {
  SlashCommandBuilder,
  ChannelType,
  PermissionFlagsBits
} = require('discord.js');

const db = require('../database/database');
const { logAction } = require('../systems/actionLogs');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setlogs')
    .setDescription('تحديد روم سجلات البوت')
    .addChannelOption(option =>
      option
        .setName('channel')
        .setDescription('اختر روم اللوق')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true)
    ),

  async execute(interaction) {
    const trustedAdmins = (
      process.env.TRUSTED_ADMIN_IDS || ''
    ).split(',').map(id => id.trim()).filter(Boolean);

    const isOwner = interaction.guild.ownerId === interaction.user.id;
    const isTrusted = trustedAdmins.includes(interaction.user.id);
    const hasPermission = interaction.memberPermissions.has(
      PermissionFlagsBits.ManageGuild
    );

    if (!isOwner && !isTrusted && !hasPermission) {
      return interaction.reply({
        content: 'ليس لديك صلاحية لاستخدام هذا الأمر.',
        ephemeral: true
      });
    }

    const channel = interaction.options.getChannel('channel');

    db.prepare(`
      INSERT INTO settings (guild_id, logs_channel_id)
      VALUES (?, ?)
      ON CONFLICT(guild_id)
      DO UPDATE SET logs_channel_id = excluded.logs_channel_id
    `).run(interaction.guildId, channel.id);

    await interaction.reply({
      content: `تم تحديد روم اللوق: ${channel}`,
      ephemeral: true
    });

    await logAction(interaction.guild, {
      action: 'تغيير روم اللوق',
      actor: interaction.user,
      target: channel,
      status: 'نجاح'
    });
  }
};
