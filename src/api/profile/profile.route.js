const express = require("express");
const router = express.Router();
const profileController = require("./profile.controller");
const { roleCheck } = require('../../middlewares/role.middleware');
const { validateAuth } = require('../../middlewares/auth.middleware');
const validate = require('../../middlewares/validate');
const { createProfileSchema, updateProfileSchema, changePasswordSchema, changeProfilePictureSchema } = require("./profile.validation");
const { uploadProfilePicture, handleUploadError } = require('../../middlewares/upload.middleware');

// All routes require authentication
router.use(validateAuth);

/**
 * @swagger
 * /profile:
 *   post:
 *     summary: Create user profile
 *     description: Create a new profile for authenticated user
 *     tags: [Profile]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               jobTitle: { type: string, maxLength: 100 }
 *               company: { type: string, maxLength: 100 }
 *               profilePicture: { type: string, format: uri }
 *               phone: { type: string }
 *     responses:
 *       201:
 *         description: Profile created successfully
 *       400:
 *         description: Invalid input
 */
router.post("/", validate(createProfileSchema), profileController.createProfile);

/**
 * @swagger
 * /profile/me:
 *   get:
 *     summary: Get own profile
 *     description: Retrieve authenticated user's profile information
 *     tags: [Profile]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Profile retrieved successfully
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Profile' }
 *       404:
 *         description: Profile not found
 */
router.get("/me", profileController.getMyProfile);

/**
 * @swagger
 * /profile/{id}:
 *   get:
 *     summary: Get profile by ID
 *     description: Retrieve a user's profile (Admin or profile owner)
 *     tags: [Profile]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Profile found
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Profile' }
 *       404:
 *         description: Profile not found
 */
router.get("/:id", roleCheck, profileController.getProfileById);

/**
 * @swagger
 * /profile/{id}:
 *   post:
 *     summary: Update profile
 *     description: Update user profile information (Admin or profile owner)
 *     tags: [Profile]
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
 *             properties:
 *               jobTitle: { type: string, maxLength: 100 }
 *               company: { type: string, maxLength: 100 }
 *               profilePicture: { type: string, format: uri }
 *               phone: { type: string }
 *     responses:
 *       200:
 *         description: Profile updated successfully
 *       404:
 *         description: Profile not found
 */
router.post("/:id", roleCheck, validate(updateProfileSchema), profileController.updateProfileById);

/**
 * @swagger
 * /profile/{id}:
 *   delete:
 *     summary: Delete profile
 *     description: Delete a user's profile (Admin or profile owner)
 *     tags: [Profile]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Profile deleted successfully
 *       404:
 *         description: Profile not found
 */
router.delete("/:id", roleCheck, profileController.deleteProfileById);

/**
 * @swagger
 * /profile/{id}/password:
 *   put:
 *     summary: Change password
 *     description: Change user's password (Admin or profile owner)
 *     tags: [Profile]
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
 *             properties:
 *               currentPassword: { type: string }
 *               newPassword: { type: string, minLength: 6 }
 *               confirmPassword: { type: string, minLength: 6 }
 *             required: [currentPassword, newPassword, confirmPassword]
 *     responses:
 *       200:
 *         description: Password changed successfully
 *       400:
 *         description: Current password is incorrect
 */
router.put("/:id/password", roleCheck, validate(changePasswordSchema), profileController.changePassword);

/**
 * @swagger
 * /profile/{id}/profile-picture:
 *   post:
 *     summary: Upload profile picture
 *     description: Upload or replace user's profile picture (Admin or profile owner)
 *     tags: [Profile]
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
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: Profile picture uploaded successfully
 *       400:
 *         description: Invalid file type or size
 */
router.post("/:id/profile-picture", roleCheck, uploadProfilePicture, handleUploadError, profileController.uploadProfilePicture);

module.exports = router;