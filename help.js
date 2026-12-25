const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('help')
    .setDescription('عرض أوامر Vertex System'),

  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setColor(0xF1C40F)
      .setTitle('Vertex System | Help')
      .setDescription('قائمة أوامر البوت:')
      .addFields(
        {
          name: '🌙 AFK',
          value: '`/afk` — تفعيل أو إلغاء حالة الغياب.'
        },
        {
          name: '🛡️ Moderation',
          value:
            '`/warn` — إعطاء تحذير.\n' +
            '`/unwarn` — إزالة تحذير.\n' +
            '`/clearwarns` — مسح تحذيرات عضو.'
        },
        {
          name: '⚙️ Settings',
          value:
            '`/setlogs` — تحديد روم السجلات.\n' +
            '`/voice` — تحديد الروم الصوتي الدائم.'
        },
        {
          name: '📢 Announcements',
          value: '`/announce` — إرسال إعلان.'
        }
      )
      .setFooter({ text: 'Vertex System' })
      .setTimestamp();

    await interaction.reply({
      embeds: [embed],
      ephemeral: true
    });
  }
};
