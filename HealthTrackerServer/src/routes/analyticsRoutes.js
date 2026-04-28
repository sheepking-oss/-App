const express = require('express');
const router = express.Router();
const analyticsController = require('../controllers/analyticsController');
const { authenticateToken } = require('../middleware/auth');

router.get('/weekly', authenticateToken, analyticsController.getWeeklyReport);

router.get('/custom', authenticateToken, analyticsController.getCustomReport);

router.get('/monthly', authenticateToken, analyticsController.getReportByMonth);

router.get('/realtime', authenticateToken, analyticsController.getRealtimeStats);

module.exports = router;
