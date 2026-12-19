const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { checkMaintenanceMode } = require('../middleware/maintenance');
const { checkATS, analyzeATS } = require('../controllers/atsController');

router.post('/check/:resumeId', protect, checkMaintenanceMode, checkATS);
router.post('/analyze', protect, checkMaintenanceMode, analyzeATS);

module.exports = router;
