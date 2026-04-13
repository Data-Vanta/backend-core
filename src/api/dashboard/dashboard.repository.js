const Dashboard = require('./dashboard.model');
const DashboardItem = require('./dashboard-item.model');

class DashboardRepository {
    async create(dashboardData) {
        return await Dashboard.create(dashboardData);
    }

    async findById(id) {
        return await Dashboard.findByPk(id, {
            include: [DashboardItem]
        });
    }

    async findAll(userId) {
        return await Dashboard.findAll({
            where: { userId },
            include: [DashboardItem],
            order: [['createdAt', 'DESC']]
        });
    }

    async update(id, dashboardData) {
        const dashboard = await Dashboard.findByPk(id);
        if (!dashboard) throw new Error('Dashboard not found');
        return await dashboard.update(dashboardData);
    }

    async delete(id) {
        const dashboard = await Dashboard.findByPk(id);
        if (!dashboard) throw new Error('Dashboard not found');
        await DashboardItem.destroy({ where: { dashboardId: id } });
        return await dashboard.destroy();
    }
}

class DashboardItemRepository {
    async create(itemData) {
        return await DashboardItem.create(itemData);
    }

    async findById(id) {
        return await DashboardItem.findByPk(id);
    }

    async findByDashboardId(dashboardId) {
        return await DashboardItem.findAll({
            where: { dashboardId },
            order: [['createdAt', 'ASC']]
        });
    }

    async update(id, itemData) {
        const item = await DashboardItem.findByPk(id);
        if (!item) throw new Error('Dashboard item not found');
        return await item.update(itemData);
    }

    async delete(id) {
        const item = await DashboardItem.findByPk(id);
        if (!item) throw new Error('Dashboard item not found');
        return await item.destroy();
    }

    async deleteByDashboardId(dashboardId) {
        return await DashboardItem.destroy({
            where: { dashboardId }
        });
    }
}

module.exports = {
    DashboardRepository,
    DashboardItemRepository
};
