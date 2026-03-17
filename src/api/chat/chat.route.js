// src/api/chat/chat.route.js
const express = require("express");
const router = express.Router();
const chatController = require("./chat.controller");
const validate = require('../../middlewares/validate');
const { validateAuth } = require('../../middlewares/auth.middleware');
const {
	sessionIdParamSchema,
	fileIdParamSchema,
	lakehousePreviewParamSchema,
	paginationQuerySchema,
	lakehouseQuerySchema,
	createSessionSchema,
	chatMessageSchema,
} = require('./chat.validation');

/**
 * @swagger
 * /chat/sessions:
 *   post:
 *     summary: Create a chat session
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title: { type: string, maxLength: 120 }
 *               fileId: { type: string, format: uuid }
 *     responses:
 *       201:
 *         description: Chat session created successfully
 *   get:
 *     summary: Get all chat sessions
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: limit
 *         in: query
 *         schema: { type: integer, minimum: 1, maximum: 500 }
 *       - name: offset
 *         in: query
 *         schema: { type: integer, minimum: 0 }
 *       - name: page
 *         in: query
 *         schema: { type: integer, minimum: 1 }
 *     responses:
 *       200:
 *         description: List of chat sessions retrieved
 */
router.post("/sessions", validateAuth, validate(createSessionSchema), chatController.createSession);
router.get("/sessions", validateAuth, validate(paginationQuerySchema, 'query'), chatController.getSessions);

/**
 * @swagger
 * /chat/sessions/{sessionId}:
 *   get:
 *     summary: Get a specific chat session
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: sessionId
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Chat session retrieved
 *   delete:
 *     summary: Delete a chat session
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: sessionId
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Chat session deleted
 */
router.get("/sessions/:sessionId", validateAuth, validate(sessionIdParamSchema, 'params'), chatController.getSession);
router.delete("/sessions/:sessionId", validateAuth, validate(sessionIdParamSchema, 'params'), chatController.deleteSession);

/**
 * @swagger
 * /chat:
 *   post:
 *     summary: Send a chat message
 *     description: Send a message and get AI analysis response
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [message]
 *             properties:
 *               message: { type: string, minLength: 1, maxLength: 5000 }
 *               fileId: { type: string, format: uuid }
 *               sessionId: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Analysis response returned
 */
router.post("/", validateAuth, validate(chatMessageSchema), chatController.chat);

/**
 * @swagger
 * /chat/preview/{fileId}:
 *   get:
 *     summary: Get file data preview
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: fileId
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *       - name: limit
 *         in: query
 *         schema: { type: integer, minimum: 1, maximum: 500 }
 *       - name: offset
 *         in: query
 *         schema: { type: integer, minimum: 0 }
 *       - name: page
 *         in: query
 *         schema: { type: integer, minimum: 1 }
 *     responses:
 *       200:
 *         description: File preview data retrieved
 */
router.get("/preview/:fileId", validateAuth, validate(fileIdParamSchema, 'params'), validate(paginationQuerySchema, 'query'), chatController.getPreview);

/**
 * @swagger
 * /chat/preview/lakehouse/{jobId}:
 *   get:
 *     summary: Get lakehouse data preview
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: jobId
 *         in: path
 *         required: true
 *         schema: { type: string }
 *       - name: projectId
 *         in: query
 *         required: true
 *         schema: { type: string }
 *       - name: tableName
 *         in: query
 *         required: true
 *         schema: { type: string }
 *       - name: limit
 *         in: query
 *         schema: { type: integer, minimum: 1, maximum: 200 }
 *     responses:
 *       200:
 *         description: Lakehouse preview data retrieved
 */
router.get("/preview/lakehouse/:jobId", validateAuth, validate(lakehousePreviewParamSchema, 'params'), validate(lakehouseQuerySchema, 'query'), chatController.getLakehousePreview);

module.exports = router;
