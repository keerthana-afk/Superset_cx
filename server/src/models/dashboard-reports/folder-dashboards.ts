import { DataTypes } from "sequelize";

/**
 * folder_dashboards  — many-to-many pivot between report_folders and dashboards.
 *
 * Intentionally stores the dashboard by its EXTERNAL sync ID (external_id + source)
 * rather than the local sequential `id`, because Superset/Grafana syncs can change
 * local IDs while the external_id (Superset embedded UUID / Grafana UID) is always stable.
 */
const FolderDashboardModel = (sequelize: any) => {
  const FolderDashboard = sequelize.define(
    "folder_dashboard",
    {
      folder_id: { type: DataTypes.INTEGER, allowNull: false },
      // Stable external sync ID: Superset embedded_uuid or Grafana dashboard uid
      external_id: { type: DataTypes.STRING(255), allowNull: false },
      // 'superset' | 'grafana'
      source: { type: DataTypes.STRING(20), allowNull: false },
      sort_order: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
    },
    {
      tableName: "folder_dashboards",
      timestamps: true,
      underscored: true,
      indexes: [
        {
          unique: true,
          fields: ["folder_id", "external_id", "source"],
        },
      ],
    },
  );

  FolderDashboard.associate = (models: any) => {
    FolderDashboard.belongsTo(models.report_folder, {
      foreignKey: "folder_id",
      as: "folder",
    });
  };

  return FolderDashboard;
};

export default FolderDashboardModel;
