const db = require('../database/database');

const addWarning = db.prepare(`
  INSERT INTO warnings (
    guild_id,
    user_id,
    moderator_id,
    reason,
    created_at
  )
  VALUES (?, ?, ?, ?, ?)
`);

const getWarnings = db.prepare(`
  SELECT *
  FROM warnings
  WHERE guild_id = ? AND user_id = ?
  ORDER BY created_at DESC
`);

const deleteWarning = db.prepare(`
  DELETE FROM warnings
  WHERE guild_id = ? AND user_id = ? AND id = ?
`);

const clearWarnings = db.prepare(`
  DELETE FROM warnings
  WHERE guild_id = ? AND user_id = ?
`);

function warn(guildId, userId, moderatorId, reason) {
  const result = addWarning.run(
    guildId,
    userId,
    moderatorId,
    reason,
    Date.now()
  );

  return {
    id: Number(result.lastInsertRowid),
    count: getWarnings.all(guildId, userId).length
  };
}

function getUserWarnings(guildId, userId) {
  return getWarnings.all(guildId, userId);
}

function unwarn(guildId, userId, warningId) {
  return deleteWarning.run(guildId, userId, warningId);
}

function clearUserWarnings(guildId, userId) {
  return clearWarnings.run(guildId, userId);
}

module.exports = {
  warn,
  getUserWarnings,
  unwarn,
  clearUserWarnings
};
