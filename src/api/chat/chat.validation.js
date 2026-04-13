const { z } = require('zod');

const sessionIdParamSchema = z.object({
  sessionId: z.uuid(),
});

const fileIdParamSchema = z.object({
  fileId: z.uuid(),
});

const lakehousePreviewParamSchema = z.object({
  jobId: z.string().min(1),
});

// .passthrough() allows extra query params to coexist without errors
const paginationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(500).optional(),
  offset: z.coerce.number().int().min(0).optional(),
  page: z.coerce.number().int().min(1).optional(),
}).loose();

const lakehouseQuerySchema = z.object({
  projectId: z.string().min(1),
  tableName: z.string().min(1),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

const createSessionSchema = z.object({
  title: z.string().trim().max(120).optional(),
  fileId: z.uuid().nullable().optional(),
});

const chatMessageSchema = z.object({
  message: z.string().trim().min(1).max(5000),
  fileId: z.uuid().nullable().optional(),
  sessionId: z.uuid().optional(),
});

module.exports = {
  sessionIdParamSchema,
  fileIdParamSchema,
  lakehousePreviewParamSchema,
  paginationQuerySchema,
  lakehouseQuerySchema,
  createSessionSchema,
  chatMessageSchema,
};
