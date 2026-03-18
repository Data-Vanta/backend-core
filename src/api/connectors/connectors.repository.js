const Connector = require('./connectors.model');
const TeamConnectorAccess = require('./teamConnectorAccess.model');
const { Op } = require('sequelize');

class ConnectorsRepository {
  async create(payload) {
    return Connector.create(payload);
  }

  async findById(id) {
    return Connector.findByPk(id);
  }

  async grantAccessToTeam(connectorId, teamId) {
    return TeamConnectorAccess.findOrCreate({
      where: { connector_id: connectorId, team_id: teamId },
      defaults: { connector_id: connectorId, team_id: teamId },
    });
  }

  async revokeAccessFromTeam(connectorId, teamId) {
    return TeamConnectorAccess.destroy({
      where: { connector_id: connectorId, team_id: teamId },
    });
  }

  async checkTeamAccess(connectorId, teamId) {
    const row = await TeamConnectorAccess.findOne({
      where: { connector_id: connectorId, team_id: teamId },
    });
    return !!row;
  }

  async findAllForUser(userId, userTeamIds = []) {
    let sharedConnectorIds = [];
    if (userTeamIds.length > 0) {
      const sharedAccess = await TeamConnectorAccess.findAll({
        where: { team_id: userTeamIds },
        attributes: ['connector_id'],
      });
      sharedConnectorIds = [...new Set(sharedAccess.map((row) => row.connector_id))];
    }

    const where = {
      [Op.or]: [
        { created_by: userId },
        ...(sharedConnectorIds.length > 0 ? [{ id: { [Op.in]: sharedConnectorIds } }] : []),
      ],
    };

    return Connector.findAll({
      where,
      order: [['updated_at', 'DESC']],
      limit: 200,
    });
  }

  async findAccessibleById(connectorId, userId, userTeamIds = []) {
    const connector = await this.findById(connectorId);
    if (!connector) return null;

    if (connector.created_by === userId) {
      return connector;
    }

    if (!userTeamIds.length) return null;

    const hasAccess = await TeamConnectorAccess.findOne({
      where: {
        connector_id: connectorId,
        team_id: { [Op.in]: userTeamIds },
      },
    });

    return hasAccess ? connector : null;
  }

  async updateById(id, updateData) {
    const [affected] = await Connector.update(updateData, { where: { id } });
    return affected > 0;
  }

  async deleteById(id) {
    return Connector.destroy({ where: { id } });
  }
}

module.exports = new ConnectorsRepository();
