const { Op } = require('sequelize');
const { Goal } = require('../models');
const moment = require('moment');

const getGoals = async (req, res) => {
  try {
    const userId = req.user.id;
    const { goalType, isActive, isDaily } = req.query;

    const whereClause = { userId };

    if (goalType) whereClause.goalType = goalType;
    if (isActive !== undefined) whereClause.isActive = isActive === 'true';
    if (isDaily !== undefined) whereClause.isDaily = isDaily === 'true';

    const goals = await Goal.findAll({
      where: whereClause,
      order: [['createdAt', 'ASC']],
    });

    res.status(200).json({
      success: true,
      data: { goals },
    });
  } catch (error) {
    console.error('获取目标错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const createGoal = async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      goalType,
      targetValue,
      unit,
      startDate,
      endDate,
      isDaily,
      description,
    } = req.body;

    if (!goalType || !targetValue || !unit) {
      return res.status(400).json({
        success: false,
        message: '目标类型、目标值和单位不能为空',
        error: 'MISSING_FIELDS',
      });
    }

    if (isDaily) {
      const existingDaily = await Goal.findOne({
        where: { userId, goalType, isDaily: true, isActive: true },
      });
      if (existingDaily) {
        return res.status(409).json({
          success: false,
          message: '该类型的每日目标已存在',
          error: 'DUPLICATE_GOAL',
        });
      }
    }

    const goal = await Goal.create({
      userId,
      goalType,
      targetValue,
      unit,
      startDate: startDate || moment().format('YYYY-MM-DD'),
      endDate,
      isDaily: isDaily !== false,
      isActive: true,
      description,
    });

    res.status(201).json({
      success: true,
      message: '目标创建成功',
      data: { goal },
    });
  } catch (error) {
    console.error('创建目标错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const updateGoal = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const updateData = req.body;

    const goal = await Goal.findOne({
      where: { id, userId },
    });

    if (!goal) {
      return res.status(404).json({
        success: false,
        message: '目标不存在',
        error: 'GOAL_NOT_FOUND',
      });
    }

    delete updateData.id;
    delete updateData.userId;

    await goal.update(updateData);

    res.status(200).json({
      success: true,
      message: '更新成功',
      data: { goal },
    });
  } catch (error) {
    console.error('更新目标错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const deleteGoal = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const goal = await Goal.findOne({
      where: { id, userId },
    });

    if (!goal) {
      return res.status(404).json({
        success: false,
        message: '目标不存在',
        error: 'GOAL_NOT_FOUND',
      });
    }

    await goal.destroy();

    res.status(200).json({
      success: true,
      message: '删除成功',
    });
  } catch (error) {
    console.error('删除目标错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const getGoalById = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const goal = await Goal.findOne({
      where: { id, userId },
    });

    if (!goal) {
      return res.status(404).json({
        success: false,
        message: '目标不存在',
        error: 'GOAL_NOT_FOUND',
      });
    }

    res.status(200).json({
      success: true,
      data: { goal },
    });
  } catch (error) {
    console.error('获取目标错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const updateGoalProgress = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const { currentValue } = req.body;

    const goal = await Goal.findOne({
      where: { id, userId },
    });

    if (!goal) {
      return res.status(404).json({
        success: false,
        message: '目标不存在',
        error: 'GOAL_NOT_FOUND',
      });
    }

    await goal.update({ currentValue });

    res.status(200).json({
      success: true,
      message: '进度更新成功',
      data: { goal },
    });
  } catch (error) {
    console.error('更新目标进度错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

module.exports = {
  getGoals,
  createGoal,
  updateGoal,
  deleteGoal,
  getGoalById,
  updateGoalProgress,
};
