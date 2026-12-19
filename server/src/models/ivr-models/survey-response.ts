import { DataTypes } from "sequelize";

const SurveyResponse = (sequelize: any) => {
  const SurveyResponse = sequelize.define(
    "survey_response",
    {
      UniqueID: {
        type: DataTypes.BIGINT,
        allowNull: false,
        primaryKey: true, // Assuming UniqueID is the primary key
      },
      CreatedDate: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      EndDate: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      Duration: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      ANI: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      DNIS: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      AgentLoginId: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      SurveyName: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      SurveyID: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      Language: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      TotalNoOfQuestion: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      Type: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      ServiceName: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      Question1: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
      Answer1: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
      Score1: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      Question2: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
      Answer2: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
      Score2: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      Question3: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
      Answer3: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
      Score3: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      Question4: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
      Answer4: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
      Score4: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      Question5: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
      Answer5: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
      Score5: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      Department: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
    },
    {
      timestamps: false,
      schema: "dbo",
      tableName: "survey_response",
    },
  );
  return SurveyResponse;
};

export default SurveyResponse;
