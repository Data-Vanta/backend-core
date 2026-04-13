const { z } = require('zod');

const createPermissionSchema = z.object({
  name: z.string().min(2).max(100),
});

const updatePermissionSchema = z.object({
  name: z.string().min(2).max(100).optional(),
});

module.exports = { createPermissionSchema, updatePermissionSchema };
