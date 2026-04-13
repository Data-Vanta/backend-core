const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');

const DashboardItem = sequelize.define('DashboardItem', {
    id: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true
    },
    dashboardId: {
        type: DataTypes.BIGINT,
        allowNull: false,
        field: 'dashboard_id'
    },
    name: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: 'name'
    },
    type: {
        type: DataTypes.STRING(50),
        allowNull: false,
        field: 'type',
        comment: 'chart, table, stat_card, etc'
    },
    config: {
        type: DataTypes.JSON,
        allowNull: true,
        field: 'config',
        comment: 'Flexible configuration for the item'
    },
    position: {
        type: DataTypes.JSON,
        allowNull: true,
        field: 'position',
        comment: 'Layout info (x, y, w, h)'
    },
    createdAt: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
        field: 'created_at'
    },
    updatedAt: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
        field: 'updated_at'
    }
}, {
    tableName: 'dashboard_items',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
});

module.exports = DashboardItem;
