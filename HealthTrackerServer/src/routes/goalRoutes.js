const express = require('express');
const router = express.Router();
const goalController = require('../controllers/goalController');
const { authenticateToken } = require('../middleware/auth');

router.post('/', authenticateToken, goalController.createGoal);
router.get('/', authenticateToken, goalController.getGoals);
router.get('/:id', authenticateToken, goalController.getGoalById);
router.put('/:id', authenticateToken, goalController.updateGoal);
router.delete('/:id', authenticateToken, goalController.deleteGoal);
router.patch('/:id/progress', authenticateToken, goalController.updateGoalProgress);

module.exports = router;
