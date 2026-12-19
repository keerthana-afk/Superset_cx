import { DataTypes } from "sequelize";

const GeneralSettingsModel = (sequelize: any) => {
  const GeneralSettings = sequelize.define(
    "general_settings",
    {
      type: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: "general_settings_unique",
      },
      field: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: "general_settings_unique",
      },
      value: { type: DataTypes.TEXT },
      created_by: DataTypes.INTEGER,
      updated_by: DataTypes.INTEGER,
    },
    { timestamps: true, underscored: true },
  );

  GeneralSettings.associate = (models: any) => {
    GeneralSettings.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });

    GeneralSettings.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });
  };

  return GeneralSettings;
};

export default GeneralSettingsModel;
