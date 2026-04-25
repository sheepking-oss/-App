const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class Goal extends Model {}

Goal.init(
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
    goalType: {
      type: DataTypes.ENUM('water', 'steps', 'sleep', 'exercise', 'weight'),
      allowNull: false,
      comment: '目标类型',
    },
    targetValue: {
      type: DataTypes.FLOAT,
      allowNull: false,
      comment: '目标值',
    },
    currentValue: {
      type: DataTypes.FLOAT,
      defaultValue: 0,
      comment: '当前值',
    },
    unit: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: '单位（ml, steps, hours, minutes, kg）',
    },
    startDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      comment: '目标开始日期',
    },
    endDate: {
      type: DataTypes.DATEONLY,
      allowNull: true,
      comment: '目标结束日期（可选，为空则为永久目标）',
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      comment: '是否激活',
    },
    isDaily: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      comment: '是否为每日目标',
    },
    description: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: '目标描述',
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
    modelName: 'Goal',
    tableName: 'goals',
    indexes: [
      {
        fields: ['userId', 'goalType', 'isActive'],
      },
    ],
  }
);

module.exports = Goal;
