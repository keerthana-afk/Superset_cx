import { DataTypes } from "sequelize";
import audioFiles from "../../resolvers/promotion-management/audio-files";

const AudioFiles = (sequelize: any) => {
  const AudioFiles = sequelize.define(
    "audio_file",

    {
      file_name: { type: DataTypes.STRING, allowNull: false },
      file_path: {
        type: DataTypes.STRING(1024),
        allowNull: false,
      },
      audio_group_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      file_size: { type: DataTypes.BIGINT, allowNull: false },
      duration_seconds: { type: DataTypes.INTEGER },
      language_id: { type: DataTypes.INTEGER, allowNull: false },
      mime_type: { type: DataTypes.STRING, allowNull: false },
      created_by: { type: DataTypes.INTEGER, allowNull: false },
      updated_by: { type: DataTypes.INTEGER, allowNull: true },
    },
    {
      tableName: "audio_files",
      timestamps: true,
      underscored: true,
    },
  );

  AudioFiles.associate = (models: any) => {
    AudioFiles.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });

    AudioFiles.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });

    AudioFiles.belongsTo(models.language, {
      foreignKey: "language_id",
    });
    AudioFiles.belongsTo(models.audio_group, {
      foreignKey: "audio_group_id",
      as: "audio_group",
    });
  };
  return AudioFiles;
};
export default AudioFiles;
