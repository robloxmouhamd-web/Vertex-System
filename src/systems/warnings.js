
const db = require('../database/database');

const addWarning = db.prepare(`
  INSERT INTO warnings (
    guild_id, user_id, moderator_id, reason, created_at, status
  )
  VALUES (?, ?, ?, ?, ?, ?)
`);

const getWarnings = db.prepare(`
  SELECT *
  FROM warnings
  WHERE guild_id = ? AND user_id = ?
  ORDER BY created_at DESC
`);

const getActiveWarnings = db.prepare(`
  SELECT *
  FROM warnings
  WHERE guild_id = ? AND user_id = ? AND status = 'active'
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

const createPendingTimeout = db.prepare(`
  INSERT INTO pending_timeouts (
    guild_id, user_id, moderator_id, warning_id,
    reason, created_at, status
  )
  VALUES (?, ?, ?, ?, ?, ?, 'pending')
`);

const getPendingTimeout = db.prepare(`
  SELECT *
  FROM pending_timeouts
  WHERE id = ? AND status = 'pending'
`);

const updatePendingTimeout = db.prepare(`
  UPDATE pending_timeouts
  SET duration = ?
  WHERE id = ? AND status = 'pending'
`);

const finishPendingTimeout = db.prepare(`
  UPDATE pending_timeouts
  SET status = ?
  WHERE id = ? AND status = 'pending'
`);

function warn(guildId, userId, moderatorId, reason) {
  const currentCount = getActiveWarnings.all(guildId, userId).length;

  const result = addWarning.run(
    guildId,
    userId,
    moderatorId,
    reason,
    Date.now(),
    currentCount >= 2 ? 'pending' : 'active'
  );

  return {
    id: Number(result.lastInsertRowid),
    count: currentCount + 1,
    needsConfirmation: currentCount >= 2
  };
}

function getUserWarnings(guildId, userId) {
  return getWarnings.all(guildId, userId);
}

function getWarningCount(guildId, userId) {
  return getActiveWarnings.all(guildId, userId).length;
}

function unwarn(guildId, userId, warningId) {
  return deleteWarning.run(guildId, userId, warningId);
}

function clearUserWarnings(guildId, userId) {
  return clearWarnings.run(guildId, userId);
}

function createTimeoutRequest(guildId, userId, moderatorId, warningId, reason) {
  const result = createPendingTimeout.run(
    guildId,
    userId,
    moderatorId,
    warningId,
    reason,
    Date.now()
  );

  return Number(result.lastInsertRowid);
}

function getTimeoutRequest(id) {
  return getPendingTimeout.get(id);
}

function setTimeoutDuration(id, duration) {
  return updatePendingTimeout.run(duration, id);
}

function finishTimeoutRequest(id, status) {
  return finishPendingTimeout.run(status, id);
}

function activateWarning(guildId, userId, warningId) {
  return db.prepare(`
    UPDATE warnings
    SET status = 'active'
    WHERE guild_id = ? AND user_id = ? AND id = ? AND status = 'pending'
  `).run(guildId, userId, warningId);
}

module.exports = {
  warn,
  getUserWarnings,
  getWarningCount,
  unwarn,
  clearUserWarnings,
  createTimeoutRequest,
  getTimeoutRequest,
  setTimeoutDuration,
  finishTimeoutRequest,
  activateWarning
};

