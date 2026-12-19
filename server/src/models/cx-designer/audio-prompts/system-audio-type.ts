import { DataTypes } from "sequelize";
import { getJsonGetter, getJsonSetter } from '../../../utils/core/dialect-helper';

/**
 * system_audio_types — Registry of supported audio formats for IVR.
 * Seeded with: wav (8kHz/16-bit/mono), mp3 (64k), ulaw (8kHz G.711)
 *
 * configs (JSONB) example for wav:
 * { "sample_rate": 8000, "bit_depth": 16, "channels": 1 }
 */
const SystemAudioTypeModel = (sequelize: any) => {
  const SystemAudioType = sequelize.define(
    "system_audio_type",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      format: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      configs: {
        type: DataTypes.TEXT,
        get: getJsonGetter('configs'),
        set: getJsonSetter('configs'),
        allowNull: true,
      },
      created_by: { type: DataTypes.INTEGER, allowNull: true },
      updated_by: { type: DataTypes.INTEGER, allowNull: true },
    },
    {
      tableName: "system_audio_types",
      freezeTableName: true,
      timestamps: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  );

  SystemAudioType.associate = (models: any) => {
    SystemAudioType.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });
    SystemAudioType.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });
  };

  return SystemAudioType;
};

export default SystemAudioTypeModel;
