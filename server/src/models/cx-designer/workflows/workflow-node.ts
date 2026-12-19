import { DataTypes } from "sequelize";
import { getJsonGetter, getJsonSetter } from '../../../utils/core/dialect-helper';

/**
 * workflow_nodes — Individual blocks on the IVR canvas.
 * Each node represents one step in the call flow.
 *
 * node_json stores:
 *  - type       : 'playAudio' | 'getDTMF' | 'transferToSkill' | etc.
 *  - position   : { x, y }   React Flow canvas position
 *  - data       : node-specific config (audio_file_id, timeout, skill_id, …)
 *  - handles    : connection handle definitions
 */
const WorkflowNodeModel = (sequelize: any) => {
  const WorkflowNode = sequelize.define(
    "workflow_node",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      node_uuid: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      node_name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      node_json: {
        type: DataTypes.TEXT,
        get: getJsonGetter('node_json'),
        set: getJsonSetter('node_json'),
        allowNull: true,
        defaultValue: {},
      },
      page_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      flow_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      version_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      created_by: { type: DataTypes.INTEGER, allowNull: true },
      updated_by: { type: DataTypes.INTEGER, allowNull: true },
    },
    {
      tableName: "workflow_nodes",
      freezeTableName: true,
      timestamps: true,
      underscored: true,
      indexes: [
        {
          name: "idx_workflow_nodes_lookup",
          fields: ["flow_id", "version_id", "page_id", "node_uuid"],
        },
        {
          name: "idx_workflow_nodes_page",
          fields: ["flow_id", "version_id", "page_id"],
        },
      ],
    },
  );

  WorkflowNode.associate = (models: any) => {
    WorkflowNode.belongsTo(models.workflow_flow, {
      foreignKey: "flow_id",
      as: "workflow",
    });
    WorkflowNode.belongsTo(models.workflow_version, {
      foreignKey: "version_id",
      as: "version",
    });
    WorkflowNode.belongsTo(models.workflow_page, {
      foreignKey: "page_id",
      as: "page",
    });
    WorkflowNode.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });
    WorkflowNode.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });
  };

  return WorkflowNode;
};

export default WorkflowNodeModel;
