'use strict';

const { tableExists } = require('../helpers/migration-utils');

/**
 * Adds the tables needed for role-wise Superset / Grafana dashboard reports.
 * Reuses the existing `roles` and `users` tables — no changes are made to them.
 *
 * New tables:
 *  - dashboards        : catalog of BI dashboards registered from Superset or Grafana
 *  - role_dashboards    : which roles can see which dashboards (+ optional row-level filters)
 */

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        const transaction = await queryInterface.sequelize.transaction();
        try {
            // 1. dashboards — catalog of BI dashboards (Superset or Grafana)
            if (!(await tableExists(queryInterface, Sequelize, 'dashboards', transaction))) {
                await queryInterface.createTable(
                    'dashboards',
                    {
                        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
                        name: { type: Sequelize.STRING, allowNull: false },
                        description: { type: Sequelize.STRING(1024), allowNull: true },

                        // 'superset' | 'grafana'
                        source: { type: Sequelize.STRING(20), allowNull: false, validate: { isIn: [['superset', 'grafana']] } },

                        // 'live' | 'historical' — mirrors the two report views in the UI
                        dashboard_type: {
                            type: Sequelize.STRING(20),
                            allowNull: false,
                            defaultValue: 'live',
                            validate: { isIn: [['live', 'historical']] },
                        },

                        // Superset: dashboard UUID (used for embedding). Grafana: dashboard UID.
                        external_id: { type: Sequelize.STRING(255), allowNull: false },

                        // Optional slug / panel path — e.g. a specific Grafana panel or Superset slug.
                        slug: { type: Sequelize.STRING(255), allowNull: true },

                        is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },

                        created_by: { type: Sequelize.INTEGER },
                        updated_by: { type: Sequelize.INTEGER },
                        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
                        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
                        deleted_at: { type: Sequelize.DATE, allowNull: true },
                    },
                    { transaction }
                );
            }

            // 2. role_dashboards — role-wise dashboard access (+ optional RLS-style filters)
            if (!(await tableExists(queryInterface, Sequelize, 'role_dashboards', transaction))) {
                await queryInterface.createTable(
                    'role_dashboards',
                    {
                        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
                        role_id: { type: Sequelize.INTEGER, allowNull: false },
                        dashboard_id: { type: Sequelize.INTEGER, allowNull: false },

                        // JSON array of { filter_by, values } applied as Superset RLS / Grafana template vars
                        // Stored as TEXT for MSSQL/MySQL/Postgres portability (same approach as roles.permissions).
                        filters: { type: Sequelize.TEXT, allowNull: true },

                        created_by: { type: Sequelize.INTEGER },
                        updated_by: { type: Sequelize.INTEGER },
                        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
                        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
                    },
                    { transaction }
                );

                await queryInterface.addConstraint('role_dashboards', {
                    fields: ['role_id', 'dashboard_id'],
                    type: 'unique',
                    name: 'uq_role_dashboards_role_id_dashboard_id',
                    transaction,
                });

                await queryInterface.addIndex('role_dashboards', ['role_id'], {
                    name: 'idx_role_dashboards_role_id',
                    transaction,
                });
                await queryInterface.addIndex('role_dashboards', ['dashboard_id'], {
                    name: 'idx_role_dashboards_dashboard_id',
                    transaction,
                });
            }

            // 3. Grant the new dashboard-report permissions to super-admin role(s) so
            // an existing deployment doesn't lock itself out of the new module.
            const superAdminRoles = await queryInterface.sequelize.query(
                `SELECT id, permissions FROM roles WHERE is_super_admin = 1`,
                { type: Sequelize.QueryTypes.SELECT, transaction }
            );

            for (const role of superAdminRoles) {
                const existing = (role.permissions || '').split(',').filter(Boolean);
                const toAdd = ['viewDashboardReports', 'manageDashboardReports'].filter(
                    (p) => !existing.includes(p)
                );
                if (toAdd.length) {
                    await queryInterface.bulkUpdate(
                        'roles',
                        { permissions: [...existing, ...toAdd].join(',') },
                        { id: role.id },
                        { transaction }
                    );
                }
            }

            await transaction.commit();
            console.log('✅ dashboard reports migration completed successfully');
        } catch (error) {
            await transaction.rollback();
            console.error('❌ Migration failed:', error);
            throw error;
        }
    },

    async down(queryInterface) {
        const transaction = await queryInterface.sequelize.transaction();
        try {
            await queryInterface.dropTable('role_dashboards', { transaction });
            await queryInterface.dropTable('dashboards', { transaction });
            await transaction.commit();
        } catch (error) {
            await transaction.rollback();
            throw error;
        }
    },
};
