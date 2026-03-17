const express = require("express");
const router = express.Router();
const teamController = require("./team.controller");
const { validateAuth } = require('../../middlewares/auth.middleware');
const { checkTeamPermission } = require('../../middlewares/teamPermission.middleware');
const validate = require('../../middlewares/validate');
const { createTeamSchema, updateTeamSchema, addMemberSchema, updateMemberRoleSchema } = require("./team.validation");

// All routes require authentication
router.use(validateAuth);

/**
 * @swagger
 * /team:
 *   post:
 *     summary: Create a new team
 *     tags: [Team]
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
 *               description: { type: string, maxLength: 500 }
 *               roleName: { type: string, minLength: 2, maxLength: 100 }
 *     responses:
 *       201:
 *         description: Team created successfully
 *   get:
 *     summary: Get all teams
 *     tags: [Team]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of teams retrieved
 */
router.post("/", validate(createTeamSchema), teamController.createTeam);
router.get("/", teamController.getAllTeams);

/**
 * @swagger
 * /team/{team_id}:
 *   get:
 *     summary: Get team by ID
 *     tags: [Team]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: team_id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Team found
 *   put:
 *     summary: Update team
 *     tags: [Team]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: team_id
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
 *               name: { type: string }
 *               description: { type: string }
 *     responses:
 *       200:
 *         description: Team updated successfully
 *   delete:
 *     summary: Delete team
 *     tags: [Team]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: team_id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Team deleted successfully
 */
router.get("/:team_id", checkTeamPermission('team_view'), teamController.getTeamById);
router.put("/:team_id", checkTeamPermission('team_update'), validate(updateTeamSchema), teamController.updateTeam);
router.delete("/:team_id", checkTeamPermission('team_delete'), teamController.deleteTeam);

/**
 * @swagger
 * /team/{team_id}/members:
 *   post:
 *     summary: Add member to team
 *     tags: [Team]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: team_id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, roleName]
 *             properties:
 *               email: { type: string, format: email }
 *               roleName: { type: string, minLength: 1, maxLength: 100 }
 *     responses:
 *       201:
 *         description: Member added successfully
 *   get:
 *     summary: Get team members
 *     tags: [Team]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: team_id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Team members retrieved
 */
router.post("/:team_id/members", checkTeamPermission('member_add'), validate(addMemberSchema), teamController.addMember);
router.get("/:team_id/members", checkTeamPermission('team_view'), teamController.getTeamMembers);

/**
 * @swagger
 * /team/{team_id}/members/{user_id}/role:
 *   put:
 *     summary: Update member role
 *     tags: [Team]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: team_id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *       - name: user_id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [role_id]
 *             properties:
 *               role_id: { type: integer, minimum: 1 }
 *     responses:
 *       200:
 *         description: Member role updated
 */
router.put("/:team_id/members/:user_id/role", checkTeamPermission('member_role_update'), validate(updateMemberRoleSchema), teamController.updateMemberRole);

/**
 * @swagger
 * /team/{team_id}/members/{user_id}:
 *   delete:
 *     summary: Remove member from team
 *     tags: [Team]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: team_id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *       - name: user_id
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Member removed successfully
 */
router.delete("/:team_id/members/:user_id", checkTeamPermission('member_remove'), teamController.removeMember);

module.exports = router;