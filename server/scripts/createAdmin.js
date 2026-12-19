/**
 * Secure owner admin provisioning script.
 * Usage: npm run create-admin
 * Reads ADMIN_NAME & ADMIN_EMAIL from backend environment configuration.
 * Never hardcodes or logs passwords. Never auto-verifies unverified contacts.
 */
require('dotenv').config();
const readline = require('readline');
const { Writable } = require('stream');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const AdminAuditLog = require('../models/AdminAuditLog');
const defaultOtpService = require('../services/otpService');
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

/**
 * Core provisioning logic (separated from process.exit for isolated automated testing).
 */
async function provisionOwnerAdmin({
  adminName = process.env.ADMIN_NAME || 'Pranshu Rai',
  rawEmail = parseCliEmailArg() || process.env.ADMIN_EMAIL || '',
  promptFn = askText,
  hiddenPromptFn = askHidden,
  otpService = defaultOtpService
} = {}) {
  if (!isValidEmail(rawEmail)) {
    throw new Error(
      'Valid ADMIN_EMAIL is required. Set ADMIN_EMAIL in server/.env or pass --email=OWNER_EMAIL.'
    );
  }

  const email = normalizeEmail(rawEmail);
  const cleanName = String(adminName || 'Pranshu Rai').trim();

  // Prevent duplicate admin accounts across the database
  const otherAdmin = await User.findOne({ role: 'admin', email: { $ne: email }, deletedAt: null })
    .select('_id email')
    .lean();
  if (otherAdmin) {
    throw new Error(
      `Duplicate admin prevented: an administrator account (${otherAdmin.email}) already exists.`
    );
  }

  let user = await User.findOne({ email });

  if (user) {
    // Existing account: preserve password, resumes, and verification state; never auto-unblock
    if (user.isBlocked || user.deletedAt || !user.isActive || user.accountStatus === 'suspended') {
      throw new Error(
        'Cannot promote a blocked, deleted, or suspended account. Never automatically unblock via CLI.'
      );
    }

    if (user.role === 'admin') {
      return {
        status: 'already_admin',
        email: user.email,
        mfaEnabled: Boolean(user.mfaEnabled)
      };
    }

    console.log('\nExisting account located (password & resumes preserved):');
    console.log(`  Name:  ${user.name}`);
    console.log(`  Email: ${user.email}`);
    console.log(`  Email Verified: ${user.isEmailVerified ? 'Yes' : 'No'}`);
  } else {
    console.log(`\nNo existing account found for ${email}. Creating pending owner account...`);
    const password = await hiddenPromptFn('Enter new owner password (min 8 chars): ');
    const confirmPassword = await hiddenPromptFn('Confirm owner password: ');

    if (!password || password.length < 8) {
      throw new Error('Password must be at least 8 characters long.');
    }
    if (password !== confirmPassword) {
      throw new Error('Passwords do not match.');
    }

    // Hash once with bcrypt cost 12; User pre-save middleware detects bcrypt hash and skips double-hashing
    const passwordHash = await bcrypt.hash(password, 12);

    user = await User.create({
      name: cleanName,
      email,
      password: passwordHash,
      role: 'user',
      isBlocked: false,
      isEmailVerified: false,
      isPhoneVerified: false,
      accountStatus: 'pending',
      isActive: true
    });
  }

  // Complete real email OTP ownership verification if not already verified
  if (!user.isEmailVerified) {
    console.log(`\nSending 6-digit verification OTP to ${email}...`);
    const challenge = await otpService.issueChallenge({
      userId: user._id,
      destination: email,
      channel: 'email',
      purpose: 'ADMIN_VERIFY_EMAIL',
      name: user.name,
      ignoreCooldown: true
    });

    const otpInput = await promptFn(`Enter the 6-digit verification OTP sent to ${email}: `);
    await otpService.verifyChallenge({
      challengeId: challenge.challengeId,
      otp: otpInput,
      expectedPurpose: 'ADMIN_VERIFY_EMAIL'
    });

    user.isEmailVerified = true;
    user.emailVerifiedAt = new Date();
    user.accountStatus = 'active';
    await user.save({ validateBeforeSave: false });
  }

  // Final explicit confirmation before elevation
  const confirmation = await promptFn(
    `\nType "PROMOTE" to grant admin role to ${email} (MFA enrollment required on login): `
  );
  if (confirmation !== 'PROMOTE') {
    return { status: 'aborted', email: user.email };
  }

  user.role = 'admin';
  user.promotedToAdminAt = new Date();
  user.tokenVersion = (user.tokenVersion ?? 0) + 1; // Invalidate existing sessions
  await user.save({ validateBeforeSave: false });

  await AdminAuditLog.create({
    adminId: user._id,
    actionType: 'ADMIN_PROMOTED',
    targetResourceId: String(user._id),
    targetResourceType: 'User',
    summary: `Provisioned owner admin privileges for ${user.email}`,
    reason: 'Manual CLI owner provisioning',
    result: 'success'
  });

  return {
    status: 'promoted',
    email: user.email,
    mfaRequiredOnLogin: true,
    mfaEnabled: Boolean(user.mfaEnabled)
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
    const result = await provisionOwnerAdmin();
    if (result.status === 'already_admin') {
      console.log(`ℹ️  ${result.email} is already an administrator.`);
    } else if (result.status === 'aborted') {
      console.log(`Aborted. ${result.email} was not promoted to admin.`);
    } else {
      console.log(`\n✅ ${result.email} is now an administrator!`);
      console.log('🔐 Sign in via /login or /admin/login to complete Authenticator MFA setup.');
    }
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  run().catch((err) => {
    console.error('❌ Admin provisioning failed:', err.message);
    process.exit(1);
  });
}

module.exports = { provisionOwnerAdmin };
