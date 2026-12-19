import { DataTypes } from "sequelize";
import { getJsonGetter, getJsonSetter } from '../../../utils/core/dialect-helper';

/**
 * workflow_executions — One row per "Conversation Preview" (test-chat) run
 * of a workflow inside the CX Designer. Updated in place throughout the
 * run (path/current_node/status) as the visitor progresses, then read by
 * the toolbar's Execution History drawer.
 *
 * path: the full transcript/timeline built by the client (array of
 * message/event entries), analogous to AgnoCon's `conversations.payload`.
 */
const WorkflowExecutionModel = (sequelize: any) => {
  const WorkflowExecution = sequelize.define(
    "workflow_execution",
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
      flow_version: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      session_id: {
        type: DataTypes.STRING(64),
        allowNull: false,
      },
      visitor_id: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      conversation_id: {
        type: DataTypes.STRING(64),
        allowNull: true,
      },
      status: {
        type: DataTypes.STRING(20),
        allowNull: true,
        defaultValue: "STARTED",
      },
      current_page: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      current_node: {
        type: DataTypes.TEXT,
        get: getJsonGetter('current_node'),
        set: getJsonSetter('current_node'),
        allowNull: true,
      },
      waiting_for_input: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      path: {
        type: DataTypes.TEXT,
        get: getJsonGetter('path'),
        set: getJsonSetter('path'),
        allowNull: true,
        defaultValue: [],
      },
    },
    {
      tableName: "workflow_executions",
      freezeTableName: true,
      timestamps: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
      underscored: true,
      indexes: [
        { name: "idx_workflow_executions_flow", fields: ["flow_id"] },
        { name: "idx_workflow_executions_session", fields: ["session_id"] },
      ],
    },
  );

  WorkflowExecution.associate = (models: any) => {
    WorkflowExecution.belongsTo(models.workflow_flow, {
      foreignKey: "flow_id",
      as: "flow",
    });
  };

  return WorkflowExecution;
};

export default WorkflowExecutionModel;
