
require('dotenv').config();

const fs = require('node:fs');
const path = require('node:path');

const {
  Client,
  GatewayIntentBits,
  Events,
  Collection
} = require('discord.js');

const {
  getAfkUser,
  clearAfk
} = require('./systems/afk');

const {
  startPermanentVoice
} = require('./systems/permanentVoice');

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

// Load slash commands
client.commands = new Collection();

const commandsPath = path.join(__dirname, 'commands');

for (const file of fs.readdirSync(commandsPath).filter(f => f.endsWith('.js'))) {
  const command = require(path.join(commandsPath, file));
  client.commands.set(command.data.name, command);
}

// Handle slash commands
client.on(Events.InteractionCreate, async interaction => {
  if (!interaction.isChatInputCommand()) return;

  const command = client.commands.get(interaction.commandName);
  if (!command) return;

  try {
    await command.execute(interaction);
  } catch (error) {
    console.error(`Command error (${interaction.commandName}):`, error);

    const message = {
      content: 'حدث خطأ أثناء تنفيذ الأمر. راجع سجل البوت.',
      ephemeral: true
    };

    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(message).catch(() => {});
    } else {
      await interaction.reply(message).catch(() => {});
    }
  }
});

// AFK return and mention notifications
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

// Bot ready
client.once(Events.ClientReady, async bot => {
  console.log('================================');
  console.log('       VERTEX SYSTEM');
  console.log('================================');
  console.log(`Logged in as: ${bot.user.tag}`);
  console.log(`Connected to ${bot.guilds.cache.size} server(s)`);

  try {
    await startPermanentVoice(client);
  } catch (error) {
    console.error('Permanent voice startup error:', error);
  }
});

client.on(Events.Error, error => {
  console.error('Discord client error:', error);
});

process.on('unhandledRejection', error => {
  console.error('Unhandled rejection:', error);
});

client.login(process.env.DISCORD_TOKEN);

