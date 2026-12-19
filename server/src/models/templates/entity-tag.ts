import { DataTypes } from "sequelize";

const EntityTagModel = (sequelize: any) => {
  const EntityTag = sequelize.define(
    "entity_tag",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      tag_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      entity_type: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      entity_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      created_by: { type: DataTypes.INTEGER, allowNull: true },
    },
    {
      tableName: "entity_tags",
      freezeTableName: true,
      timestamps: true,
      updatedAt: false,
      underscored: true,
    },
  );

  EntityTag.associate = (models: any) => {
    EntityTag.belongsTo(models.tag, {
      foreignKey: "tag_id",
      as: "tag",
    });
  };

  return EntityTag;
};

export default EntityTagModel;
