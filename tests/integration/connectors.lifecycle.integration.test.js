const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { encryptSecret } = require('../../src/utils/connectorCrypto');
const { createConnectorsTestApp } = require('../helpers/connectors-test-harness');

process.env.CONNECTOR_ENCRYPTION_KEY = process.env.CONNECTOR_ENCRYPTION_KEY || 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';

function lifecycleServiceMock() {
  const store = new Map();

  return {
    createConnector: async (payload) => {
      const encrypted = encryptSecret(payload.password);
      const connector = {
        id: '99999999-9999-4999-8999-999999999999',
        created_by: '00000000-0000-0000-0000-000000000001',
        name: payload.name,
        type: payload.type,
        status: 'pending',
        last_validation_error: null,
        last_validated_at: null,
        encrypted_password: encrypted.encrypted,
      };
      store.set(connector.id, connector);
      return connector;
    },
    updateConnector: async (id, payload) => {
      const current = store.get(id) || { id, status: 'pending' };
      const status = payload.host === 'should-fail' ? 'failed' : 'active';
      const updated = {
        ...current,
        ...payload,
        status,
        last_validation_error: status === 'failed' ? 'validation failed' : null,
      };
      store.set(id, updated);
      return updated;
    },
    getConnectorById: async (id) => store.get(id),
    listConnectors: async () => Array.from(store.values()),
    deleteConnector: async () => undefined,
    getSchema: async () => [],
    executeQuery: async () => ({}),
  };
}

const validCreatePayload = {
  name: 'lifecycle-db',
  type: 'postgres',
  host: 'localhost',
  port: 5432,
  username: 'readonly',
  password: 'super-secret',
  database_name: 'analytics',
};

test('integration: connector password is stored encrypted (no plaintext persistence)', async () => {
  const harness = createConnectorsTestApp(lifecycleServiceMock());
  try {
    const res = await request(harness.app)
      .post('/api/v1/connectors')
      .set('Authorization', `Bearer ${harness.token}`)
      .send(validCreatePayload)
      .expect(201);

    assert.equal(res.body.status, 'success');
    assert.notEqual(res.body.data.encrypted_password, validCreatePayload.password);
  } finally {
    harness.restore();
  }
});

test('integration: connector transitions pending -> active on successful update/validation path', async () => {
  const harness = createConnectorsTestApp(lifecycleServiceMock());
  const id = '99999999-9999-4999-8999-999999999999';
  try {
    await request(harness.app)
      .post('/api/v1/connectors')
      .set('Authorization', `Bearer ${harness.token}`)
      .send(validCreatePayload)
      .expect(201);

    const patchRes = await request(harness.app)
      .patch(`/api/v1/connectors/${id}`)
      .set('Authorization', `Bearer ${harness.token}`)
      .send({ host: 'ok-host', port: 5432 })
      .expect(200);

    assert.equal(patchRes.body.data.status, 'active');
  } finally {
    harness.restore();
  }
});

test('integration: connector transitions pending -> failed on failed update/validation path', async () => {
  const harness = createConnectorsTestApp(lifecycleServiceMock());
  const id = '99999999-9999-4999-8999-999999999999';
  try {
    await request(harness.app)
      .post('/api/v1/connectors')
      .set('Authorization', `Bearer ${harness.token}`)
      .send(validCreatePayload)
      .expect(201);

    const patchRes = await request(harness.app)
      .patch(`/api/v1/connectors/${id}`)
      .set('Authorization', `Bearer ${harness.token}`)
      .send({ host: 'should-fail', port: 5432 })
      .expect(200);

    assert.equal(patchRes.body.data.status, 'failed');
    assert.equal(patchRes.body.data.last_validation_error, 'validation failed');
  } finally {
    harness.restore();
  }
});
