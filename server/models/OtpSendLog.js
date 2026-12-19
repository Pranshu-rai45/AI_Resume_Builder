const mongoose = require('mongoose');

const otpSendLogSchema = new mongoose.Schema({
  destination: {
    type: String,
    required: true,
    trim: true
  },
  purpose: {
    type: String,
    required: true
  },
  requestIp: {
    type: String,
    default: null
  },
  expiresAt: {
    type: Date,
    required: true,
    default: () => new Date(Date.now() + 15 * 60 * 1000)
  }
}, {
  timestamps: true
});

otpSendLogSchema.index({ destination: 1, createdAt: -1 });
otpSendLogSchema.index({ requestIp: 1, createdAt: -1 });
otpSendLogSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('OtpSendLog', otpSendLogSchema);
