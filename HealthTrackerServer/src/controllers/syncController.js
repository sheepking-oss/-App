const { Op } = require('sequelize');
const { 
  SyncQueue, 
  CheckInRecord, 
  ExerciseRecord, 
  Goal, 
  Reminder,
  User
} = require('../models');
const moment = require('moment');

const getSyncStatus = async (req, res) => {
  try {
    const userId = req.user.id;
    const { lastSyncTime } = req.query;

    const pendingSyncs = await SyncQueue.findAll({
      where: { userId, status: 'pending' },
      order: [['createdAt', 'ASC']],
    });

    let checkIns = [];
    let exercises = [];
    let goals = [];
    let reminders = [];

    if (lastSyncTime) {
      const syncCutoff = moment(lastSyncTime).toDate();

      [checkIns, exercises, goals, reminders] = await Promise.all([
        CheckInRecord.findAll({
          where: { userId, updatedAt: { [Op.gt]: syncCutoff } },
        }),
        ExerciseRecord.findAll({
          where: { userId, updatedAt: { [Op.gt]: syncCutoff } },
        }),
        Goal.findAll({
          where: { userId, updatedAt: { [Op.gt]: syncCutoff } },
        }),
        Reminder.findAll({
          where: { userId, updatedAt: { [Op.gt]: syncCutoff } },
        }),
      ]);
    }

    const user = await User.findByPk(userId, {
      attributes: ['id', 'streak', 'longestStreak', 'totalCheckIns', 'lastCheckInDate', 'updatedAt'],
    });

    res.status(200).json({
      success: true,
      data: {
        currentServerTime: new Date().toISOString(),
        user,
        pendingSyncs,
        serverUpdates: {
          checkIns,
          exercises,
          goals,
          reminders,
        },
      },
    });
  } catch (error) {
    console.error('获取同步状态错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const processSyncQueue = async (req, res) => {
  try {
    const userId = req.user.id;
    const { syncItems } = req.body;

    if (!syncItems || !Array.isArray(syncItems)) {
      return res.status(400).json({
        success: false,
        message: '同步数据格式错误',
        error: 'INVALID_SYNC_DATA',
      });
    }

    const results = {
      success: [],
      failed: [],
    };

    for (const item of syncItems) {
      try {
        let result;

        switch (item.entityType) {
          case 'checkin':
            result = await processCheckInSync(userId, item);
            break;
          case 'exercise':
            result = await processExerciseSync(userId, item);
            break;
          case 'goal':
            result = await processGoalSync(userId, item);
            break;
          case 'reminder':
            result = await processReminderSync(userId, item);
            break;
          default:
            throw new Error(`Unknown entity type: ${item.entityType}`);
        }

        results.success.push({
          clientId: item.clientId,
          serverId: result?.id,
          operation: item.operation,
        });
      } catch (error) {
        console.error('同步项目失败:', error);
        results.failed.push({
          clientId: item.clientId,
          error: error.message,
        });
      }
    }

    res.status(200).json({
      success: true,
      message: '同步处理完成',
      data: {
        results,
        serverTime: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('处理同步队列错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

const processCheckInSync = async (userId, item) => {
  const { operation, data, clientId } = item;

  if (operation === 'create') {
    const existing = await CheckInRecord.findOne({
      where: {
        [Op.or]: [
          { clientId },
          { userId, checkInDate: data.checkInDate },
        ],
      },
    });

    if (existing) {
      return existing;
    }

    return await CheckInRecord.create({
      ...data,
      userId,
      clientId,
      isSynced: true,
    });
  }

  if (operation === 'update') {
    const record = await CheckInRecord.findOne({
      where: {
        [Op.or]: [
          { id: item.entityId },
          { clientId: item.entityId },
        ],
        userId,
      },
    });

    if (record) {
      await record.update({ ...data, isSynced: true });
      return record;
    }
    throw new Error('Check-in record not found');
  }

  if (operation === 'delete') {
    const record = await CheckInRecord.findOne({
      where: {
        [Op.or]: [
          { id: item.entityId },
          { clientId: item.entityId },
        ],
        userId,
      },
    });

    if (record) {
      await record.destroy();
      return { deleted: true };
    }
    throw new Error('Check-in record not found');
  }
};

const processExerciseSync = async (userId, item) => {
  const { operation, data, clientId } = item;

  if (operation === 'create') {
    const existing = await ExerciseRecord.findOne({
      where: { clientId, userId },
    });

    if (existing) {
      return existing;
    }

    return await ExerciseRecord.create({
      ...data,
      userId,
      clientId,
      isSynced: true,
    });
  }

  if (operation === 'update') {
    const record = await ExerciseRecord.findOne({
      where: {
        [Op.or]: [
          { id: item.entityId },
          { clientId: item.entityId },
        ],
        userId,
      },
    });

    if (record) {
      await record.update({ ...data, isSynced: true });
      return record;
    }
    throw new Error('Exercise record not found');
  }

  if (operation === 'delete') {
    const record = await ExerciseRecord.findOne({
      where: {
        [Op.or]: [
          { id: item.entityId },
          { clientId: item.entityId },
        ],
        userId,
      },
    });

    if (record) {
      await record.destroy();
      return { deleted: true };
    }
    throw new Error('Exercise record not found');
  }
};

const processGoalSync = async (userId, item) => {
  const { operation, data, clientId } = item;

  if (operation === 'create') {
    return await Goal.create({
      ...data,
      userId,
    });
  }

  if (operation === 'update') {
    const record = await Goal.findOne({
      where: { id: item.entityId, userId },
    });

    if (record) {
      await record.update(data);
      return record;
    }
    throw new Error('Goal not found');
  }

  if (operation === 'delete') {
    const record = await Goal.findOne({
      where: { id: item.entityId, userId },
    });

    if (record) {
      await record.destroy();
      return { deleted: true };
    }
    throw new Error('Goal not found');
  }
};

const processReminderSync = async (userId, item) => {
  const { operation, data, clientId } = item;

  if (operation === 'create') {
    return await Reminder.create({
      ...data,
      userId,
    });
  }

  if (operation === 'update') {
    const record = await Reminder.findOne({
      where: { id: item.entityId, userId },
    });

    if (record) {
      await record.update(data);
      return record;
    }
    throw new Error('Reminder not found');
  }

  if (operation === 'delete') {
    const record = await Reminder.findOne({
      where: { id: item.entityId, userId },
    });

    if (record) {
      await record.destroy();
      return { deleted: true };
    }
    throw new Error('Reminder not found');
  }
};

const bulkSync = async (req, res) => {
  try {
    const userId = req.user.id;
    const { 
      lastSyncTime,
      clientCheckIns,
      clientExercises,
      clientGoals,
      clientReminders,
    } = req.body;

    const results = {
      checkIns: { created: 0, updated: 0, failed: [] },
      exercises: { created: 0, updated: 0, failed: [] },
      goals: { created: 0, updated: 0, failed: [] },
      reminders: { created: 0, updated: 0, failed: [] },
      serverData: {},
    };

    if (clientCheckIns && Array.isArray(clientCheckIns)) {
      for (const item of clientCheckIns) {
        try {
          const existing = await CheckInRecord.findOne({
            where: {
              [Op.or]: [
              { clientId: item.clientId },
              { userId, checkInDate: item.checkInDate },
            ],
            },
          });

          if (existing) {
            await existing.update({ ...item, userId, isSynced: true });
            results.checkIns.updated++;
          } else {
            await CheckInRecord.create({ ...item, userId, isSynced: true });
            results.checkIns.created++;
          }
        } catch (error) {
          results.checkIns.failed.push(item.clientId);
        }
      }
    }

    if (clientExercises && Array.isArray(clientExercises)) {
      for (const item of clientExercises) {
        try {
          const existing = await ExerciseRecord.findOne({
            where: { clientId: item.clientId, userId },
          });

          if (existing) {
            await existing.update({ ...item, userId, isSynced: true });
            results.exercises.updated++;
          } else {
            await ExerciseRecord.create({ ...item, userId, isSynced: true });
            results.exercises.created++;
          }
        } catch (error) {
          results.exercises.failed.push(item.clientId);
        }
      }
    }

    if (lastSyncTime) {
      const syncCutoff = moment(lastSyncTime).toDate();
      const [serverCheckIns, serverExercises, serverGoals, serverReminders] = await Promise.all([
        CheckInRecord.findAll({
          where: { userId, updatedAt: { [Op.gt]: syncCutoff } },
        }),
        ExerciseRecord.findAll({
          where: { userId, updatedAt: { [Op.gt]: syncCutoff } },
        }),
        Goal.findAll({
          where: { userId, updatedAt: { [Op.gt]: syncCutoff } },
        }),
        Reminder.findAll({
          where: { userId, updatedAt: { [Op.gt]: syncCutoff } },
        }),
      ]);

      results.serverData = {
        checkIns: serverCheckIns,
        exercises: serverExercises,
        goals: serverGoals,
        reminders: serverReminders,
      };
    }

    const user = await User.findByPk(userId, {
      attributes: ['id', 'streak', 'longestStreak', 'totalCheckIns', 'lastCheckInDate'],
    });

    res.status(200).json({
      success: true,
      message: '批量同步完成',
      data: {
        results,
        user,
        serverTime: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('批量同步错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: 'SERVER_ERROR',
    });
  }
};

module.exports = {
  getSyncStatus,
  processSyncQueue,
  bulkSync,
};
