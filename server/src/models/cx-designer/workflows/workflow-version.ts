import { DataTypes } from "sequelize";
import { getJsonGetter, getJsonSetter } from '../../../utils/core/dialect-helper';

/**
 * workflow_versions — Versioned snapshots of a workflow flow.
 * Only ONE version should have is_current = true per flow.
 * Status lifecycle: draft → published → archived
 *
 * json_data: The visual designer canvas state (React Flow JSON).
 * ivr_json:  The compiled Avaya/IVR-ready execution script.
 */
const WorkflowVersionModel = (sequelize: any) => {
  const WorkflowVersion = sequelize.define(
    "workflow_version",
    {
      version_id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      flow_id_pk: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      version_name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      json_data: {
        type: DataTypes.TEXT,
        get: getJsonGetter('json_data'),
        set: getJsonSetter('json_data'),
        allowNull: true,
      },
      ivr_json: {
        type: DataTypes.TEXT,
        get: getJsonGetter('ivr_json'),
        set: getJsonSetter('ivr_json'),
        allowNull: true,
      },
      is_current: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
      },
      status: {
        type: DataTypes.STRING(20),
        defaultValue: "draft",
      },
      created_by: { type: DataTypes.INTEGER, allowNull: true },
      updated_by: { type: DataTypes.INTEGER, allowNull: true },
    },
    {
      tableName: "workflow_versions",
      freezeTableName: true,
      timestamps: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
      deletedAt: "deleted_at",
      paranoid: true,
      underscored: true,
      indexes: [
        {
          name: "idx_workflow_versions_current",
          fields: ["flow_id_pk", "is_current"],
        },
        {
          name: "idx_workflow_versions_status",
          fields: ["flow_id_pk", "status"],
        },
      ],
    },
  );

  WorkflowVersion.associate = (models: any) => {
    WorkflowVersion.belongsTo(models.workflow_flow, {
      foreignKey: "flow_id_pk",
      as: "workflow",
    });
    WorkflowVersion.hasMany(models.workflow_page, {
      foreignKey: "version_id",
      as: "pages",
    });
    WorkflowVersion.hasMany(models.workflow_node, {
      foreignKey: "version_id",
      as: "nodes",
    });
    WorkflowVersion.hasMany(models.workflow_edge, {
      foreignKey: "version_id",
      as: "edges",
    });
    WorkflowVersion.hasMany(models.workflow_globals, {
      foreignKey: "version_id",
      as: "globals",
    });
  };

  return WorkflowVersion;
};

export default WorkflowVersionModel;
