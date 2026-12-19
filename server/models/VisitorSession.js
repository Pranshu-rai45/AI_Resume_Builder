const mongoose = require('mongoose');

/**
 * Privacy-conscious anonymous visitor tracking (session/daily random ID, no browser fingerprinting).
 */
const visitorSessionSchema = new mongoose.Schema({
  visitorId: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  visitDate: {
    type: String,
    required: true // YYYY-MM-DD in Asia/Kolkata
  },
  path: {
    type: String,
    default: '/',
    maxlength: 200
  },
  expiresAt: {
    type: Date,
    default: () => new Date(Date.now() + 400 * 24 * 60 * 60 * 1000)
  }
}, {
  timestamps: true
});

visitorSessionSchema.index({ visitDate: 1, visitorId: 1 });
visitorSessionSchema.index({ createdAt: -1 });
visitorSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('VisitorSession', visitorSessionSchema);
