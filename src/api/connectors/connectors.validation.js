const { z } = require('zod');

const connectorIdParamSchema = z.object({
  id: z.uuid(),
});

const connectorTypeEnum = z.enum(['postgres', 'mysql', 'mongo']);

const createConnectorSchema = z.object({
  name: z.string().trim().min(1).max(120),
  type: connectorTypeEnum,
  host: z.string().trim().min(1).max(255),
  port: z.coerce.number().int().min(1).max(65535),
  username: z.string().trim().min(1).max(255),
  password: z.string().min(1).max(4096),
  database_name: z.string().trim().min(1).max(255),
}).strict();

const updateConnectorSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  host: z.string().trim().min(1).max(255).optional(),
  port: z.coerce.number().int().min(1).max(65535).optional(),
  username: z.string().trim().min(1).max(255).optional(),
  password: z.string().min(1).max(4096).optional(),
  database_name: z.string().trim().min(1).max(255).optional(),
}).strict().refine((payload) => Object.keys(payload).length > 0, {
  message: 'At least one field must be provided',
});

const grantAccessSchema = z.object({
  team_id: z.coerce.number().int().positive(),
}).strict();

const teamIdParamSchema = z.object({
  teamId: z.coerce.number().int().positive(),
});

const revokeAccessParamSchema = z.object({
  id: z.uuid(),
  teamId: z.coerce.number().int().positive(),
});

const sqlQuerySchema = z.object({
  sql: z.string().trim().min(1),
  limit: z.coerce.number().int().min(1).max(1000).optional(),
}).strict();

const mongoQuerySchema = z.object({
  collection: z.string().trim().min(1),
  filter: z.record(z.any()).optional().default({}),
  projection: z.record(z.any()).optional(),
  sort: z.record(z.any()).optional(),
  limit: z.coerce.number().int().min(1).max(1000).optional(),
}).strict();

module.exports = {
  connectorIdParamSchema,
  createConnectorSchema,
  updateConnectorSchema,
  grantAccessSchema,
  teamIdParamSchema,
  revokeAccessParamSchema,
  sqlQuerySchema,
  mongoQuerySchema,
};
