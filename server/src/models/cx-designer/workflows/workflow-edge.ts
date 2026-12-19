import { DataTypes } from "sequelize";
import { getJsonGetter, getJsonSetter } from '../../../utils/core/dialect-helper';

/**
 * workflow_edges — Directed connections (arrows) between nodes.
 * Each edge connects a source node handle to a target node handle.
 *
 * edge_json stores:
 *  - source       : source node_uuid
 *  - target       : target node_uuid
 *  - sourceHandle : output handle id (e.g., 'pressed-1', 'no-input', 'error')
 *  - targetHandle : input handle id
 *  - type         : React Flow edge type ('smoothstep' | 'straight' | etc.)
 */
const WorkflowEdgeModel = (sequelize: any) => {
  const WorkflowEdge = sequelize.define(
    "workflow_edge",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      edge_uuid: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      edge_label: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      edge_json: {
        type: DataTypes.TEXT,
        get: getJsonGetter('edge_json'),
        set: getJsonSetter('edge_json'),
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
      tableName: "workflow_edges",
      freezeTableName: true,
      timestamps: true,
      underscored: true,
      indexes: [
        {
          name: "idx_workflow_edges_lookup",
          fields: ["flow_id", "version_id", "page_id", "edge_uuid"],
        },
        {
          name: "idx_workflow_edges_page",
          fields: ["flow_id", "version_id", "page_id"],
        },
      ],
    },
  );

  WorkflowEdge.associate = (models: any) => {
    WorkflowEdge.belongsTo(models.workflow_flow, {
      foreignKey: "flow_id",
      as: "workflow",
    });
    WorkflowEdge.belongsTo(models.workflow_version, {
      foreignKey: "version_id",
      as: "version",
    });
    WorkflowEdge.belongsTo(models.workflow_page, {
      foreignKey: "page_id",
      as: "page",
    });
    WorkflowEdge.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });
  };

  return WorkflowEdge;
};

export default WorkflowEdgeModel;
