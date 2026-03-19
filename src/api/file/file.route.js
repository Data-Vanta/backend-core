// src/api/file/file.route.js
const express = require("express");
const router = express.Router();
const fileController = require("./file.controller");
const createUploadMiddleware = require('../../middlewares/upload');
const { validateAuth } = require('../../middlewares/auth.middleware');
const response = require('../../utils/ApiResponse');
const multer = require('multer');

// Support CSV and Excel formats
const fileUpload = createUploadMiddleware({
  allowedMimeTypes: [
    'text/csv',
    'application/vnd.ms-excel', // .xls
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' // .xlsx
  ],
  maxSize: 1024 * 1024 * 10 // 10 MB limit for Excel files
});

const uploadMiddleware = fileUpload.single('file');

/**
 * @swagger
 * /file/upload:
 *   post:
 *     summary: Upload a file
 *     description: Upload CSV or Excel file for processing
 *     tags: [File]
 *     security:
 *       - bearerAuth: []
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
 *                 description: CSV or Excel file (max 10MB)
 *     responses:
 *       200:
 *         description: File uploaded successfully
 *       400:
 *         description: Invalid file type or size exceeds limit
 */
router.post(
  "/upload", validateAuth,
  (req, res, next) => {
    uploadMiddleware(req, res, (err) => {
      if (err instanceof multer.MulterError) { // Catches errors from multer (e.g., file too large)
        return response.fail(res, err.message, [], 400);
      } else if (err) { // Catches our custom errors (e.g., wrong file type)
        return response.fail(res, err.message, [], 400);
      }
      // If no errors, proceed to the controller
      next();
    });
  }, fileController.uploadFile
);

/**
 * @swagger
 * /file:
 *   get:
 *     summary: Get all files
 *     description: Retrieve all files uploaded by the authenticated user
 *     tags: [File]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of files retrieved successfully
 *       401:
 *         description: Unauthorized - token required
 */
router.get("/", validateAuth, fileController.getFiles);

// GET /api/v1/files/:id -> Get a single file by its ID
router.get("/:id", validateAuth, fileController.getFile);

// DELETE /api/v1/files/:id -> Delete a file by its ID
router.delete("/:id", validateAuth, fileController.deleteFile);


module.exports = router;