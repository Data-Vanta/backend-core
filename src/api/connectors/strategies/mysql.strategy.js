const { Parser } = require('node-sql-parser');
const { DatabaseConnectorStrategy } = require('./database-connector.strategy');

class MysqlStrategy extends DatabaseConnectorStrategy {
  constructor(connectorConfig, pool) {
    super(connectorConfig);
    this.pool = pool;
    this.parser = new Parser();
  }

  ensureReadOnly(sql) {
    const ast = this.parser.astify(sql, { database: 'MySQL' });
    const statements = Array.isArray(ast) ? ast : [ast];
    const disallowed = statements.some((stmt) => (stmt && stmt.type || '').toLowerCase() !== 'select');
    if (disallowed) {
      throw { statusCode: 403, message: 'Mutating SQL operations are not allowed' };
    }
  }

  normalizeQuery(sql, limit) {
    const sanitized = sql.trim().replace(/;\s*$/, '');
    return {
      sql: `SELECT * FROM (${sanitized}) AS read_only_query LIMIT ?`,
      values: [limit],
    };
  }

  async validateConnection(timeoutMs) {
    try {
      await this.pool.query({ sql: 'SELECT 1', timeout: timeoutMs });
    } catch (err) {
      if (err.code === 'PROTOCOL_SEQUENCE_TIMEOUT') {
        throw { statusCode: 408, message: 'MySQL validation timed out' };
      }
      throw { statusCode: 400, message: `MySQL validation failed: ${err.message}` };
    }
  }

  async fetchSchema(timeoutMs) {
    const sql = `
      SELECT table_name, column_name, data_type, is_nullable, ordinal_position
      FROM information_schema.columns
      WHERE table_schema = ?
      ORDER BY table_name, ordinal_position
    `;
    try {
      const [rows] = await this.pool.query({ sql, values: [this.connector.database_name], timeout: timeoutMs });
      // MySQL 8.0 returns information_schema column names in UPPERCASE (TABLE_NAME, etc.)
      // Normalise to lowercase so the rest of the code works regardless of server version.
      const normalize = (row) => Object.fromEntries(
        Object.entries(row).map(([k, v]) => [k.toLowerCase(), v]),
      );
      const grouped = new Map();
      for (const rawRow of rows) {
        const row = normalize(rawRow);
        if (!grouped.has(row.table_name)) {
          grouped.set(row.table_name, { name: row.table_name, kind: 'table', columns: [] });
        }
        grouped.get(row.table_name).columns.push({
          name: row.column_name,
          type: row.data_type,
          nullable: row.is_nullable === 'YES',
          position: row.ordinal_position,
        });
      }
      return Array.from(grouped.values());
    } catch (err) {
      if (err.code === 'PROTOCOL_SEQUENCE_TIMEOUT') {
        throw { statusCode: 408, message: 'MySQL schema query timed out' };
      }
      throw { statusCode: 500, message: `Failed to fetch MySQL schema: ${err.message}` };
    }
  }

  async executeReadOnlyQuery(sql, limit, timeoutMs) {
    this.ensureReadOnly(sql);
    const normalized = this.normalizeQuery(sql, limit);
    const started = Date.now();
    try {
      const [rows] = await this.pool.query({ ...normalized, timeout: timeoutMs });
      return {
        rows,
        row_count: rows.length,
        truncated: rows.length >= limit,
        duration_ms: Date.now() - started,
        timed_out: false,
      };
    } catch (err) {
      if (err.code === 'PROTOCOL_SEQUENCE_TIMEOUT') {
        throw { statusCode: 408, message: 'MySQL query timed out' };
      }
      throw err.statusCode ? err : { statusCode: 500, message: `MySQL query failed: ${err.message}` };
    }
  }
}

module.exports = MysqlStrategy;
