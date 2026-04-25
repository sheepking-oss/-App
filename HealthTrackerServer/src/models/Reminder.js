const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class Reminder extends Model {}

Reminder.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id',
      },
    },
    reminderType: {
      type: DataTypes.ENUM(
        'water', 'exercise', 'sleep', 'weight', 'checkin', 'custom'
      ),
      allowNull: false,
      comment: '提醒类型',
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: '提醒标题',
    },
    message: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: '提醒消息',
    },
    time: {
      type: DataTypes.TIME,
      allowNull: false,
      comment: '提醒时间（HH:MM格式）',
    },
    days: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: [1, 2, 3, 4, 5, 6, 7],
      comment: '提醒的星期几（1=周一，7=周日）',
    },
    isEnabled: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      comment: '是否启用',
    },
    sound: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: '提醒铃声',
    },
    vibration: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      comment: '是否震动',
    },
    createdAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    updatedAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    modelName: 'Reminder',
    tableName: 'reminders',
    indexes: [
      {
        fields: ['userId'],
      },
      {
        fields: ['userId', 'isEnabled'],
      },
    ],
  }
);

module.exports = Reminder;
