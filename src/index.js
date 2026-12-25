
require('dotenv').config();

const fs = require('node:fs');
const path = require('node:path');

const {
  Client,
  GatewayIntentBits,
  Events,
  Collection,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} = require('discord.js');

const db = require('./database/database');

const {
  getAfkUser,
  clearAfk
} = require('./systems/afk');

const {
  startPermanentVoice
} = require('./systems/permanentVoice');

const {
  getTimeoutRequest,
  setTimeoutDuration,
  finishTimeoutRequest,
  activateWarning
} = require('./systems/warnings');

const { logAction } = require('./systems/actionLogs');

if (!process.env.DISCORD_TOKEN) {
  console.error('DISCORD_TOKEN is missing!');
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates
  ]
});

client.commands = new Collection();

const commandsPath = path.join(__dirname, 'commands');

for (const file of fs.readdirSync(commandsPath).filter(f => f.endsWith('.js'))) {
  const command = require(path.join(commandsPath, file));
  client.commands.set(command.data.name, command);
}

client.on(Events.InteractionCreate, async interaction => {
  try {
    // اختيار مدة العقوبة الثالثة
    if (interaction.isStringSelectMenu() &&
        interaction.customId.startsWith('vertex_duration_')) {

      const requestId = Number(
        interaction.customId.replace('vertex_duration_', '')
      );

      const request = getTimeoutRequest(requestId);

      if (!request || request.moderator_id !== interaction.user.id) {
        return interaction.reply({
          content: 'هذا الطلب غير متاح لك أو انتهت صلاحيته.',
          ephemeral: true
        });
      }

      const duration = interaction.values[0];
      setTimeoutDuration(requestId, duration);

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`vertex_confirm_${requestId}`)
          .setLabel('تأكيد العقوبة')
          .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
          .setCustomId(`vertex_cancel_${requestId}`)
          .setLabel('إلغاء')
          .setStyle(ButtonStyle.Secondary)
      );

      return interaction.update({
        content: `تم اختيار مدة العقوبة: ${Number(duration) / 60000} دقيقة.\nهل تريد تنفيذها على <@${request.user_id}>؟`,
        components: [row]
      });
    }

    // تأكيد أو إلغاء العقوبة
    if (interaction.isButton() &&
        (interaction.customId.startsWith('vertex_confirm_') ||
         interaction.customId.startsWith('vertex_cancel_'))) {

      const isConfirm = interaction.customId.startsWith('vertex_confirm_');
      const requestId = Number(
        interaction.customId.replace(
          isConfirm ? 'vertex_confirm_' : 'vertex_cancel_',
          ''
        )
      );

      const request = getTimeoutRequest(requestId);

      if (!request || request.moderator_id !== interaction.user.id) {
        return interaction.reply({
          content: 'هذا الطلب غير متاح لك أو تمت معالجته.',
          ephemeral: true
        });
      }

      if (!isConfirm) {
        finishTimeoutRequest(requestId, 'cancelled');

        db.prepare(`
          UPDATE warnings
          SET status = 'cancelled'
          WHERE id = ? AND guild_id = ?
        `).run(request.warning_id, request.guild_id);

        return interaction.update({
          content: 'تم إلغاء العقوبة. لم يتم تطبيق أي مهلة.',
          components: []
        });
      }

      const duration = Number(request.duration);

      if (!duration || !Number.isFinite(duration)) {
        return interaction.reply({
          content: 'اختر مدة العقوبة أولاً.',
          ephemeral: true
        });
      }

      const guild = interaction.guild;

      if (!guild) {
        return interaction.reply({
          content: 'تعذر العثور على السيرفر.',
          ephemeral: true
        });
      }

      const member = await guild.members.fetch(request.user_id).catch(() => null);

      if (!member || !member.moderatable) {
        return interaction.reply({
          content: 'تعذر تطبيق العقوبة. تحقق من وجود العضو وترتيب رتب البوت.',
          ephemeral: true
        });
      }

      await member.timeout(duration, request.reason);

      activateWarning(
        request.guild_id,
        request.user_id,
        request.warning_id
      );

      finishTimeoutRequest(requestId, 'completed');

      await member.send(
        `تم تطبيق مهلة عليك في سيرفر ${guild.name}.\nالسبب: ${request.reason}\nالمدة: ${duration / 60000} دقيقة.`
      ).catch(() => {});

      await logAction(guild, {
        action: 'Third Warning - Timeout',
        actor: interaction.user,
        target: member.user,
        reason: request.reason,
        duration: `${duration / 60000} دقيقة`,
        status: 'نجاح'
      });

      return interaction.update({
        content: `تم تأكيد العقوبة وتطبيقها على ${member.user}.`,
        components: []
      });
    }

    // أوامر Slash
    if (!interaction.isChatInputCommand()) return;

    const command = client.commands.get(interaction.commandName);
    if (!command) return;

    await command.execute(interaction);

  } catch (error) {
    console.error('Interaction error:', error);

    const message = {
      content: 'حدث خطأ أثناء تنفيذ العملية. راجع سجل البوت.',
      ephemeral: true
    };

    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(message).catch(() => {});
    } else {
      await interaction.reply(message).catch(() => {});
    }
  }
});

// نظام AFK
client.on(Events.MessageCreate, async message => {
  if (!message.guild || message.author.bot) return;

  try {
    const authorAfk = getAfkUser(
      message.guild.id,
      message.author.id
    );

    if (authorAfk) {
      clearAfk(message.guild.id, message.author.id);

      await message.channel.send(
        `👋 ${message.author} رجع من AFK.`
      ).catch(() => {});
    }

    for (const user of message.mentions.users.values()) {
      if (user.bot || user.id === message.author.id) continue;

      const afk = getAfkUser(message.guild.id, user.id);
      if (!afk) continue;

      await message.channel.send(
        `💤 **${user.username}** غير متصل حالياً.\nالسبب: ${afk.reason}`
      ).catch(() => {});
    }
  } catch (error) {
    console.error('AFK system error:', error);
  }
});

client.once(Events.ClientReady, async bot => {
  console.log('================================');
  console.log('       VERTEX SYSTEM');
  console.log('================================');
  console.log(`Logged in as: ${bot.user.tag}`);
  console.log(`Connected to ${bot.guilds.cache.size} server(s)`);

  await startPermanentVoice(client);
});

client.on(Events.Error, error => {
  console.error('Discord client error:', error);
});

process.on('unhandledRejection', error => {
  console.error('Unhandled rejection:', error);
});

client.login(process.env.DISCORD_TOKEN);
