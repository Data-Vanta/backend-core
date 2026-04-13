const { z } = require('zod');

const userIdParamSchema = z.object({
  id: z.string().uuid(),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(3).max(50),
});

const usersPaginationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

module.exports = {
  userIdParamSchema,
  updateUserSchema,
  usersPaginationQuerySchema,
};
