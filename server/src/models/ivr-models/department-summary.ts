import { DataTypes } from "sequelize";

const DepartmentSummary = (sequelize: any) => {
  const DepartmentSummaries = sequelize.define(
    "department_summary",
    {
      summary_date: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      DNIS: {
        type: DataTypes.STRING(50),
      },
      department: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      total_calls: {
        type: DataTypes.STRING(50),
      },

      caller_disconnected_calls: {
        type: DataTypes.STRING(50),
      },
      caller_disconnected_percentage: {
        type: DataTypes.STRING(50),
      },
      caller_disconnected_aht: {
        type: DataTypes.STRING(50),
      },

      ivr_disconnected_calls: {
        type: DataTypes.STRING(50),
      },
      ivr_disconnected_percentage: {
        type: DataTypes.STRING(50),
      },
      ivr_disconnected_aht: {
        type: DataTypes.STRING(50),
      },

      transferred_calls: {
        type: DataTypes.STRING(50),
      },
      transferred_percentage: {
        type: DataTypes.STRING(50),
      },
      transferred_aht: {
        type: DataTypes.STRING(50),
      },
    },
    {
      timestamps: false,
      schema: "dbo",
      tableName: "department_summary",
    },
  );
  return DepartmentSummaries;
};

export default DepartmentSummary;
