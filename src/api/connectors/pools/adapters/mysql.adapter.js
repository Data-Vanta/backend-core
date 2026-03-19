const mysql = require('mysql2/promise');
const DatabaseAdapter = require('./database.adapter');

class MysqlAdapter extends DatabaseAdapter {
  initPool() {
    this.pool = mysql.createPool({
      host: this.connector.host,
      port: this.connector.port,
      user: this.connector.username,
      password: this.connector.password,
      database: this.connector.database_name,
      connectionLimit: 5,
      waitForConnections: true,
      queueLimit: 0,
      connectTimeout: 5000,
    });
  }

  async close() {
    if (!this.pool) return;
    await this.pool.end();
    this.pool = null;
    console.log(`[MysqlAdapter] Closed pool for connector=${this.connector.id}`);
  }
}

module.exports = MysqlAdapter;
