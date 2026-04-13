const { z } = require('zod');

const createProfileSchema = z.object({
  jobTitle: z.string().max(100).optional(),
  company: z.string().max(100).optional(),
  profilePicture: z.string().url().optional(),
  phone: z.string().regex(/^\+?[\d\s\-\(\)]{10,}$/).optional(),
});

const updateProfileSchema = z.object({
  jobTitle: z.string().max(100).optional(),
  company: z.string().max(100).optional(),
  profilePicture: z.string().url().optional(),
  phone: z.string().regex(/^\+?[\d\s\-\(\)]{10,}$/).optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6),
  confirmPassword: z.string(),
}).superRefine((data, ctx) => {
  if (data.confirmPassword !== data.newPassword) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'confirmPassword must match newPassword',
      path: ['confirmPassword'],
    });
  }
});

const changeProfilePictureSchema = z.object({
  profilePicture: z.string().url(),
});

module.exports = {
  createProfileSchema,
  updateProfileSchema,
  changePasswordSchema,
  changeProfilePictureSchema,
};
