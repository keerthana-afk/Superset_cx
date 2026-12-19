import { DataTypes } from "sequelize";

/**
 * agent_skill_mappings — Assigns agents (users) to skills with a tier and weight.
 * Used by the ACD routing engine to determine agent eligibility and priority.
 *
 * tier   : routing priority level (1 = primary, 2 = overflow, etc.)
 * weight : relative weight within the same tier for load balancing
 */
const AgentSkillMappingModel = (sequelize: any) => {
  const AgentSkillMapping = sequelize.define(
    "agent_skill_mapping",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      skill_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      tier: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },
      weight: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },
      created_by: { type: DataTypes.INTEGER, allowNull: true },
      updated_by: { type: DataTypes.INTEGER, allowNull: true },
    },
    {
      tableName: "agent_skill_mappings",
      freezeTableName: true,
      timestamps: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  );

  AgentSkillMapping.associate = (models: any) => {
    AgentSkillMapping.belongsTo(models.user, {
      foreignKey: "user_id",
      as: "agent",
    });
    AgentSkillMapping.belongsTo(models.skill, {
      foreignKey: "skill_id",
      as: "skill",
    });
    AgentSkillMapping.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });
    AgentSkillMapping.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });
  };

  return AgentSkillMapping;
};

export default AgentSkillMappingModel;
