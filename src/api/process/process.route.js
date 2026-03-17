const express = require("express");
const router = express.Router();
const processController = require("./process.controller");
const validate = require('../../middlewares/validate');
const { validateAuth } = require('../../middlewares/auth.middleware');
const { fileIdParamSchema, handleMissingValuesSchema } = require('./process.validation');

/**
 * @swagger
 * /process/{fileId}/analyze:
 *   post:
 *     summary: Analyze a file
 *     description: Perform analysis on uploaded file
 *     tags: [Process]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: fileId
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: File analyzed successfully
 *       404:
 *         description: File not found
 */
router.post(
  "/:fileId/analyze",
  validateAuth,
  validate(fileIdParamSchema, 'params'),
  processController.analyzeFile
);

/**
 * @swagger
 * /process/{fileId}/normalize-columns:
 *   post:
 *     summary: Normalize column names
 *     description: Standardize column names in uploaded file
 *     tags: [Process]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: fileId
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Columns normalized successfully
 *       404:
 *         description: File not found
 */
router.post(
  "/:fileId/normalize-columns",
  validateAuth,
  validate(fileIdParamSchema, 'params'),
  processController.normalizeColumnNames
);

/**
 * @swagger
 * /process/{fileId}/handle-missing:
 *   post:
 *     summary: Handle missing values
 *     description: Apply missing value handling strategy to file
 *     tags: [Process]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: fileId
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [column, strategy]
 *             properties:
 *               column: { type: string, description: Column name to apply strategy to }
 *               strategy: { type: string, enum: [drop, mean, median, mode, fill] }
 *               fillValue: { description: Required when strategy is fill; value to fill with }
 *     responses:
 *       200:
 *         description: Missing values handled successfully
 *       404:
 *         description: File not found
 */
router.post(
  "/:fileId/handle-missing",
  validateAuth,
  validate(fileIdParamSchema, 'params'),
  validate(handleMissingValuesSchema),
  processController.handleMissingValues
);

/**
 * @swagger
 * /process/{fileId}/rollback:
 *   post:
 *     summary: Rollback file changes
 *     description: Revert the file to its last saved backup
 *     tags: [Process]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: fileId
 *         in: path
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: File rolled back successfully
 *       404:
 *         description: File not found
 */
router.post(
  "/:fileId/rollback",
  validateAuth,
  validate(fileIdParamSchema, 'params'),
  processController.rollbackFile
);

module.exports = router;
