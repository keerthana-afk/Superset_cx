 import { DataTypes } from "sequelize";

const ReportFolderModel = (sequelize: any) => {
  const ReportFolder = sequelize.define(
    "report_folder",
    {
      name: { type: DataTypes.STRING, allowNull: false },
      description: { type: DataTypes.STRING(1024), allowNull: true },
      color: {
        type: DataTypes.STRING(50),
        allowNull: true,
        defaultValue: "blue",
      },
      // 'live' | 'historical' | 'all'
      folder_type: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: "all",
      },

      is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      created_by: { type: DataTypes.INTEGER },
      updated_by: { type: DataTypes.INTEGER },
    },
    {
      tableName: "report_folders",
      timestamps: true,
      underscored: true,
      paranoid: true,
    },
  );

  ReportFolder.associate = (models: any) => {
    ReportFolder.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });
    ReportFolder.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });
    // Each folder has many pivot rows pointing to dashboards (by external_id)
    ReportFolder.hasMany(models.folder_dashboard, {
      foreignKey: "folder_id",
      as: "folder_dashboards",
    });
    // Each folder can be assigned to many roles via role_folders
    ReportFolder.hasMany(models.role_folder, {
      foreignKey: "folder_id",
      as: "role_folders",
    });
  };

  // Auto-migrate: ensure folder_type column exists (was added after initial release)
  setTimeout(async () => {
    try {
      const dialect = sequelize.getDialect();
      if (dialect === "postgres") {
        await sequelize.query(
          `ALTER TABLE "report_folders" ADD COLUMN IF NOT EXISTS "folder_type" VARCHAR(20) DEFAULT 'all';`,
        );
      } else if (dialect === "mysql") {
        await sequelize.query(
          `ALTER TABLE report_folders ADD COLUMN IF NOT EXISTS folder_type VARCHAR(20) DEFAULT 'all';`,
        );
      }
    } catch (e) {
      // Ignore if table doesn't exist yet or column already present
    }
  }, 1000);

  return ReportFolder;
};

export default ReportFolderModel;