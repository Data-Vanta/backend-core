const { parse } = require('pgsql-ast-parser');
const { DatabaseConnectorStrategy } = require('./database-connector.strategy');

class PostgresStrategy extends DatabaseConnectorStrategy {
  constructor(connectorConfig, pool) {
    super(connectorConfig);
    this.pool = pool;
  }

  ensureReadOnly(sql) {
    const ast = parse(sql);
    const statements = Array.isArray(ast) ? ast : [ast];
    const disallowed = statements.some((stmt) => !['select'].includes((stmt && stmt.type || '').toLowerCase()));
    if (disallowed) {
      throw { statusCode: 403, message: 'Mutating SQL operations are not allowed' };
    }
  }

  normalizeQuery(sql, limit) {
    const sanitized = sql.trim().replace(/;\s*$/, '');
    return {
      text: `SELECT * FROM (${sanitized}) AS read_only_query LIMIT $1`,
      values: [limit],
    };
  }

  async validateConnection(timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      await this.pool.query({ text: 'SELECT 1', signal: controller.signal });
    } catch (err) {
      if (err.name === 'AbortError') {
        throw { statusCode: 408, message: 'Postgres validation timed out' };
      }
      throw { statusCode: 400, message: `Postgres validation failed: ${err.message}` };
    } finally {
      clearTimeout(timer);
    }
  }

  async fetchSchema(timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const sql = `
      SELECT table_name, column_name, data_type, is_nullable, ordinal_position
      FROM information_schema.columns
      WHERE table_schema = 'public'
      ORDER BY table_name, ordinal_position
    `;
    try {
      const result = await this.pool.query({ text: sql, signal: controller.signal });
      const grouped = new Map();
      for (const row of result.rows) {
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
      if (err.name === 'AbortError') throw { statusCode: 408, message: 'Postgres schema query timed out' };
      throw { statusCode: 500, message: `Failed to fetch Postgres schema: ${err.message}` };
    } finally {
      clearTimeout(timer);
    }
  }

  async executeReadOnlyQuery(sql, limit, timeoutMs) {
    this.ensureReadOnly(sql);
    const normalized = this.normalizeQuery(sql, limit);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const started = Date.now();
    try {
      const result = await this.pool.query({ ...normalized, signal: controller.signal });
      return {
        rows: result.rows,
        row_count: result.rows.length,
        truncated: result.rows.length >= limit,
        duration_ms: Date.now() - started,
        timed_out: false,
      };
    } catch (err) {
      if (err.name === 'AbortError') throw { statusCode: 408, message: 'Postgres query timed out' };
      throw err.statusCode ? err : { statusCode: 500, message: `Postgres query failed: ${err.message}` };
    } finally {
      clearTimeout(timer);
    }
  }
}

module.exports = PostgresStrategy;
