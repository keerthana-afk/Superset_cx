import { DataTypes } from "sequelize";
import { getJsonGetter, getJsonSetter } from '../../../utils/core/dialect-helper';

/**
 * workflow_globals_drafts — Global variables for a workflow version (Draft version).
 */
const WorkflowGlobalsDraftModel = (sequelize: any) => {
  const WorkflowGlobalsDraft = sequelize.define(
    "workflow_globals_draft",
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
      globals_json: {
        type: DataTypes.TEXT,
        get: getJsonGetter('globals_json'),
        set: getJsonSetter('globals_json'),
        allowNull: false,
        defaultValue: {},
      },
      created_by: { type: DataTypes.INTEGER, allowNull: true },
    },
    {
      tableName: "workflow_globals_draft",
      freezeTableName: true,
      timestamps: true,
      createdAt: "created_at",
      updatedAt: false, // immutable
      underscored: true,
    },
  );

  WorkflowGlobalsDraft.associate = (models: any) => {
    WorkflowGlobalsDraft.belongsTo(models.workflow_flow, {
      foreignKey: "flow_id",
      as: "workflow",
    });
    WorkflowGlobalsDraft.belongsTo(models.workflow_version, {
      foreignKey: "version_id",
      as: "version",
    });
  };

  return WorkflowGlobalsDraft;
};

export default WorkflowGlobalsDraftModel;
