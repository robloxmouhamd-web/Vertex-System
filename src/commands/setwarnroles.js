const {
  SlashCommandBuilder,
  PermissionFlagsBits
} = require('discord.js');

const db = require('../database/database');
const { logAction } = require('../systems/actionLogs');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setwarnroles')
    .setDescription('إعداد رتب التحذيرات')
    .addRoleOption(option =>
      option.setName('warn1')
        .setDescription('رتبة التحذير الأول')
        .setRequired(true)
    )
    .addRoleOption(option =>
      option.setName('warn2')
        .setDescription('رتبة التحذير الثاني')
        .setRequired(true)
    )
    .addRoleOption(option =>
      option.setName('warn3')
        .setDescription('رتبة التحذير الثالث')
        .setRequired(true)
    ),

  async execute(interaction) {
    const trusted = (process.env.TRUSTED_ADMIN_IDS || '')
      .split(',').map(id => id.trim()).filter(Boolean);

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

    const roles = [
      interaction.options.getRole('warn1'),
      interaction.options.getRole('warn2'),
      interaction.options.getRole('warn3')
    ];

    if (new Set(roles.map(role => role.id)).size !== 3) {
      return interaction.reply({
        content: 'يجب اختيار ثلاث رتب مختلفة.',
        ephemeral: true
      });
    }

    const botMember = await interaction.guild.members.fetchMe();

    if (roles.some(role =>
      role.managed ||
      role.position >= botMember.roles.highest.position
    )) {
      return interaction.reply({
        content: 'يجب أن تكون رتب التحذيرات أسفل رتبة البوت.',
        ephemeral: true
      });
    }

    db.prepare(`
      INSERT INTO settings (
        guild_id, warn1_role_id, warn2_role_id, warn3_role_id
      )
      VALUES (?, ?, ?, ?)
      ON CONFLICT(guild_id)
      DO UPDATE SET
        warn1_role_id = excluded.warn1_role_id,
        warn2_role_id = excluded.warn2_role_id,
        warn3_role_id = excluded.warn3_role_id
    `).run(
      interaction.guildId,
      roles[0].id,
      roles[1].id,
      roles[2].id
    );

    await interaction.reply({
      content:
        'تم حفظ رتب التحذيرات بنجاح:\n' +
        `1️⃣ ${roles[0]}\n` +
        `2️⃣ ${roles[1]}\n` +
        `3️⃣ ${roles[2]}`,
      ephemeral: true
    });

    await logAction(interaction.guild, {
      action: 'Warning Roles Configured',
      actor: interaction.user,
      details: roles.map(role => role.name).join(', ')
    });
  }
};
