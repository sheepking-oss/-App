const express = require('express');
const router = express.Router();
const checkInController = require('../controllers/checkInController');
const { authenticateToken } = require('../middleware/auth');

router.post('/', authenticateToken, checkInController.createCheckIn);
router.put('/:id', authenticateToken, checkInController.updateCheckIn);
router.get('/date/:date', authenticateToken, checkInController.getCheckInByDate);
router.get('/range', authenticateToken, checkInController.getCheckInsByRange);
router.get('/calendar', authenticateToken, checkInController.getCalendarData);

module.exports = router;
