import { DataTypes } from "sequelize";
import { getJsonGetter, getJsonSetter } from '../../../utils/core/dialect-helper';

/**
 * workflow_node_drafts — Individual blocks on the IVR canvas (Draft version).
 */
const WorkflowNodeDraftModel = (sequelize: any) => {
  const WorkflowNodeDraft = sequelize.define(
    "workflow_node_draft",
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
      tableName: "workflow_nodes_draft",
      freezeTableName: true,
      timestamps: true,
      underscored: true,
      indexes: [
        {
          name: "idx_workflow_nodes_draft_lookup",
          fields: ["flow_id", "version_id", "page_id", "node_uuid"],
        },
        {
          name: "idx_workflow_nodes_draft_page",
          fields: ["flow_id", "version_id", "page_id"],
        },
      ],
    },
  );

  WorkflowNodeDraft.associate = (models: any) => {
    WorkflowNodeDraft.belongsTo(models.workflow_flow, {
      foreignKey: "flow_id",
      as: "workflow",
    });
    WorkflowNodeDraft.belongsTo(models.workflow_version, {
      foreignKey: "version_id",
      as: "version",
    });
    WorkflowNodeDraft.belongsTo(models.workflow_page, {
      foreignKey: "page_id",
      as: "page",
    });
    WorkflowNodeDraft.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });
    WorkflowNodeDraft.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });
  };

  return WorkflowNodeDraft;
};

export default WorkflowNodeDraftModel;
