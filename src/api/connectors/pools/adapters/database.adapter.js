class DatabaseAdapter {
  constructor(connector) {
    this.connector = connector;
    this.pool = null;
  }

  initPool() {
    throw new Error('initPool() is not implemented');
  }

  async close() {
    throw new Error('close() is not implemented');
  }

  getPool() {
    if (!this.pool) {
      this.initPool();
    }
    return this.pool;
  }
}

module.exports = DatabaseAdapter;
