
const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ActionRowBuilder,
  StringSelectMenuBuilder
} = require('discord.js');

const {
  warn,
  createTimeoutRequest,
  syncWarningRoles
} = require('../systems/warnings');

const { logAction } = require('../systems/actionLogs');

const DURATIONS = [
  { label: '10 دقائق', value: '600000' },
  { label: 'ساعة واحدة', value: '3600000' },
  { label: '6 ساعات', value: '21600000' },
  { label: 'يوم واحد', value: '86400000' }
];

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
    const trusted = (process.env.TRUSTED_ADMIN_IDS || '')
      .split(',').map(id => id.trim()).filter(Boolean);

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
    const reason = interaction.options.getString('reason');

    if (user.bot || user.id === interaction.user.id ||
        user.id === interaction.guild.ownerId) {
      return interaction.reply({
        content: 'لا يمكنك تحذير هذا العضو.',
        ephemeral: true
      });
    }

    const member = await interaction.guild.members.fetch(user.id).catch(() => null);

    if (!member || !member.manageable) {
      return interaction.reply({
        content: 'تعذر إدارة هذا العضو. تحقق من ترتيب الرتب.',
        ephemeral: true
      });
    }

    await interaction.deferReply({ ephemeral: true });

    try {
      const result = warn(
        interaction.guildId,
        user.id,
        interaction.user.id,
        reason
      );

      if (result.needsConfirmation) {
        const requestId = createTimeoutRequest(
          interaction.guildId,
          user.id,
          interaction.user.id,
          result.id,
          reason
        );

        const select = new StringSelectMenuBuilder()
          .setCustomId(`vertex_duration_${requestId}`)
          .setPlaceholder('اختر مدة العقوبة')
          .addOptions(
            DURATIONS.map(item => ({
              label: item.label,
              value: item.value
            }))
          );

        const row = new ActionRowBuilder().addComponents(select);

        await interaction.editReply({
          content:
            `⚠️ هذا هو التحذير الثالث لـ ${user}.\n` +
            `السبب: ${reason}\n` +
            'اختر مدة العقوبة. لن تُنفّذ حتى تضغط تأكيد.',
          components: [row]
        });

        await logAction(interaction.guild, {
          action: 'Third Warning Pending',
          actor: interaction.user,
          target: user,
          reason,
          status: 'بانتظار التأكيد'
        });

        return;
      }

      await syncWarningRoles(interaction.guild, user.id);

      await user.send(
        `تم تحذيرك في سيرفر ${interaction.guild.name}.\nالسبب: ${reason}\nرقم التحذير: ${result.count}`
      ).catch(() => {});

      await interaction.editReply(
        `⚠️ تم تسجيل التحذير رقم ${result.count}.\nالعضو: ${user}\nالسبب: ${reason}`
      );

      await logAction(interaction.guild, {
        action: 'Warn',
        actor: interaction.user,
        target: user,
        reason,
        details: `Warning ID: ${result.id}`
      });

    } catch (error) {
      console.error('Warn command error:', error);

      await interaction.editReply(
        'تعذر إكمال التحذير أو تحديث الرتب. راجع سجل Render.'
      );
    }
  }
};
