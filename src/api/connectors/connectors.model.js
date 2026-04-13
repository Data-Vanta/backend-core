const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');

const Connector = sequelize.define('Connector', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  created_by: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  type: {
    type: DataTypes.ENUM('postgres', 'mysql', 'mongo'),
    allowNull: false,
  },
  host: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  port: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  username: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  encrypted_password: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  encryption_iv: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  encryption_tag: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  encryption_key_version: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'v1',
  },
  database_name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  status: {
    type: DataTypes.ENUM('pending', 'validating', 'active', 'failed'),
    allowNull: false,
    defaultValue: 'pending',
  },
  last_validation_error: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  last_validated_at: {
    type: DataTypes.DATE,
    allowNull: true,
  },
}, {
  tableName: 'connectors',
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { fields: ['created_by'], name: 'idx_connectors_created_by' },
    { fields: ['created_by', 'name'], name: 'idx_connectors_created_by_name' },
  ],
});

module.exports = Connector;
