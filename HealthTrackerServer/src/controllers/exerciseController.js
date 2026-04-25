const { Op } = require('sequelize');
const { ExerciseRecord, Goal } = require('../models');
const moment = require('moment');

const createExercise = async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      exerciseDate,
      exerciseType,
      duration,
      calories,
      distance,
      intensity,
      notes,
      clientId,
    } = req.body;

    if (!exerciseType || !duration) {
      return res.status(400).json({
        success: false,
        message: '运动类型和时长不能为空',
        error: 'MISSING_FIELDS',
      });
    }

    if (clientId) {
      const existing = await ExerciseRecord.findOne({
        where: { userId, clientId },
      });
      if (existing) {
        return res.status(200).json({
          success: true,
          message: '运动记录已存在',
          data: { exercise: existing },
        });
      }
    }

    const date = exerciseDate || moment().format('YYYY-MM-DD');

    const exercise = await ExerciseRecord.create({
      userId,
      exerciseDate: date,
      exerciseType,
      duration,
      calories,
      distance,
      intensity: intensity || 'medium',
      notes,
      isSynced: true,
      clientId,
    });

    res.status(201).json({
      success: true,
      message: '运动记录创建成功',
      data: { exercise },
    });
  } catch (error) {
    console.error('创建运动记录错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const updateExercise = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const updateData = req.body;

    const exercise = await ExerciseRecord.findOne({
      where: { id, userId },
    });

    if (!exercise) {
      return res.status(404).json({
        success: false,
        message: '运动记录不存在',
        error: 'RECORD_NOT_FOUND',
      });
    }

    delete updateData.id;
    delete updateData.userId;

    await exercise.update(updateData);

    res.status(200).json({
      success: true,
      message: '更新成功',
      data: { exercise },
    });
  } catch (error) {
    console.error('更新运动记录错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const deleteExercise = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const exercise = await ExerciseRecord.findOne({
      where: { id, userId },
    });

    if (!exercise) {
      return res.status(404).json({
        success: false,
        message: '运动记录不存在',
        error: 'RECORD_NOT_FOUND',
      });
    }

    await exercise.destroy();

    res.status(200).json({
      success: true,
      message: '删除成功',
    });
  } catch (error) {
    console.error('删除运动记录错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const getExercises = async (req, res) => {
  try {
    const userId = req.user.id;
    const { startDate, endDate, exerciseType, page = 1, limit = 20 } = req.query;

    const whereClause = { userId };

    if (startDate && endDate) {
      whereClause.exerciseDate = { [Op.between]: [startDate, endDate] };
    }

    if (exerciseType) {
      whereClause.exerciseType = exerciseType;
    }

    const { count, rows: exercises } = await ExerciseRecord.findAndCountAll({
      where: whereClause,
      order: [['exerciseDate', 'DESC'], ['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset: (parseInt(page) - 1) * parseInt(limit),
    });

    res.status(200).json({
      success: true,
      data: {
        exercises,
        pagination: {
          total: count,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(count / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error('获取运动记录错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const getExerciseById = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const exercise = await ExerciseRecord.findOne({
      where: { id, userId },
    });

    if (!exercise) {
      return res.status(404).json({
        success: false,
        message: '运动记录不存在',
        error: 'RECORD_NOT_FOUND',
      });
    }

    res.status(200).json({
      success: true,
      data: { exercise },
    });
  } catch (error) {
    console.error('获取运动记录错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const getExerciseStatistics = async (req, res) => {
  try {
    const userId = req.user.id;
    const { period = 'week' } = req.query;

    let startDate, endDate;
    const today = moment();

    switch (period) {
      case 'week':
        startDate = today.startOf('week').format('YYYY-MM-DD');
        endDate = today.endOf('week').format('YYYY-MM-DD');
        break;
      case 'month':
        startDate = today.startOf('month').format('YYYY-MM-DD');
        endDate = today.endOf('month').format('YYYY-MM-DD');
        break;
      case 'year':
        startDate = today.startOf('year').format('YYYY-MM-DD');
        endDate = today.endOf('year').format('YYYY-MM-DD');
        break;
      default:
        startDate = today.startOf('week').format('YYYY-MM-DD');
        endDate = today.endOf('week').format('YYYY-MM-DD');
    }

    const exercises = await ExerciseRecord.findAll({
      where: {
        userId,
        exerciseDate: { [Op.between]: [startDate, endDate] },
      },
    });

    const totalDuration = exercises.reduce((sum, e) => sum + e.duration, 0);
    const totalCalories = exercises.reduce((sum, e) => sum + (e.calories || 0), 0);
    const totalDistance = exercises.reduce((sum, e) => sum + (e.distance || 0), 0);

    const typeStats = {};
    exercises.forEach(e => {
      if (!typeStats[e.exerciseType]) {
        typeStats[e.exerciseType] = { count: 0, duration: 0, calories: 0 };
      }
      typeStats[e.exerciseType].count++;
      typeStats[e.exerciseType].duration += e.duration;
      typeStats[e.exerciseType].calories += e.calories || 0;
    });

    res.status(200).json({
      success: true,
      data: {
        period,
        startDate,
        endDate,
        totalExercises: exercises.length,
        totalDuration,
        totalCalories,
        totalDistance,
        typeStats,
      },
    });
  } catch (error) {
    console.error('获取运动统计错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

module.exports = {
  createExercise,
  updateExercise,
  deleteExercise,
  getExercises,
  getExerciseById,
  getExerciseStatistics,
};
