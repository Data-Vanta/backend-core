const express = require("express");
const router = express.Router();
const permissionController = require("./permission.controller");
const { validateAuth, restrictTo } = require('../../middlewares/auth.middleware');
const validate = require('../../middlewares/validate');
const { createPermissionSchema, updatePermissionSchema } = require("./permission.validation");

// All routes require Admin authentication
router.use(validateAuth, restrictTo("Admin"));

/**
 * @swagger
 * /permission:
 *   post:
 *     summary: Create a new permission (Admin only)
 *     tags: [Permission]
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
 *               name: { type: string, minLength: 2, maxLength: 100 }
 *     responses:
 *       201:
 *         description: Permission created successfully
 */
router.post("/", validate(createPermissionSchema), permissionController.createPermission);

/**
 * @swagger
 * /permission/{perm_id}:
 *   get:
 *     summary: Get permission by ID (Admin only)
 *     tags: [Permission]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: perm_id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Permission found
 *   put:
 *     summary: Update permission (Admin only)
 *     tags: [Permission]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: perm_id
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
 *               name: { type: string, minLength: 2, maxLength: 100 }
 *     responses:
 *       200:
 *         description: Permission updated successfully
 *   delete:
 *     summary: Delete permission (Admin only)
 *     tags: [Permission]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: perm_id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Permission deleted successfully
 */
router.get("/:perm_id", permissionController.getPermissionById);
router.put("/:perm_id", validate(updatePermissionSchema), permissionController.updatePermission);
router.delete("/:perm_id", permissionController.deletePermission);

module.exports = router;