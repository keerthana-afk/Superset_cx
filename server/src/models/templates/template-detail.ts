import { DataTypes } from "sequelize";
import { getJsonGetter, getJsonSetter } from '../../utils/core/dialect-helper';

const TemplateDetailModel = (sequelize: any) => {
  const TemplateDetail = sequelize.define(
    "template_detail",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      workspace_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      template_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      template_content_id: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      template_content_details: {
        type: DataTypes.TEXT,
        get: getJsonGetter('template_content_details'),
        set: getJsonSetter('template_content_details'),
        allowNull: false,
        defaultValue: [],
      },
      created_by: { type: DataTypes.INTEGER, allowNull: true },
      updated_by: { type: DataTypes.INTEGER, allowNull: true },
    },
    {
      tableName: "template_details",
      freezeTableName: true,
      timestamps: true,
      underscored: true,
    },
  );

  TemplateDetail.associate = (models: any) => {
    TemplateDetail.belongsTo(models.template, {
      foreignKey: "template_id",
      as: "template",
    });

    TemplateDetail.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });

    TemplateDetail.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });
  };

  return TemplateDetail;
};

export default TemplateDetailModel;
