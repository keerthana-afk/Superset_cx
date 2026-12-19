import { DataTypes, Sequelize } from "sequelize";
import { getJsonGetter, getJsonSetter } from '../../../utils/core/dialect-helper';

/**
 * callbacks — Callback scheduling configuration.
 * When agents are unavailable, callers can request a return call.
 * This table stores the scheduling RULES (not individual callback requests).
 *
 * config (JSONB) — time window schedule:
 * [
 *   { "day": "Monday", "start": "08:00", "end": "17:00" },
 *   { "day": "Tuesday", "start": "08:00", "end": "17:00" }
 * ]
 *
 * callback_date (JSONB) — specific date overrides:
 * [{ "date": "2026-12-25", "is_holiday": true }]
 *
 * out_of_window options: 'reschedule' | 'cancel' | 'voicemail'
 */
const CallbackModel = (sequelize: any) => {
  const Callback = sequelize.define(
    "callback",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      callback_name: {
        type: DataTypes.STRING(100),
        allowNull: false,
        unique: true,
      },
      config: {
        type: DataTypes.TEXT,
        get: getJsonGetter('config'),
        set: getJsonSetter('config'),
        allowNull: true,
        defaultValue: [],
      },
      max_call_tries: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 3,
      },
      window_timezone: {
        type: DataTypes.STRING(50),
        allowNull: false,
        defaultValue: "Asia/Colombo",
      },
      call_interval_sec: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 300,
      },
      out_of_window: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: "reschedule",
      },
      is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      outbound_caller_id: {
        type: DataTypes.STRING(30),
        allowNull: true,
      },
      callback_date: {
        type: DataTypes.TEXT,
        get: getJsonGetter('callback_date'),
        set: getJsonSetter('callback_date'),
        allowNull: true,
        defaultValue: [],
      },
      created_by: { type: DataTypes.INTEGER, allowNull: true },
      updated_by: { type: DataTypes.INTEGER, allowNull: true },
    },
    {
      tableName: "callbacks",
      freezeTableName: true,
      timestamps: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  );

  Callback.associate = (models: any) => {
    Callback.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });
    Callback.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });
  };

  return Callback;
};

export default CallbackModel;
