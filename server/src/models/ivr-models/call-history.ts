import { DataTypes } from "sequelize";

const CallHistory = (sequelize: any) => {
  const CallHistories = sequelize.define(
    "callhistory",
    {
      ch_id: {
        type: DataTypes.BIGINT,
        allowNull: false,
        primaryKey: true,
      },
      str_app_name: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      str_ucid: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      str_dnis: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      str_cli: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      str_callend_reason: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      dt_start_time: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      dt_end_time: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      str_call_duration: {
        type: DataTypes.STRING(25),
        allowNull: false,
      },
      str_exit_location: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      str_menu_traverse_path: {
        type: DataTypes.TEXT, // -1 in SQL Server maps to TEXT
        allowNull: false,
      },
      str_transfer_vdn: {
        type: DataTypes.STRING(25),
        allowNull: true,
      },
      str_preffered_language: {
        type: DataTypes.STRING(25),
        allowNull: false,
      },
      str_mpp_sessionid: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      str_skill_name: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      str_appserver: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      Level_Overflow: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      transferred_level: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      UUI: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
    },
    {
      timestamps: false,
      schema: "dbo",
      tableName: "callhistory",
    },
  );
  return CallHistories;
};

export default CallHistory;
