const express = require('express');
const router = express.Router();
const Template = require('../models/Template');
const { protect } = require('../middleware/auth');
const adminOnly = require('../middleware/admin');

const TEMPLATE_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
let templatesCache = { data: null, expiresAt: 0 };

const invalidateTemplatesCache = () => {
  templatesCache = { data: null, expiresAt: 0 };
};

// Get all active templates (public, cached)
router.get('/', async (req, res, next) => {
  try {
    const now = Date.now();
    if (templatesCache.data && now < templatesCache.expiresAt) {
      res.set('Cache-Control', 'public, max-age=300');
      return res.json({ success: true, data: templatesCache.data, cached: true });
    }

    const templates = await Template.find({ isActive: true }).sort('name').lean();
    templatesCache = { data: templates, expiresAt: now + TEMPLATE_CACHE_TTL_MS };
    res.set('Cache-Control', 'public, max-age=300');
    res.json({ success: true, data: templates });
  } catch (error) { next(error); }
});

// Get single template
router.get('/:id', async (req, res, next) => {
  try {
    const template = await Template.findById(req.params.id).lean();
    if (!template) return res.status(404).json({ success: false, message: 'Template not found.' });
    res.json({ success: true, data: template });
  } catch (error) { next(error); }
});

// Admin: create template
router.post('/', protect, adminOnly, async (req, res, next) => {
  try {
    const template = await Template.create(req.body);
    invalidateTemplatesCache();
    res.status(201).json({ success: true, data: template });
  } catch (error) { next(error); }
});

// Admin: update template
router.put('/:id', protect, adminOnly, async (req, res, next) => {
  try {
    const template = await Template.findByIdAndUpdate(req.params.id, req.body, { new: true });
    invalidateTemplatesCache();
    res.json({ success: true, data: template });
  } catch (error) { next(error); }
});

// Admin: delete template
router.delete('/:id', protect, adminOnly, async (req, res, next) => {
  try {
    await Template.findByIdAndDelete(req.params.id);
    invalidateTemplatesCache();
    res.json({ success: true, message: 'Template deleted.' });
  } catch (error) { next(error); }
});

module.exports = router;
