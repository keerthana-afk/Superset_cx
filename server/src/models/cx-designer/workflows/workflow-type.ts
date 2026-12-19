import { DataTypes, Sequelize } from "sequelize";

const WorkflowTypeModel = (sequelize: any) => {
  const WorkflowType = sequelize.define(
    "workflow_type",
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
      tableName: "workflow_types",
      freezeTableName: true,
      timestamps: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  );

  WorkflowType.associate = (models: any) => {
    WorkflowType.hasMany(models.workflow_flow, {
      foreignKey: "workflow_type_id",
      as: "flows",
    });
    WorkflowType.hasMany(models.skill, {
      foreignKey: "workflow_type_id",
      as: "skills",
    });
  };

  return WorkflowType;
};

export default WorkflowTypeModel;
