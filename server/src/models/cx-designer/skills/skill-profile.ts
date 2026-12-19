import { DataTypes } from "sequelize";
import { getJsonGetter, getJsonSetter } from '../../../utils/core/dialect-helper';

/**
 * skill_profiles — Routing behaviour template for a category of skills.
 * Defines HOW calls are routed when transferred to a skill.
 *
 * config (JSONB) example:
 * {
 *   "priority": 1,
 *   "max_wait_time": 300,
 *   "overflow_skill_id": 5,
 *   "announcement_interval": 60
 * }
 */
const SkillProfileModel = (sequelize: any) => {
  const SkillProfile = sequelize.define(
    "skill_profile",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      name: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
      config: {
        type: DataTypes.TEXT,
        get: getJsonGetter('config'),
        set: getJsonSetter('config'),
        allowNull: false,
        defaultValue: {},
      },
      created_by: { type: DataTypes.INTEGER, allowNull: true },
      updated_by: { type: DataTypes.INTEGER, allowNull: true },
    },
    {
      tableName: "skill_profiles",
      freezeTableName: true,
      timestamps: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  );

  SkillProfile.associate = (models: any) => {
    SkillProfile.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });
    SkillProfile.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });
    SkillProfile.hasMany(models.skill, {
      foreignKey: "skill_profile_id",
      as: "skills",
    });
  };

  return SkillProfile;
};

export default SkillProfileModel;
