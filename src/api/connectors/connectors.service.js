const TeamRepository = require('../team/team.repository');
const connectorsRepository = require('./connectors.repository');
const {
  createConnectorSchema,
  updateConnectorSchema,
  sqlQuerySchema,
  mongoQuerySchema,
} = require('./connectors.validation');
const { encryptSecret, decryptSecret } = require('../../utils/connectorCrypto');
const { createStrategy } = require('./strategies/database-connector.strategy');
const poolManager = require('./pools/pool-manager');
const { connectorConfig } = require('../../config/database');

function sanitizeConnector(connector) {
  if (!connector) return null;
  const plain = connector.get ? connector.get({ plain: true }) : { ...connector };
  delete plain.encrypted_password;
  delete plain.encryption_iv;
  delete plain.encryption_tag;
  delete plain.encryption_key_version;
  return plain;
}

class ConnectorsService {
  async createConnectorStrategy(connectorWithPassword) {
    const pool = await poolManager.getPool(connectorWithPassword);
    return createStrategy(connectorWithPassword, pool);
  }

  async findAccessibleConnector(connectorId, userId) {
    const teamIds = await this.getVisibleTeamIds(userId);
    return connectorsRepository.findAccessibleById(connectorId, userId, teamIds);
  }



  async ensureUserInTeam(teamId, userId) {
    const inTeam = await TeamRepository.isUserInTeam(teamId, userId);
    if (!inTeam) {
      throw { statusCode: 404, message: 'Connector not found' };
    }
  }

  async ensureManagementAccess(connector, userId) {
    if (connector.created_by !== userId) {
      throw { statusCode: 403, message: 'Only the connector owner can manage this connector' };
    }
  }

  async getVisibleTeamIds(userId) {
    const memberships = await TeamRepository.getUserTeams(userId, 200, 0);
    return memberships.map((m) => m.team_id);
  }

  async runAsyncValidation(connectorId) {
    const connector = await connectorsRepository.findById(connectorId);
    if (!connector) return;

    await connectorsRepository.updateById(connector.id, {
      status: 'validating',
      last_validation_error: null,
    });

    try {
      const withPassword = {
        ...(connector.get ? connector.get({ plain: true }) : connector),
        password: decryptSecret({
          encrypted: connector.encrypted_password,
          iv: connector.encryption_iv,
          tag: connector.encryption_tag,
          keyVersion: connector.encryption_key_version,
        }),
      };
      const strategy = await this.createConnectorStrategy(withPassword);
      await strategy.validateConnection(connectorConfig.queryTimeoutMs);

      await connectorsRepository.updateById(connector.id, {
        status: 'active',
        last_validation_error: null,
        last_validated_at: new Date(),
      });
      console.log(`[connectors] validation success connector=${connector.id}`);
    } catch (error) {
      await connectorsRepository.updateById(connector.id, {
        status: 'failed',
        last_validation_error: error.message || 'Validation failed',
        last_validated_at: new Date(),
      });
      console.log(`[connectors] validation failed connector=${connector.id} reason=${error.message}`);
    }
  }

  async createConnector(payload, userId) {
    const validated = createConnectorSchema.parse(payload);

    const encrypted = encryptSecret(validated.password);
    const created = await connectorsRepository.create({
      created_by: userId,
      name: validated.name,
      type: validated.type,
      host: validated.host,
      port: validated.port,
      username: validated.username,
      encrypted_password: encrypted.encrypted,
      encryption_iv: encrypted.iv,
      encryption_tag: encrypted.tag,
      encryption_key_version: encrypted.keyVersion,
      database_name: validated.database_name,
      status: 'pending',
    });

    setImmediate(() => {
      this.runAsyncValidation(created.id).catch((err) => {
        console.error('[connectors] async validation crash', err);
      });
    });

    return sanitizeConnector(created);
  }

  async listConnectors(userId) {
    const teamIds = await this.getVisibleTeamIds(userId);
    const connectors = await connectorsRepository.findAllForUser(userId, teamIds);
    return connectors.map(sanitizeConnector);
  }

  async getConnectorById(id, userId) {
    const connector = await this.findAccessibleConnector(id, userId);
    if (!connector) throw { statusCode: 404, message: 'Connector not found' };
    return sanitizeConnector(connector);
  }

  async updateConnector(id, payload, userId) {
    const connector = await this.findAccessibleConnector(id, userId);
    if (!connector) throw { statusCode: 404, message: 'Connector not found' };
    await this.ensureManagementAccess(connector, userId);

    const validated = updateConnectorSchema.parse(payload);
    const updates = { ...validated };
    let credentialsChanged = false;
    
    if (updates.password) {
      credentialsChanged = true;
      const encrypted = encryptSecret(updates.password);
      delete updates.password;
      updates.encrypted_password = encrypted.encrypted;
      updates.encryption_iv = encrypted.iv;
      updates.encryption_tag = encrypted.tag;
      updates.encryption_key_version = encrypted.keyVersion;
    }
    
    // Check if other connection params changed
    if (updates.host || updates.port || updates.username || updates.database_name) {
      credentialsChanged = true;
    }

    updates.status = 'pending';
    updates.last_validation_error = null;
    updates.last_validated_at = null;

    await connectorsRepository.updateById(id, updates);
    
    // Close old pools if credentials changed
    if (credentialsChanged) {
      await poolManager.closePoolForConnector(id);
      console.log(`[connectors] pools closed due to credential change for connector=${id}`);
    }

    setImmediate(() => {
      this.runAsyncValidation(id).catch((err) => {
        console.error('[connectors] async revalidation crash', err);
      });
    });

    const updated = await connectorsRepository.findById(id);
    return sanitizeConnector(updated);
  }

  async deleteConnector(id, userId) {
    const connector = await this.findAccessibleConnector(id, userId);
    if (!connector) throw { statusCode: 404, message: 'Connector not found' };
    await this.ensureManagementAccess(connector, userId);
    await connectorsRepository.deleteById(id);
    
    // Close pools for deleted connector
    await poolManager.closePoolForConnector(id);
    console.log(`[connectors] pools closed for deleted connector=${id}`);
  }

  async getSchema(id, userId) {
    const connector = await this.findAccessibleConnector(id, userId);
    if (!connector) throw { statusCode: 404, message: 'Connector not found' };
    if (connector.status !== 'active') {
      throw { statusCode: 400, message: 'Connector must be active before schema can be fetched' };
    }

    const withPassword = {
      ...(connector.get ? connector.get({ plain: true }) : connector),
      password: decryptSecret({
        encrypted: connector.encrypted_password,
        iv: connector.encryption_iv,
        tag: connector.encryption_tag,
        keyVersion: connector.encryption_key_version,
      }),
    };
    const strategy = await this.createConnectorStrategy(withPassword);
    return strategy.fetchSchema(connectorConfig.queryTimeoutMs);
  }

  async executeQuery(id, payload, userId) {
    const connector = await this.findAccessibleConnector(id, userId);
    if (!connector) throw { statusCode: 404, message: 'Connector not found' };
    if (connector.status !== 'active') {
      throw { statusCode: 400, message: 'Connector must be active before query execution' };
    }

    // Clamp limit first so the schema parser never sees an over-limit value.
    const limit = Math.min(Math.max(Number(payload.limit || connectorConfig.defaultQueryLimit), 1), connectorConfig.maxQueryLimit);

    const withPassword = {
      ...(connector.get ? connector.get({ plain: true }) : connector),
      password: decryptSecret({
        encrypted: connector.encrypted_password,
        iv: connector.encryption_iv,
        tag: connector.encryption_tag,
        keyVersion: connector.encryption_key_version,
      }),
    };

    const strategy = await this.createConnectorStrategy(withPassword);

    if (connector.type === 'mongo') {
      const parsed = mongoQuerySchema.parse({ ...payload, limit });
      return strategy.executeReadOnlyQuery(parsed, limit, connectorConfig.queryTimeoutMs);
    }

    const parsed = sqlQuerySchema.parse({ ...payload, limit });
    return strategy.executeReadOnlyQuery(parsed.sql, limit, connectorConfig.queryTimeoutMs);
  }

  async grantTeamAccess(connectorId, teamId, userId) {
    const connector = await connectorsRepository.findById(connectorId);
    if (!connector) throw { statusCode: 404, message: 'Connector not found' };

    await this.ensureManagementAccess(connector, userId);
    await this.ensureUserInTeam(teamId, userId);

    await connectorsRepository.grantAccessToTeam(connectorId, teamId);
    return { connectorId, teamId, granted: true };
  }

  async revokeTeamAccess(connectorId, teamId, userId) {
    const connector = await connectorsRepository.findById(connectorId);
    if (!connector) throw { statusCode: 404, message: 'Connector not found' };

    await this.ensureManagementAccess(connector, userId);
    await connectorsRepository.revokeAccessFromTeam(connectorId, teamId);

    return { connectorId, teamId, revoked: true };
  }

  async gracefulShutdown() {
    console.log('[connectors] Initiating graceful shutdown of all connection pools...');
    await poolManager.closeAllPools();
    console.log('[connectors] Graceful shutdown complete');
  }

  getPoolStats() {
    return poolManager.getPoolStats();
  }
}

module.exports = new ConnectorsService();
