import { DataTypes } from "sequelize";
import { getJsonGetter, getJsonSetter } from '../../utils/core/dialect-helper';

const TemplateModel = (sequelize: any) => {
  const Template = sequelize.define(
    "template",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      workspace_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      template_type_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      template_name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      template_data: {
        type: DataTypes.TEXT,
        get: getJsonGetter('template_data'),
        set: getJsonSetter('template_data'),
        allowNull: false,
        defaultValue: {},
      },
      template_tags: {
        type: DataTypes.TEXT,
        get: getJsonGetter('template_tags'),
        set: getJsonSetter('template_tags'),
        allowNull: false,
        defaultValue: {},
      },
      template_enabled: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      created_by: { type: DataTypes.INTEGER, allowNull: true },
      updated_by: { type: DataTypes.INTEGER, allowNull: true },
    },
    {
      tableName: "templates",
      freezeTableName: true,
      timestamps: true,
      underscored: true,
    },
  );

  Template.associate = (models: any) => {
    Template.belongsTo(models.template_type, {
      foreignKey: "template_type_id",
      as: "template_type",
    });

    Template.hasMany(models.template_detail, {
      foreignKey: "template_id",
      as: "template_details",
    });

    Template.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });

    Template.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });
  };

  return Template;
};

export default TemplateModel;
