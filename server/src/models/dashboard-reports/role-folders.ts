import { DataTypes } from "sequelize";

const RoleFolderModel = (sequelize: any) => {
  const RoleFolder = sequelize.define(
    "role_folder",
    {
      role_id: { type: DataTypes.INTEGER, allowNull: false },
      folder_id: { type: DataTypes.INTEGER, allowNull: false },
      created_by: { type: DataTypes.INTEGER },
      updated_by: { type: DataTypes.INTEGER },
    },
    {
      tableName: "role_folders",
      timestamps: true,
      underscored: true,
    }
  );

  RoleFolder.associate = (models: any) => {
    RoleFolder.belongsTo(models.role, { foreignKey: "role_id", as: "role" });
    RoleFolder.belongsTo(models.report_folder, { foreignKey: "folder_id", as: "folder" });
    RoleFolder.belongsTo(models.user, { foreignKey: "created_by", as: "creator" });
    RoleFolder.belongsTo(models.user, { foreignKey: "updated_by", as: "updator" });
  };

  return RoleFolder;
};

export default RoleFolderModel;
