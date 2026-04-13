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

/**
 * @swagger
 * /user/{followeeId}/follow:
 *   post:
 *     summary: Follow a user
 *     description: Follow another user
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: followeeId
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: User followed successfully
 *       404:
 *         description: User not found
 *       401:
 *         description: Unauthorized
 */
router.post("/:followeeId/follow", validateAuth, userController.followUser);

/**
 * @swagger
 * /user/{followeeId}/follow:
 *   delete:
 *     summary: Unfollow a user
 *     description: Unfollow another user
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: followeeId
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: User unfollowed successfully
 *       404:
 *         description: User not found
 *       401:
 *         description: Unauthorized
 */
router.delete("/:followeeId/follow", validateAuth, userController.unfollowUser);

/**
 * @swagger
 * /user/{userId}/followers:
 *   get:
 *     summary: Get user's followers
 *     description: Retrieve list of followers for a specific user
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: userId
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Followers list retrieved successfully
 *       404:
 *         description: User not found
 *       401:
 *         description: Unauthorized
 */
router.get("/:userId/followers", validateAuth, userController.getFollowers);

/**
 * @swagger
 * /user/{userId}/following:
 *   get:
 *     summary: Get user's following list
 *     description: Retrieve list of users that this user is following
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: userId
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Following list retrieved successfully
 *       404:
 *         description: User not found
 *       401:
 *         description: Unauthorized
 */
router.get("/:userId/following", validateAuth, userController.getFollowing);

/**
 * @swagger
 * /user/{followerId}/is-following/{followeeId}:
 *   get:
 *     summary: Check if user is following another user
 *     description: Check if a specific user is following another user
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: followerId
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *       - name: followeeId
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Following status retrieved successfully
 *       404:
 *         description: User not found
 *       401:
 *         description: Unauthorized
 */
router.get("/:followerId/is-following/:followeeId", validateAuth, userController.isFollowing);

module.exports = router;