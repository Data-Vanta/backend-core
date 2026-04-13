const express = require('express');
const router = express.Router();
const notificationController = require('./notification.controller');
const { validateAuth, restrictTo } = require('../../middlewares/auth.middleware');
const validate = require('../../middlewares/validate');
const {
  createNotificationSchema,
  paginationSchema,
  broadcastToAllSchema,
  broadcastToUsersSchema,
  updateDeliveryStatusSchema,
  markMultipleAsReadSchema,
  notificationIdParamSchema,
  cleanupNotificationsQuerySchema,
  emptyBodySchema
} = require('./notification.validation');

/**
 * All notification routes require authentication
 * Base path: /api/v1/notifications
 */

/**
 * @swagger
 * /notifications:
 *   post:
 *     summary: Create a new notification
 *     description: Create a new system notification (Admin only - typically for system-wide announcements)
 *     tags: [Notification]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [user_id, type]
 *             properties:
 *               user_id:
 *                 type: string
 *                 format: uuid
 *                 example: "550e8400-e29b-41d4-a716-446655440000"
 *               type:
 *                 type: string
 *                 maxLength: 50
 *                 example: "new_follower"
 *               data:
 *                 type: object
 *                 example: { "follower_name": "Dave" }
 *               delivery_meta:
 *                 type: object
 *                 example: { "email": "sent", "push": "pending" }
 *     responses:
 *       201:
 *         description: Notification created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *       400:
 *         description: Invalid request body
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Forbidden - Admin access required
 */

// Create a new notification (Admin only - typically for system notifications)
router.post(
  '/',
  validateAuth,
  restrictTo('Admin'),
  validate(createNotificationSchema),
  notificationController.createNotification
);

/**
 * @swagger
 * /notifications:
 *   get:
 *     summary: Get all notifications
 *     description: Retrieve all notifications for the authenticated user with optional pagination
 *     tags: [Notification]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: page
 *         in: query
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number for pagination
 *       - name: limit
 *         in: query
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Number of records per page
 *     responses:
 *       200:
 *         description: List of notifications retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *       401:
 *         description: Unauthorized - JWT token missing or invalid
 */

// Get all notifications for logged-in user
router.get(
  '/',
  validateAuth,
  notificationController.getUserNotifications
);

// Broadcast notification to all verified users (Admin only)
router.post(
  '/broadcast/all',
  validateAuth,
  restrictTo('Admin'),
  validate(broadcastToAllSchema),
  notificationController.broadcastToAllUsers
);

// Broadcast notification to specific users (Admin only)
router.post(
  '/broadcast/users',
  validateAuth,
  restrictTo('Admin'),
  validate(broadcastToUsersSchema),
  notificationController.broadcastToUsers
);

/**
 * @swagger
 * /notifications/unread/count:
 *   get:
 *     summary: Get unread notification count
 *     description: Get the count of unread notifications for the authenticated user
 *     tags: [Notification]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Unread count retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     unreadCount:
 *                       type: integer
 *                       example: 5
 *       401:
 *         description: Unauthorized - JWT token missing or invalid
 */

// Get unread count for logged-in user
router.get(
  '/unread/count',
  validateAuth,
  notificationController.getUnreadCount
);

/**
 * @swagger
 * /notifications/unread:
 *   get:
 *     summary: Get unread notifications
 *     description: Retrieve all unread notifications for the authenticated user
 *     tags: [Notification]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: page
 *         in: query
 *         schema:
 *           type: integer
 *           default: 1
 *       - name: limit
 *         in: query
 *         schema:
 *           type: integer
 *           default: 10
 *     responses:
 *       200:
 *         description: Unread notifications retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *       401:
 *         description: Unauthorized - JWT token missing or invalid
 */

// Get unread notifications for logged-in user
router.get(
  '/unread',
  validateAuth,
  validate({ query: paginationSchema }),
  notificationController.getUnreadNotifications
);

/**
 * @swagger
 * /notifications/type/{type}:
 *   get:
 *     summary: Get notifications by type
 *     description: Retrieve notifications of a specific type for the authenticated user
 *     tags: [Notification]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: type
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *           enum: [system, alert, update, message]
 *         description: Notification type to filter
 *       - name: page
 *         in: query
 *         schema:
 *           type: integer
 *           default: 1
 *       - name: limit
 *         in: query
 *         schema:
 *           type: integer
 *           default: 10
 *     responses:
 *       200:
 *         description: Notifications of specified type retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *       401:
 *         description: Unauthorized - JWT token missing or invalid
 */

// Get notifications by type
router.get(
  '/type/:type',
  validateAuth,
  validate({ query: paginationSchema }),
  notificationController.getNotificationsByType
);

/**
 * @swagger
 * /notifications/read/all:
 *   put:
 *     summary: Mark all notifications as read
 *     description: Mark all notifications for the authenticated user as read
 *     tags: [Notification]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       200:
 *         description: All notifications marked as read successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *       401:
 *         description: Unauthorized - JWT token missing or invalid
 */

// Mark all notifications as read for logged-in user
router.put(
  '/read/all',
  validateAuth,
  validate(emptyBodySchema),
  notificationController.markAllAsRead
);

/**
 * @swagger
 * /notifications/read/multiple:
 *   put:
 *     summary: Mark multiple notifications as read
 *     description: Mark specific notifications as read for the authenticated user
 *     tags: [Notification]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [notificationIds]
 *             properties:
 *               notificationIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["id1", "id2", "id3"]
 *     responses:
 *       200:
 *         description: Notifications marked as read successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *       400:
 *         description: Invalid request body
 *       401:
 *         description: Unauthorized - JWT token missing or invalid
 */

// Mark multiple notifications as read
router.put(
  '/read/multiple',
  validateAuth,
  validate(markMultipleAsReadSchema),
  notificationController.markMultipleAsRead
);

/**
 * @swagger
 * /notifications/cleanup:
 *   post:
 *     summary: Cleanup old notifications
 *     description: Delete old notifications (Admin only - based on age threshold)
 *     tags: [Notification]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: days
 *         in: query
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 3650
 *           default: 30
 *         description: "Delete notifications older than specified number of days (default: 30)"
 *     responses:
 *       200:
 *         description: Old notifications cleaned up successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     deletedCount:
 *                       type: integer
 *       400:
 *         description: Invalid query parameters
 *       403:
 *         description: Forbidden - Admin access required
 */

// Cleanup old notifications (Admin only)
router.post(
  '/cleanup',
  validateAuth,
  restrictTo('Admin'),
  validate(cleanupNotificationsQuerySchema, 'query'),
  notificationController.cleanupOldNotifications
);

/**
 * @swagger
 * /notifications/{id}:
 *   get:
 *     summary: Get a notification by ID
 *     description: Retrieve a specific notification by its ID
 *     tags: [Notification]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *         description: Notification ID
 *     responses:
 *       200:
 *         description: Notification retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *       401:
 *         description: Unauthorized - JWT token missing or invalid
 *       404:
 *         description: Notification not found
 */

// Get single notification by ID
router.get(
  '/:id',
  validateAuth,
  notificationController.getNotificationById
);

/**
 * @swagger
 * /notifications/{id}/read:
 *   put:
 *     summary: Mark a notification as read
 *     description: Mark a specific notification as read
 *     tags: [Notification]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *         description: Notification ID to mark as read
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       200:
 *         description: Notification marked as read successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *       400:
 *         description: Invalid notification ID format
 *       401:
 *         description: Unauthorized - JWT token missing or invalid
 *       404:
 *         description: Notification not found
 */

// Mark single notification as read
router.put(
  '/:id/read',
  validateAuth,
  validate({ params: notificationIdParamSchema, body: emptyBodySchema }),
  notificationController.markAsRead
);

/**
 * @swagger
 * /notifications/{id}/delivery:
 *   patch:
 *     summary: Update notification delivery status
 *     description: Update the delivery status of a notification (Admin only)
 *     tags: [Notification]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *         description: Notification ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [channel, status]
 *             properties:
 *               channel:
 *                 type: string
 *                 enum: [email, push, sms, in_app]
 *                 example: "email"
 *               status:
 *                 type: string
 *                 enum: [pending, sent, failed, skipped, bounced]
 *                 example: "sent"
 *     responses:
 *       200:
 *         description: Delivery status updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *       400:
 *         description: Invalid request body or notification ID
 *       403:
 *         description: Forbidden - Admin access required
 *       404:
 *         description: Notification not found
 */

// Update notification delivery status
router.patch(
  '/:id/delivery',
  validateAuth,
  restrictTo('Admin'),
  validate({ params: notificationIdParamSchema, body: updateDeliveryStatusSchema }),
  notificationController.updateDeliveryStatus
);

/**
 * @swagger
 * /notifications/{id}:
 *   delete:
 *     summary: Delete a notification
 *     description: Delete a specific notification for the authenticated user
 *     tags: [Notification]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema:
 *           type: string
 *         description: Notification ID to delete
 *     responses:
 *       200:
 *         description: Notification deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *       401:
 *         description: Unauthorized - JWT token missing or invalid
 *       404:
 *         description: Notification not found
 */

// Delete a notification
router.delete(
  '/:id',
  validateAuth,
  notificationController.deleteNotification
);

module.exports = router;
