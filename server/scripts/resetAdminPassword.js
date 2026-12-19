/**
 * Secure backend CLI script to reset an existing administrator account's password.
 * Usage: npm run reset-admin-password
 *
 * Security invariants:
 * - Never creates or promotes any user account.
 * - Verifies the account exists and already has role === 'admin'.
 * - Requires explicit operator confirmation of target database and administrator identity.
 * - Prompts for new password + confirmation via hidden terminal input.
 * - Enforces strong password policy and hashes once with bcrypt cost 12 (no double hashing).
 * - Updates only password + passwordChangedAt + tokenVersion (invalidates prior sessions).
 * - Preserves MFA secret/recovery configuration, user profile data, and existing resumes.
 * - Never prints or logs passwords or password hashes.
 */
require('dotenv').config();
const readline = require('readline');
const { Writable } = require('stream');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const AdminAuditLog = require('../models/AdminAuditLog');
const { normalizeEmail, isValidEmail } = require('../utils/contactUtils');

const parseCliEmailArg = (argv = process.argv.slice(2)) => {
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--email=')) return argv[i].slice('--email='.length);
    if (argv[i] === '--email' && argv[i + 1]) return argv[i + 1];
  }
  return '';
};

const askText = (question) =>
  new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });

const askHidden = (question) =>
  new Promise((resolve) => {
    let muted = false;
    const mutableStdout = new Writable({
      write(chunk, encoding, callback) {
        if (!muted) process.stdout.write(chunk, encoding);
        callback();
      }
    });

    const rl = readline.createInterface({
      input: process.stdin,
      output: mutableStdout,
      terminal: Boolean(process.stdin.isTTY)
    });

    rl.question(question, (value) => {
      rl.close();
      process.stdout.write('\n');
      resolve(value);
    });
    muted = true;
  });

const validateStrongPassword = (password) => {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Password must contain at least one uppercase letter.';
  }
  if (!/[a-z]/.test(password)) {
    return 'Password must contain at least one lowercase letter.';
  }
  if (!/\d/.test(password)) {
    return 'Password must contain at least one number.';
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return 'Password must contain at least one special character.';
  }
  return null;
};

/**
 * Core password reset routine (exported separately from CLI exit for automated testing).
 */
async function resetAdminPassword({
  rawEmail = parseCliEmailArg() || process.env.ADMIN_EMAIL || 'pranshurai846787@gmail.com',
  promptFn = askText,
  hiddenPromptFn = askHidden
} = {}) {
  if (!isValidEmail(rawEmail)) {
    throw new Error('A valid administrator email address is required (set ADMIN_EMAIL or pass --email=...).');
  }

  const email = normalizeEmail(rawEmail);

  // Locate existing account without auto-creating or modifying non-admin accounts
  const user = await User.findOne({ email }).select(
    'name email role isBlocked deletedAt isActive mfaEnabled tokenVersion'
  );

  if (!user) {
    throw new Error(
      `No account found for ${email} in the connected database. This script will NOT create a new account automatically. Provision the owner account first with: npm run create-admin`
    );
  }

  if (user.role !== 'admin') {
    throw new Error(
      `Account ${email} exists with role "${user.role}" (not "admin"). This script will NOT automatically promote non-admin accounts. Promote an eligible verified account first with: npm run create-admin`
    );
  }

  if (user.deletedAt || !user.isActive) {
    throw new Error(`Administrator account ${email} is inactive or deleted.`);
  }

  const dbHost = mongoose.connection?.host || 'unknown-host';
  const dbName = mongoose.connection?.name || 'unknown-db';

  console.log('\nTarget Administrator & Database Verification:');
  console.log(`  Database Host: ${dbHost}`);
  console.log(`  Database Name: ${dbName}`);
  console.log(`  Admin Name:    ${user.name}`);
  console.log(`  Admin Email:   ${user.email}`);
  console.log(`  Role:          ${user.role}`);
  console.log(`  MFA Enrolled:  ${user.mfaEnabled ? 'Yes (preserved)' : 'No (required on login)'}`);

  const confirmPhrase = await promptFn(
    `\nType "RESET-ADMIN-PASSWORD" to confirm password reset for ${user.email}: `
  );
  if (confirmPhrase !== 'RESET-ADMIN-PASSWORD') {
    return { status: 'aborted', email: user.email };
  }

  const newPassword = await hiddenPromptFn('Enter new administrator password: ');
  const confirmPassword = await hiddenPromptFn('Confirm new administrator password: ');

  if (newPassword !== confirmPassword) {
    throw new Error('Passwords do not match. Password was not changed.');
  }

  const strengthError = validateStrongPassword(newPassword);
  if (strengthError) {
    throw new Error(strengthError);
  }

  // Hash once with bcrypt cost 12; updateOne updates strictly password/session fields (zero double-hashing, preserves MFA & data)
  const passwordHash = await bcrypt.hash(newPassword, 12);
  const now = new Date();

  await User.updateOne(
    { _id: user._id, role: 'admin' },
    {
      $set: {
        password: passwordHash,
        passwordChangedAt: now
      },
      $inc: {
        tokenVersion: 1
      }
    }
  );

  await AdminAuditLog.create({
    adminId: user._id,
    actionType: 'ADMIN_PASSWORD_RESET_CLI',
    targetResourceId: String(user._id),
    targetResourceType: 'User',
    summary: `Administrator password reset via backend CLI for ${user.email} (all prior sessions invalidated, MFA preserved)`,
    reason: 'Authorized backend operator password reset',
    result: 'success'
  });

  return {
    status: 'reset',
    email: user.email,
    mfaEnabled: Boolean(user.mfaEnabled),
    tokenVersion: (user.tokenVersion ?? 0) + 1
  };
}

async function run() {
  if (!process.env.MONGO_URI) {
    console.error('❌ MONGO_URI is not configured in server/.env');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI, {
    maxPoolSize: 10,
    minPoolSize: 2,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000
  });

  try {
    const result = await resetAdminPassword();
    if (result.status === 'aborted') {
      console.log('\nAborted. Administrator password was not changed.');
      return;
    }

    console.log(`\n✅ Administrator password updated successfully for ${result.email}.`);
    console.log('🔒 All previous login sessions have been invalidated.');
    console.log(
      result.mfaEnabled
        ? '🔐 Existing Authenticator MFA configuration has been preserved.'
        : '🔐 MFA enrollment will be required on your next sign-in at /admin/login.'
    );
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  run().catch((err) => {
    console.error(`❌ Admin password reset failed: ${err.message}`);
    process.exit(1);
  });
}

module.exports = { resetAdminPassword, validateStrongPassword };
