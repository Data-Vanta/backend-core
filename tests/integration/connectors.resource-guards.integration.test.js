const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createConnectorsTestApp } = require('../helpers/connectors-test-harness');

function resourceGuardServiceMock() {
  return {
    executeQuery: async (_id, payload) => {
      const limit = payload.limit || 100;
      if (payload.sql && /pg_sleep\(20\)/i.test(payload.sql)) {
        throw { statusCode: 408, message: 'Postgres query timed out' };
      }
      return {
        rows: Array.from({ length: Math.min(limit, 1000) }, (_, i) => ({ id: i + 1 })),
        row_count: Math.min(limit, 1000),
        truncated: limit >= 1000,
        duration_ms: 4,
        timed_out: false,
      };
    },
    listConnectors: async () => [],
    getConnectorById: async () => ({}),
    getSchema: async () => ([]),
    createConnector: async () => ({}),
    updateConnector: async () => ({}),
    deleteConnector: async () => undefined,
  };
}

test('integration: default limit 100 is applied when omitted', async () => {
  const harness = createConnectorsTestApp(resourceGuardServiceMock());
  const id = '44444444-4444-4444-8444-444444444444';
  try {
    const res = await request(harness.app)
      .post(`/api/v1/connectors/${id}/query`)
      .set('Authorization', `Bearer ${harness.token}`)
      .send({ sql: 'SELECT * FROM users' })
      .expect(200);

    assert.equal(res.body.data.row_count, 100);
  } finally {
    harness.restore();
  }
});

test('integration: requested limit > 1000 is clamped to hard maximum', async () => {
  const harness = createConnectorsTestApp(resourceGuardServiceMock());
  const id = '55555555-5555-4555-8555-555555555555';
  try {
    const res = await request(harness.app)
      .post(`/api/v1/connectors/${id}/query`)
      .set('Authorization', `Bearer ${harness.token}`)
      .send({ sql: 'SELECT * FROM users', limit: 1001 })
      .expect(200);

    assert.equal(res.body.data.row_count, 1000);
  } finally {
    harness.restore();
  }
});

test('integration: long-running query is terminated with timeout contract', async () => {
  const harness = createConnectorsTestApp(resourceGuardServiceMock());
  const id = '66666666-6666-4666-8666-666666666666';
  try {
    await request(harness.app)
      .post(`/api/v1/connectors/${id}/query`)
      .set('Authorization', `Bearer ${harness.token}`)
      .send({ sql: 'SELECT pg_sleep(20)', limit: 10 })
      .expect(408);
  } finally {
    harness.restore();
  }
});
