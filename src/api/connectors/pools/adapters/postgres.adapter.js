const { Pool: PgPool } = require('pg');
const DatabaseAdapter = require('./database.adapter');

class PostgresAdapter extends DatabaseAdapter {
  initPool() {
    this.pool = new PgPool({
      host: this.connector.host,
      port: this.connector.port,
      user: this.connector.username,
      password: this.connector.password,
      database: this.connector.database_name,
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });
  }

  async close() {
    if (!this.pool) return;
    await this.pool.end();
    this.pool = null;
    console.log(`[PostgresAdapter] Closed pool for connector=${this.connector.id}`);
  }
}

module.exports = PostgresAdapter;
