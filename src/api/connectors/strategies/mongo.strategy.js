const { DatabaseConnectorStrategy } = require('./database-connector.strategy');

function normalizeMongoType(value) {
  if (Array.isArray(value)) return 'array';
  if (value === null) return 'null';
  return typeof value;
}

class MongoStrategy extends DatabaseConnectorStrategy {
  constructor(connectorConfig, client) {
    super(connectorConfig);
    this.client = client;
  }

  assertReadOnlyPayload(payload) {
    const forbiddenTopLevel = ['update', 'insert', 'delete', 'drop', 'aggregate', 'pipeline', 'command'];
    for (const key of forbiddenTopLevel) {
      if (Object.prototype.hasOwnProperty.call(payload, key)) {
        throw { statusCode: 403, message: 'Mutating Mongo operations are not allowed' };
      }
    }

    const hasForbiddenOperator = (obj) => {
      if (!obj || typeof obj !== 'object') return false;
      return Object.keys(obj).some((k) => {
        if (['$where', '$function', '$accumulator', '$out', '$merge'].includes(k)) return true;
        return hasForbiddenOperator(obj[k]);
      });
    };

    if (hasForbiddenOperator(payload.filter) || hasForbiddenOperator(payload.projection) || hasForbiddenOperator(payload.sort)) {
      throw { statusCode: 403, message: 'Unsupported Mongo operators detected' };
    }
  }

  async validateConnection(timeoutMs) {
    const timer = new Promise((_, reject) => {
      setTimeout(() => reject({ statusCode: 408, message: 'Mongo validation timed out' }), timeoutMs);
    });
    try {
      await Promise.race([
        (async () => {
          await this.client.connect();
          await this.client.db(this.connector.database_name).command({ ping: 1 });
        })(),
        timer,
      ]);
    } catch (err) {
      if (err.statusCode) throw err;
      throw { statusCode: 400, message: `Mongo validation failed: ${err.message}` };
    }
  }

  async fetchSchema(timeoutMs) {
    try {
      await this.client.connect();
      const db = this.client.db(this.connector.database_name);
      const collections = await db.listCollections({}, { maxTimeMS: timeoutMs }).toArray();

      const schema = [];
      for (const coll of collections) {
        const sample = await db.collection(coll.name).find({}, { maxTimeMS: timeoutMs }).limit(1).toArray();
        const first = sample[0] || {};
        const columns = Object.keys(first).map((key, idx) => ({
          name: key,
          type: normalizeMongoType(first[key]),
          nullable: true,
          position: idx + 1,
        }));
        schema.push({ name: coll.name, kind: 'collection', columns });
      }
      return schema;
    } catch (err) {
      if (err.statusCode) throw err;
      if (err.codeName === 'MaxTimeMSExpired') throw { statusCode: 408, message: 'Mongo schema query timed out' };
      throw { statusCode: 500, message: `Failed to fetch Mongo schema: ${err.message}` };
    }
  }

  async executeReadOnlyQuery(payload, limit, timeoutMs) {
    this.assertReadOnlyPayload(payload);
    try {
      await this.client.connect();
      const db = this.client.db(this.connector.database_name);
      const started = Date.now();
      const rows = await db.collection(payload.collection)
        .find(payload.filter || {}, {
          projection: payload.projection,
          sort: payload.sort,
          limit,
          maxTimeMS: timeoutMs,
        })
        .toArray();

      return {
        rows,
        row_count: rows.length,
        truncated: rows.length >= limit,
        duration_ms: Date.now() - started,
        timed_out: false,
      };
    } catch (err) {
      if (err.statusCode) throw err;
      if (err.codeName === 'MaxTimeMSExpired') throw { statusCode: 408, message: 'Mongo query timed out' };
      throw { statusCode: 500, message: `Mongo query failed: ${err.message}` };
    }
  }
}

module.exports = MongoStrategy;
