const test = require('node:test');
const assert = require('node:assert/strict');

const poolManager = require('../../src/api/connectors/pools/pool-manager');

function makeFakeAdapter(name, options = {}) {
  return class {
    constructor(connector) {
      this.connector = connector;
      this.pool = { adapter: name, connectorId: connector.id };
      this.closed = false;
    }

    getPool() {
      return this.pool;
    }

    async close() {
      if (options.throwOnClose) {
        throw new Error(`${name} close failed`);
      }
      this.closed = true;
    }
  };
}

const originalFactory = { ...poolManager.adapterFactory };

function resetPoolManagerState() {
  poolManager.adapters.clear();
  poolManager.maxAdapters = 100;
  poolManager.adapterFactory = {
    postgres: makeFakeAdapter('PostgresAdapter'),
    mysql: makeFakeAdapter('MysqlAdapter'),
    mongo: makeFakeAdapter('MongoAdapter'),
  };
}

test.beforeEach(() => {
  resetPoolManagerState();
});

test.after(() => {
  poolManager.adapters.clear();
  poolManager.adapterFactory = originalFactory;
});

test('pool-manager: factory resolves adapter and caches per connector id', async () => {
  const connector = { id: 'c1', type: 'postgres' };

  const adapterA = await poolManager.getAdapter(connector);
  const adapterB = await poolManager.getAdapter(connector);

  assert.equal(adapterA, adapterB);
  assert.equal(poolManager.adapters.size, 1);
});

test('pool-manager: getPool returns adapter pool', async () => {
  const connector = { id: 'c2', type: 'mysql' };

  const pool = await poolManager.getPool(connector);

  assert.deepEqual(pool, { adapter: 'MysqlAdapter', connectorId: 'c2' });
});

test('pool-manager: unsupported connector type throws 400 contract error', async () => {
  await assert.rejects(
    () => poolManager.getAdapter({ id: 'c3', type: 'oracle' }),
    (err) => err && err.statusCode === 400,
  );
});

test('pool-manager: closePoolForConnector closes adapter and removes it from cache', async () => {
  const connector = { id: 'c4', type: 'postgres' };
  const adapter = await poolManager.getAdapter(connector);

  await poolManager.closePoolForConnector('c4');

  assert.equal(adapter.closed, true);
  assert.equal(poolManager.adapters.has('c4'), false);
});

test('pool-manager: closePoolForConnector removes adapter even if close throws', async () => {
  poolManager.adapterFactory.postgres = makeFakeAdapter('BrokenAdapter', { throwOnClose: true });
  await poolManager.getAdapter({ id: 'c5', type: 'postgres' });

  await poolManager.closePoolForConnector('c5');

  assert.equal(poolManager.adapters.has('c5'), false);
});

test('pool-manager: closeAllPools closes every adapter and clears map', async () => {
  const a = await poolManager.getAdapter({ id: 'c6', type: 'postgres' });
  const b = await poolManager.getAdapter({ id: 'c7', type: 'mysql' });
  const c = await poolManager.getAdapter({ id: 'c8', type: 'mongo' });

  await poolManager.closeAllPools();

  assert.equal(a.closed, true);
  assert.equal(b.closed, true);
  assert.equal(c.closed, true);
  assert.equal(poolManager.adapters.size, 0);
});

test('pool-manager: clearAllCaches nulls pools and clears adapters map', async () => {
  const a = await poolManager.getAdapter({ id: 'c9', type: 'postgres' });
  const b = await poolManager.getAdapter({ id: 'c10', type: 'mysql' });

  poolManager.clearAllCaches();

  assert.equal(a.pool, null);
  assert.equal(b.pool, null);
  assert.equal(poolManager.adapters.size, 0);
});

test('pool-manager: getPoolStats returns dynamic counts by adapter class name', async () => {
  await poolManager.getAdapter({ id: 'c11', type: 'postgres' });
  await poolManager.getAdapter({ id: 'c12', type: 'mysql' });
  await poolManager.getAdapter({ id: 'c13', type: 'mongo' });

  const stats = poolManager.getPoolStats();
  const totalByType = Object.values(stats.byType).reduce((sum, n) => sum + n, 0);

  assert.equal(stats.totalAdapters, 3);
  assert.equal(totalByType, 3);
  assert.equal(Object.keys(stats.byType).length >= 1, true);
  assert.equal(stats.maxAdapters, 100);
});

test('pool-manager: evicts least recently used connector when max size is exceeded', async () => {
  poolManager.maxAdapters = 2;

  const a = await poolManager.getAdapter({ id: 'lru-a', type: 'postgres' });
  await poolManager.getAdapter({ id: 'lru-b', type: 'mysql' });

  // Mark A as most-recently-used so B becomes least-recently-used.
  await poolManager.getAdapter({ id: 'lru-a', type: 'postgres' });

  await poolManager.getAdapter({ id: 'lru-c', type: 'mongo' });

  assert.equal(poolManager.adapters.has('lru-a'), true);
  assert.equal(poolManager.adapters.has('lru-c'), true);
  assert.equal(poolManager.adapters.has('lru-b'), false);
  assert.equal(a.closed, false);
});
