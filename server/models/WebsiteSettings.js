const mongoose = require('mongoose');

const ALL_TEMPLATE_IDS = [
  'latex', 'modern', 'professional', 'minimal', 'creative',
  'corporate', 'executive', 'tech', 'elegant', 'compact'
];

const websiteSettingsSchema = new mongoose.Schema({
  key: {
    type: String,
    default: 'global',
    unique: true
  },
  websiteName: {
    type: String,
    default: 'ResumeAI',
    trim: true,
    maxlength: 80
  },
  supportEmail: {
    type: String,
    default: 'support@resumeai.app',
    trim: true,
    lowercase: true,
    maxlength: 120
  },
  registrationEnabled: {
    type: Boolean,
    default: true
  },
  maintenanceMode: {
    type: Boolean,
    default: false
  },
  maintenanceMessage: {
    type: String,
    default: 'ResumeAI is undergoing scheduled maintenance. Please check back shortly.',
    maxlength: 400
  },
  aiEnabled: {
    type: Boolean,
    default: true
  },
  resumeDownloadEnabled: {
    type: Boolean,
    default: true
  },
  dailyAiLimit: {
    type: Number,
    default: 20,
    min: 0,
    max: 10000
  },
  announcementBanner: {
    enabled: { type: Boolean, default: false },
    text: { type: String, default: '', maxlength: 300 },
    type: {
      type: String,
      enum: ['info', 'success', 'warning', 'maintenance', 'new_feature'],
      default: 'info'
    }
  },
  websiteNotification: {
    type: String,
    default: '',
    maxlength: 300
  },
  disabledTemplates: {
    type: [String],
    default: [],
    validate: {
      validator: (arr) => Array.isArray(arr) && arr.every((id) => ALL_TEMPLATE_IDS.includes(id)),
      message: 'Contains invalid template ID.'
    }
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('WebsiteSettings', websiteSettingsSchema);
module.exports.ALL_TEMPLATE_IDS = ALL_TEMPLATE_IDS;
