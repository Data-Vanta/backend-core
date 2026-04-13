// src/api/auth/auth.validation.js
const { z } = require('zod');

const signupSchema = z.object({
  name: z.string().min(3).max(50),
  email: z.email(),
  password: z.string().min(6),
});

const signinSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

const forgetPasswordSchema = z.object({
  email: z.email(),
});

const changePasswordSchema = z.object({
  password: z.string().min(6),
});

module.exports = { signupSchema, signinSchema, forgetPasswordSchema, changePasswordSchema };
