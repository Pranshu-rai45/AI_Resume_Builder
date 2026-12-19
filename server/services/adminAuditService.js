const AdminAuditLog = require('../models/AdminAuditLog');

/**
 * Persist an immutable administrative audit log entry (never logs passwords, OTPs, tokens, or secrets).
 */
const recordAuditLog = async ({
  adminId = null,
  actionType,
  targetResourceId = null,
  targetResourceType = null,
  summary,
  reason = null,
  result = 'success',
  ipAddress = null
}) => {
  try {
    await AdminAuditLog.create({
      adminId,
      actionType,
      targetResourceId: targetResourceId ? String(targetResourceId) : null,
      targetResourceType,
      summary: String(summary || actionType).slice(0, 500),
      reason: reason ? String(reason).slice(0, 500) : null,
      result,
      ipAddress
    });
  } catch (err) {
    console.error('[AdminAuditLog Error]:', err.message);
  }
};

module.exports = { recordAuditLog };
