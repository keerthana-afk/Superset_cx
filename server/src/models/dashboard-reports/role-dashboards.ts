import { DataTypes } from "sequelize";

/**
 * role_dashboards — stores ONLY individually-assigned dashboards per role.
 *
 * Folder-assigned dashboards are NOT stored here anymore.
 * They are resolved at query time via:
 *   role_folders → folder_dashboards → dashboards (by external_id)
 */
const RoleDashboardModel = (sequelize: any) => {
  const RoleDashboard = sequelize.define(
    "role_dashboard",
    {
      role_id: { type: DataTypes.INTEGER, allowNull: false },
      dashboard_id: { type: DataTypes.INTEGER, allowNull: false },
      // JSON-encoded array of { filter_by, values } — applied as RLS (Superset) /
      // template variables (Grafana). Stored as TEXT for cross-dialect support.
      filters: { type: DataTypes.TEXT, allowNull: true },
      created_by: { type: DataTypes.INTEGER },
      updated_by: { type: DataTypes.INTEGER },
    },
    {
      tableName: "role_dashboards",
      timestamps: true,
      underscored: true,
    },
  );

  RoleDashboard.associate = (models: any) => {
    RoleDashboard.belongsTo(models.role, { foreignKey: "role_id", as: "role" });
    RoleDashboard.belongsTo(models.dashboard, {
      foreignKey: "dashboard_id",
      as: "dashboard",
    });
    RoleDashboard.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });
    RoleDashboard.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });
  };

  return RoleDashboard;
};

export default RoleDashboardModel;

