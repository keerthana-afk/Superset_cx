import { DataTypes } from "sequelize";
import { getJsonGetter, getJsonSetter } from '../../../utils/core/dialect-helper';

/**
 * workflow_pages — Canvas pages/tabs within a workflow version.
 * A complex IVR flow can be split across multiple pages for clarity.
 * Example: "Main IVR", "Error Handling", "Callback Flow"
 */
const WorkflowPageModel = (sequelize: any) => {
  const WorkflowPage = sequelize.define(
    "workflow_page",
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
      tableName: "workflow_pages",
      freezeTableName: true,
      timestamps: true,
      underscored: true,
      indexes: [
        {
          name: "idx_workflow_pages_lookup",
          fields: ["flow_id", "version_id", "page_uuid"],
        },
      ],
    },
  );

  WorkflowPage.associate = (models: any) => {
    WorkflowPage.belongsTo(models.workflow_flow, {
      foreignKey: "flow_id",
      as: "workflow",
    });
    WorkflowPage.belongsTo(models.workflow_version, {
      foreignKey: "version_id",
      as: "version",
    });
    WorkflowPage.hasMany(models.workflow_node, {
      foreignKey: "page_id",
      as: "nodes",
    });
    WorkflowPage.hasMany(models.workflow_edge, {
      foreignKey: "page_id",
      as: "edges",
    });
  };

  return WorkflowPage;
};

export default WorkflowPageModel;
