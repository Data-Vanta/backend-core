const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createConnectorsTestApp } = require('../helpers/connectors-test-harness');

function readServiceMock() {
  return {
    getSchema: async (id) => {
      if (id.startsWith('a')) return [{ name: 'users', kind: 'table', columns: [] }];
      throw { statusCode: 400, message: 'Connector must be active before schema can be fetched' };
    },
    executeQuery: async (id) => {
      if (id.startsWith('a')) return { rows: [{ id: 1 }], row_count: 1, truncated: false, duration_ms: 5, timed_out: false };
      throw { statusCode: 400, message: 'Connector must be active before query execution' };
    },
    listConnectors: async () => [],
    getConnectorById: async () => ({}),
    createConnector: async () => ({}),
    updateConnector: async () => ({}),
    deleteConnector: async () => undefined,
  };
}

test('integration: active connector schema request succeeds', async () => {
  const harness = createConnectorsTestApp(readServiceMock());
  const activeId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  try {
    const res = await request(harness.app)
      .get(`/api/v1/connectors/${activeId}/schema`)
      .set('Authorization', `Bearer ${harness.token}`)
      .expect(200);

    assert.equal(res.body.status, 'success');
    assert.equal(res.body.message, 'Schema retrieved');
    assert.ok(Array.isArray(res.body.data));
  } finally {
    harness.restore();
  }
});

test('integration: active connector read-only query succeeds within enforced limits', async () => {
  const harness = createConnectorsTestApp(readServiceMock());
  const activeId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  try {
    const res = await request(harness.app)
      .post(`/api/v1/connectors/${activeId}/query`)
      .set('Authorization', `Bearer ${harness.token}`)
      .send({ sql: 'SELECT 1', limit: 10 })
      .expect(200);

    assert.equal(res.body.status, 'success');
    assert.equal(res.body.data.row_count, 1);
  } finally {
    harness.restore();
  }
});

test('integration: pending/validating/failed connectors return 400 for schema/query', async () => {
  const harness = createConnectorsTestApp(readServiceMock());
  const nonActiveId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  try {
    await request(harness.app)
      .get(`/api/v1/connectors/${nonActiveId}/schema`)
      .set('Authorization', `Bearer ${harness.token}`)
      .expect(400);

    await request(harness.app)
      .post(`/api/v1/connectors/${nonActiveId}/query`)
      .set('Authorization', `Bearer ${harness.token}`)
      .send({ sql: 'SELECT 1', limit: 10 })
      .expect(400);
  } finally {
    harness.restore();
  }
});
