const { EmbedBuilder } = require('discord.js');
const db = require('../database/database');

async function logAction(guild, {
  action,
  actor,
  target,
  reason,
  duration,
  status = 'نجاح',
  details
}) {
  try {
    const settings = db.prepare(`
      SELECT logs_channel_id
      FROM settings
      WHERE guild_id = ?
    `).get(guild.id);

    if (!settings?.logs_channel_id) return;

    const channel = await guild.channels.fetch(
      settings.logs_channel_id
    ).catch(() => null);

    if (!channel?.isTextBased()) return;

    const embed = new EmbedBuilder()
      .setColor(status === 'نجاح' ? 0x2ecc71 : 0xe74c3c)
      .setTitle(`Vertex System | ${action}`)
      .addFields(
        { name: 'المنفذ', value: actor ? `${actor}` : 'غير معروف' },
        { name: 'الهدف', value: target ? `${target}` : 'غير محدد' },
        { name: 'السبب', value: reason || 'غير محدد' },
        { name: 'المدة', value: duration || 'غير محددة' },
        { name: 'النتيجة', value: status }
      )
      .setTimestamp();

    if (details) {
      embed.addFields({
        name: 'تفاصيل',
        value: String(details).slice(0, 1000)
      });
    }

    await channel.send({ embeds: [embed] });
  } catch (error) {
    console.error('Action Logs error:', error);
  }
}

module.exports = { logAction };
