const { z } = require('zod');

const createDashboardSchema = z.object({
    name: z.string().max(255).min(1),
    description: z.string().optional(),
    image: z.string().max(255).optional()
});

const updateDashboardSchema = z.object({
    name: z.string().max(255).min(1).optional(),
    description: z.string().optional(),
    image: z.string().max(255).optional()
});

const dashboardIdParamSchema = z.object({
    id: z.coerce.number().int().positive(),
});

const addDashboardItemSchema = z.object({
    dashboardId: z.coerce.number().int().positive(),
    name: z.string().max(255).min(1),
    type: z.string().max(50),
    config: z.record(z.unknown()).optional(),
    position: z.object({
        x: z.number().optional(),
        y: z.number().optional(),
        width: z.number().optional(),
        height: z.number().optional(),
    }).optional()
});

const updateDashboardItemSchema = z.object({
    name: z.string().max(255).min(1).optional(),
    type: z.string().max(50).optional(),
    config: z.record(z.unknown()).optional(),
    position: z.object({
        x: z.number().optional(),
        y: z.number().optional(),
        width: z.number().optional(),
        height: z.number().optional(),
    }).optional()
});

const dashboardItemIdParamSchema = z.object({
    id: z.coerce.number().int().positive(),
});

module.exports = {
    createDashboardSchema,
    updateDashboardSchema,
    dashboardIdParamSchema,
    addDashboardItemSchema,
    updateDashboardItemSchema,
    dashboardItemIdParamSchema
};
