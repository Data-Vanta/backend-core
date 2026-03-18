const { MongoClient } = require('mongodb');
const DatabaseAdapter = require('./database.adapter');

class MongoAdapter extends DatabaseAdapter {
  initPool() {
    const uri = `mongodb://${encodeURIComponent(this.connector.username)}:${encodeURIComponent(this.connector.password)}@${this.connector.host}:${this.connector.port}`;
    this.client = new MongoClient(uri, {
      maxPoolSize: 5,
      minPoolSize: 0,
      serverSelectionTimeoutMS: 5000,
    });

    // Keep a common contract for PoolManager and strategies.
    this.pool = this.client;
  }

  async close() {
    if (!this.client) return;
    await this.client.close();
    this.client = null;
    this.pool = null;
    console.log(`[MongoAdapter] Closed client for connector=${this.connector.id}`);
  }
}

module.exports = MongoAdapter;
