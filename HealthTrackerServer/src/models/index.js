const sequelize = require('../config/database');

const User = require('./User');
const CheckInRecord = require('./CheckInRecord');
const ExerciseRecord = require('./ExerciseRecord');
const Goal = require('./Goal');
const Reminder = require('./Reminder');
const Achievement = require('./Achievement');
const SyncQueue = require('./SyncQueue');

User.hasMany(CheckInRecord, { foreignKey: 'userId', as: 'checkInRecords' });
CheckInRecord.belongsTo(User, { foreignKey: 'userId', as: 'user' });

User.hasMany(ExerciseRecord, { foreignKey: 'userId', as: 'exerciseRecords' });
ExerciseRecord.belongsTo(User, { foreignKey: 'userId', as: 'user' });

User.hasMany(Goal, { foreignKey: 'userId', as: 'goals' });
Goal.belongsTo(User, { foreignKey: 'userId', as: 'user' });

User.hasMany(Reminder, { foreignKey: 'userId', as: 'reminders' });
Reminder.belongsTo(User, { foreignKey: 'userId', as: 'user' });

User.hasMany(Achievement, { foreignKey: 'userId', as: 'achievements' });
Achievement.belongsTo(User, { foreignKey: 'userId', as: 'user' });

User.hasMany(SyncQueue, { foreignKey: 'userId', as: 'syncQueues' });
SyncQueue.belongsTo(User, { foreignKey: 'userId', as: 'user' });

const initDatabase = async () => {
  try {
    await sequelize.authenticate();
    console.log('数据库连接成功');
    
    if (process.env.NODE_ENV === 'development') {
      await sequelize.sync({ alter: true });
      console.log('数据库模型同步完成');
    } else {
      await sequelize.sync();
    }
    
    console.log('所有模型已同步');
  } catch (error) {
    console.error('数据库初始化失败:', error);
    throw error;
  }
};

module.exports = {
  sequelize,
  initDatabase,
  User,
  CheckInRecord,
  ExerciseRecord,
  Goal,
  Reminder,
  Achievement,
  SyncQueue,
};
