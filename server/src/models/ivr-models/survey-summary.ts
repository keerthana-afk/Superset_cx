import { DataTypes } from "sequelize";

const SurveySummary = (sequelize: any) => {
  const SurveySummary = sequelize.define(
    "survey_summary",
    {
      Date: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      DNIS: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      Survey_Name: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      Question1: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
      Average_Score1: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      Question2: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
      Average_Score2: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      Question3: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
      Average_Score3: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      Question4: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
      Average_Score4: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      Question5: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
      Average_Score5: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
    },
    {
      timestamps: false,
      schema: "dbo",
      tableName: "survey_summary",
    },
  );
  return SurveySummary;
};

export default SurveySummary;
