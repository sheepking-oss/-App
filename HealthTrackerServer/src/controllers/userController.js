const jwt = require('jsonwebtoken');
const { Op } = require('sequelize');
const { User, CheckInRecord, Goal, Reminder } = require('../models');
const moment = require('moment');

const generateToken = (userId) => {
  return jwt.sign(
    { userId },
    process.env.JWT_SECRET,
    { expiresIn: '30d' }
  );
};

const register = async (req, res) => {
  try {
    const { username, email, password, nickname } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({
        success: false,
        message: '用户名、邮箱和密码不能为空',
        error: 'MISSING_FIELDS',
      });
    }

    const existingUser = await User.findOne({
      where: {
        [Op.or]: [{ username }, { email }],
      },
    });

    if (existingUser) {
      const field = existingUser.username === username ? '用户名' : '邮箱';
      return res.status(409).json({
        success: false,
        message: `${field}已存在`,
        error: 'DUPLICATE_FIELD',
      });
    }

    const user = await User.create({
      username,
      email,
      password,
      nickname: nickname || username,
    });

    await Goal.bulkCreate([
      {
        userId: user.id,
        goalType: 'water',
        targetValue: 2000,
        unit: 'ml',
        startDate: moment().format('YYYY-MM-DD'),
        isDaily: true,
        description: '每日饮水目标',
      },
      {
        userId: user.id,
        goalType: 'steps',
        targetValue: 8000,
        unit: 'steps',
        startDate: moment().format('YYYY-MM-DD'),
        isDaily: true,
        description: '每日步数目标',
      },
      {
        userId: user.id,
        goalType: 'sleep',
        targetValue: 8,
        unit: 'hours',
        startDate: moment().format('YYYY-MM-DD'),
        isDaily: true,
        description: '每日睡眠目标',
      },
    ]);

    const token = generateToken(user.id);

    res.status(201).json({
      success: true,
      message: '注册成功',
      data: {
        token,
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          nickname: user.nickname,
          avatar: user.avatar,
          streak: user.streak,
          longestStreak: user.longestStreak,
          totalCheckIns: user.totalCheckIns,
        },
      },
    });
  } catch (error) {
    console.error('注册错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const login = async (req, res) => {
  try {
    const { username, email, password } = req.body;

    if (!password || (!username && !email)) {
      return res.status(400).json({
        success: false,
        message: '请提供用户名或邮箱以及密码',
        error: 'MISSING_FIELDS',
      });
    }

    const whereClause = {};
    if (username) whereClause.username = username;
    if (email) whereClause.email = email;

    const user = await User.findOne({
      where: whereClause,
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: '用户不存在',
        error: 'USER_NOT_FOUND',
      });
    }

    const isPasswordValid = await user.validatePassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: '密码错误',
        error: 'INVALID_PASSWORD',
      });
    }

    const token = generateToken(user.id);

    res.status(200).json({
      success: true,
      message: '登录成功',
      data: {
        token,
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          nickname: user.nickname,
          avatar: user.avatar,
          streak: user.streak,
          longestStreak: user.longestStreak,
          totalCheckIns: user.totalCheckIns,
          lastCheckInDate: user.lastCheckInDate,
        },
      },
    });
  } catch (error) {
    console.error('登录错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const getProfile = async (req, res) => {
  try {
    const user = req.user;

    res.status(200).json({
      success: true,
      data: {
        id: user.id,
        username: user.username,
        email: user.email,
        nickname: user.nickname,
        avatar: user.avatar,
        streak: user.streak,
        longestStreak: user.longestStreak,
        totalCheckIns: user.totalCheckIns,
        lastCheckInDate: user.lastCheckInDate,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error('获取用户信息错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const updateProfile = async (req, res) => {
  try {
    const { nickname, avatar, email } = req.body;
    const user = req.user;

    const updateData = {};
    if (nickname) updateData.nickname = nickname;
    if (avatar) updateData.avatar = avatar;
    
    if (email && email !== user.email) {
      const existingUser = await User.findOne({
        where: { email, id: { [Op.ne]: user.id } },
      });
      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: '邮箱已被使用',
          error: 'DUPLICATE_EMAIL',
        });
      }
      updateData.email = email;
    }

    await user.update(updateData);

    res.status(200).json({
      success: true,
      message: '更新成功',
      data: {
        id: user.id,
        username: user.username,
        email: user.email,
        nickname: user.nickname,
        avatar: user.avatar,
      },
    });
  } catch (error) {
    console.error('更新用户信息错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findByPk(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: '用户不存在',
        error: 'USER_NOT_FOUND',
      });
    }

    const isPasswordValid = await user.validatePassword(currentPassword);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: '当前密码错误',
        error: 'INVALID_PASSWORD',
      });
    }

    await user.update({ password: newPassword });

    res.status(200).json({
      success: true,
      message: '密码修改成功',
    });
  } catch (error) {
    console.error('修改密码错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const getStatistics = async (req, res) => {
  try {
    const userId = req.user.id;
    const { startDate, endDate } = req.query;

    const today = moment().format('YYYY-MM-DD');
    const weekStart = moment().startOf('week').format('YYYY-MM-DD');
    const monthStart = moment().startOf('month').format('YYYY-MM-DD');

    const [todayRecord, weekRecords, monthRecords] = await Promise.all([
      CheckInRecord.findOne({
        where: { userId, checkInDate: today },
      }),
      CheckInRecord.findAll({
        where: {
          userId,
          checkInDate: { [Op.between]: [weekStart, today] },
        },
      }),
      CheckInRecord.findAll({
        where: {
          userId,
          checkInDate: { [Op.between]: [monthStart, today] },
        },
      }),
    ]);

    const weekCompletion = weekRecords.length / 7;
    const monthCompletion = monthRecords.length / moment().daysInMonth();

    res.status(200).json({
      success: true,
      data: {
        today: {
          hasCheckIn: !!todayRecord,
          water: todayRecord?.water || 0,
          steps: todayRecord?.steps || 0,
          sleepHours: todayRecord?.sleepHours || 0,
        },
        week: {
          totalCheckIns: weekRecords.length,
          completionRate: Math.round(weekCompletion * 100),
          avgWater: weekRecords.length > 0 
            ? Math.round(weekRecords.reduce((sum, r) => sum + r.water, 0) / weekRecords.length)
            : 0,
          avgSteps: weekRecords.length > 0
            ? Math.round(weekRecords.reduce((sum, r) => sum + r.steps, 0) / weekRecords.length)
            : 0,
        },
        month: {
          totalCheckIns: monthRecords.length,
          completionRate: Math.round(monthCompletion * 100),
        },
      },
    });
  } catch (error) {
    console.error('获取统计错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

module.exports = {
  register,
  login,
  getProfile,
  updateProfile,
  changePassword,
  getStatistics,
};
