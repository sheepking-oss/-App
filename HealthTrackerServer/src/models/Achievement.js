const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class Achievement extends Model {}

Achievement.init(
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
    achievementType: {
      type: DataTypes.ENUM(
        'streak_7', 'streak_14', 'streak_30', 'streak_90', 'streak_365',
        'total_100', 'total_500', 'total_1000',
        'exercise_10', 'exercise_50', 'exercise_100',
        'perfect_week', 'perfect_month',
        'first_checkin', 'custom'
      ),
      allowNull: false,
      comment: '成就类型',
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: '成就标题',
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: '成就描述',
    },
    icon: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: '成就图标',
    },
    points: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      comment: '成就积分',
    },
    unlockedAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      comment: '解锁时间',
    },
    isNew: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      comment: '是否为新解锁（用于提醒）',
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
    modelName: 'Achievement',
    tableName: 'achievements',
    indexes: [
      {
        fields: ['userId'],
      },
      {
        fields: ['userId', 'achievementType'],
        unique: true,
      },
    ],
  }
);

module.exports = Achievement;
