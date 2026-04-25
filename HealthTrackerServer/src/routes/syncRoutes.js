const express = require('express');
const router = express.Router();
const syncController = require('../controllers/syncController');
const { authenticateToken } = require('../middleware/auth');

router.get('/status', authenticateToken, syncController.getSyncStatus);
router.post('/process', authenticateToken, syncController.processSyncQueue);
router.post('/bulk', authenticateToken, syncController.bulkSync);

module.exports = router;
