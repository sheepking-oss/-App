const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class SyncQueue extends Model {}

SyncQueue.init(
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
    operation: {
      type: DataTypes.ENUM('create', 'update', 'delete'),
      allowNull: false,
      comment: '操作类型',
    },
    entityType: {
      type: DataTypes.ENUM('checkin', 'exercise', 'goal', 'reminder'),
      allowNull: false,
      comment: '实体类型',
    },
    entityId: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: '实体ID（可能是客户端生成的）',
    },
    data: {
      type: DataTypes.JSON,
      allowNull: false,
      comment: '同步的数据',
    },
    status: {
      type: DataTypes.ENUM('pending', 'processing', 'completed', 'failed'),
      defaultValue: 'pending',
      comment: '同步状态',
    },
    retryCount: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      comment: '重试次数',
    },
    errorMessage: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: '错误信息',
    },
    syncedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: '同步完成时间',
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
    modelName: 'SyncQueue',
    tableName: 'sync_queues',
    indexes: [
      {
        fields: ['userId', 'status'],
      },
      {
        fields: ['userId', 'entityType', 'entityId'],
      },
      {
        fields: ['status', 'createdAt'],
      },
    ],
  }
);

module.exports = SyncQueue;
