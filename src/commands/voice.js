const {
  SlashCommandBuilder,
  ChannelType,
  PermissionFlagsBits
} = require('discord.js');

const db = require('../database/database');
const { connectToVoice } = require('../systems/permanentVoice');
const { logAction } = require('../systems/actionLogs');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('voice')
    .setDescription('تحديد روم البوت الصوتي الدائم')
    .addChannelOption(option =>
      option
        .setName('channel')
        .setDescription('اختر الروم الصوتي')
        .addChannelTypes(ChannelType.GuildVoice)
        .setRequired(true)
    ),

  async execute(interaction) {
    const trusted = (process.env.TRUSTED_ADMIN_IDS || '')
      .split(',').map(id => id.trim());

    const allowed =
      interaction.guild.ownerId === interaction.user.id ||
      trusted.includes(interaction.user.id) ||
      interaction.memberPermissions.has(
        PermissionFlagsBits.ManageGuild
      );

    if (!allowed) {
      return interaction.reply({
        content: 'ليس لديك صلاحية استخدام هذا الأمر.',
        ephemeral: true
      });
    }

    const channel = interaction.options.getChannel('channel');

    await interaction.deferReply({ ephemeral: true });

    db.prepare(`
      INSERT INTO settings (guild_id, voice_channel_id)
      VALUES (?, ?)
      ON CONFLICT(guild_id)
      DO UPDATE SET voice_channel_id = excluded.voice_channel_id
    `).run(interaction.guildId, channel.id);

    try {
      await connectToVoice(interaction.client);

      await interaction.editReply(
        `تم حفظ الروم الصوتي: ${channel}\nطلب الاتصال أُرسل بنجاح.`
      );

      await logAction(interaction.guild, {
        action: 'Voice Channel Changed',
        actor: interaction.user,
        target: channel
      });
    } catch (error) {
      console.error('Voice setup failed:', error);

      await interaction.editReply(
        'تم حفظ الروم، لكن تعذر الاتصال به. راجع صلاحيات البوت وسجل Render.'
      );
    }
  }
};
