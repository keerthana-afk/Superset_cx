import { DataTypes } from "sequelize";
import { getJsonGetter, getJsonSetter } from '../../../utils/core/dialect-helper';

/**
 * workflow_version_meta — Immutable metadata snapshot per version.
 * Records publish/compile context (author, timestamp, build info).
 * No updates — always append-only (updatedAt is disabled).
 */
const WorkflowVersionMetaModel = (sequelize: any) => {
  const WorkflowVersionMeta = sequelize.define(
    "workflow_version_meta",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      flow_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      version_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      meta_json: {
        type: DataTypes.TEXT,
        get: getJsonGetter('meta_json'),
        set: getJsonSetter('meta_json'),
        allowNull: false,
        defaultValue: {},
      },
    },
    {
      tableName: "workflow_version_meta",
      freezeTableName: true,
      timestamps: true,
      createdAt: "created_at",
      updatedAt: false, // immutable — never update
      underscored: true,
    },
  );

  WorkflowVersionMeta.associate = (models: any) => {
    WorkflowVersionMeta.belongsTo(models.workflow_flow, {
      foreignKey: "flow_id",
      as: "workflow",
    });
    WorkflowVersionMeta.belongsTo(models.workflow_version, {
      foreignKey: "version_id",
      as: "version",
    });
  };

  return WorkflowVersionMeta;
};

export default WorkflowVersionMetaModel;
