const { DashboardService, DashboardItemService } = require('./dashboard.service');
const ApiResponse = require('../../utils/ApiResponse');

const dashboardService = new DashboardService();
const dashboardItemService = new DashboardItemService();

class DashboardController {
    async createDashboard(req, res) {
        try {
            const { name, description, image } = req.body;
            const userId = req.user.id;

            const dashboard = await dashboardService.createDashboard({
                name,
                description,
                image,
                userId
            });

            return res.status(201).json(
                new ApiResponse(201, dashboard, 'Dashboard created successfully')
            );
        } catch (error) {
            return res.status(500).json(
                new ApiResponse(500, null, `Error creating dashboard: ${error.message}`)
            );
        }
    }

    async getDashboard(req, res) {
        try {
            const { id } = req.params;
            const dashboard = await dashboardService.getDashboardById(id);

            if (!dashboard) {
                return res.status(404).json(
                    new ApiResponse(404, null, 'Dashboard not found')
                );
            }

            return res.status(200).json(
                new ApiResponse(200, dashboard, 'Dashboard retrieved successfully')
            );
        } catch (error) {
            return res.status(500).json(
                new ApiResponse(500, null, `Error retrieving dashboard: ${error.message}`)
            );
        }
    }

    async getUserDashboards(req, res) {
        try {
            const userId = req.user.id;
            const dashboards = await dashboardService.getUserDashboards(userId);

            return res.status(200).json(
                new ApiResponse(200, dashboards, 'Dashboards retrieved successfully')
            );
        } catch (error) {
            return res.status(500).json(
                new ApiResponse(500, null, `Error retrieving dashboards: ${error.message}`)
            );
        }
    }

    async updateDashboard(req, res) {
        try {
            const { id } = req.params;
            const dashboard = await dashboardService.updateDashboard(id, req.body);

            return res.status(200).json(
                new ApiResponse(200, dashboard, 'Dashboard updated successfully')
            );
        } catch (error) {
            return res.status(500).json(
                new ApiResponse(500, null, `Error updating dashboard: ${error.message}`)
            );
        }
    }

    async deleteDashboard(req, res) {
        try {
            const { id } = req.params;
            await dashboardService.deleteDashboard(id);

            return res.status(200).json(
                new ApiResponse(200, null, 'Dashboard deleted successfully')
            );
        } catch (error) {
            return res.status(500).json(
                new ApiResponse(500, null, `Error deleting dashboard: ${error.message}`)
            );
        }
    }
}

class DashboardItemController {
    async addItem(req, res) {
        try {
            const { dashboardId, name, type, config, position } = req.body;

            const item = await dashboardItemService.addItem({
                dashboardId,
                name,
                type,
                config,
                position
            });

            return res.status(201).json(
                new ApiResponse(201, item, 'Dashboard item added successfully')
            );
        } catch (error) {
            return res.status(500).json(
                new ApiResponse(500, null, `Error adding dashboard item: ${error.message}`)
            );
        }
    }

    async getItem(req, res) {
        try {
            const { id } = req.params;
            const item = await dashboardItemService.getItem(id);

            if (!item) {
                return res.status(404).json(
                    new ApiResponse(404, null, 'Dashboard item not found')
                );
            }

            return res.status(200).json(
                new ApiResponse(200, item, 'Dashboard item retrieved successfully')
            );
        } catch (error) {
            return res.status(500).json(
                new ApiResponse(500, null, `Error retrieving dashboard item: ${error.message}`)
            );
        }
    }

    async getDashboardItems(req, res) {
        try {
            const { dashboardId } = req.params;
            const items = await dashboardItemService.getDashboardItems(dashboardId);

            return res.status(200).json(
                new ApiResponse(200, items, 'Dashboard items retrieved successfully')
            );
        } catch (error) {
            return res.status(500).json(
                new ApiResponse(500, null, `Error retrieving dashboard items: ${error.message}`)
            );
        }
    }

    async updateItem(req, res) {
        try {
            const { id } = req.params;
            const item = await dashboardItemService.updateItem(id, req.body);

            return res.status(200).json(
                new ApiResponse(200, item, 'Dashboard item updated successfully')
            );
        } catch (error) {
            return res.status(500).json(
                new ApiResponse(500, null, `Error updating dashboard item: ${error.message}`)
            );
        }
    }

    async removeItem(req, res) {
        try {
            const { id } = req.params;
            await dashboardItemService.removeItem(id);

            return res.status(200).json(
                new ApiResponse(200, null, 'Dashboard item removed successfully')
            );
        } catch (error) {
            return res.status(500).json(
                new ApiResponse(500, null, `Error removing dashboard item: ${error.message}`)
            );
        }
    }
}

module.exports = {
    DashboardController,
    DashboardItemController
};
