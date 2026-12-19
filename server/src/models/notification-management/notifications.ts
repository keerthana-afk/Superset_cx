import { DataTypes } from "sequelize";

const Notifications = (sequelize: any) => {
  const Notification = sequelize.define(
    "notification",
    {
      user_id: { type: DataTypes.INTEGER, allowNull: false },
      type: { type: DataTypes.STRING, allowNull: false },
      message: { type: DataTypes.STRING, allowNull: false },
      status: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      created_by: { type: DataTypes.INTEGER },
      updated_by: { type: DataTypes.INTEGER },
    },
    { timestamps: true, underscored: true, tableName: "notifications" },
  );

  Notification.associate = (models: any) => {
    Notification.belongsTo(models.user, {
      foreignKey: "user_id",
      as: "receiver",
    });

    Notification.belongsTo(models.user, {
      foreignKey: "created_by",
      as: "creator",
    });

    Notification.belongsTo(models.user, {
      foreignKey: "updated_by",
      as: "updator",
    });
  };

  return Notification;
};

export default Notifications;
