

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

function warn(guildId, userId, moderatorId, reason) {
  const count = getActiveWarnings.all(guildId, userId).length;

  const result = addWarning.run(
    guildId,
    userId,
    moderatorId,
    reason,
    Date.now(),
    count >= 2 ? 'pending' : 'active'
  );

  return {
    id: Number(result.lastInsertRowid),
    count: count + 1,
    needsConfirmation: count >= 2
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
  const result = db.prepare(`
    INSERT INTO pending_timeouts (
      guild_id, user_id, moderator_id, warning_id,
      reason, created_at, status
    )
    VALUES (?, ?, ?, ?, ?, ?, 'pending')
  `).run(
    guildId, userId, moderatorId, warningId, reason, Date.now()
  );

  return Number(result.lastInsertRowid);
}

function getTimeoutRequest(id) {
  return db.prepare(`
    SELECT *
    FROM pending_timeouts
    WHERE id = ? AND status = 'pending'
  `).get(id);
}

function setTimeoutDuration(id, duration) {
  return db.prepare(`
    UPDATE pending_timeouts
    SET duration = ?
    WHERE id = ? AND status = 'pending'
  `).run(duration, id);
}

function finishTimeoutRequest(id, status) {
  return db.prepare(`
    UPDATE pending_timeouts
    SET status = ?
    WHERE id = ? AND status = 'pending'
  `).run(status, id);
}

function activateWarning(guildId, userId, warningId) {
  return db.prepare(`
    UPDATE warnings
    SET status = 'active'
    WHERE guild_id = ? AND user_id = ? AND id = ? AND status = 'pending'
  `).run(guildId, userId, warningId);
}

// مزامنة رتب التحذيرات مع عدد التحذيرات الفعالة
async function syncWarningRoles(guild, userId) {
  const settings = db.prepare(`
    SELECT warn1_role_id, warn2_role_id, warn3_role_id
    FROM settings
    WHERE guild_id = ?
  `).get(guild.id);

  if (!settings) return;

  const member = await guild.members.fetch(userId).catch(() => null);
  if (!member) return;

  const count = getWarningCount(guild.id, userId);

  const roleIds = [
    settings.warn1_role_id,
    settings.warn2_role_id,
    settings.warn3_role_id
  ].filter(Boolean);

  const rolesToRemove = roleIds.filter(id => member.roles.cache.has(id));

  if (rolesToRemove.length) {
    await member.roles.remove(rolesToRemove, 'تحديث رتب التحذيرات');
  }

  const index = Math.min(count, 3) - 1;

  if (count > 0 && roleIds[index]) {
    await member.roles.add(roleIds[index], 'تحديث رتب التحذيرات');
  }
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
  activateWarning,
  syncWarningRoles
};
