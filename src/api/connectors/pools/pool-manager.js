const PostgresAdapter = require('./adapters/postgres.adapter');
const MysqlAdapter = require('./adapters/mysql.adapter');
const MongoAdapter = require('./adapters/mongo.adapter');

const ADAPTER_FACTORY = {
  postgres: PostgresAdapter,
  mysql: MysqlAdapter,
  mongo: MongoAdapter,
};

const DEFAULT_LRU_MAX_SIZE = 100;

class PoolManager {
  constructor() {
    this.adapters = new Map();
    this.adapterFactory = ADAPTER_FACTORY;
    const configured = Number(process.env.CONNECTOR_POOL_LRU_MAX_SIZE || DEFAULT_LRU_MAX_SIZE);
    this.maxAdapters = Number.isFinite(configured) ? Math.max(1, Math.floor(configured)) : DEFAULT_LRU_MAX_SIZE;
  }

  markAsRecentlyUsed(connectorId) {
    if (!this.adapters.has(connectorId)) return;

    const adapter = this.adapters.get(connectorId);
    this.adapters.delete(connectorId);
    this.adapters.set(connectorId, adapter);
  }

  async evictLeastRecentlyUsedIfNeeded() {
    while (this.adapters.size > this.maxAdapters) {
      const lruConnectorId = this.adapters.keys().next().value;
      await this.closePoolForConnector(lruConnectorId);
      console.log(`[pool-manager] LRU-evicted connector=${lruConnectorId}`);
    }
  }

  async getAdapter(connector) {
    if (!this.adapters.has(connector.id)) {
      const AdapterClass = this.adapterFactory[connector.type];
      if (!AdapterClass) {
        throw { statusCode: 400, message: `Unsupported connector type: ${connector.type}` };
      }

      this.adapters.set(connector.id, new AdapterClass(connector));
      await this.evictLeastRecentlyUsedIfNeeded();
      return this.adapters.get(connector.id);
    }

    this.markAsRecentlyUsed(connector.id);

    return this.adapters.get(connector.id);
  }

  async getPool(connector) {
    const adapter = await this.getAdapter(connector);
    return adapter.getPool();
  }

  async closePoolForConnector(connectorId) {
    const adapter = this.adapters.get(connectorId);
    if (!adapter) return;

    try {
      await adapter.close();
    } catch (err) {
      console.error(`[pool-manager] Error closing adapter for connector=${connectorId}:`, err.message);
    } finally {
      this.adapters.delete(connectorId);
    }
  }

  async closeAllPools() {
    const closePromises = Array.from(this.adapters.entries()).map(async ([connectorId, adapter]) => {
      try {
        await adapter.close();
      } catch (err) {
        console.error(`[pool-manager] Error closing adapter for connector=${connectorId}:`, err.message);
      } finally {
        this.adapters.delete(connectorId);
      }
    });

    await Promise.all(closePromises);
    console.log('[pool-manager] All connection pools closed');
  }

  clearAllCaches() {
    for (const [, adapter] of this.adapters) {
      adapter.pool = null;
    }
    this.adapters.clear();
    console.log('[pool-manager] All pool caches cleared');
  }

  getPoolStats() {
    const byType = {};

    for (const [, adapter] of this.adapters) {
      const key = adapter.constructor.name;
      byType[key] = (byType[key] || 0) + 1;
    }

    return {
      totalAdapters: this.adapters.size,
      byType,
      maxAdapters: this.maxAdapters,
    };
  }
}

// Singleton instance
const poolManager = new PoolManager();

module.exports = poolManager;
