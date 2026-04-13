const { DashboardRepository, DashboardItemRepository } = require('./dashboard.repository');

const dashboardRepository = new DashboardRepository();
const dashboardItemRepository = new DashboardItemRepository();

class DashboardService {
    async createDashboard(dashboardData) {
        return await dashboardRepository.create(dashboardData);
    }

    async getDashboardById(id) {
        return await dashboardRepository.findById(id);
    }

    async getUserDashboards(userId) {
        return await dashboardRepository.findAll(userId);
    }

    async updateDashboard(id, dashboardData) {
        return await dashboardRepository.update(id, dashboardData);
    }

    async deleteDashboard(id) {
        return await dashboardRepository.delete(id);
    }
}

class DashboardItemService {
    async addItem(itemData) {
        return await dashboardItemRepository.create(itemData);
    }

    async getItem(id) {
        return await dashboardItemRepository.findById(id);
    }

    async getDashboardItems(dashboardId) {
        return await dashboardItemRepository.findByDashboardId(dashboardId);
    }

    async updateItem(id, itemData) {
        return await dashboardItemRepository.update(id, itemData);
    }

    async removeItem(id) {
        return await dashboardItemRepository.delete(id);
    }

    async removeDashboardItems(dashboardId) {
        return await dashboardItemRepository.deleteByDashboardId(dashboardId);
    }
}

module.exports = {
    DashboardService,
    DashboardItemService
};
