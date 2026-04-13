const express = require("express");
const router = express.Router();
const authController = require("./auth.controller");
const validate = require('../../middlewares/validate');
const { signupSchema, signinSchema, forgetPasswordSchema, changePasswordSchema } = require("./auth.validation");
const { validateAuth } = require('../../middlewares/auth.middleware');
const {
	signinRateLimiter,
	signupRateLimiter,
	passwordResetRateLimiter,
	tokenActionRateLimiter,
} = require('../../middlewares/auth-rate-limit.middleware');

/**
 * @swagger
 * /auth/signup:
 *   post:
 *     summary: Register a new user
 *     description: Create a new user account with name, email, and password
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name: { type: string, minLength: 3, maxLength: 50 }
 *               email: { type: string, format: email }
 *               password: { type: string, minLength: 6 }
 *             required: [name, email, password]
 *     responses:
 *       201:
 *         description: User created successfully
 *       400:
 *         description: Invalid input
 */
router.post("/signup", signupRateLimiter, validate(signupSchema), authController.signup);

/**
 * @swagger
 * /auth/signin:
 *   post:
 *     summary: User login
 *     description: Authenticate user and return JWT token
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               email: { type: string, format: email }
 *               password: { type: string }
 *             required: [email, password]
 *     responses:
 *       200:
 *         description: Login successful, token returned
 *       401:
 *         description: Invalid credentials
 */
router.post("/signin", signinRateLimiter, validate(signinSchema), authController.signin);

/**
 * @swagger
 * /auth/verify-email/{token}:
 *   get:
 *     summary: Verify email address
 *     description: Confirm email by verifying the token sent to email
 *     tags: [Auth]
 *     parameters:
 *       - name: token
 *         in: path
 *         required: true
 *         schema: { type: string }
 *         description: Email verification token
 *     responses:
 *       200:
 *         description: Email verified successfully
 *       400:
 *         description: Invalid or expired token
 */
router.get("/verify-email/:token", tokenActionRateLimiter, authController.verifyEmail);

/**
 * @swagger
 * /auth/forget-password:
 *   post:
 *     summary: Request password reset
 *     description: Send password reset link to user email
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               email: { type: string, format: email }
 *             required: [email]
 *     responses:
 *       200:
 *         description: Reset link sent to email
 *       404:
 *         description: User not found
 */
router.post("/forget-password", passwordResetRateLimiter, validate(forgetPasswordSchema), authController.forgetPassword);

/**
 * @swagger
 * /auth/reset-password/{token}:
 *   get:
 *     summary: Show password reset form
 *     description: Validate reset token and display form
 *     tags: [Auth]
 *     parameters:
 *       - name: token
 *         in: path
 *         required: true
 *         schema: { type: string }
 *         description: Password reset token
 *     responses:
 *       200:
 *         description: Reset form page
 *       400:
 *         description: Invalid or expired token
 */
router.get("/reset-password/:token", tokenActionRateLimiter, authController.showResetPasswordForm);

/**
 * @swagger
 * /auth/change-password/{token}:
 *   post:
 *     summary: Reset password
 *     description: Change password using reset token
 *     tags: [Auth]
 *     parameters:
 *       - name: token
 *         in: path
 *         required: true
 *         schema: { type: string }
 *         description: Password reset token
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               password: { type: string, minLength: 6 }
 *             required: [password]
 *     responses:
 *       200:
 *         description: Password changed successfully
 *       400:
 *         description: Invalid token or invalid password input
 */
router.post("/change-password/:token", passwordResetRateLimiter, validate(changePasswordSchema), authController.changePassword);

/**
 * @swagger
 * /auth/me:
 *   get:
 *     summary: Get current user info
 *     description: Retrieve authenticated user's profile information
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Authenticated user retrieved
 *       401:
 *         description: Unauthorized - token required
 */
router.get("/me", validateAuth, authController.getMe);

module.exports = router;