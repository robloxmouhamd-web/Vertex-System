const {
  joinVoiceChannel,
  getVoiceConnection,
  VoiceConnectionStatus,
  entersState
} = require('@discordjs/voice');

const db = require('../database/database');

let retryTimer = null;
let connecting = false;

async function connectToVoice(client) {
  if (connecting) return;
  connecting = true;

  try {
    const guildId = process.env.GUILD_ID;

    if (!guildId) return;

    const settings = db.prepare(`
      SELECT voice_channel_id
      FROM settings
      WHERE guild_id = ?
    `).get(guildId);

    if (!settings?.voice_channel_id) return;

    const guild = await client.guilds.fetch(guildId);
    const channel = await guild.channels.fetch(
      settings.voice_channel_id
    );

    if (!channel || !channel.isVoiceBased()) {
      console.error('Configured voice channel is unavailable.');
      return;
    }

    const existing = getVoiceConnection(guildId);

    if (existing &&
        existing.joinConfig.channelId === channel.id &&
        existing.state.status !== VoiceConnectionStatus.Destroyed) {
      return;
    }

    if (existing) existing.destroy();

    const connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: guild.id,
      adapterCreator: guild.voiceAdapterCreator,
      selfDeaf: true,
      selfMute: false
    });

    await entersState(
      connection,
      VoiceConnectionStatus.Ready,
      20000
    );

    console.log(`Connected to voice channel: ${channel.name}`);

    connection.on(VoiceConnectionStatus.Disconnected, async () => {
      try {
        await Promise.race([
          entersState(connection, VoiceConnectionStatus.Signalling, 5000),
          entersState(connection, VoiceConnectionStatus.Connecting, 5000)
        ]);
      } catch {
        connection.destroy();
        scheduleReconnect(client);
      }
    });

    connection.on('error', error => {
      console.error('Voice connection error:', error);
      scheduleReconnect(client);
    });

  } catch (error) {
    console.error('Voice connection failed:', error);
    scheduleReconnect(client);
  } finally {
    connecting = false;
  }
}

function scheduleReconnect(client) {
  if (retryTimer) return;

  retryTimer = setTimeout(async () => {
    retryTimer = null;
    await connectToVoice(client);
  }, 15000);
}

function startPermanentVoice(client) {
  connectToVoice(client);
}

module.exports = {
  startPermanentVoice,
  connectToVoice
};
