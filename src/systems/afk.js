const db = require('../database/database');

const setAfk = db.prepare(`
  INSERT INTO afk (guild_id, user_id, reason, created_at)
  VALUES (?, ?, ?, ?)
  ON CONFLICT(guild_id, user_id)
  DO UPDATE SET reason = excluded.reason,
                created_at = excluded.created_at
`);

const getAfk = db.prepare(`
  SELECT reason, created_at
  FROM afk
  WHERE guild_id = ? AND user_id = ?
`);

const removeAfk = db.prepare(`
  DELETE FROM afk
  WHERE guild_id = ? AND user_id = ?
`);

function activateAfk(guildId, userId, reason) {
  setAfk.run(guildId, userId, reason, Date.now());
}

function getAfkUser(guildId, userId) {
  return getAfk.get(guildId, userId);
}

function clearAfk(guildId, userId) {
  return removeAfk.run(guildId, userId);
}

module.exports = {
  activateAfk,
  getAfkUser,
  clearAfk
};
