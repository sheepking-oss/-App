const { Reminder } = require('../models');

const getReminders = async (req, res) => {
  try {
    const userId = req.user.id;
    const { isEnabled } = req.query;

    const whereClause = { userId };
    if (isEnabled !== undefined) {
      whereClause.isEnabled = isEnabled === 'true';
    }

    const reminders = await Reminder.findAll({
      where: whereClause,
      order: [['time', 'ASC']],
    });

    res.status(200).json({
      success: true,
      data: { reminders },
    });
  } catch (error) {
    console.error('获取提醒错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const createReminder = async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      reminderType,
      title,
      message,
      time,
      days,
      sound,
      vibration,
    } = req.body;

    if (!reminderType || !title || !time) {
      return res.status(400).json({
        success: false,
        message: '提醒类型、标题和时间不能为空',
        error: 'MISSING_FIELDS',
      });
    }

    const reminder = await Reminder.create({
      userId,
      reminderType,
      title,
      message,
      time,
      days: days || [1, 2, 3, 4, 5, 6, 7],
      isEnabled: true,
      sound,
      vibration: vibration !== false,
    });

    res.status(201).json({
      success: true,
      message: '提醒创建成功',
      data: { reminder },
    });
  } catch (error) {
    console.error('创建提醒错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const updateReminder = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const updateData = req.body;

    const reminder = await Reminder.findOne({
      where: { id, userId },
    });

    if (!reminder) {
      return res.status(404).json({
        success: false,
        message: '提醒不存在',
        error: 'REMINDER_NOT_FOUND',
      });
    }

    delete updateData.id;
    delete updateData.userId;

    await reminder.update(updateData);

    res.status(200).json({
      success: true,
      message: '更新成功',
      data: { reminder },
    });
  } catch (error) {
    console.error('更新提醒错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const deleteReminder = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const reminder = await Reminder.findOne({
      where: { id, userId },
    });

    if (!reminder) {
      return res.status(404).json({
        success: false,
        message: '提醒不存在',
        error: 'REMINDER_NOT_FOUND',
      });
    }

    await reminder.destroy();

    res.status(200).json({
      success: true,
      message: '删除成功',
    });
  } catch (error) {
    console.error('删除提醒错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const toggleReminder = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const reminder = await Reminder.findOne({
      where: { id, userId },
    });

    if (!reminder) {
      return res.status(404).json({
        success: false,
        message: '提醒不存在',
        error: 'REMINDER_NOT_FOUND',
      });
    }

    await reminder.update({ isEnabled: !reminder.isEnabled });

    res.status(200).json({
      success: true,
      message: reminder.isEnabled ? '提醒已启用' : '提醒已禁用',
      data: { reminder },
    });
  } catch (error) {
    console.error('切换提醒状态错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

module.exports = {
  getReminders,
  createReminder,
  updateReminder,
  deleteReminder,
  toggleReminder,
};
