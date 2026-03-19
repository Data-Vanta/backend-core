const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createConnectorsTestApp } = require('../helpers/connectors-test-harness');

/**
 * Focused integration tests for connector grant/revoke team access authorization.
 *
 * Covers:
 *   - Owner can grant/revoke access to/from teams
 *   - Non-owner cannot grant/revoke (403 Forbidden)
 *   - Attempting to grant/revoke non-existent connector (404)
 *   - Attempting to grant access to a team the owner isn't in (403/404)
 *   - Idempotent grant (double-grant succeeds)
 *   - Revoke from team without prior access (succeeds silently)
 */

function grantRevokeAuthzServiceMock() {
  const connectors = new Map([
    ['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      created_by: '00000000-0000-0000-0000-000000000001', // owner is the authenticated user
      name: 'owned-connector',
      type: 'postgres',
      status: 'active',
    }],
    ['bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', {
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      created_by: 'other-user-uuid-here-12345678901234', // not owned by auth user
      name: 'other-user-connector',
      type: 'postgres',
      status: 'active',
    }],
  ]);

  const teamAccess = new Map([
    ['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', new Set([10, 20])], // owned conn has teams 10, 20
  ]);

  return {
    grantTeamAccess: async (connectorId, teamId, userId) => {
      const connector = connectors.get(connectorId);
      if (!connector) {
        throw { statusCode: 404, message: 'Connector not found' };
      }

      // Only owner can grant
      if (connector.created_by !== userId) {
        throw { statusCode: 403, message: 'Only the connector owner can manage this connector' };
      }

      // Simulate check: owner must be in the team they're granting to
      // Assume auth user is in teams [10, 20, 30], other user is in teams [50, 60]
      const userTeams = userId === '00000000-0000-0000-0000-000000000001' ? [10, 20, 30] : [50, 60];
      if (!userTeams.includes(teamId)) {
        throw { statusCode: 404, message: 'Connector not found' };
      }

      // Record the grant (or idempotent return)
      let granted = teamAccess.get(connectorId);
      if (!granted) granted = new Set();
      granted.add(teamId);
      teamAccess.set(connectorId, granted);

      return { connectorId, teamId, granted: true };
    },

    revokeTeamAccess: async (connectorId, teamId, userId) => {
      const connector = connectors.get(connectorId);
      if (!connector) {
        throw { statusCode: 404, message: 'Connector not found' };
      }

      // Only owner can revoke
      if (connector.created_by !== userId) {
        throw { statusCode: 403, message: 'Only the connector owner can manage this connector' };
      }

      // Revoke (silently succeeds even if team wasn't granted)
      const granted = teamAccess.get(connectorId);
      if (granted) {
        granted.delete(teamId);
      }

      return { connectorId, teamId, revoked: true };
    },

    listConnectors: async () => [],
    getConnectorById: async () => ({}),
    createConnector: async () => ({}),
    updateConnector: async () => ({}),
    deleteConnector: async () => undefined,
    getSchema: async () => ([]),
    executeQuery: async () => ({}),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Tests: Owner-only grant access
// ─────────────────────────────────────────────────────────────────────────────

test('authorization: connector owner can grant team access', async () => {
  const harness = createConnectorsTestApp(grantRevokeAuthzServiceMock());
  const connectorId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const teamId = 30; // auth user is in teams [10, 20, 30]
  try {
    const res = await request(harness.app)
      .post(`/api/v1/connectors/${connectorId}/teams`)
      .set('Authorization', `Bearer ${harness.token}`)
      .send({ team_id: teamId })
      .expect(201);

    assert.equal(res.body.status, 'success');
    assert.equal(res.body.data.connectorId, connectorId);
    assert.equal(res.body.data.teamId, teamId);
    assert.equal(res.body.data.granted, true);
  } finally {
    harness.restore();
  }
});

test('authorization: idempotent grant (double-grant to same team succeeds)', async () => {
  const harness = createConnectorsTestApp(grantRevokeAuthzServiceMock());
  const connectorId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const teamId = 10; // already granted in mock
  try {
    // First grant
    await request(harness.app)
      .post(`/api/v1/connectors/${connectorId}/teams`)
      .set('Authorization', `Bearer ${harness.token}`)
      .send({ team_id: teamId })
      .expect(201);

    // Second grant (should also succeed)
    const res = await request(harness.app)
      .post(`/api/v1/connectors/${connectorId}/teams`)
      .set('Authorization', `Bearer ${harness.token}`)
      .send({ team_id: teamId })
      .expect(201);

    assert.equal(res.body.data.granted, true);
  } finally {
    harness.restore();
  }
});

test('authorization: non-owner cannot grant team access (403 Forbidden)', async () => {
  const harness = createConnectorsTestApp(grantRevokeAuthzServiceMock(), {
    user: { id: 'other-user-uuid-here-12345678901234', isVerified: true },
  });
  const connectorId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const teamId = 30;
  try {
    await request(harness.app)
      .post(`/api/v1/connectors/${connectorId}/teams`)
      .set('Authorization', `Bearer ${harness.token}`)
      .send({ team_id: teamId })
      .expect(403);
  } finally {
    harness.restore();
  }
});

test('authorization: grant to non-existent connector returns 404', async () => {
  const harness = createConnectorsTestApp(grantRevokeAuthzServiceMock());
  const connectorId = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
  const teamId = 30;
  try {
    await request(harness.app)
      .post(`/api/v1/connectors/${connectorId}/teams`)
      .set('Authorization', `Bearer ${harness.token}`)
      .send({ team_id: teamId })
      .expect(404);
  } finally {
    harness.restore();
  }
});

test('authorization: grant to team owner is not in returns 404 (not isolated enumeration)', async () => {
  const harness = createConnectorsTestApp(grantRevokeAuthzServiceMock());
  const connectorId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const teamId = 99; // auth user is NOT in team 99
  try {
    // Should return 404 (team doesn't exist in owner's scope) not 403 (team doesn't exist at all)
    await request(harness.app)
      .post(`/api/v1/connectors/${connectorId}/teams`)
      .set('Authorization', `Bearer ${harness.token}`)
      .send({ team_id: teamId })
      .expect(404);
  } finally {
    harness.restore();
  }
});

test('authorization: missing team_id in grant request returns 400 validation error', async () => {
  const harness = createConnectorsTestApp(grantRevokeAuthzServiceMock());
  const connectorId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  try {
    await request(harness.app)
      .post(`/api/v1/connectors/${connectorId}/teams`)
      .set('Authorization', `Bearer ${harness.token}`)
      .send({})
      .expect(400);
  } finally {
    harness.restore();
  }
});

test('authorization: invalid team_id type (non-number) returns 400 validation error', async () => {
  const harness = createConnectorsTestApp(grantRevokeAuthzServiceMock());
  const connectorId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  try {
    await request(harness.app)
      .post(`/api/v1/connectors/${connectorId}/teams`)
      .set('Authorization', `Bearer ${harness.token}`)
      .send({ team_id: 'not-a-number' })
      .expect(400);
  } finally {
    harness.restore();
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// Tests: Owner-only revoke access
// ─────────────────────────────────────────────────────────────────────────────

test('authorization: connector owner can revoke team access', async () => {
  const harness = createConnectorsTestApp(grantRevokeAuthzServiceMock());
  const connectorId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const teamId = 10; // already granted in mock
  try {
    const res = await request(harness.app)
      .delete(`/api/v1/connectors/${connectorId}/teams/${teamId}`)
      .set('Authorization', `Bearer ${harness.token}`)
      .expect(200);

    assert.equal(res.body.status, 'success');
    assert.equal(res.body.data.connectorId, connectorId);
    assert.equal(res.body.data.teamId, teamId);
    assert.equal(res.body.data.revoked, true);
  } finally {
    harness.restore();
  }
});

test('authorization: idempotent revoke (revoking non-granted team succeeds)', async () => {
  const harness = createConnectorsTestApp(grantRevokeAuthzServiceMock());
  const connectorId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const teamId = 99; // not granted
  try {
    // Revoke from non-granted team should still succeed (idempotent API)
    const res = await request(harness.app)
      .delete(`/api/v1/connectors/${connectorId}/teams/${teamId}`)
      .set('Authorization', `Bearer ${harness.token}`)
      .expect(200);

    assert.equal(res.body.data.revoked, true);
  } finally {
    harness.restore();
  }
});

test('authorization: non-owner cannot revoke team access (403 Forbidden)', async () => {
  const harness = createConnectorsTestApp(grantRevokeAuthzServiceMock(), {
    user: { id: 'other-user-uuid-here-12345678901234', isVerified: true },
  });
  const connectorId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const teamId = 10;
  try {
    await request(harness.app)
      .delete(`/api/v1/connectors/${connectorId}/teams/${teamId}`)
      .set('Authorization', `Bearer ${harness.token}`)
      .expect(403);
  } finally {
    harness.restore();
  }
});

test('authorization: revoke from non-existent connector returns 404', async () => {
  const harness = createConnectorsTestApp(grantRevokeAuthzServiceMock());
  const connectorId = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
  const teamId = 10;
  try {
    await request(harness.app)
      .delete(`/api/v1/connectors/${connectorId}/teams/${teamId}`)
      .set('Authorization', `Bearer ${harness.token}`)
      .expect(404);
  } finally {
    harness.restore();
  }
});

test('authorization: invalid teamId in path (non-number) returns 400 validation error', async () => {
  const harness = createConnectorsTestApp(grantRevokeAuthzServiceMock());
  const connectorId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  try {
    await request(harness.app)
      .delete(`/api/v1/connectors/${connectorId}/teams/not-a-number`)
      .set('Authorization', `Bearer ${harness.token}`)
      .expect(400);
  } finally {
    harness.restore();
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// Tests: Cross-connector owner scenarios
// ─────────────────────────────────────────────────────────────────────────────

test('authorization: owner A cannot grant team access on owner B connector (403)', async () => {
  const harness = createConnectorsTestApp(grantRevokeAuthzServiceMock(), {
    user: { id: 'different-owner-uuid-here-123456789', isVerified: true },
  });
  const connectorId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'; // owned by user 000...001
  const teamId = 10;
  try {
    await request(harness.app)
      .post(`/api/v1/connectors/${connectorId}/teams`)
      .set('Authorization', `Bearer ${harness.token}`)
      .send({ team_id: teamId })
      .expect(403);
  } finally {
    harness.restore();
  }
});

test('authorization: unauthenticated request to grant returns 401', async () => {
  const harness = createConnectorsTestApp(grantRevokeAuthzServiceMock());
  const connectorId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const teamId = 10;
  try {
    await request(harness.app)
      .post(`/api/v1/connectors/${connectorId}/teams`)
      .send({ team_id: teamId })
      .expect(401);
  } finally {
    harness.restore();
  }
});

test('authorization: unauthenticated request to revoke returns 401', async () => {
  const harness = createConnectorsTestApp(grantRevokeAuthzServiceMock());
  const connectorId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const teamId = 10;
  try {
    await request(harness.app)
      .delete(`/api/v1/connectors/${connectorId}/teams/${teamId}`)
      .expect(401);
  } finally {
    harness.restore();
  }
});
