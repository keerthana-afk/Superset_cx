import { DataTypes, Sequelize } from "sequelize";

/**
 * workflow_flows — The named IVR call-flow definition.
 * One flow can belong to a group/folder.
 * A flow has many versioned snapshots (workflow_versions).
 * Status: 'draft' | 'active' | 'inactive' | 'archived'
 */
const WorkflowFlowModel = (sequelize: any) => {
  const WorkflowFlow = sequelize.define(
    "workflow_flow",
    {
      flow_id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      flow_name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      group_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      workflow_type_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1, // 1 = Voice
      },
      status: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: "draft",
      },
      created_by: { type: DataTypes.INTEGER, allowNull: true },
      updated_by: { type: DataTypes.INTEGER, allowNull: true },
      is_mapped: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        comment: 'True when at least one Application is assigned to this flow. Maintained on application create/update/delete.',
      },
    },
    {
      tableName: "workflow_flows",
      freezeTableName: true,
      timestamps: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
      deletedAt: "deleted_at",
      paranoid: true,
    },
  );

  WorkflowFlow.associate = (models: any) => {
    WorkflowFlow.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });
    WorkflowFlow.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });
    WorkflowFlow.belongsTo(models.workflow_group, {
      foreignKey: "group_id",
      as: "group",
    });
    WorkflowFlow.belongsTo(models.workflow_type, {
      foreignKey: "workflow_type_id",
      as: "workflow_type",
    });
    WorkflowFlow.hasMany(models.workflow_version, {
      foreignKey: "flow_id_pk",
      as: "versions",
    });
    WorkflowFlow.hasMany(models.workflow_page, {
      foreignKey: "flow_id",
      as: "pages",
    });
    WorkflowFlow.hasMany(models.workflow_node, {
      foreignKey: "flow_id",
      as: "nodes",
    });
    WorkflowFlow.hasMany(models.workflow_edge, {
      foreignKey: "flow_id",
      as: "edges",
    });
    WorkflowFlow.hasMany(models.workflow_globals, {
      foreignKey: "flow_id",
      as: "globals",
    });
  };

  return WorkflowFlow;
};

export default WorkflowFlowModel;
