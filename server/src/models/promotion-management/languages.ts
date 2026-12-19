import { DataTypes } from "sequelize";

const Language = (sequelize: any) => {
  const Languages = sequelize.define(
    "language",
    {
      name: { type: DataTypes.STRING, allowNull: false },
      language_code: { type: DataTypes.STRING, allowNull: false },
      created_by: { type: DataTypes.INTEGER },
      updated_by: { type: DataTypes.INTEGER },
    },
    {
      tableName: "languages",
      timestamps: true,
      underscored: true,
    },
  );

  Languages.associate = (models: any) => {
    Languages.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });

    Languages.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });

    Languages.hasMany(models.audio_file, {
      foreignKey: "language_id",
      as: "audio_files",
    });
  };

  return Languages;
};

export default Language;
