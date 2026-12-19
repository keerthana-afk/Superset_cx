import { DataTypes } from "sequelize";

const AudioGroupsModel = (sequelize: any) => {
  const AudioGroup = sequelize.define(
    "audio_group",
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
      created_by: DataTypes.INTEGER,
      updated_by: DataTypes.INTEGER,
    },
    {
      tableName: "audio_groups",
      timestamps: true,
      underscored: true,
    },
  );
  AudioGroup.associate = (models: any) => {
    AudioGroup.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });

    AudioGroup.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });

    AudioGroup.hasMany(models.audio_file, {
      foreignKey: "audio_group_id",
      as: "audio_files",
    });
  };
  return AudioGroup;
};

export default AudioGroupsModel;
