const sequelize = require('../config/database');
const { DataTypes } = require('sequelize');

async function up() {
  const queryInterface = sequelize.getQueryInterface();
  const table = await queryInterface.describeTable('connectors').catch(() => null);
  if (!table) {
    await queryInterface.createTable('connectors', {
      id: { type: DataTypes.UUID, primaryKey: true, allowNull: false, defaultValue: DataTypes.UUIDV4 },
      created_by: { type: DataTypes.UUID, allowNull: false },
      name: { type: DataTypes.STRING(120), allowNull: false },
      type: { type: DataTypes.STRING(16), allowNull: false },
      host: { type: DataTypes.STRING(255), allowNull: false },
      port: { type: DataTypes.INTEGER, allowNull: false },
      username: { type: DataTypes.STRING(255), allowNull: false },
      encrypted_password: { type: DataTypes.TEXT, allowNull: false },
      encryption_iv: { type: DataTypes.STRING(255), allowNull: false },
      encryption_tag: { type: DataTypes.STRING(255), allowNull: false },
      encryption_key_version: { type: DataTypes.STRING(32), allowNull: false, defaultValue: 'v1' },
      database_name: { type: DataTypes.STRING(255), allowNull: false },
      status: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'pending' },
      last_validation_error: { type: DataTypes.TEXT, allowNull: true },
      last_validated_at: { type: DataTypes.DATE, allowNull: true },
      created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: sequelize.literal('NOW()') },
      updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: sequelize.literal('NOW()') },
    });
  }

  const accessTable = await queryInterface.describeTable('team_connector_access').catch(() => null);
  if (!accessTable) {
    await queryInterface.createTable('team_connector_access', {
      team_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'teams', key: 'team_id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      connector_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'connectors', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: sequelize.literal('NOW()') },
      updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: sequelize.literal('NOW()') },
    });
  }

  await queryInterface.addIndex('team_connector_access', ['team_id', 'connector_id'], {
    name: 'ux_team_connector_access_team_connector',
    unique: true,
  }).catch(() => {});

  await queryInterface.addIndex('team_connector_access', ['connector_id'], {
    name: 'idx_team_connector_access_connector_id',
  }).catch(() => {});

  await queryInterface.addIndex('team_connector_access', ['team_id'], {
    name: 'idx_team_connector_access_team_id',
  }).catch(() => {});

  if (table && table.team_id) {
    await sequelize.query(`
      INSERT INTO team_connector_access (team_id, connector_id, created_at, updated_at)
      SELECT team_id, id, COALESCE(created_at, NOW()), COALESCE(updated_at, NOW())
      FROM connectors
      WHERE team_id IS NOT NULL
      ON CONFLICT (team_id, connector_id) DO NOTHING
    `).catch(() => {});

    await queryInterface.removeIndex('connectors', 'idx_connectors_team_name').catch(() => {});
    await queryInterface.removeIndex('connectors', 'idx_connectors_team_id').catch(() => {});
    await queryInterface.removeColumn('connectors', 'team_id').catch(() => {});
  }

  await queryInterface.addIndex('connectors', ['created_by'], {
    name: 'idx_connectors_created_by',
  }).catch(() => {});

  await queryInterface.addIndex('connectors', ['created_by', 'name'], {
    name: 'idx_connectors_created_by_name',
  }).catch(() => {});
}

async function down() {
  const queryInterface = sequelize.getQueryInterface();

  const connectors = await queryInterface.describeTable('connectors').catch(() => null);
  if (connectors && !connectors.team_id) {
    await queryInterface.addColumn('connectors', 'team_id', {
      type: DataTypes.INTEGER,
      allowNull: true,
    }).catch(() => {});

    await sequelize.query(`
      UPDATE connectors c
      SET team_id = tca.team_id
      FROM team_connector_access tca
      WHERE tca.connector_id = c.id
        AND c.team_id IS NULL
    `).catch(() => {});
  }

  await queryInterface.removeIndex('connectors', 'idx_connectors_created_by_name').catch(() => {});
  await queryInterface.removeIndex('connectors', 'idx_connectors_created_by').catch(() => {});

  await queryInterface.addIndex('connectors', ['team_id'], {
    name: 'idx_connectors_team_id',
  }).catch(() => {});

  await queryInterface.addIndex('connectors', ['team_id', 'name'], {
    name: 'idx_connectors_team_name',
  }).catch(() => {});

  await queryInterface.removeIndex('team_connector_access', 'idx_team_connector_access_team_id').catch(() => {});
  await queryInterface.removeIndex('team_connector_access', 'idx_team_connector_access_connector_id').catch(() => {});
  await queryInterface.removeIndex('team_connector_access', 'ux_team_connector_access_team_connector').catch(() => {});
  await queryInterface.dropTable('team_connector_access').catch(() => {});

  await queryInterface.dropTable('connectors').catch(() => {});
}

if (require.main === module) {
  up()
    .then(() => {
      console.log('connectors migration complete');
      process.exit(0);
    })
    .catch((err) => {
      console.error('connectors migration failed', err);
      process.exit(1);
    });
}

module.exports = {
  up,
  down,
};
