'use strict';
/**
 * Seed script for connector integration test databases.
 * Drops and recreates tables/collections, then inserts 1 500 products + 300 orders.
 * Safe to run any time the docker-compose.test.yml containers are up.
 *
 * Usage:
 *   npm run seed:test-dbs
 *   # or
 *   node scripts/seed-test-dbs.js
 */
require('dotenv').config();

const { Client } = require('pg');
const mysql = require('mysql2/promise');
const { MongoClient } = require('mongodb');

const PG_URL    = process.env.TEST_PG_URL    || 'postgres://conntest:conntest_pass@localhost:5434/connectors_test';
const MYSQL_URL = process.env.TEST_MYSQL_URL || 'mysql://conntest:conntest_pass@localhost:3307/connectors_test';
const MONGO_URL = process.env.TEST_MONGO_URL || 'mongodb://conntest:conntest_pass@localhost:27018/connectors_test?authSource=admin';

const CATEGORIES = ['Electronics', 'Clothing', 'Food', 'Books', 'Tools'];
const STATUSES   = ['pending', 'shipped', 'delivered', 'cancelled'];
const N_PRODUCTS = 1500;
const N_ORDERS   = 300;

// ─── Data builders ────────────────────────────────────────────────────────────

function buildProducts() {
  return Array.from({ length: N_PRODUCTS }, (_, i) => ({
    name:     `Product_${i + 1}`,
    price:    +((Math.random() * 999 + 1).toFixed(2)),
    category: CATEGORIES[i % CATEGORIES.length],
    in_stock: i % 3 !== 0,
  }));
}

function buildOrders() {
  return Array.from({ length: N_ORDERS }, (_, i) => ({
    product_id: (i % N_PRODUCTS) + 1,
    quantity:   (i % 10) + 1,
    total:      +((Math.random() * 4999 + 1).toFixed(2)),
    status:     STATUSES[i % STATUSES.length],
  }));
}

// ─── PostgreSQL ────────────────────────────────────────────────────────────────

async function seedPostgres() {
  console.log('\n[postgres] connecting to', PG_URL.replace(/:([^:@]+)@/, ':***@'));
  const client = new Client(PG_URL);
  await client.connect();
  try {
    // Reset schema
    await client.query('DROP TABLE IF EXISTS orders CASCADE');
    await client.query('DROP TABLE IF EXISTS products CASCADE');
    await client.query(`
      CREATE TABLE products (
        id         SERIAL PRIMARY KEY,
        name       VARCHAR(255) NOT NULL,
        price      NUMERIC(10,2) NOT NULL,
        category   VARCHAR(100),
        in_stock   BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    await client.query(`
      CREATE TABLE orders (
        id         SERIAL PRIMARY KEY,
        product_id INTEGER REFERENCES products(id),
        quantity   INTEGER NOT NULL,
        total      NUMERIC(10,2),
        status     VARCHAR(50) DEFAULT 'pending',
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    // Batch insert products (500 rows per statement to stay well under param limit)
    const products = buildProducts();
    const BATCH = 500;
    for (let off = 0; off < products.length; off += BATCH) {
      const batch  = products.slice(off, off + BATCH);
      const ph     = batch.map((_, i) => `($${i*4+1},$${i*4+2},$${i*4+3},$${i*4+4})`).join(',');
      const params = batch.flatMap(p => [p.name, p.price, p.category, p.in_stock]);
      await client.query(`INSERT INTO products (name,price,category,in_stock) VALUES ${ph}`, params);
    }

    // Insert orders
    const orders = buildOrders();
    const oph    = orders.map((_, i) => `($${i*4+1},$${i*4+2},$${i*4+3},$${i*4+4})`).join(',');
    await client.query(
      `INSERT INTO orders (product_id,quantity,total,status) VALUES ${oph}`,
      orders.flatMap(o => [o.product_id, o.quantity, o.total, o.status]),
    );

    const { rows } = await client.query('SELECT COUNT(*) AS cnt FROM products');
    console.log(`[postgres] ✓  ${rows[0].cnt} products, ${N_ORDERS} orders`);
  } finally {
    await client.end();
  }
}

// ─── MySQL ────────────────────────────────────────────────────────────────────

function parseMysqlUrl(rawUrl) {
  const u = new URL(rawUrl);
  return {
    host:     u.hostname,
    port:     Number(u.port) || 3306,
    user:     decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    database: u.pathname.slice(1),
  };
}

async function seedMysql() {
  console.log('\n[mysql] connecting to', MYSQL_URL.replace(/:([^:@]+)@/, ':***@'));
  const conn = await mysql.createConnection(parseMysqlUrl(MYSQL_URL));
  try {
    // Reset schema (handle FK order)
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    await conn.query('DROP TABLE IF EXISTS orders');
    await conn.query('DROP TABLE IF EXISTS products');
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');

    await conn.query(`
      CREATE TABLE products (
        id         INT AUTO_INCREMENT PRIMARY KEY,
        name       VARCHAR(255) NOT NULL,
        price      DECIMAL(10,2) NOT NULL,
        category   VARCHAR(100),
        in_stock   TINYINT(1) DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await conn.query(`
      CREATE TABLE orders (
        id         INT AUTO_INCREMENT PRIMARY KEY,
        product_id INT,
        quantity   INT NOT NULL,
        total      DECIMAL(10,2),
        status     VARCHAR(50) DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(id)
      )
    `);

    // mysql2 bulk-insert shorthand: VALUES ? with array of arrays
    const productRows = buildProducts().map(p => [p.name, p.price, p.category, p.in_stock ? 1 : 0]);
    await conn.query('INSERT INTO products (name,price,category,in_stock) VALUES ?', [productRows]);

    const orderRows = buildOrders().map(o => [o.product_id, o.quantity, o.total, o.status]);
    await conn.query('INSERT INTO orders (product_id,quantity,total,status) VALUES ?', [orderRows]);

    const [[{ cnt }]] = await conn.query('SELECT COUNT(*) AS cnt FROM products');
    console.log(`[mysql]    ✓  ${cnt} products, ${N_ORDERS} orders`);
  } finally {
    await conn.end();
  }
}

// ─── MongoDB ──────────────────────────────────────────────────────────────────

function parseMongoDbName(url) {
  return new URL(url).pathname.slice(1).split('?')[0];
}

async function seedMongo() {
  console.log('\n[mongo] connecting to', MONGO_URL.replace(/:([^:@]+)@/, ':***@'));
  const client = new MongoClient(MONGO_URL);
  try {
    await client.connect();
    const db = client.db(parseMongoDbName(MONGO_URL));

    // Drop and recreate
    await db.collection('products').drop().catch(() => {});
    await db.collection('orders').drop().catch(() => {});

    const products = buildProducts();
    await db.collection('products').insertMany(products);

    const orders = buildOrders().map(o => ({
      ...o,
      product_name: `Product_${o.product_id}`,
    }));
    await db.collection('orders').insertMany(orders);

    const count = await db.collection('products').countDocuments();
    console.log(`[mongo]    ✓  ${count} products, ${N_ORDERS} orders`);
  } finally {
    await client.close();
  }
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('=== Seeding connector test databases ===');

  const results = await Promise.allSettled([
    seedPostgres(),
    seedMysql(),
    seedMongo(),
  ]);

  let hasError = false;
  for (const r of results) {
    if (r.status === 'rejected') {
      console.error('\n[seed] FAILED:', r.reason?.message || r.reason);
      hasError = true;
    }
  }

  if (hasError) {
    console.error('\nOne or more databases failed to seed.');
    console.error('Make sure docker-compose.test.yml is running:');
    console.error('  docker compose -f docker-compose.test.yml up -d');
    process.exit(1);
  }

  console.log('\n=== All test databases seeded successfully ===\n');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
