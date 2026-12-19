const mongoose = require('mongoose');

const VERIFICATION_PURPOSES = [
  'REGISTER_EMAIL',
  'REGISTER_PHONE',
  'RESET_PASSWORD',
  'ADMIN_RESET_PASSWORD',
  'CHANGE_EMAIL',
  'CHANGE_PHONE',
  'ADMIN_VERIFY_EMAIL'
];

const verificationChallengeSchema = new mongoose.Schema({
  challengeId: {
    type: String,
    required: true,
    unique: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  pendingRegistrationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PendingRegistration',
    default: null
  },
  destination: {
    type: String,
    required: true,
    trim: true
  },
  channel: {
    type: String,
    enum: ['email', 'sms'],
    required: true
  },
  purpose: {
    type: String,
    enum: VERIFICATION_PURPOSES,
    required: true
  },
  providerMode: {
    type: String,
    enum: ['hmac', 'twilio_verify'],
    default: 'hmac'
  },
  otpDigest: {
    type: String,
    default: null,
    select: false
  },
  resetTokenDigest: {
    type: String,
    default: null,
    select: false
  },
  resetTokenExpiresAt: {
    type: Date,
    default: null
  },
  expiresAt: {
    type: Date,
    required: true
  },
  attempts: {
    type: Number,
    default: 0
  },
  maxAttempts: {
    type: Number,
    default: 5
  },
  resendAvailableAt: {
    type: Date,
    required: true
  },
  verifiedAt: {
    type: Date,
    default: null
  },
  consumedAt: {
    type: Date,
    default: null
  },
  requestIp: {
    type: String,
    default: null
  }
}, {
  timestamps: true
});

verificationChallengeSchema.index({ challengeId: 1, purpose: 1 });
verificationChallengeSchema.index({ destination: 1, purpose: 1, createdAt: -1 });
verificationChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('VerificationChallenge', verificationChallengeSchema);
module.exports.VERIFICATION_PURPOSES = VERIFICATION_PURPOSES;
