const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  EmbedBuilder
} = require('discord.js');

const { logAction } = require('../systems/actionLogs');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('announce')
    .setDescription('إرسال إعلان في السيرفر')
    .addStringOption(option =>
      option.setName('message')
        .setDescription('نص الإعلان')
        .setMaxLength(2000)
        .setRequired(true)
    )
    .addChannelOption(option =>
      option.setName('channel')
        .setDescription('روم الإعلان')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(false)
    ),

  async execute(interaction) {
    const trusted = (process.env.TRUSTED_ADMIN_IDS || '')
      .split(',').map(id => id.trim());

    const allowed =
      interaction.guild.ownerId === interaction.user.id ||
      trusted.includes(interaction.user.id) ||
      interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild);

    if (!allowed) {
      return interaction.reply({
        content: 'ليس لديك صلاحية استخدام هذا الأمر.',
        ephemeral: true
      });
    }

    const message = interaction.options.getString('message');
    const channel = interaction.options.getChannel('channel') ||
      interaction.channel;

    const embed = new EmbedBuilder()
      .setColor(0xF1C40F)
      .setTitle('📢 إعلان من Vertex System')
      .setDescription(message)
      .setFooter({ text: `بواسطة ${interaction.user.tag}` })
      .setTimestamp();

    try {
      await channel.send({ embeds: [embed] });

      await interaction.reply({
        content: `تم إرسال الإعلان في ${channel}.`,
        ephemeral: true
      });

      await logAction(interaction.guild, {
        action: 'Announcement',
        actor: interaction.user,
        target: channel,
        details: message.slice(0, 500)
      });
    } catch (error) {
      console.error('Announcement failed:', error);

      if (interaction.replied || interaction.deferred) {
        await interaction.followUp({
          content: 'تعذر إرسال الإعلان. تحقق من صلاحيات البوت في الروم.',
          ephemeral: true
        });
      } else {
        await interaction.reply({
          content: 'تعذر إرسال الإعلان. تحقق من صلاحيات البوت في الروم.',
          ephemeral: true
        });
      }
    }
  }
};
