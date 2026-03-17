const { z } = require('zod');

const createRoleSchema = z.object({
  name: z.string().min(2).max(50),
});

const updateRoleSchema = z.object({
  name: z.string().min(2).max(50).optional(),
});

const addPermissionSchema = z.object({
  perm_id: z.number().int(),
});

const addPermissionsSchema = z.object({
  perm_ids: z.array(z.number().int()).min(1),
});

module.exports = { createRoleSchema, updateRoleSchema, addPermissionSchema, addPermissionsSchema };
