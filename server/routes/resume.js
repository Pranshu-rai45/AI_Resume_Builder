const express = require('express');
const router = express.Router();
const { getResumes, getResume, getSharedResume, createResume, updateResume, deleteResume, duplicateResume, shareResume, trackDownload, getStats } = require('../controllers/resumeController');
const { protect, optionalAuth } = require('../middleware/auth');
const { checkMaintenanceMode } = require('../middleware/maintenance');

router.use((req, res, next) => {
  // Public share endpoint doesn't use protect first, still respect maintenance
  if (req.path.startsWith('/share/')) return optionalAuth(req, res, () => checkMaintenanceMode(req, res, next));
  next();
});

router.get('/stats', protect, checkMaintenanceMode, getStats);
router.get('/share/:token', getSharedResume);
router.route('/').get(protect, checkMaintenanceMode, getResumes).post(protect, checkMaintenanceMode, createResume);
router.route('/:id').get(protect, checkMaintenanceMode, getResume).put(protect, checkMaintenanceMode, updateResume).delete(protect, checkMaintenanceMode, deleteResume);
router.post('/:id/duplicate', protect, checkMaintenanceMode, duplicateResume);
router.post('/:id/share', protect, checkMaintenanceMode, shareResume);
router.post('/:id/download', protect, checkMaintenanceMode, trackDownload);

module.exports = router;
