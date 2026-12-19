import { DataTypes } from "sequelize";

const CallSummary = (sequelize: any) => {
  const CallSummaries = sequelize.define(
    "call_summary",
    {
      Date: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      DNIS: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      Total_Calls_Received_in_IVR: {
        type: DataTypes.STRING(50),
      },

      Caller_Disconnected_Call_Count: {
        type: DataTypes.STRING(50),
      },
      Caller_Disconnected_Call_Percentage: {
        type: DataTypes.STRING(50),
      },
      Caller_Disconnected_Call_AHT: {
        type: DataTypes.STRING(50),
      },

      IVR_Disconnected_Call_Count: {
        type: DataTypes.STRING(50),
      },
      IVR_Disconnected_Call_Percentage: {
        type: DataTypes.STRING(50),
      },
      IVR_Disconnected_Call_AHT: {
        type: DataTypes.STRING(50),
      },

      Transferred_Call_Count: {
        type: DataTypes.STRING(50),
      },
      Transferred_Call_Percentage: {
        type: DataTypes.STRING(50),
      },
      Transferred_Call_AHT: {
        type: DataTypes.STRING(50),
      },

      Overflow_Call_Count: {
        type: DataTypes.STRING(50),
      },
      Overflow_Call_Percentage: {
        type: DataTypes.STRING(50),
      },
    },
    {
      timestamps: false,
      schema: "dbo",
      tableName: "call_summary",
    },
  );
  return CallSummaries;
};

export default CallSummary;
