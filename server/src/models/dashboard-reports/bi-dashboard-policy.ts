import { DataTypes, Sequelize } from "sequelize";

export default function BiDashboardPolicyModel(sequelize: Sequelize) {
  return sequelize.define(
    "bi_dashboard_policy",
    {
      dashboard_uuid: { type: DataTypes.STRING(36), primaryKey: true },
      grants: { type: DataTypes.TEXT, allowNull: false },
    },
    { tableName: "bi_dashboard_policies", timestamps: false },
  );
}
