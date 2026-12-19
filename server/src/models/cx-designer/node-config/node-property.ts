import { DataTypes } from "sequelize";

/**
 * node_properties — Configurable property schema for node types.
 * Drives the properties panel UI in the CX Designer.
 *
 * property_type  : UI control type → 'input' | 'select' | 'textarea' | 'toggle' | 'number'
 * property_data_type : value type → 'string' | 'integer' | 'boolean'
 *
 * Example row:
 * property='audio_file_id', property_type='select', property_label='Audio File',
 * property_data_type='integer', channel='voice'
 */
const NodePropertyModel = (sequelize: any) => {
  const NodeProperty = sequelize.define(
    "node_property",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      property: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      property_type: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      property_label: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      property_data_type: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      property_value: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      property_description: {
        type: DataTypes.TEXT,
        allowNull: true,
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
      tableName: "node_properties",
      freezeTableName: true,
      timestamps: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
      deletedAt: "deleted_at",
      paranoid: true,
    },
  );

  NodeProperty.associate = (models: any) => {
    NodeProperty.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });
    NodeProperty.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });
  };

  return NodeProperty;
};

export default NodePropertyModel;
