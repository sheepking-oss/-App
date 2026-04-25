const express = require('express');
const router = express.Router();
const exerciseController = require('../controllers/exerciseController');
const { authenticateToken } = require('../middleware/auth');

router.post('/', authenticateToken, exerciseController.createExercise);
router.get('/', authenticateToken, exerciseController.getExercises);
router.get('/statistics', authenticateToken, exerciseController.getExerciseStatistics);
router.get('/:id', authenticateToken, exerciseController.getExerciseById);
router.put('/:id', authenticateToken, exerciseController.updateExercise);
router.delete('/:id', authenticateToken, exerciseController.deleteExercise);

module.exports = router;
