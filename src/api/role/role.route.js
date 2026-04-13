const express = require("express");
const router = express.Router();
const roleController = require("./role.controller");
const { validateAuth, restrictTo } = require('../../middlewares/auth.middleware');
const validate = require('../../middlewares/validate');
const { createRoleSchema, updateRoleSchema, addPermissionSchema, addPermissionsSchema } = require("./role.validation");

// All routes require Admin authentication
router.use(validateAuth, restrictTo("Admin"));

/**
 * @swagger
 * /role:
 *   post:
 *     summary: Create a new role (Admin only)
 *     tags: [Role]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name: { type: string, minLength: 2, maxLength: 50 }
 *     responses:
 *       201:
 *         description: Role created successfully
 *   get:
 *     summary: Get all roles (Admin only)
 *     tags: [Role]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of roles retrieved
 */
router.post("/", validate(createRoleSchema), roleController.createRole);
router.get("/", roleController.getAllRoles);

/**
 * @swagger
 * /role/{role_id}:
 *   get:
 *     summary: Get role by ID (Admin only)
 *     tags: [Role]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: role_id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Role found
 *   put:
 *     summary: Update role (Admin only)
 *     tags: [Role]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: role_id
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
 *               name: { type: string, minLength: 2, maxLength: 50 }
 *     responses:
 *       200:
 *         description: Role updated successfully
 *   delete:
 *     summary: Delete role (Admin only)
 *     tags: [Role]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: role_id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Role deleted successfully
 */
router.get("/:role_id", roleController.getRoleById);
router.put("/:role_id", validate(updateRoleSchema), roleController.updateRole);
router.delete("/:role_id", roleController.deleteRole);

/**
 * @swagger
 * /role/{role_id}/permissions:
 *   post:
 *     summary: Add permission to role (Admin only)
 *     tags: [Role]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: role_id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [perm_id]
 *             properties:
 *               perm_id: { type: integer }
 *     responses:
 *       201:
 *         description: Permission added to role
 */
router.post("/:role_id/permissions", validate(addPermissionSchema), roleController.addPermissionToRole);

/**
 * @swagger
 * /role/{role_id}/permissions/bulk:
 *   post:
 *     summary: Add multiple permissions to role (Admin only)
 *     tags: [Role]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: role_id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [perm_ids]
 *             properties:
 *               perm_ids: { type: array, items: { type: integer }, minItems: 1 }
 *     responses:
 *       201:
 *         description: Permissions added to role
 */
router.post("/:role_id/permissions/bulk", validate(addPermissionsSchema), roleController.addPermissionsToRole);

/**
 * @swagger
 * /role/{role_id}/permissions/{perm_id}:
 *   delete:
 *     summary: Remove permission from role (Admin only)
 *     tags: [Role]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: role_id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *       - name: perm_id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Permission removed from role
 */
router.delete("/:role_id/permissions/:perm_id", roleController.removePermissionFromRole);

module.exports = router;