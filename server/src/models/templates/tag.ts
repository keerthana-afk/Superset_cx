import { DataTypes } from "sequelize";

const TagModel = (sequelize: any) => {
  const Tag = sequelize.define(
    "tag",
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
      name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      color: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: "#3b82f6",
      },
      created_by: { type: DataTypes.INTEGER, allowNull: true },
      updated_by: { type: DataTypes.INTEGER, allowNull: true },
    },
    {
      tableName: "tags",
      freezeTableName: true,
      timestamps: true,
      underscored: true,
    },
  );

  Tag.associate = (models: any) => {
    Tag.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });

    Tag.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });
  };

  return Tag;
};

export default TagModel;
