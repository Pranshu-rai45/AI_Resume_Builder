const express = require('express');
const router = express.Router();
const { authenticateUser, checkAccountStatus } = require('../middleware/auth');
const { checkMaintenanceMode } = require('../middleware/maintenance');
const rateLimiter = require('../middleware/rateLimiter');
const { submitFeedback, getMyFeedback } = require('../controllers/feedbackController');

router.use(authenticateUser, checkAccountStatus, checkMaintenanceMode);

router.get('/my', getMyFeedback);
router.post('/', rateLimiter.feedback, submitFeedback);

module.exports = router;
