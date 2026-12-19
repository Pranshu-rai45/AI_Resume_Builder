const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: [100, 'Name cannot exceed 100 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email']
  },
  phone: {
    type: String,
    trim: true,
    unique: true,
    sparse: true,
    default: undefined
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [8, 'Password must be at least 8 characters'],
    select: false
  },
  avatar: {
    type: String,
    default: null
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user'
  },
  theme: {
    type: String,
    enum: ['dark', 'light'],
    default: 'dark'
  },
  plan: {
    type: String,
    enum: ['free', 'pro', 'enterprise'],
    default: 'free'
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  isEmailVerified: {
    type: Boolean,
    default: false
  },
  isPhoneVerified: {
    type: Boolean,
    default: false
  },
  emailVerifiedAt: {
    type: Date,
    default: null
  },
  phoneVerifiedAt: {
    type: Date,
    default: null
  },
  accountStatus: {
    type: String,
    enum: ['pending', 'active', 'suspended'],
    default: 'active'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  isBlocked: {
    type: Boolean,
    default: false
  },
  blockedAt: {
    type: Date,
    default: null
  },
  blockReason: {
    type: String,
    default: null,
    maxlength: 500
  },
  deletedAt: {
    type: Date,
    default: null
  },
  passwordChangedAt: {
    type: Date,
    default: null
  },
  tokenVersion: {
    type: Number,
    default: 0
  },
  resetPasswordToken: {
    type: String,
    select: false
  },
  resetPasswordExpires: {
    type: Date,
    select: false
  },
  emailVerificationToken: {
    type: String,
    select: false
  },
  lastLogin: {
    type: Date,
    default: null
  },
  lastActiveAt: {
    type: Date,
    default: null
  },
  aiUsageCount: {
    type: Number,
    default: 0
  },
  aiUsageLimit: {
    type: Number,
    default: 10
  },
  aiUsageResetDate: {
    type: Date,
    default: () => new Date(new Date().setMonth(new Date().getMonth() + 1))
  },
  dailyAiUsageCount: {
    type: Number,
    default: 0
  },
  dailyAiUsageDate: {
    type: String,
    default: null
  },
  // Administrator MFA (TOTP + hashed single-use recovery codes)
  mfaEnabled: {
    type: Boolean,
    default: false
  },
  mfaSecretEncrypted: {
    type: String,
    default: null,
    select: false
  },
  mfaPendingSecretEncrypted: {
    type: String,
    default: null,
    select: false
  },
  mfaRecoveryCodeHashes: {
    type: [String],
    default: [],
    select: false
  },
  mfaEnrolledAt: {
    type: Date,
    default: null
  },
  promotedToAdminAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  if (/^\$2[aby]\$\d{2}\$.{53}$/.test(this.password)) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.canUseAI = function() {
  if (new Date() > this.aiUsageResetDate) {
    this.aiUsageCount = 0;
    this.aiUsageResetDate = new Date(new Date().setMonth(new Date().getMonth() + 1));
    this.save();
  }
  if (this.plan === 'pro' || this.plan === 'enterprise' || this.role === 'admin') return true;
  return this.aiUsageCount < this.aiUsageLimit;
};

userSchema.methods.toJSON = function() {
  const obj = this.toObject();
  delete obj.password;
  delete obj.resetPasswordToken;
  delete obj.resetPasswordExpires;
  delete obj.emailVerificationToken;
  delete obj.mfaSecretEncrypted;
  delete obj.mfaPendingSecretEncrypted;
  delete obj.mfaRecoveryCodeHashes;
  return obj;
};

userSchema.index({ createdAt: -1 });
userSchema.index({ lastActiveAt: -1 });
userSchema.index({ plan: 1, role: 1 });
userSchema.index({ role: 1, isBlocked: 1, deletedAt: 1 });
userSchema.index({ isEmailVerified: 1, isPhoneVerified: 1 });

module.exports = mongoose.model('User', userSchema);
