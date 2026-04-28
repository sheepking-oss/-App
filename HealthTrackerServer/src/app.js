require('dotenv').config();

const express = require('express');
const cors = require('cors');
const { initDatabase } = require('./models');

const userRoutes = require('./routes/userRoutes');
const checkInRoutes = require('./routes/checkInRoutes');
const exerciseRoutes = require('./routes/exerciseRoutes');
const goalRoutes = require('./routes/goalRoutes');
const reminderRoutes = require('./routes/reminderRoutes');
const achievementRoutes = require('./routes/achievementRoutes');
const syncRoutes = require('./routes/syncRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use('/api/v1/users', userRoutes);
app.use('/api/v1/checkins', checkInRoutes);
app.use('/api/v1/exercises', exerciseRoutes);
app.use('/api/v1/goals', goalRoutes);
app.use('/api/v1/reminders', reminderRoutes);
app.use('/api/v1/achievements', achievementRoutes);
app.use('/api/v1/sync', syncRoutes);
app.use('/api/v1/analytics', analyticsRoutes);

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

app.get('/', (req, res) => {
  res.json({
    name: 'Health Tracker API',
    version: '1.0.0',
    description: '健康打卡运动记录服务端 API',
    endpoints: {
      users: '/api/v1/users',
      checkins: '/api/v1/checkins',
      exercises: '/api/v1/exercises',
      goals: '/api/v1/goals',
      reminders: '/api/v1/reminders',
      achievements: '/api/v1/achievements',
      sync: '/api/v1/sync',
      analytics: '/api/v1/analytics',
    },
    analytics_endpoints: {
      weekly_report: 'GET /api/v1/analytics/weekly?days=7',
      custom_report: 'GET /api/v1/analytics/custom?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD',
      monthly_report: 'GET /api/v1/analytics/monthly?year=2024&month=4',
      realtime_stats: 'GET /api/v1/analytics/realtime',
    },
    note: '健康分析已改为实时计算，每次请求都会从数据库获取最新数据'
  });
});

app.use((err, req, res, next) => {
  console.error('Error:', err);
  
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: '数据验证失败',
      error: err.errors,
    });
  }

  if (err.name === 'UnauthorizedError') {
    return res.status(401).json({
      success: false,
      message: '未授权访问',
      error: 'UNAUTHORIZED',
    });
  }

  res.status(500).json({
    success: false,
    message: '服务器内部错误',
    error: process.env.NODE_ENV === 'development' ? err.message : 'SERVER_ERROR',
  });
});

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: '请求的资源不存在',
    error: 'NOT_FOUND',
  });
});

const startServer = async () => {
  try {
    await initDatabase();
    
    app.listen(PORT, () => {
      console.log(`========================================`);
      console.log(`  Health Tracker Server`);
      console.log(`========================================`);
      console.log(`  Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`  Port: ${PORT}`);
      console.log(`  URL: http://localhost:${PORT}`);
      console.log(`========================================`);
    });
  } catch (error) {
    console.error('服务器启动失败:', error);
    process.exit(1);
  }
};

startServer();

module.exports = app;
