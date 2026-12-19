const express = require('express');
const router = express.Router();
const { getPlatformStatus, recordWebsiteVisit } = require('../controllers/platformController');

router.get('/status', getPlatformStatus);
router.post('/visit', recordWebsiteVisit);

module.exports = router;
