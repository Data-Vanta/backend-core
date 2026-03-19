const express = require("express");
const router = express.Router();
const userController = require("./user.controller");
const validate = require('../../middlewares/validate');
const { validateAuth, restrictTo } = require('../../middlewares/auth.middleware');
const { userIdParamSchema, updateUserSchema, usersPaginationQuerySchema } = require('./user.validation');

/**
 * @swagger
 * /user:
 *   get:
 *     summary: Get all users
 *     description: Retrieve all users (Admin only). Supports pagination.
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: limit
 *         in: query
 *         schema: { type: integer, minimum: 1, maximum: 100 }
 *       - name: offset
 *         in: query
 *         schema: { type: integer, minimum: 0 }
 *     responses:
 *       200:
 *         description: List of users retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Admin access required
 */
router.get("/", validateAuth, restrictTo("Admin"), validate(usersPaginationQuerySchema, 'query'), userController.getAllUsers);

/**
 * @swagger
 * /user/{id}:
 *   get:
 *     summary: Get user by ID
 *     description: Retrieve a specific user's information (Admin or user themselves)
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: User found
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/User' }
 *       404:
 *         description: User not found
 *       401:
 *         description: Unauthorized
 */
router.get("/:id", validateAuth, restrictTo("Admin", "User"), validate(userIdParamSchema, 'params'), userController.getUserById);

/**
 * @swagger
 * /user/{id}:
 *   put:
 *     summary: Update user
 *     description: Update user information (only user themselves)
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name: { type: string, minLength: 3, maxLength: 50 }
 *     responses:
 *       200:
 *         description: User updated successfully
 *       404:
 *         description: User not found
 *       401:
 *         description: Unauthorized
 */
router.put("/:id", validateAuth, restrictTo("User"), validate(userIdParamSchema, 'params'), validate(updateUserSchema), userController.updateUser);

/**
 * @swagger
 * /user/{id}:
 *   delete:
 *     summary: Delete user
 *     description: Delete a user account (Admin or user themselves)
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: User deleted successfully
 *       404:
 *         description: User not found
 *       401:
 *         description: Unauthorized
 */
router.delete("/:id", validateAuth, restrictTo("Admin", "User"), validate(userIdParamSchema, 'params'), userController.deleteUser);

module.exports = router;