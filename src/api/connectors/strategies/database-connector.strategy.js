class DatabaseConnectorStrategy {
  constructor(connectorConfig, pool) {
    this.connector = connectorConfig;
    this.pool = pool;
  }

  async validateConnection() {
    throw new Error('validateConnection() is not implemented');
  }

  async fetchSchema() {
    throw new Error('fetchSchema() is not implemented');
  }

  async executeReadOnlyQuery() {
    throw new Error('executeReadOnlyQuery() is not implemented');
  }
}

function createStrategy(connectorWithPassword, pool) {
  const PostgresStrategy = require('./postgres.strategy');
  const MysqlStrategy = require('./mysql.strategy');
  const MongoStrategy = require('./mongo.strategy');

  if (connectorWithPassword.type === 'postgres') {
    return new PostgresStrategy(connectorWithPassword, pool);
  }
  if (connectorWithPassword.type === 'mysql') {
    return new MysqlStrategy(connectorWithPassword, pool);
  }
  if (connectorWithPassword.type === 'mongo') {
    return new MongoStrategy(connectorWithPassword, pool);
  }
  throw { statusCode: 400, message: `Unsupported connector type: ${connectorWithPassword.type}` };
}

module.exports = {
  DatabaseConnectorStrategy,
  createStrategy,
};
