const express = require('express');
const router = express.Router();
const achievementController = require('../controllers/achievementController');
const { authenticateToken } = require('../middleware/auth');

router.get('/', authenticateToken, achievementController.getAchievements);
router.get('/new', authenticateToken, achievementController.getNewAchievements);
router.patch('/:id/read', authenticateToken, achievementController.markAsRead);
router.patch('/mark-all-read', authenticateToken, achievementController.markAllAsRead);

module.exports = router;
