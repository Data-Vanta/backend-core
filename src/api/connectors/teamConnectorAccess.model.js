const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');
const Team = require('../team/team.model');
const Connector = require('./connectors.model');

const TeamConnectorAccess = sequelize.define('TeamConnectorAccess', {
  team_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: Team,
      key: 'team_id',
    },
  },
  connector_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: Connector,
      key: 'id',
    },
  },
}, {
  tableName: 'team_connector_access',
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    {
      unique: true,
      fields: ['team_id', 'connector_id'],
      name: 'ux_team_connector_access_team_connector',
    },
    { fields: ['connector_id'], name: 'idx_team_connector_access_connector_id' },
    { fields: ['team_id'], name: 'idx_team_connector_access_team_id' },
  ],
});

Team.belongsToMany(Connector, {
  through: TeamConnectorAccess,
  foreignKey: 'team_id',
  otherKey: 'connector_id',
  as: 'connectors',
});

Connector.belongsToMany(Team, {
  through: TeamConnectorAccess,
  foreignKey: 'connector_id',
  otherKey: 'team_id',
  as: 'sharedWithTeams',
});

TeamConnectorAccess.belongsTo(Team, {
  foreignKey: 'team_id',
  as: 'team',
});

TeamConnectorAccess.belongsTo(Connector, {
  foreignKey: 'connector_id',
  as: 'connector',
});

module.exports = TeamConnectorAccess;
