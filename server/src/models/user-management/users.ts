import { DataTypes } from "sequelize";

const UserModel = (sequelize: any) => {
  const User = sequelize.define(
    "user",
    {
      first_name: { type: DataTypes.STRING, allowNull: false },
      last_name: { type: DataTypes.STRING },
      username: { type: DataTypes.STRING, allowNull: true },
      email: {
        type: DataTypes.STRING,
        allowNull: false,
        validate: { notEmpty: true },
      },
      password: { type: DataTypes.STRING, allowNull: true },
      social_source: { type: DataTypes.STRING },
      profile_img: { type: DataTypes.STRING },
      gender: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      role_id: { type: DataTypes.INTEGER, allowNull: false },
      created_by: { type: DataTypes.INTEGER },
      updated_by: { type: DataTypes.INTEGER },
      deleted_by: { type: DataTypes.INTEGER },
    },
    {
      tableName: "users",
      timestamps: true,
      underscored: true,
      paranoid: true,
    },
  );

  User.associate = (models: any) => {
    User.belongsTo(models.role, { foreignKey: "role_id", as: "role" });

    User.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });

    User.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });

    User.belongsTo(models.user, {
      foreignKey: "deleted_by",
      as: "deletor",
    });
  };

  return User;
};

export default UserModel;
