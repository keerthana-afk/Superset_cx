import { DataTypes } from "sequelize";

const AuthProvidersModel = (sequelize: any) => {
  const AuthProvider = sequelize.define(
    "auth_provider",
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
      config: { type: DataTypes.TEXT, allowNull: false },
      is_enabled: DataTypes.BOOLEAN,
      display_name: { type: DataTypes.STRING, unique: true },
      role_id: { type: DataTypes.INTEGER, allowNull: true },
      created_by: DataTypes.INTEGER,
      updated_by: DataTypes.INTEGER,
    },
    {
      tableName: "auth_provider",
      timestamps: true,
      underscored: true,
    },
  );
  AuthProvider.associate = (models: any) => {
    AuthProvider.belongsTo(models.role, { foreignKey: "role_id" });
  };
  return AuthProvider;
};

export default AuthProvidersModel;
