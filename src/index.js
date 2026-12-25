require('dotenv').config();

const {
  Client,
  GatewayIntentBits,
  Events
} = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates
  ]
});

client.once(Events.ClientReady, (bot) => {
  console.log('================================');
  console.log('       VERTEX SYSTEM');
  console.log('================================');
  console.log(`Logged in as: ${bot.user.tag}`);
  console.log(`Connected to ${bot.guilds.cache.size} server(s)`);
});

client.on(Events.Error, (error) => {
  console.error('Discord client error:', error);
});

if (!process.env.DISCORD_TOKEN) {
  console.error('DISCORD_TOKEN is missing!');
  process.exit(1);
}

client.login(process.env.DISCORD_TOKEN);
