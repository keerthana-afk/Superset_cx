import { DataTypes } from "sequelize";

const RoleModel = (sequelize: any) => {
  const Role = sequelize.define(
    "role",
    {
      name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      permissions: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      is_super_admin: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      created_by: { type: DataTypes.INTEGER },
      updated_by: { type: DataTypes.INTEGER },
    },
    { tableName: "roles", timestamps: true, underscored: true },
  );

  Role.associate = (models: any) => {
    Role.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });

    Role.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });
  };

  return Role;
};

export default RoleModel;
