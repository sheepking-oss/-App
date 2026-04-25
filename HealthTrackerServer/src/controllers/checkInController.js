const { Op } = require('sequelize');
const { CheckInRecord, User, Goal, Achievement } = require('../models');
const moment = require('moment');

const checkStreakAndAchievements = async (userId, checkInDate) => {
  const user = await User.findByPk(userId);
  if (!user) return;

  const today = moment(checkInDate).format('YYYY-MM-DD');
  const yesterday = moment(checkInDate).subtract(1, 'day').format('YYYY-MM-DD');
  
  let newStreak = 1;
  
  if (user.lastCheckInDate === yesterday) {
    newStreak = user.streak + 1;
  } else if (user.lastCheckInDate !== today) {
    newStreak = 1;
  } else {
    newStreak = user.streak;
  }

  const updateData = {
    streak: newStreak,
    totalCheckIns: user.totalCheckIns + 1,
    lastCheckInDate: today,
  };

  if (newStreak > user.longestStreak) {
    updateData.longestStreak = newStreak;
  }

  await user.update(updateData);

  const achievementRules = [
    { type: 'streak_7', days: 7, title: '周打卡达人', desc: '连续打卡7天' },
    { type: 'streak_14', days: 14, title: '双周达人', desc: '连续打卡14天' },
    { type: 'streak_30', days: 30, title: '月度达人', desc: '连续打卡30天' },
    { type: 'streak_90', days: 90, title: '季度达人', desc: '连续打卡90天' },
    { type: 'streak_365', days: 365, title: '年度达人', desc: '连续打卡365天' },
    { type: 'total_100', days: 100, title: '百次打卡', desc: '累计打卡100次' },
    { type: 'total_500', days: 500, title: '五百次达人', desc: '累计打卡500次' },
    { type: 'first_checkin', days: 1, title: '首次打卡', desc: '完成首次打卡' },
  ];

  const newAchievements = [];

  for (const rule of achievementRules) {
    let shouldUnlock = false;
    
    if (rule.type.startsWith('streak_') && newStreak === rule.days) {
      shouldUnlock = true;
    } else if (rule.type.startsWith('total_') && updateData.totalCheckIns === rule.days) {
      shouldUnlock = true;
    } else if (rule.type === 'first_checkin' && updateData.totalCheckIns === 1) {
      shouldUnlock = true;
    }

    if (shouldUnlock) {
      const existing = await Achievement.findOne({
        where: { userId, achievementType: rule.type },
      });

      if (!existing) {
        const achievement = await Achievement.create({
          userId,
          achievementType: rule.type,
          title: rule.title,
          description: rule.desc,
          points: rule.days * 10,
          isNew: true,
        });
        newAchievements.push(achievement);
      }
    }
  }

  return newAchievements;
};

const createCheckIn = async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      checkInDate,
      checkInTime,
      water,
      weight,
      steps,
      sleepHours,
      mood,
      notes,
      clientId,
    } = req.body;

    const date = checkInDate || moment().format('YYYY-MM-DD');
    const time = checkInTime || moment().format('HH:mm:ss');

    const existingRecord = await CheckInRecord.findOne({
      where: { userId, checkInDate: date },
    });

    if (existingRecord) {
      return res.status(409).json({
        success: false,
        message: '今日已打卡',
        error: 'ALREADY_CHECKED_IN',
      });
    }

    if (clientId) {
      const existingByClientId = await CheckInRecord.findOne({
        where: { userId, clientId },
      });
      if (existingByClientId) {
        return res.status(200).json({
          success: true,
          message: '打卡记录已存在',
          data: { checkIn: existingByClientId, newAchievements: [] },
        });
      }
    }

    const userGoals = await Goal.findAll({
      where: { userId, isActive: true, isDaily: true },
    });

    const goalMap = {};
    userGoals.forEach(goal => {
      goalMap[goal.goalType] = goal.targetValue;
    });

    const checkIn = await CheckInRecord.create({
      userId,
      checkInDate: date,
      checkInTime: time,
      water: water || 0,
      waterCompleted: (water || 0) >= (goalMap.water || 2000),
      weight,
      steps: steps || 0,
      stepsCompleted: (steps || 0) >= (goalMap.steps || 8000),
      sleepHours: sleepHours || 0,
      sleepCompleted: (sleepHours || 0) >= (goalMap.sleep || 8),
      mood,
      notes,
      isSynced: true,
      clientId,
    });

    const newAchievements = await checkStreakAndAchievements(userId, date);

    res.status(201).json({
      success: true,
      message: '打卡成功',
      data: {
        checkIn,
        newAchievements,
      },
    });
  } catch (error) {
    console.error('打卡错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const updateCheckIn = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const updateData = req.body;

    const checkIn = await CheckInRecord.findOne({
      where: { id, userId },
    });

    if (!checkIn) {
      return res.status(404).json({
        success: false,
        message: '打卡记录不存在',
        error: 'RECORD_NOT_FOUND',
      });
    }

    if (updateData.water !== undefined || updateData.steps !== undefined || updateData.sleepHours !== undefined) {
      const userGoals = await Goal.findAll({
        where: { userId, isActive: true, isDaily: true },
      });

      const goalMap = {};
      userGoals.forEach(goal => {
        goalMap[goal.goalType] = goal.targetValue;
      });

      if (updateData.water !== undefined) {
        updateData.waterCompleted = updateData.water >= (goalMap.water || 2000);
      }
      if (updateData.steps !== undefined) {
        updateData.stepsCompleted = updateData.steps >= (goalMap.steps || 8000);
      }
      if (updateData.sleepHours !== undefined) {
        updateData.sleepCompleted = updateData.sleepHours >= (goalMap.sleep || 8);
      }
    }

    delete updateData.id;
    delete updateData.userId;
    delete updateData.checkInDate;

    await checkIn.update(updateData);

    res.status(200).json({
      success: true,
      message: '更新成功',
      data: { checkIn },
    });
  } catch (error) {
    console.error('更新打卡记录错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const getCheckInByDate = async (req, res) => {
  try {
    const userId = req.user.id;
    const { date } = req.params;

    const checkIn = await CheckInRecord.findOne({
      where: { userId, checkInDate: date },
    });

    res.status(200).json({
      success: true,
      data: { checkIn },
    });
  } catch (error) {
    console.error('获取打卡记录错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const getCheckInsByRange = async (req, res) => {
  try {
    const userId = req.user.id;
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: '请提供开始和结束日期',
        error: 'MISSING_PARAMS',
      });
    }

    const checkIns = await CheckInRecord.findAll({
      where: {
        userId,
        checkInDate: {
          [Op.between]: [startDate, endDate],
        },
      },
      order: [['checkInDate', 'ASC']],
    });

    res.status(200).json({
      success: true,
      data: { checkIns },
    });
  } catch (error) {
    console.error('获取打卡记录范围错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const getCalendarData = async (req, res) => {
  try {
    const userId = req.user.id;
    const { year, month } = req.query;

    if (!year || !month) {
      return res.status(400).json({
        success: false,
        message: '请提供年份和月份',
        error: 'MISSING_PARAMS',
      });
    }

    const startDate = moment(`${year}-${month}-01`).format('YYYY-MM-DD');
    const endDate = moment(startDate).endOf('month').format('YYYY-MM-DD');

    const checkIns = await CheckInRecord.findAll({
      where: {
        userId,
        checkInDate: {
          [Op.between]: [startDate, endDate],
        },
      },
      attributes: ['checkInDate', 'waterCompleted', 'stepsCompleted', 'sleepCompleted'],
    });

    const calendarData = {};
    checkIns.forEach(checkIn => {
      const completedCount = [checkIn.waterCompleted, checkIn.stepsCompleted, checkIn.sleepCompleted]
        .filter(Boolean).length;
      
      let status = 'partial';
      if (completedCount === 3) status = 'complete';
      else if (completedCount === 0) status = 'incomplete';

      calendarData[checkIn.checkInDate] = {
        hasCheckIn: true,
        status,
        completedGoals: completedCount,
        totalGoals: 3,
      };
    });

    res.status(200).json({
      success: true,
      data: {
        year: parseInt(year),
        month: parseInt(month),
        startDate,
        endDate,
        records: calendarData,
      },
    });
  } catch (error) {
    console.error('获取日历数据错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

module.exports = {
  createCheckIn,
  updateCheckIn,
  getCheckInByDate,
  getCheckInsByRange,
  getCalendarData,
};
