const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class CheckInRecord extends Model {}

CheckInRecord.init(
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
    checkInDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      comment: '打卡日期',
    },
    checkInTime: {
      type: DataTypes.TIME,
      allowNull: false,
      comment: '打卡时间',
    },
    water: {
      type: DataTypes.FLOAT,
      defaultValue: 0,
      comment: '饮水量（毫升）',
    },
    waterCompleted: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: '饮水目标是否完成',
    },
    weight: {
      type: DataTypes.FLOAT,
      allowNull: true,
      comment: '体重（公斤）',
    },
    steps: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      comment: '步数',
    },
    stepsCompleted: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: '步数目标是否完成',
    },
    sleepHours: {
      type: DataTypes.FLOAT,
      defaultValue: 0,
      comment: '睡眠时长（小时）',
    },
    sleepCompleted: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: '睡眠目标是否完成',
    },
    mood: {
      type: DataTypes.ENUM('great', 'good', 'normal', 'bad', 'terrible'),
      allowNull: true,
      comment: '心情状态',
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: '备注',
    },
    isSynced: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      comment: '是否已同步（用于离线缓存标记）',
    },
    clientId: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: '客户端生成的ID，用于同步去重',
    },
    isMakeup: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: '是否为补签记录',
    },
    makeupAt: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: '补签时间',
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
    modelName: 'CheckInRecord',
    tableName: 'check_in_records',
    indexes: [
      {
        fields: ['userId', 'checkInDate'],
        unique: true,
      },
      {
        fields: ['userId'],
      },
      {
        fields: ['checkInDate'],
      },
    ],
  }
);

module.exports = CheckInRecord;
