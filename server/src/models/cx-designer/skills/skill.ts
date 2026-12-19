import { DataTypes } from "sequelize";

/**
 * skills — Individual routing targets mapping to Avaya VDNs / hunt groups.
 * The 'number' field is the actual VDN extension (e.g., "7001", "7002").
 * The 'skill_id' is the external ID from the Avaya ACD/CMS system.
 *
 * A workflow node of type 'transferToSkill' references skills.id.
 */
const SkillModel = (sequelize: any) => {
  const Skill = sequelize.define(
    "skill",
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
      number: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
      workflow_type_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        defaultValue: 1, // 1 = Voice
      },
      skill_profile_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      skill_id: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null,
      },
      created_by: { type: DataTypes.INTEGER, allowNull: true },
      updated_by: { type: DataTypes.INTEGER, allowNull: true },
    },
    {
      tableName: "skills",
      freezeTableName: true,
      timestamps: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  );

  Skill.associate = (models: any) => {
    Skill.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });
    Skill.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });
    Skill.belongsTo(models.skill_profile, {
      foreignKey: "skill_profile_id",
      as: "skill_profile",
    });
    Skill.belongsTo(models.workflow_type, {
      foreignKey: "workflow_type_id",
      as: "workflow_type",
    });
    Skill.hasMany(models.skill_group_skill, {
      foreignKey: "skill_id",
      as: "skill_group_skills",
    });
    Skill.hasMany(models.agent_skill_mapping, {
      foreignKey: "skill_id",
      as: "agent_mappings",
    });
  };

  return Skill;
};

export default SkillModel;
