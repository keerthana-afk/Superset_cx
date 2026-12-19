import { DataTypes } from "sequelize";

/**
 * skill_group_skills — Junction table: many-to-many between skills and skill_groups.
 * A skill can belong to multiple groups; a group contains multiple skills.
 * Has a unique composite index on (group_id, skill_id) to prevent duplicates.
 */
const SkillGroupSkillModel = (sequelize: any) => {
  const SkillGroupSkill = sequelize.define(
    "skill_group_skill",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      group_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      skill_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      created_by: { type: DataTypes.INTEGER, allowNull: true },
      updated_by: { type: DataTypes.INTEGER, allowNull: true },
    },
    {
      tableName: "skill_group_skills",
      freezeTableName: true,
      timestamps: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
      indexes: [
        {
          name: "idx_skill_group_skills_unique",
          unique: true,
          fields: ["group_id", "skill_id"],
        },
      ],
    },
  );

  SkillGroupSkill.associate = (models: any) => {
    SkillGroupSkill.belongsTo(models.skill_group, {
      foreignKey: "group_id",
      as: "skill_group",
    });
    SkillGroupSkill.belongsTo(models.skill, {
      foreignKey: "skill_id",
      as: "skill",
    });
    SkillGroupSkill.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });
  };

  return SkillGroupSkill;
};

export default SkillGroupSkillModel;
