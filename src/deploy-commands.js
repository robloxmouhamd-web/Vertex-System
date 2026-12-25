require('dotenv').config();

const fs = require('node:fs');
const path = require('node:path');
const { REST, Routes } = require('discord.js');

const commands = [];
const commandsPath = path.join(__dirname, 'commands');

for (const file of fs.readdirSync(commandsPath).filter(f => f.endsWith('.js'))) {
  const command = require(path.join(commandsPath, file));

  if (!command.data || !command.execute) {
    throw new Error(`Invalid command file: ${file}`);
  }

  commands.push(command.data.toJSON());
}

async function deploy() {
  const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID } = process.env;

  if (!DISCORD_TOKEN || !CLIENT_ID || !GUILD_ID) {
    throw new Error('Missing DISCORD_TOKEN, CLIENT_ID or GUILD_ID');
  }

  const rest = new REST({ version: '10' }).setToken(DISCORD_TOKEN);

  await rest.put(
    Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
    { body: commands }
  );

  console.log(`Registered ${commands.length} commands successfully.`);
}

deploy().catch(error => {
  console.error('Command deployment failed:', error);
  process.exit(1);
});
