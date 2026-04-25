const express = require('express');
const router = express.Router();
const reminderController = require('../controllers/reminderController');
const { authenticateToken } = require('../middleware/auth');

router.post('/', authenticateToken, reminderController.createReminder);
router.get('/', authenticateToken, reminderController.getReminders);
router.put('/:id', authenticateToken, reminderController.updateReminder);
router.delete('/:id', authenticateToken, reminderController.deleteReminder);
router.patch('/:id/toggle', authenticateToken, reminderController.toggleReminder);

module.exports = router;
