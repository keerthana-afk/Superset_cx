import { DataTypes } from "sequelize";
import { getJsonGetter, getJsonSetter } from '../../../utils/core/dialect-helper';

/**
 * workflow_edges_draft — Directed connections (arrows) between nodes (Draft version).
 * Each edge connects a source node handle to a target node handle.
 */
const WorkflowEdgeDraftModel = (sequelize: any) => {
  const WorkflowEdgeDraft = sequelize.define(
    "workflow_edge_draft",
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
      tableName: "workflow_edges_draft",
      freezeTableName: true,
      timestamps: true,
      underscored: true,
      indexes: [
        {
          name: "idx_workflow_edges_draft_lookup",
          fields: ["flow_id", "version_id", "page_id", "edge_uuid"],
        },
        {
          name: "idx_workflow_edges_draft_page",
          fields: ["flow_id", "version_id", "page_id"],
        },
      ],
    },
  );

  WorkflowEdgeDraft.associate = (models: any) => {
    WorkflowEdgeDraft.belongsTo(models.workflow_flow, {
      foreignKey: "flow_id",
      as: "workflow",
    });
    WorkflowEdgeDraft.belongsTo(models.workflow_version, {
      foreignKey: "version_id",
      as: "version",
    });
    WorkflowEdgeDraft.belongsTo(models.workflow_page, {
      foreignKey: "page_id",
      as: "page",
    });
    WorkflowEdgeDraft.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });
  };

  return WorkflowEdgeDraft;
};

export default WorkflowEdgeDraftModel;
