import { DataTypes, Sequelize } from "sequelize";
import { getJsonGetter, getJsonSetter } from '../../utils/core/dialect-helper';

const ApplicationModel = (sequelize: any) => {
  const Application = sequelize.define(
    "application",
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      app_name: { type: DataTypes.STRING(255), allowNull: false },
      flow_id: { type: DataTypes.INTEGER, allowNull: true },
      version_id: { type: DataTypes.INTEGER, allowNull: true },
      routing_type: {
        type: DataTypes.ENUM("application", "external", "internal"),
        allowNull: false,
        defaultValue: "application",
      },
      application_url: { type: DataTypes.STRING(500), allowNull: true },
      app_enabled: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      od_middleware_id: { type: DataTypes.INTEGER, allowNull: true },
      od_middleware_pool_id: { type: DataTypes.STRING(100), allowNull: true },
      dnis: {
        type: DataTypes.TEXT,
        get: getJsonGetter('dnis'),
        set: getJsonSetter('dnis'),
        allowNull: false,
        defaultValue: [],
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
      },
      created_by: { type: DataTypes.INTEGER, allowNull: true, defaultValue: null },
      updated_by: { type: DataTypes.INTEGER, allowNull: true, defaultValue: null },
    },
    {
      tableName: "applications",
      freezeTableName: true,
      timestamps: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
    }
  );

  Application.associate = (models: any) => {
    Application.belongsTo(models.workflow_flow, {
      foreignKey: "flow_id",
      as: "workflow_flow",
    });
    Application.belongsTo(models.workflow_version, {
      foreignKey: "version_id",
      as: "workflow_version",
    });
  };

  return Application;
};

export default ApplicationModel;
