const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class ExerciseRecord extends Model {}

ExerciseRecord.init(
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
    exerciseDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      comment: '运动日期',
    },
    exerciseType: {
      type: DataTypes.ENUM(
        'running', 'walking', 'cycling', 'swimming', 'yoga', 
        'strength', 'hiit', 'pilates', 'dance', 'other'
      ),
      allowNull: false,
      comment: '运动类型',
    },
    duration: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: '运动时长（分钟）',
    },
    calories: {
      type: DataTypes.FLOAT,
      allowNull: true,
      comment: '消耗卡路里',
    },
    distance: {
      type: DataTypes.FLOAT,
      allowNull: true,
      comment: '距离（公里）',
    },
    intensity: {
      type: DataTypes.ENUM('low', 'medium', 'high'),
      defaultValue: 'medium',
      comment: '运动强度',
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: '备注',
    },
    isSynced: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      comment: '是否已同步',
    },
    clientId: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: '客户端生成的ID',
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
    modelName: 'ExerciseRecord',
    tableName: 'exercise_records',
    indexes: [
      {
        fields: ['userId'],
      },
      {
        fields: ['exerciseDate'],
      },
      {
        fields: ['exerciseType'],
      },
    ],
  }
);

module.exports = ExerciseRecord;
