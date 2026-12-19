import { DataTypes } from "sequelize";

const DashboardModel = (sequelize: any) => {
  const Dashboard = sequelize.define(
    "dashboard",
    {
      name: { type: DataTypes.STRING, allowNull: false },
      description: { type: DataTypes.STRING(1024), allowNull: true },
      // 'superset' | 'grafana'
      source: { type: DataTypes.STRING(20), allowNull: false },
      // 'live' | 'historical'
      dashboard_type: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: "live",
      },
      // Superset dashboard UUID, or Grafana dashboard UID
      external_id: { type: DataTypes.STRING(255), allowNull: false },
      slug: { type: DataTypes.STRING(255), allowNull: true },
      is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      // Live Superset EmbeddedDashboard UUID (refreshed on sync / embed)
      embedded_uuid: { type: DataTypes.STRING(255), allowNull: true },
      // JSON array of allowed embed origins, stored as TEXT for dialect portability
      allowed_domains: {
        type: DataTypes.TEXT,
        allowNull: true,
        get(this: any) {
          const raw = this.getDataValue("allowed_domains");
          if (!raw) return [];
          if (Array.isArray(raw)) return raw;
          try {
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : [];
          } catch {
            return [];
          }
        },
        set(this: any, value: any) {
          const list = Array.isArray(value) ? value.filter(Boolean) : [];
          this.setDataValue("allowed_domains", JSON.stringify(list));
        },
      },
      created_by: { type: DataTypes.INTEGER },
      updated_by: { type: DataTypes.INTEGER },
    },
    {
      tableName: "dashboards",
      timestamps: true,
      underscored: true,
      paranoid: true,
    },
  );

  Dashboard.associate = (models: any) => {
    Dashboard.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });
    Dashboard.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });
    Dashboard.hasMany(models.role_dashboard, {
      foreignKey: "dashboard_id",
      as: "role_dashboards",
    });
  };

  return Dashboard;
};

export default DashboardModel;