import { DataTypes } from "sequelize";

/**
 * workflow_groups — Folder/group concept for organising IVR flows.
 * Example: "Main Flows", "Holiday Flows", "Emergency Flows"
 */
const WorkflowGroupModel = (sequelize: any) => {
  const WorkflowGroup = sequelize.define(
    "workflow_group",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      created_by: { type: DataTypes.INTEGER, allowNull: true },
      updated_by: { type: DataTypes.INTEGER, allowNull: true },
    },
    {
      tableName: "workflow_groups",
      freezeTableName: true,
      timestamps: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
      deletedAt: "deleted_at",
      paranoid: true,
      underscored: true,
    },
  );

  WorkflowGroup.associate = (models: any) => {
    WorkflowGroup.hasMany(models.workflow_flow, {
      foreignKey: "group_id",
      as: "workflows",
    });
    WorkflowGroup.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });
    WorkflowGroup.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });
  };

  return WorkflowGroup;
};

export default WorkflowGroupModel;
