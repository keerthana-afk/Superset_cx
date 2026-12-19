import { DataTypes } from "sequelize";

const TemplateTypeModel = (sequelize: any) => {
  const TemplateType = sequelize.define(
    "template_type",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      template_type_name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      template_type_desc: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      tableName: "template_types",
      freezeTableName: true,
      timestamps: true,
      underscored: true,
    },
  );

  TemplateType.associate = (models: any) => {
    TemplateType.hasMany(models.template, {
      foreignKey: "template_type_id",
      as: "templates",
    });
  };

  return TemplateType;
};

export default TemplateTypeModel;
