import { DataTypes } from "sequelize";

/**
 * skill_groups — Logical grouping of skills for reporting and bulk assignment.
 * Example groups: "Customer Care", "Billing Team", "Technical Support"
 */
const SkillGroupModel = (sequelize: any) => {
  const SkillGroup = sequelize.define(
    "skill_group",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      group_name: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
      group_description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      created_by: { type: DataTypes.INTEGER, allowNull: true },
      updated_by: { type: DataTypes.INTEGER, allowNull: true },
    },
    {
      tableName: "skill_groups",
      freezeTableName: true,
      timestamps: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  );

  SkillGroup.associate = (models: any) => {
    SkillGroup.hasMany(models.skill_group_skill, {
      foreignKey: "group_id",
      as: "skill_group_skills",
    });
    SkillGroup.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });
    SkillGroup.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });
  };

  return SkillGroup;
};

export default SkillGroupModel;
