const { Op } = require('sequelize');
const { Achievement } = require('../models');

const getAchievements = async (req, res) => {
  try {
    const userId = req.user.id;
    const { isNew } = req.query;

    const whereClause = { userId };
    if (isNew !== undefined) {
      whereClause.isNew = isNew === 'true';
    }

    const achievements = await Achievement.findAll({
      where: whereClause,
      order: [['unlockedAt', 'DESC']],
    });

    const totalPoints = achievements.reduce((sum, a) => sum + a.points, 0);

    res.status(200).json({
      success: true,
      data: {
        achievements,
        stats: {
          total: achievements.length,
          totalPoints,
        },
      },
    });
  } catch (error) {
    console.error('获取成就错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const markAsRead = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const achievement = await Achievement.findOne({
      where: { id, userId },
    });

    if (!achievement) {
      return res.status(404).json({
        success: false,
        message: '成就不存在',
        error: 'ACHIEVEMENT_NOT_FOUND',
      });
    }

    await achievement.update({ isNew: false });

    res.status(200).json({
      success: true,
      message: '成就已标记为已读',
      data: { achievement },
    });
  } catch (error) {
    console.error('标记成就已读错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const markAllAsRead = async (req, res) => {
  try {
    const userId = req.user.id;

    await Achievement.update(
      { isNew: false },
      { where: { userId, isNew: true } }
    );

    res.status(200).json({
      success: true,
      message: '所有新成就已标记为已读',
    });
  } catch (error) {
    console.error('标记所有成就已读错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const getNewAchievements = async (req, res) => {
  try {
    const userId = req.user.id;

    const newAchievements = await Achievement.findAll({
      where: { userId, isNew: true },
      order: [['unlockedAt', 'DESC']],
    });

    res.status(200).json({
      success: true,
      data: {
        newAchievements,
        count: newAchievements.length,
      },
    });
  } catch (error) {
    console.error('获取新成就错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

module.exports = {
  getAchievements,
  markAsRead,
  markAllAsRead,
  getNewAchievements,
};
