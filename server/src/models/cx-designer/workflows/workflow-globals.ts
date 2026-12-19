import { DataTypes } from "sequelize";
import { getJsonGetter, getJsonSetter } from '../../../utils/core/dialect-helper';

/**
 * workflow_globals — Global variables for a workflow version.
 * These variables are available to all nodes in the flow.
 * Append-only (no updates) to preserve an audit trail.
 *
 * globals_json example:
 * {
 *   "max_retries": 3,
 *   "default_language": "en",
 *   "main_vdn": "7000",
 *   "business_hours_start": "08:00",
 *   "business_hours_end": "17:00"
 * }
 */
const WorkflowGlobalsModel = (sequelize: any) => {
  const WorkflowGlobals = sequelize.define(
    "workflow_globals",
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
      tableName: "workflow_globals",
      freezeTableName: true,
      timestamps: true,
      createdAt: "created_at",
      updatedAt: false, // immutable
      underscored: true,
    },
  );

  WorkflowGlobals.associate = (models: any) => {
    WorkflowGlobals.belongsTo(models.workflow_flow, {
      foreignKey: "flow_id",
      as: "workflow",
    });
    WorkflowGlobals.belongsTo(models.workflow_version, {
      foreignKey: "version_id",
      as: "version",
    });
  };

  return WorkflowGlobals;
};

export default WorkflowGlobalsModel;
