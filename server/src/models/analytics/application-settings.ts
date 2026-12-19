import { DataTypes, Sequelize } from "sequelize";
import {
  getJsonGetter,
  getJsonSetter,
} from "../../utils/core/dialect-helper";

/**
 * application_settings model
 *
 * Stores global/workspace-level configuration as JSON blobs, keyed by `type`.
 * Used by the Analytics resolver to persist dashboard and view-manager defaults.
 *
 * Matches the schema used in AgnoCon-Admin.
 */
const ApplicationSettingsModel = (sequelize: any) => {
  const ApplicationSettings = sequelize.define(
    "application_settings",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      type: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
      config: {
        type: DataTypes.TEXT("long"),
        allowNull: true,
        get: getJsonGetter("config"),
        set: getJsonSetter("config"),
      },
      created_by: {
        type: DataTypes.INTEGER,
        allowNull: true,
        defaultValue: null,
      },
      updated_by: {
        type: DataTypes.INTEGER,
        allowNull: true,
        defaultValue: null,
      },
    },
    {
      tableName: "application_settings",
      freezeTableName: true,
      timestamps: true,
      underscored: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  );

  return ApplicationSettings;
};

export default ApplicationSettingsModel;
