import { DataTypes } from "sequelize";
import { getJsonGetter, getJsonSetter } from '../../../utils/core/dialect-helper';

/**
 * workflow_pages_draft — Canvas pages/tabs within a workflow version (Draft version).
 */
const WorkflowPageDraftModel = (sequelize: any) => {
  const WorkflowPageDraft = sequelize.define(
    "workflow_page_draft",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      page_uuid: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      page_name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      page_meta: {
        type: DataTypes.TEXT,
        get: getJsonGetter('page_meta'),
        set: getJsonSetter('page_meta'),
        allowNull: true,
        defaultValue: {},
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
      tableName: "workflow_pages_draft",
      freezeTableName: true,
      timestamps: true,
      underscored: true,
      indexes: [
        {
          name: "idx_workflow_pages_draft_lookup",
          fields: ["flow_id", "version_id", "page_uuid"],
        },
      ],
    },
  );

  WorkflowPageDraft.associate = (models: any) => {
    WorkflowPageDraft.belongsTo(models.workflow_flow, {
      foreignKey: "flow_id",
      as: "workflow",
    });
    WorkflowPageDraft.belongsTo(models.workflow_version, {
      foreignKey: "version_id",
      as: "version",
    });
    WorkflowPageDraft.hasMany(models.workflow_node_draft, {
      foreignKey: "page_id",
      as: "nodes",
    });
    WorkflowPageDraft.hasMany(models.workflow_edge_draft, {
      foreignKey: "page_id",
      as: "edges",
    });
  };

  return WorkflowPageDraft;
};

export default WorkflowPageDraftModel;
