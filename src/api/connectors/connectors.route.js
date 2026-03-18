const express = require('express');
const router = express.Router();
const { validateAuth } = require('../../middlewares/auth.middleware');
const validate = require('../../middlewares/validate');
const controller = require('./connectors.controller');
const {
  connectorIdParamSchema,
  createConnectorSchema,
  updateConnectorSchema,
  grantAccessSchema,
  teamIdParamSchema,
  revokeAccessParamSchema,
} = require('./connectors.validation');

/**
 * @swagger
 * tags:
 *   name: Connectors
 *   description: Database connector management and query execution
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     Connector:
 *       type: object
 *       properties:
 *         id:           { type: string, format: uuid }
 *         name:         { type: string }
 *         type:         { type: string, enum: [postgres, mysql, mongo] }
 *         host:         { type: string }
 *         port:         { type: integer }
 *         username:     { type: string }
 *         database_name: { type: string }
 *         status:       { type: string, enum: [pending, validating, active, failed] }
 *         created_by:   { type: string, format: uuid }
 *         created_at:   { type: string, format: date-time }
 *         updated_at:   { type: string, format: date-time }
 *     ConnectorCreateBody:
 *       type: object
 *       required: [name, type, host, port, username, password, database_name]
 *       properties:
 *         name:          { type: string, example: "My Postgres DB" }
 *         type:          { type: string, enum: [postgres, mysql, mongo] }
 *         host:          { type: string, example: "db.example.com" }
 *         port:          { type: integer, example: 5432 }
 *         username:      { type: string, example: "dbuser" }
 *         password:      { type: string, example: "s3cr3t" }
 *         database_name: { type: string, example: "mydb" }
 *     ConnectorUpdateBody:
 *       type: object
 *       minProperties: 1
 *       properties:
 *         name:          { type: string }
 *         host:          { type: string }
 *         port:          { type: integer }
 *         username:      { type: string }
 *         password:      { type: string }
 *         database_name: { type: string }
 *     SqlQueryBody:
 *       type: object
 *       required: [sql]
 *       properties:
 *         sql:   { type: string, example: "SELECT * FROM users" }
 *         limit: { type: integer, minimum: 1, maximum: 1000, example: 100 }
 *     MongoQueryBody:
 *       type: object
 *       required: [collection]
 *       properties:
 *         collection: { type: string, example: "orders" }
 *         filter:     { type: object, example: { status: "active" } }
 *         projection: { type: object, example: { _id: 0, name: 1 } }
 *         sort:       { type: object, example: { created_at: -1 } }
 *         limit:      { type: integer, minimum: 1, maximum: 1000, example: 50 }
 *     QueryResult:
 *       type: object
 *       properties:
 *         rows:      { type: array, items: { type: object } }
 *         row_count: { type: integer }
 *         duration_ms: { type: number }
 *     SchemaResult:
 *       type: array
 *       items:
 *         type: object
 *         properties:
 *           table:   { type: string }
 *           columns: { type: array, items: { type: object } }
 */

/**
 * @swagger
 * /connectors:
 *   post:
 *     summary: Create a new database connector
 *     description: |
 *       Registers a new personal database connector owned by the authenticated user.
 *       The password is encrypted at rest with AES-256-GCM. The connector starts in **pending** status and
 *       transitions to **validating → active | failed** asynchronously.
 *     tags: [Connectors]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ConnectorCreateBody'
 *     responses:
 *       201:
 *         description: Connector created (status = pending)
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: '#/components/schemas/Success'
 *                 - type: object
 *                   properties:
 *                     data: { $ref: '#/components/schemas/Connector' }
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Error' }
 *       401:
 *         description: Unauthorized
 */
router.post('/', validateAuth, validate(createConnectorSchema), controller.create);

/**
 * @swagger
 * /connectors:
 *   get:
 *     summary: List all connectors visible to the authenticated user
 *     description: Returns connectors across teams the user belongs to. Secret fields are redacted.
 *     tags: [Connectors]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Connector list
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: '#/components/schemas/Success'
 *                 - type: object
 *                   properties:
 *                     data:
 *                       type: array
 *                       items: { $ref: '#/components/schemas/Connector' }
 *       401:
 *         description: Unauthorized
 */
router.get('/', validateAuth, controller.list);

/**
 * @swagger
 * /connectors/{id}:
 *   get:
 *     summary: Get a single connector by ID
 *     description: Returns connector details for a connector visible to the user's teams. Secret fields are redacted.
 *     tags: [Connectors]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         description: Connector UUID
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Connector found
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: '#/components/schemas/Success'
 *                 - type: object
 *                   properties:
 *                     data: { $ref: '#/components/schemas/Connector' }
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Connector not found or out of scope
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Error' }
 */
router.get('/:id', validateAuth, validate(connectorIdParamSchema, 'params'), controller.getById);

/**
 * @swagger
 * /connectors/{id}:
 *   patch:
 *     summary: Update a connector's connection details
 *     description: |
 *       Only the connector creator or a team admin may update. At least one
 *       field must be provided. Updating **password** re-encrypts it.
 *       The connector status resets to **pending** and re-validates asynchronously.
 *     tags: [Connectors]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ConnectorUpdateBody'
 *     responses:
 *       200:
 *         description: Connector updated
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: '#/components/schemas/Success'
 *                 - type: object
 *                   properties:
 *                     data: { $ref: '#/components/schemas/Connector' }
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden — not creator or team admin
 *       404:
 *         description: Connector not found
 */
router.patch('/:id', validateAuth, validate(connectorIdParamSchema, 'params'), validate(updateConnectorSchema), controller.update);

/**
 * @swagger
 * /connectors/{id}:
 *   delete:
 *     summary: Delete a connector
 *     description: Only the connector creator or a team admin may delete.
 *     tags: [Connectors]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       204:
 *         description: Connector deleted (no body)
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden — not creator or team admin
 *       404:
 *         description: Connector not found
 */
router.delete('/:id', validateAuth, validate(connectorIdParamSchema, 'params'), controller.remove);

/**
 * @swagger
 * /connectors/{id}/teams:
 *   post:
 *     summary: Grant a team access to a connector
 *     description: Only the connector owner can grant access. The owner must be a member of the target team.
 *     tags: [Connectors]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [team_id]
 *             properties:
 *               team_id: { type: integer, minimum: 1 }
 *     responses:
 *       201:
 *         description: Team access granted
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - only owner can grant access
 *       404:
 *         description: Connector not found or user is not in target team
 */
router.post('/:id/teams', validateAuth, validate(connectorIdParamSchema, 'params'), validate(grantAccessSchema), controller.grantTeamAccess);

/**
 * @swagger
 * /connectors/{id}/teams/{teamId}:
 *   delete:
 *     summary: Revoke a team's access to a connector
 *     description: Only the connector owner can revoke team access.
 *     tags: [Connectors]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *       - name: teamId
 *         in: path
 *         required: true
 *         schema: { type: integer, minimum: 1 }
 *     responses:
 *       200:
 *         description: Team access revoked
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - only owner can revoke access
 *       404:
 *         description: Connector not found
 */
router.delete('/:id/teams/:teamId', validateAuth, validate(revokeAccessParamSchema, 'params'), controller.revokeTeamAccess);

/**
 * @swagger
 * /connectors/{id}/schema:
 *   get:
 *     summary: Introspect the remote database schema
 *     description: |
 *       Connects to the target database and returns table/collection names with
 *       column/field metadata. Connector must be in **active** status.
 *     tags: [Connectors]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Schema retrieved
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: '#/components/schemas/Success'
 *                 - type: object
 *                   properties:
 *                     data: { $ref: '#/components/schemas/SchemaResult' }
 *       400:
 *         description: Connector is not active
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Connector not found
 *       408:
 *         description: Query timed out (> 15 s)
 */
router.get('/:id/schema', validateAuth, validate(connectorIdParamSchema, 'params'), controller.schema);

/**
 * @swagger
 * /connectors/{id}/query:
 *   post:
 *     summary: Execute a read-only query against the connector
 *     description: |
 *       **PostgreSQL / MySQL**: Accepts a `sql` string. The SQL is parsed with an
 *       AST; any mutating statement (`INSERT`, `UPDATE`, `DELETE`, `DROP`, …) is
 *       rejected with `403`. Hard row limit: 1 000 rows. Timeout: 15 s.
 *
 *       **MongoDB**: Accepts a `collection` + optional `filter`, `projection`,
 *       `sort`, `limit`. Top-level mutating keys (`update`, `delete`, `command`, …)
 *       and dangerous operators (`$where`, `$function`, …) are rejected with `403`.
 *     tags: [Connectors]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             oneOf:
 *               - $ref: '#/components/schemas/SqlQueryBody'
 *               - $ref: '#/components/schemas/MongoQueryBody'
 *     responses:
 *       200:
 *         description: Query results
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: '#/components/schemas/Success'
 *                 - type: object
 *                   properties:
 *                     data: { $ref: '#/components/schemas/QueryResult' }
 *       400:
 *         description: Connector not active or validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Mutation query blocked
 *       404:
 *         description: Connector not found
 *       408:
 *         description: Query timed out
 */
router.post('/:id/query', validateAuth, validate(connectorIdParamSchema, 'params'), controller.query);

module.exports = router;
