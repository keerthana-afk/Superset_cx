import { DataTypes } from "sequelize";

const MenuSummary = (sequelize: any) => {
  const MenuSummaries = sequelize.define(
    "menu_summary",
    {
      Date: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      DNIS: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      Menu_Name: {
        type: DataTypes.STRING(50),
      },

      Menu_Count: {
        type: DataTypes.STRING(50),
      },
    },
    {
      timestamps: false,
      schema: "dbo",
      tableName: "menu_summary",
    },
  );
  return MenuSummaries;
};

export default MenuSummary;
