const mongoose = require('mongoose');

const adminAuditLogSchema = new mongoose.Schema({
  adminId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false,
    default: null
  },
  actionType: {
    type: String,
    required: true,
    trim: true,
    maxlength: 80
  },
  targetResourceId: {
    type: String,
    default: null
  },
  targetResourceType: {
    type: String,
    default: null
  },
  summary: {
    type: String,
    required: true,
    maxlength: 500
  },
  reason: {
    type: String,
    default: null,
    maxlength: 500
  },
  result: {
    type: String,
    enum: ['success', 'failure'],
    default: 'success'
  },
  ipAddress: {
    type: String,
    default: null
  }
}, {
  timestamps: { createdAt: true, updatedAt: false }
});

adminAuditLogSchema.index({ createdAt: -1 });
adminAuditLogSchema.index({ adminId: 1, createdAt: -1 });
adminAuditLogSchema.index({ actionType: 1, createdAt: -1 });

module.exports = mongoose.model('AdminAuditLog', adminAuditLogSchema);
