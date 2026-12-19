import { DataTypes } from "sequelize";
import { getJsonGetter, getJsonSetter } from '../../../utils/core/dialect-helper';

/**
 * workflow_meta_version_draft — Immutable metadata snapshot per version (Draft version).
 */
const WorkflowVersionMetaDraftModel = (sequelize: any) => {
  const WorkflowVersionMetaDraft = sequelize.define(
    "workflow_version_meta_draft",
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
      tableName: "workflow_version_meta_draft",
      freezeTableName: true,
      timestamps: true,
      createdAt: "created_at",
      updatedAt: false, // immutable — never update
      underscored: true,
    },
  );

  WorkflowVersionMetaDraft.associate = (models: any) => {
    WorkflowVersionMetaDraft.belongsTo(models.workflow_flow, {
      foreignKey: "flow_id",
      as: "workflow",
    });
    WorkflowVersionMetaDraft.belongsTo(models.workflow_version, {
      foreignKey: "version_id",
      as: "version",
    });
  };

  return WorkflowVersionMetaDraft;
};

export default WorkflowVersionMetaDraftModel;
