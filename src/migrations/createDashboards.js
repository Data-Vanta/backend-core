/**
 * Migration script to create dashboards and dashboard_items tables
 * Run with: node src/migrations/createDashboards.js
 */

const sequelize = require('../config/database');
const Dashboard = require('../api/dashboard/dashboard.model');
const DashboardItem = require('../api/dashboard/dashboard-item.model');

async function createDashboards() {
    try {
        await sequelize.authenticate();
        console.log('Connected to database.');

        // Create Dashboards table
        await Dashboard.sync({ force: false });
        console.log('Dashboards table created or already exists.');

        // Create DashboardItems table
        await DashboardItem.sync({ force: false });
        console.log('Dashboard items table created or already exists.');

        console.log('Migration completed successfully!');
        process.exit(0);
    } catch (error) {
        console.error('Migration failed:', error);
        process.exit(1);
    }
}

createDashboards();
