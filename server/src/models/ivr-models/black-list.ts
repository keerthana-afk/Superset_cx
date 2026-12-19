import { DataTypes } from "sequelize";

const BlackList = (sequelize: any) => {
  const BlackLists = sequelize.define(
    "block_caller",
    {
      bc_id: {
        type: DataTypes.BIGINT,
        autoIncrement: true,
        allowNull: false,
        primaryKey: true,
      },
      customer_number: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      block_time: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      status: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
    },
    {
      timestamps: false,
      schema: "dbo",
      tableName: "block_caller",
    },
  );
  return BlackLists;
};

export default BlackList;
