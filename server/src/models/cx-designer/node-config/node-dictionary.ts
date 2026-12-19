import { DataTypes } from "sequelize";
import { getJsonGetter, getJsonSetter } from '../../../utils/core/dialect-helper';

/**
 * node_dictionaries — System-wide library of available node types.
 * Defines WHAT node types exist and their default configuration.
 * channel = 'voice' for all COJ IVR nodes.
 *
 * content (JSONB) example for 'playAudio' type:
 * { "audio_file_id": null, "tts_text": null }
 *
 * content example for 'getDTMF' type:
 * { "timeout": 5, "max_digits": 1, "retries": 3, "term_char": "#" }
 */
const NodeDictionaryModel = (sequelize: any) => {
  const NodeDictionary = sequelize.define(
    "node_dictionary",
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
      type: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      content: {
        type: DataTypes.TEXT,
        get: getJsonGetter('content'),
        set: getJsonSetter('content'),
        allowNull: false,
        defaultValue: [],
      },
      channel: {
        type: DataTypes.STRING(20),
        allowNull: true,
        defaultValue: "voice",
      },
      created_by: { type: DataTypes.INTEGER, allowNull: true },
      updated_by: { type: DataTypes.INTEGER, allowNull: true },
    },
    {
      tableName: "node_dictionaries",
      freezeTableName: true,
      timestamps: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
      deletedAt: "deleted_at",
      paranoid: true,
    },
  );

  NodeDictionary.associate = (models: any) => {
    NodeDictionary.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });
    NodeDictionary.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });
  };

  return NodeDictionary;
};

export default NodeDictionaryModel;
