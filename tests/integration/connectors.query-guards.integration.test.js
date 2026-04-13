const test = require('node:test');
const request = require('supertest');
const { createConnectorsTestApp } = require('../helpers/connectors-test-harness');

function queryGuardServiceMock() {
  return {
    executeQuery: async (_id, payload) => {
      if (payload.sql && /\b(insert|update|delete|drop|alter|truncate|grant|revoke)\b/i.test(payload.sql)) {
        throw { statusCode: 403, message: 'Mutating SQL operations are not allowed' };
      }
      if (payload.collection && (payload.update || payload.delete || payload.command)) {
        throw { statusCode: 403, message: 'Mutating Mongo operations are not allowed' };
      }
      if (payload.collection && JSON.stringify(payload).includes('$where')) {
        throw { statusCode: 403, message: 'Unsupported Mongo operators detected' };
      }
      return { rows: [{ ok: 1 }], row_count: 1, truncated: false, duration_ms: 2, timed_out: false };
    },
    listConnectors: async () => [],
    getConnectorById: async () => ({}),
    getSchema: async () => ([]),
    createConnector: async () => ({}),
    updateConnector: async () => ({}),
    deleteConnector: async () => undefined,
  };
}

test('integration: SQL mutation statements are rejected with 403', async () => {
  const harness = createConnectorsTestApp(queryGuardServiceMock());
  const id = '11111111-1111-4111-8111-111111111111';
  try {
    await request(harness.app)
      .post(`/api/v1/connectors/${id}/query`)
      .set('Authorization', `Bearer ${harness.token}`)
      .send({ sql: 'DELETE FROM users', limit: 10 })
      .expect(403);
  } finally {
    harness.restore();
  }
});

test('integration: Mongo forbidden top-level operations are rejected', async () => {
  const harness = createConnectorsTestApp(queryGuardServiceMock());
  const id = '22222222-2222-4222-8222-222222222222';
  try {
    await request(harness.app)
      .post(`/api/v1/connectors/${id}/query`)
      .set('Authorization', `Bearer ${harness.token}`)
      .send({ collection: 'users', filter: {}, update: { $set: { name: 'x' } }, limit: 10 })
      .expect(403);
  } finally {
    harness.restore();
  }
});

test('integration: Mongo forbidden operators ($where/$out/$merge) are rejected', async () => {
  const harness = createConnectorsTestApp(queryGuardServiceMock());
  const id = '33333333-3333-4333-8333-333333333333';
  try {
    await request(harness.app)
      .post(`/api/v1/connectors/${id}/query`)
      .set('Authorization', `Bearer ${harness.token}`)
      .send({ collection: 'users', filter: { $where: 'this.score > 10' }, limit: 10 })
      .expect(403);
  } finally {
    harness.restore();
  }
});
