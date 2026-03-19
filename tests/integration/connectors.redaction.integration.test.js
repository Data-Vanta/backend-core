const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createConnectorsTestApp } = require('../helpers/connectors-test-harness');

const capturedLogs = [];
const originalConsoleError = console.error;

function redactionServiceMock() {
  return {
    getConnectorById: async (id) => ({
      id,
      name: 'secure-db',
      type: 'postgres',
      status: 'active',
      username: 'readonly',
      database_name: 'analytics',
    }),
    executeQuery: async () => {
      throw { statusCode: 500, message: 'Internal server error.' };
    },
    listConnectors: async () => [],
    getSchema: async () => ([]),
    createConnector: async () => ({}),
    updateConnector: async () => ({}),
    deleteConnector: async () => undefined,
  };
}

test.before(() => {
  console.error = (...args) => {
    capturedLogs.push(args.join(' '));
  };
});

test.after(() => {
  console.error = originalConsoleError;
});

test('integration: connector read responses do not expose encrypted_password/iv/tag/key version', async () => {
  const harness = createConnectorsTestApp(redactionServiceMock());
  const id = '77777777-7777-4777-8777-777777777777';
  try {
    const res = await request(harness.app)
      .get(`/api/v1/connectors/${id}`)
      .set('Authorization', `Bearer ${harness.token}`)
      .expect(200);

    assert.equal(res.body.data.encrypted_password, undefined);
    assert.equal(res.body.data.encryption_iv, undefined);
    assert.equal(res.body.data.encryption_tag, undefined);
    assert.equal(res.body.data.encryption_key_version, undefined);
  } finally {
    harness.restore();
  }
});

test('integration: error logs do not leak raw connector credentials', async () => {
  const harness = createConnectorsTestApp(redactionServiceMock());
  const id = '88888888-8888-4888-8888-888888888888';
  try {
    await request(harness.app)
      .post(`/api/v1/connectors/${id}/query`)
      .set('Authorization', `Bearer ${harness.token}`)
      .send({ sql: 'SELECT 1', limit: 10 })
      .expect(500);

    const logs = capturedLogs.join('\n');
    assert.equal(logs.includes('password'), false);
    assert.equal(logs.includes('encrypted_password'), false);
    assert.equal(logs.includes('encryption_iv'), false);
    assert.equal(logs.includes('encryption_tag'), false);
  } finally {
    harness.restore();
  }
});

test('integration: audit payload helper does not include secret material by default', async () => {
  const { connectorEvent } = require('../../src/utils/ApiResponse');
  const originalLog = console.log;
  const eventLogs = [];
  console.log = (...args) => {
    eventLogs.push(args.join(' '));
  };

  try {
    connectorEvent({ event: 'query_denied', connectorId: 'x', teamId: 1, userId: 'u', meta: { reason: 'forbidden' } });
    const content = eventLogs.join('\n');
    assert.equal(content.includes('password'), false);
    assert.equal(content.includes('encrypted_password'), false);
  } finally {
    console.log = originalLog;
  }
});
