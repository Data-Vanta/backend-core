const express = require('express');
const router = express.Router();
const { DashboardController, DashboardItemController } = require('./dashboard.controller');
const auth = require('../../middlewares/auth.middleware');
const validate = require('../../middlewares/validate');
const asyncHandler = require('../../middlewares/async.handler');
const {
    createDashboardSchema,
    updateDashboardSchema,
    dashboardIdParamSchema,
    addDashboardItemSchema,
    updateDashboardItemSchema,
    dashboardItemIdParamSchema
} = require('./dashboard.validation');

const dashboardController = new DashboardController();
const dashboardItemController = new DashboardItemController();

// ============================================
// DASHBOARD ROUTES
// ============================================

/**
 * @swagger
 * /dashboard:
 *   post:
 *     summary: Create a new dashboard
 *     description: Create a new dashboard for the authenticated user
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name: { type: string, maxLength: 255, minLength: 1 }
 *               description: { type: string }
 *               image: { type: string, maxLength: 255 }
 *             required: [name]
 *     responses:
 *       201:
 *         description: Dashboard created successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 */
router.post('/', 
    auth, 
    validate(createDashboardSchema),
    asyncHandler(dashboardController.createDashboard.bind(dashboardController))
);

/**
 * @swagger
 * /dashboard:
 *   get:
 *     summary: Get all user dashboards
 *     description: Retrieve all dashboards for the authenticated user
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboards retrieved successfully
 *       401:
 *         description: Unauthorized
 */
router.get('/', 
    auth, 
    asyncHandler(dashboardController.getUserDashboards.bind(dashboardController))
);

/**
 * @swagger
 * /dashboard/{id}:
 *   get:
 *     summary: Get dashboard by ID
 *     description: Retrieve a specific dashboard by its ID
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: integer }
 *         description: Dashboard ID
 *     responses:
 *       200:
 *         description: Dashboard retrieved successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Dashboard not found
 */
router.get('/:id', 
    auth, 
    validate({ params: dashboardIdParamSchema }),
    asyncHandler(dashboardController.getDashboard.bind(dashboardController))
);

/**
 * @swagger
 * /dashboard/{id}:
 *   put:
 *     summary: Update dashboard
 *     description: Update dashboard name, description, or image
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: integer }
 *         description: Dashboard ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name: { type: string, maxLength: 255 }
 *               description: { type: string }
 *               image: { type: string, maxLength: 255 }
 *     responses:
 *       200:
 *         description: Dashboard updated successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Dashboard not found
 */
router.put('/:id', 
    auth, 
    validate({ params: dashboardIdParamSchema, body: updateDashboardSchema }),
    asyncHandler(dashboardController.updateDashboard.bind(dashboardController))
);

/**
 * @swagger
 * /dashboard/{id}:
 *   delete:
 *     summary: Delete dashboard
 *     description: Delete a dashboard and all its associated items
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: integer }
 *         description: Dashboard ID
 *     responses:
 *       200:
 *         description: Dashboard deleted successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Dashboard not found
 */
router.delete('/:id', 
    auth, 
    validate({ params: dashboardIdParamSchema }),
    asyncHandler(dashboardController.deleteDashboard.bind(dashboardController))
);

// ============================================
// DASHBOARD ITEM ROUTES
// ============================================

/**
 * @swagger
 * /dashboard/items/{dashboardId}:
 *   post:
 *     summary: Add item to dashboard
 *     description: Add a new widget/item to a dashboard
 *     tags: [Dashboard Items]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: dashboardId
 *         in: path
 *         required: true
 *         schema: { type: integer }
 *         description: Dashboard ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name: { type: string, maxLength: 255 }
 *               type: { type: string, maxLength: 50 }
 *               config: { type: object }
 *               position: { type: object, properties: { x: { type: number }, y: { type: number }, width: { type: number }, height: { type: number } } }
 *             required: [name, type]
 *     responses:
 *       201:
 *         description: Dashboard item added successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 */
router.post('/items/:dashboardId', 
    auth, 
    validate({ params: { dashboardId: require('zod').z.coerce.number().int().positive() }, body: addDashboardItemSchema }),
    asyncHandler(dashboardItemController.addItem.bind(dashboardItemController))
);

/**
 * @swagger
 * /dashboard/items/{dashboardId}:
 *   get:
 *     summary: Get dashboard items
 *     description: Retrieve all items for a specific dashboard
 *     tags: [Dashboard Items]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: dashboardId
 *         in: path
 *         required: true
 *         schema: { type: integer }
 *         description: Dashboard ID
 *     responses:
 *       200:
 *         description: Dashboard items retrieved successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Dashboard not found
 */
router.get('/items/:dashboardId', 
    auth, 
    validate({ params: { dashboardId: require('zod').z.coerce.number().int().positive() } }),
    asyncHandler(dashboardItemController.getDashboardItems.bind(dashboardItemController))
);

/**
 * @swagger
 * /dashboard/item/{id}:
 *   get:
 *     summary: Get dashboard item by ID
 *     description: Retrieve a specific dashboard item
 *     tags: [Dashboard Items]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: integer }
 *         description: Dashboard Item ID
 *     responses:
 *       200:
 *         description: Dashboard item retrieved successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Dashboard item not found
 */
router.get('/item/:id', 
    auth, 
    validate({ params: dashboardItemIdParamSchema }),
    asyncHandler(dashboardItemController.getItem.bind(dashboardItemController))
);

/**
 * @swagger
 * /dashboard/item/{id}:
 *   put:
 *     summary: Update dashboard item
 *     description: Update an existing dashboard item
 *     tags: [Dashboard Items]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: integer }
 *         description: Dashboard Item ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name: { type: string, maxLength: 255 }
 *               type: { type: string, maxLength: 50 }
 *               config: { type: object }
 *               position: { type: object }
 *     responses:
 *       200:
 *         description: Dashboard item updated successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Dashboard item not found
 */
router.put('/item/:id', 
    auth, 
    validate({ params: dashboardItemIdParamSchema, body: updateDashboardItemSchema }),
    asyncHandler(dashboardItemController.updateItem.bind(dashboardItemController))
);

/**
 * @swagger
 * /dashboard/item/{id}:
 *   delete:
 *     summary: Delete dashboard item
 *     description: Remove an item from a dashboard
 *     tags: [Dashboard Items]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: integer }
 *         description: Dashboard Item ID
 *     responses:
 *       200:
 *         description: Dashboard item deleted successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Dashboard item not found
 */
router.delete('/item/:id', 
    auth, 
    validate({ params: dashboardItemIdParamSchema }),
    asyncHandler(dashboardItemController.removeItem.bind(dashboardItemController))
);

module.exports = router;
