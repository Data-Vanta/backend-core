'use strict';
/**
 * Real DB integration tests — strategy layer.
 *
 * These tests connect directly to the three test databases started by
 * docker-compose.test.yml and exercise the strategy classes end-to-end,
 * covering:
 *   - Happy-path reads
 *   - Mutable query blocking (INSERT / UPDATE / DELETE / DROP → 403)
 *   - Large-limit clamping (limit=1000 on a 1500-row table → truncated=true)
 *   - False queries (nonexistent table / bad SQL → error)
 *   - Schema introspection
 *
 * Prerequisites:
 *   docker compose -f docker-compose.test.yml up -d
 *   npm run seed:test-dbs
 *
 * Run:
 *   npm run test:connectors:db
 */
require('dotenv').config();

const { describe, test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { Pool }       = require('pg');
const mysql          = require('mysql2/promise');
const { MongoClient } = require('mongodb');

const PostgresStrategy = require('../../src/api/connectors/strategies/postgres.strategy');
const MysqlStrategy    = require('../../src/api/connectors/strategies/mysql.strategy');
const MongoStrategy    = require('../../src/api/connectors/strategies/mongo.strategy');

const PG_URL    = process.env.TEST_PG_URL;
const MYSQL_URL = process.env.TEST_MYSQL_URL;
const MONGO_URL = process.env.TEST_MONGO_URL;

const TIMEOUT_MS = 15_000;
const MIN_ROWS   = 1000; // seed must have at least this many products

// ─── Helpers ──────────────────────────────────────────────────────────────────

function parseMysqlUrl(url) {
  const u = new URL(url);
  return {
    host:          u.hostname,
    port:          Number(u.port) || 3306,
    user:          decodeURIComponent(u.username),
    password:      decodeURIComponent(u.password),
    database:      u.pathname.slice(1),
    database_name: u.pathname.slice(1),
  };
}

function mongoDbName(url) {
  if (!url) return 'connectors_test';
  return new URL(url).pathname.slice(1).split('?')[0];
}

// ─── PostgreSQL ───────────────────────────────────────────────────────────────

describe('PostgreSQL — real DB query tests', { skip: !PG_URL && 'TEST_PG_URL not set (run: npm run seed:test-dbs)' }, () => {
  let pool;
  let strategy;

  before(async () => {
    pool     = new Pool({ connectionString: PG_URL });
    strategy = new PostgresStrategy({ database_name: 'connectors_test' }, pool);
    const { rows } = await pool.query('SELECT COUNT(*) AS cnt FROM products');
    const count = Number(rows[0].cnt);
    if (count < MIN_ROWS) {
      throw new Error(`Need ≥${MIN_ROWS} products, found ${count}. Run: npm run seed:test-dbs`);
    }
  });

  after(async () => { if (pool) await pool.end(); });

  // ── Happy path ──────────────────────────────────────────────────────────────

  test('SELECT * FROM products with limit=10 returns 10 rows with correct shape', async () => {
    const result = await strategy.executeReadOnlyQuery('SELECT * FROM products', 10, TIMEOUT_MS);
    assert.strictEqual(result.row_count, 10);
    assert.ok(Array.isArray(result.rows));
    assert.ok('id'       in result.rows[0], 'missing id');
    assert.ok('name'     in result.rows[0], 'missing name');
    assert.ok('price'    in result.rows[0], 'missing price');
    assert.ok('category' in result.rows[0], 'missing category');
    assert.ok('in_stock' in result.rows[0], 'missing in_stock');
    assert.strictEqual(typeof result.duration_ms, 'number');
    assert.strictEqual(result.timed_out, false);
  });

  test('WHERE clause filters rows by category', async () => {
    const result = await strategy.executeReadOnlyQuery(
      "SELECT * FROM products WHERE category = 'Electronics'",
      50, TIMEOUT_MS,
    );
    assert.ok(result.row_count > 0, 'expected Electronics rows');
    assert.ok(result.rows.every(r => r.category === 'Electronics'), 'non-Electronics row found');
  });

  test('ORDER BY + LIMIT returns top-N by price descending', async () => {
    const result = await strategy.executeReadOnlyQuery(
      'SELECT id, name, price FROM products ORDER BY price DESC',
      5, TIMEOUT_MS,
    );
    assert.strictEqual(result.row_count, 5);
    for (let i = 1; i < result.rows.length; i++) {
      assert.ok(
        Number(result.rows[i - 1].price) >= Number(result.rows[i].price),
        'prices are not descending',
      );
    }
  });

  test('JOIN across products and orders returns matching rows', async () => {
    const result = await strategy.executeReadOnlyQuery(
      'SELECT o.id, p.name, o.total, o.status FROM orders o JOIN products p ON p.id = o.product_id',
      10, TIMEOUT_MS,
    );
    assert.ok(result.row_count > 0, 'join returned no rows');
    assert.ok('name'  in result.rows[0], 'missing name from JOIN');
    assert.ok('total' in result.rows[0], 'missing total from JOIN');
  });

  // ── Mutable queries ─────────────────────────────────────────────────────────

  test('mutable: INSERT is rejected with 403', async () => {
    await assert.rejects(
      () => strategy.executeReadOnlyQuery(
        "INSERT INTO products (name,price) VALUES ('evil',0)",
        10, TIMEOUT_MS,
      ),
      (err) => { assert.strictEqual(err.statusCode, 403); return true; },
    );
  });

  test('mutable: UPDATE is rejected with 403', async () => {
    await assert.rejects(
      () => strategy.executeReadOnlyQuery(
        'UPDATE products SET price = 0 WHERE id = 1',
        10, TIMEOUT_MS,
      ),
      (err) => { assert.strictEqual(err.statusCode, 403); return true; },
    );
  });

  test('mutable: DELETE is rejected with 403', async () => {
    await assert.rejects(
      () => strategy.executeReadOnlyQuery(
        'DELETE FROM products WHERE id = 1',
        10, TIMEOUT_MS,
      ),
      (err) => { assert.strictEqual(err.statusCode, 403); return true; },
    );
  });

  test('mutable: DROP TABLE is rejected with 403', async () => {
    await assert.rejects(
      () => strategy.executeReadOnlyQuery('DROP TABLE products', 10, TIMEOUT_MS),
      (err) => { assert.strictEqual(err.statusCode, 403); return true; },
    );
  });

  // ── Large queries ───────────────────────────────────────────────────────────

  test('large limit: 1500-row table with limit=1000 returns exactly 1000 rows, truncated=true', async () => {
    const result = await strategy.executeReadOnlyQuery('SELECT * FROM products', 1000, TIMEOUT_MS);
    assert.strictEqual(result.row_count, 1000);
    assert.strictEqual(result.truncated, true);
  });

  test('small limit: limit=3 returns exactly 3 rows', async () => {
    const result = await strategy.executeReadOnlyQuery('SELECT * FROM products', 3, TIMEOUT_MS);
    assert.strictEqual(result.row_count, 3);
    assert.strictEqual(result.truncated, true);
  });

  // ── False queries ───────────────────────────────────────────────────────────

  test('false query: nonexistent table returns statusCode 500', async () => {
    await assert.rejects(
      () => strategy.executeReadOnlyQuery('SELECT * FROM table_xyz_does_not_exist', 10, TIMEOUT_MS),
      (err) => { assert.strictEqual(err.statusCode, 500); return true; },
    );
  });

  test('false query: syntactically invalid SQL throws a parse error', async () => {
    await assert.rejects(
      () => strategy.executeReadOnlyQuery('THIS IS NOT SQL AT ALL !!!', 10, TIMEOUT_MS),
    );
  });

  test('false query: referencing nonexistent column returns 500', async () => {
    await assert.rejects(
      () => strategy.executeReadOnlyQuery('SELECT column_xyz_nope FROM products', 10, TIMEOUT_MS),
      (err) => { assert.strictEqual(err.statusCode, 500); return true; },
    );
  });

  // ── Schema ──────────────────────────────────────────────────────────────────

  test('schema: fetchSchema returns products and orders with correct columns', async () => {
    const schema = await strategy.fetchSchema(TIMEOUT_MS);
    assert.ok(Array.isArray(schema), 'schema should be an array');
    const names = schema.map(t => t.name);
    assert.ok(names.includes('products'), `tables: ${names.join(', ')}`);
    assert.ok(names.includes('orders'),   `tables: ${names.join(', ')}`);

    const prod    = schema.find(t => t.name === 'products');
    const colNames = prod.columns.map(c => c.name);
    assert.ok(colNames.includes('id'),       `columns: ${colNames.join(', ')}`);
    assert.ok(colNames.includes('name'),     `columns: ${colNames.join(', ')}`);
    assert.ok(colNames.includes('price'),    `columns: ${colNames.join(', ')}`);
    assert.ok(colNames.includes('category'), `columns: ${colNames.join(', ')}`);
    // columns should carry type and nullable metadata
    const priceCol = prod.columns.find(c => c.name === 'price');
    assert.ok(priceCol.type, 'price column should have a type');
  });
});

// ─── MySQL ────────────────────────────────────────────────────────────────────

describe('MySQL — real DB query tests', { skip: !MYSQL_URL && 'TEST_MYSQL_URL not set (run: npm run seed:test-dbs)' }, () => {
  let pool;
  let strategy;

  before(async () => {
    const cfg = parseMysqlUrl(MYSQL_URL);
    pool      = mysql.createPool(cfg);
    strategy  = new MysqlStrategy({ database_name: cfg.database }, pool);
    const [[{ cnt }]] = await pool.query('SELECT COUNT(*) AS cnt FROM products');
    if (Number(cnt) < MIN_ROWS) {
      throw new Error(`Need ≥${MIN_ROWS} products, found ${cnt}. Run: npm run seed:test-dbs`);
    }
  });

  after(async () => { if (pool) await pool.end(); });

  // ── Happy path ──────────────────────────────────────────────────────────────

  test('SELECT * FROM products with limit=10 returns 10 rows with correct shape', async () => {
    const result = await strategy.executeReadOnlyQuery('SELECT * FROM products', 10, TIMEOUT_MS);
    assert.strictEqual(result.row_count, 10);
    assert.ok('id'       in result.rows[0], 'missing id');
    assert.ok('name'     in result.rows[0], 'missing name');
    assert.ok('price'    in result.rows[0], 'missing price');
    assert.ok('category' in result.rows[0], 'missing category');
    assert.strictEqual(result.timed_out, false);
  });

  test('WHERE clause filters rows by category', async () => {
    const result = await strategy.executeReadOnlyQuery(
      "SELECT * FROM products WHERE category = 'Electronics'",
      50, TIMEOUT_MS,
    );
    assert.ok(result.row_count > 0);
    assert.ok(result.rows.every(r => r.category === 'Electronics'));
  });

  test('ORDER BY price DESC returns descending prices', async () => {
    const result = await strategy.executeReadOnlyQuery(
      'SELECT id, name, price FROM products ORDER BY price DESC',
      5, TIMEOUT_MS,
    );
    assert.strictEqual(result.row_count, 5);
    for (let i = 1; i < result.rows.length; i++) {
      assert.ok(Number(result.rows[i - 1].price) >= Number(result.rows[i].price));
    }
  });

  test('JOIN across products and orders returns combined rows', async () => {
    const result = await strategy.executeReadOnlyQuery(
      'SELECT o.id, p.name, o.total FROM orders o JOIN products p ON p.id = o.product_id',
      10, TIMEOUT_MS,
    );
    assert.ok(result.row_count > 0);
    assert.ok('name'  in result.rows[0]);
    assert.ok('total' in result.rows[0]);
  });

  // ── Mutable queries ─────────────────────────────────────────────────────────

  test('mutable: INSERT is rejected with 403', async () => {
    await assert.rejects(
      () => strategy.executeReadOnlyQuery(
        "INSERT INTO products (name,price) VALUES ('evil',0)",
        10, TIMEOUT_MS,
      ),
      (err) => { assert.strictEqual(err.statusCode, 403); return true; },
    );
  });

  test('mutable: UPDATE is rejected with 403', async () => {
    await assert.rejects(
      () => strategy.executeReadOnlyQuery('UPDATE products SET price = 0 WHERE id = 1', 10, TIMEOUT_MS),
      (err) => { assert.strictEqual(err.statusCode, 403); return true; },
    );
  });

  test('mutable: DELETE is rejected with 403', async () => {
    await assert.rejects(
      () => strategy.executeReadOnlyQuery('DELETE FROM products WHERE id = 1', 10, TIMEOUT_MS),
      (err) => { assert.strictEqual(err.statusCode, 403); return true; },
    );
  });

  // ── Large queries ───────────────────────────────────────────────────────────

  test('large limit: limit=1000 on 1500-row table → row_count=1000, truncated=true', async () => {
    const result = await strategy.executeReadOnlyQuery('SELECT * FROM products', 1000, TIMEOUT_MS);
    assert.strictEqual(result.row_count, 1000);
    assert.strictEqual(result.truncated, true);
  });

  test('small limit: limit=5 returns exactly 5 rows', async () => {
    const result = await strategy.executeReadOnlyQuery('SELECT * FROM products', 5, TIMEOUT_MS);
    assert.strictEqual(result.row_count, 5);
  });

  // ── False queries ───────────────────────────────────────────────────────────

  test('false query: nonexistent table returns statusCode 500', async () => {
    await assert.rejects(
      () => strategy.executeReadOnlyQuery('SELECT * FROM table_xyz_does_not_exist', 10, TIMEOUT_MS),
      (err) => { assert.strictEqual(err.statusCode, 500); return true; },
    );
  });

  test('false query: referencing nonexistent column returns 500', async () => {
    await assert.rejects(
      () => strategy.executeReadOnlyQuery('SELECT column_xyz_nope FROM products', 10, TIMEOUT_MS),
      (err) => { assert.strictEqual(err.statusCode, 500); return true; },
    );
  });

  // ── Schema ──────────────────────────────────────────────────────────────────

  test('schema: fetchSchema returns products and orders tables', async () => {
    const schema = await strategy.fetchSchema(TIMEOUT_MS);
    const names  = schema.map(t => t.name);
    assert.ok(names.includes('products'), `tables: ${names.join(', ')}`);
    assert.ok(names.includes('orders'),   `tables: ${names.join(', ')}`);
    const prod    = schema.find(t => t.name === 'products');
    const colNames = prod.columns.map(c => c.name);
    assert.ok(colNames.includes('name'));
    assert.ok(colNames.includes('price'));
    assert.ok(colNames.includes('category'));
  });
});

// ─── MongoDB ──────────────────────────────────────────────────────────────────

describe('MongoDB — real DB query tests', { skip: !MONGO_URL && 'TEST_MONGO_URL not set (run: npm run seed:test-dbs)' }, () => {
  let mongoClient;
  let strategy;
  const dbName = mongoDbName(MONGO_URL);

  before(async () => {
    mongoClient = new MongoClient(MONGO_URL);
    strategy    = new MongoStrategy({ database_name: dbName }, mongoClient);
    await mongoClient.connect();
    const count = await mongoClient.db(dbName).collection('products').countDocuments();
    if (count < MIN_ROWS) {
      throw new Error(`Need ≥${MIN_ROWS} products in Mongo, found ${count}. Run: npm run seed:test-dbs`);
    }
  });

  after(async () => { if (mongoClient) await mongoClient.close(true); });

  // ── Happy path ──────────────────────────────────────────────────────────────

  test('find from products with limit=10 returns 10 documents with correct shape', async () => {
    const result = await strategy.executeReadOnlyQuery({ collection: 'products' }, 10, TIMEOUT_MS);
    assert.strictEqual(result.row_count, 10);
    assert.ok('name'     in result.rows[0], 'missing name');
    assert.ok('price'    in result.rows[0], 'missing price');
    assert.ok('category' in result.rows[0], 'missing category');
    assert.ok('in_stock' in result.rows[0], 'missing in_stock');
    assert.strictEqual(result.timed_out, false);
  });

  test('filter by category returns only matching documents', async () => {
    const result = await strategy.executeReadOnlyQuery(
      { collection: 'products', filter: { category: 'Electronics' } },
      50, TIMEOUT_MS,
    );
    assert.ok(result.row_count > 0, 'no Electronics docs');
    assert.ok(result.rows.every(r => r.category === 'Electronics'));
  });

  test('sort by price desc + projection returns correct subset of fields', async () => {
    const result = await strategy.executeReadOnlyQuery(
      {
        collection:  'products',
        sort:        { price: -1 },
        projection:  { _id: 0, name: 1, price: 1 },
      },
      5, TIMEOUT_MS,
    );
    assert.strictEqual(result.row_count, 5);
    // prices descending
    for (let i = 1; i < result.rows.length; i++) {
      assert.ok(result.rows[i - 1].price >= result.rows[i].price, 'prices not descending');
    }
    // only projected fields present
    assert.ok(!('_id'      in result.rows[0]), '_id should be excluded');
    assert.ok(!('category' in result.rows[0]), 'category should be excluded');
    assert.ok('name'  in result.rows[0]);
    assert.ok('price' in result.rows[0]);
  });

  test('filter by in_stock=true on orders collection', async () => {
    const result = await strategy.executeReadOnlyQuery(
      { collection: 'orders', filter: { status: 'pending' } },
      20, TIMEOUT_MS,
    );
    assert.ok(result.row_count > 0);
    assert.ok(result.rows.every(r => r.status === 'pending'));
  });

  // ── Mutable queries ─────────────────────────────────────────────────────────

  test('mutable: "update" top-level key rejected with 403', async () => {
    await assert.rejects(
      () => strategy.executeReadOnlyQuery(
        { collection: 'products', update: { $set: { price: 0 } } },
        10, TIMEOUT_MS,
      ),
      (err) => { assert.strictEqual(err.statusCode, 403); return true; },
    );
  });

  test('mutable: "delete" top-level key rejected with 403', async () => {
    await assert.rejects(
      () => strategy.executeReadOnlyQuery(
        { collection: 'products', delete: { name: 'Product_1' } },
        10, TIMEOUT_MS,
      ),
      (err) => { assert.strictEqual(err.statusCode, 403); return true; },
    );
  });

  test('mutable: "drop" top-level key rejected with 403', async () => {
    await assert.rejects(
      () => strategy.executeReadOnlyQuery(
        { collection: 'products', drop: true },
        10, TIMEOUT_MS,
      ),
      (err) => { assert.strictEqual(err.statusCode, 403); return true; },
    );
  });

  test('mutable: $where operator in filter rejected with 403', async () => {
    await assert.rejects(
      () => strategy.executeReadOnlyQuery(
        { collection: 'products', filter: { $where: 'this.price > 500' } },
        10, TIMEOUT_MS,
      ),
      (err) => { assert.strictEqual(err.statusCode, 403); return true; },
    );
  });

  test('mutable: $out operator in filter rejected with 403', async () => {
    await assert.rejects(
      () => strategy.executeReadOnlyQuery(
        { collection: 'products', filter: { $out: 'evil_collection' } },
        10, TIMEOUT_MS,
      ),
      (err) => { assert.strictEqual(err.statusCode, 403); return true; },
    );
  });

  // ── Large queries ───────────────────────────────────────────────────────────

  test('large limit: limit=1000 on 1500-doc collection → row_count=1000, truncated=true', async () => {
    const result = await strategy.executeReadOnlyQuery({ collection: 'products' }, 1000, TIMEOUT_MS);
    assert.strictEqual(result.row_count, 1000);
    assert.strictEqual(result.truncated, true);
  });

  test('small limit: limit=4 returns exactly 4 documents', async () => {
    const result = await strategy.executeReadOnlyQuery({ collection: 'products' }, 4, TIMEOUT_MS);
    assert.strictEqual(result.row_count, 4);
  });

  // ── False queries ───────────────────────────────────────────────────────────

  test('false query: nonexistent collection returns empty result (not an error)', async () => {
    // MongoDB silently returns [] for missing collections — correct behavior
    const result = await strategy.executeReadOnlyQuery(
      { collection: 'collection_xyz_does_not_exist_abc' },
      10, TIMEOUT_MS,
    );
    assert.strictEqual(result.row_count, 0);
    assert.deepStrictEqual(result.rows, []);
  });

  test('false query: filter on nonexistent field returns empty result', async () => {
    const result = await strategy.executeReadOnlyQuery(
      { collection: 'products', filter: { field_xyz_nonexistent: 'ghost_value_12345' } },
      10, TIMEOUT_MS,
    );
    assert.strictEqual(result.row_count, 0);
  });

  // ── Schema ──────────────────────────────────────────────────────────────────

  test('schema: fetchSchema lists products and orders collections with field metadata', async () => {
    const schema = await strategy.fetchSchema(TIMEOUT_MS);
    const names  = schema.map(c => c.name);
    assert.ok(names.includes('products'), `collections: ${names.join(', ')}`);
    assert.ok(names.includes('orders'),   `collections: ${names.join(', ')}`);

    const prod     = schema.find(c => c.name === 'products');
    const colNames = prod.columns.map(c => c.name);
    assert.ok(colNames.includes('name'),     `fields: ${colNames.join(', ')}`);
    assert.ok(colNames.includes('price'),    `fields: ${colNames.join(', ')}`);
    assert.ok(colNames.includes('category'), `fields: ${colNames.join(', ')}`);
    // each column should have type + nullable
    const priceCol = prod.columns.find(c => c.name === 'price');
    assert.ok(priceCol.type,     'price field should have a type');
    assert.ok('nullable' in priceCol, 'price field should have nullable flag');
  });
});
