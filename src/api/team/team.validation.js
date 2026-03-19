const { z } = require('zod');

const createTeamSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().max(500).optional(),
  roleName: z.string().min(2).max(100).optional(),
});

const updateTeamSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  description: z.string().max(500).optional(),
});

const addMemberSchema = z.object({
  email: z.string().email(),
  roleName: z.string().min(1).max(100),
});

const updateMemberRoleSchema = z.object({
  role_id: z.number().int().min(1),
});

module.exports = {
  createTeamSchema,
  updateTeamSchema,
  addMemberSchema,
  updateMemberRoleSchema,
};
