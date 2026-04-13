const { z } = require('zod');

const createNotificationSchema = z.object({
  user_id: z.string().uuid(),
  type: z.string().max(50),
  data: z.record(z.unknown()).default({}),
  delivery_meta: z.record(z.unknown()).default({}),
});

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
}).passthrough();

const broadcastToAllSchema = z.object({
  type: z.string().max(50),
  data: z.record(z.unknown()).default({}),
  delivery_meta: z.record(z.unknown()).default({}),
});

const broadcastToUsersSchema = z.object({
  userIds: z.array(z.string().uuid()).min(1),
  type: z.string().max(50),
  data: z.record(z.unknown()).default({}),
  delivery_meta: z.record(z.unknown()).default({}),
});

const updateDeliveryStatusSchema = z.object({
  channel: z.enum(['email', 'push', 'sms', 'in_app']),
  status: z.enum(['pending', 'sent', 'failed', 'skipped', 'bounced']),
});

const markMultipleAsReadSchema = z.object({
  notificationIds: z.array(z.string().uuid()).min(1),
});

const notificationIdParamSchema = z.object({
  id: z.string().uuid(),
});

const cleanupNotificationsQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(3650).default(30),
});

const emptyBodySchema = z.object({});

module.exports = {
  createNotificationSchema,
  paginationSchema,
  broadcastToAllSchema,
  broadcastToUsersSchema,
  updateDeliveryStatusSchema,
  markMultipleAsReadSchema,
  notificationIdParamSchema,
  cleanupNotificationsQuerySchema,
  emptyBodySchema,
};
