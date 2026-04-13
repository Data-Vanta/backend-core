const test = require('node:test');
const request = require('supertest');
const { createConnectorsTestApp } = require('../helpers/connectors-test-harness');

function tenantServiceMock() {
  return {
    getConnectorById: async (id) => {
      if (id.endsWith('1111')) return { id, created_by: 'owner', status: 'active' };
      throw { statusCode: 404, message: 'Connector not found' };
    },
    getSchema: async (id) => {
      if (id.endsWith('1111')) return [{ name: 'users', kind: 'table', columns: [] }];
      throw { statusCode: 404, message: 'Connector not found' };
    },
    executeQuery: async (id) => {
      if (id.endsWith('1111')) return { rows: [], row_count: 0, truncated: false, duration_ms: 1, timed_out: false };
      throw { statusCode: 404, message: 'Connector not found' };
    },
    updateConnector: async (id) => {
      if (id.endsWith('1111')) throw { statusCode: 403, message: 'You do not have permission to manage this connector' };
      throw { statusCode: 404, message: 'Connector not found' };
    },
    deleteConnector: async () => undefined,
    listConnectors: async () => [],
    createConnector: async () => ({}),
  };
}

test('integration: cross-team GET /connectors/:id returns 404', async () => {
  const harness = createConnectorsTestApp(tenantServiceMock());
  try {
    await request(harness.app)
      .get('/api/v1/connectors/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
      .set('Authorization', `Bearer ${harness.token}`)
      .expect(404);
  } finally {
    harness.restore();
  }
});

test('integration: cross-team schema/query access returns 404', async () => {
  const harness = createConnectorsTestApp(tenantServiceMock());
  try {
    await request(harness.app)
      .get('/api/v1/connectors/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/schema')
      .set('Authorization', `Bearer ${harness.token}`)
      .expect(404);

    await request(harness.app)
      .post('/api/v1/connectors/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/query')
      .set('Authorization', `Bearer ${harness.token}`)
      .send({ sql: 'SELECT 1', limit: 10 })
      .expect(404);
  } finally {
    harness.restore();
  }
});

test('integration: in-team unauthorized management action returns 403', async () => {
  const harness = createConnectorsTestApp(tenantServiceMock());
  try {
    await request(harness.app)
      .patch('/api/v1/connectors/00000000-0000-4000-8000-000000001111')
      .set('Authorization', `Bearer ${harness.token}`)
      .send({ host: 'new-host' })
      .expect(403);
  } finally {
    harness.restore();
  }
});
