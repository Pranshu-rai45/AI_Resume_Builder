/**
 * Safe, idempotent migration script for existing User documents.
 * - Preserves all existing user accounts and passwords.
 * - Never falsely marks legacy emails or phones as verified.
 * - Backfills accountStatus ('active'), tokenVersion (0), and missing verification booleans (false).
 *
 * Usage: node scripts/migrateUsers.js
 */
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

async function migrateUsers() {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is not defined in environment.');
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB for safe user migration...');

  const results = await Promise.all([
    User.updateMany(
      { accountStatus: { $exists: false } },
      { $set: { accountStatus: 'active' } }
    ),
    User.updateMany(
      { tokenVersion: { $exists: false } },
      { $set: { tokenVersion: 0 } }
    ),
    User.updateMany(
      { isEmailVerified: { $exists: false } },
      { $set: { isEmailVerified: false, emailVerifiedAt: null } }
    ),
    User.updateMany(
      { isPhoneVerified: { $exists: false } },
      { $set: { isPhoneVerified: false, phoneVerifiedAt: null } }
    ),
    User.updateMany(
      { isBlocked: { $exists: false } },
      { $set: { isBlocked: false, blockedAt: null, blockReason: null } }
    ),
    User.updateMany(
      { deletedAt: { $exists: false } },
      { $set: { deletedAt: null } }
    ),
    User.updateMany(
      { mfaEnabled: { $exists: false } },
      { $set: { mfaEnabled: false } }
    )
  ]);

  console.log('Migration complete:', {
    accountStatusBackfilled: results[0].modifiedCount,
    tokenVersionBackfilled: results[1].modifiedCount,
    isEmailVerifiedBackfilled: results[2].modifiedCount,
    isPhoneVerifiedBackfilled: results[3].modifiedCount,
    isBlockedBackfilled: results[4].modifiedCount,
    deletedAtBackfilled: results[5].modifiedCount,
    mfaEnabledBackfilled: results[6].modifiedCount
  });

  await mongoose.disconnect();
}

migrateUsers()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Migration failed:', err.message);
    process.exit(1);
  });
