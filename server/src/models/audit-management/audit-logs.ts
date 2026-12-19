import { DataTypes } from "sequelize";

const AuditLogs = (sequelize: any) => {
  const AuditLog = sequelize.define(
    "audit_log",
    {
      action: { type: DataTypes.STRING, allowNull: false },
      description: { type: DataTypes.STRING, allowNull: false },
      type: { type: DataTypes.STRING, allowNull: false },
      created_by: DataTypes.INTEGER,
      updated_by: DataTypes.INTEGER,
    },
    { timestamps: true, underscored: true, tableName: "audit_logs" },
  );

  AuditLog.associate = (models: any) => {
    AuditLog.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });

    AuditLog.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });
  };

  return AuditLog;
};

export default AuditLogs;
