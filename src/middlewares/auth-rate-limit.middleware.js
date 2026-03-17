const rateLimit = require('express-rate-limit');

const standardRateLimitOptions = {
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'fail',
    message: 'Too many requests. Please try again later.',
  },
};

const signinRateLimiter = rateLimit({
  ...standardRateLimitOptions,
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: {
    status: 'fail',
    message: 'Too many sign-in attempts. Please try again in 15 minutes.',
  },
});

const signupRateLimiter = rateLimit({
  ...standardRateLimitOptions,
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: {
    status: 'fail',
    message: 'Too many signup attempts. Please try again later.',
  },
});

const passwordResetRateLimiter = rateLimit({
  ...standardRateLimitOptions,
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: {
    status: 'fail',
    message: 'Too many password reset requests. Please try again later.',
  },
});

const tokenActionRateLimiter = rateLimit({
  ...standardRateLimitOptions,
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: {
    status: 'fail',
    message: 'Too many token verification requests. Please try again later.',
  },
});

module.exports = {
  signinRateLimiter,
  signupRateLimiter,
  passwordResetRateLimiter,
  tokenActionRateLimiter,
};