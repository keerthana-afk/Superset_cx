import { DataTypes, Sequelize } from 'sequelize';

const AnalyticsDashboardFolders = (sequelize: any) => {
  const AnalyticsDashboardFolder = sequelize.define(
    'analytics_dashboard_folder',
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      workspace_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null,
      },
      slide_timer_seconds: {
        type: DataTypes.INTEGER,
        allowNull: true,
        defaultValue: 10,
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      created_by: {
        type: DataTypes.INTEGER,
        allowNull: true,
        defaultValue: null,
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updated_by: {
        type: DataTypes.INTEGER,
        allowNull: true,
        defaultValue: null,
      },
    },
    {
      tableName: 'analytics_dashboard_folders',
      freezeTableName: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      deletedAt: 'deleted_at',
      paranoid: true,
    },
  );

  AnalyticsDashboardFolder.associate = (models: any) => {
    
    AnalyticsDashboardFolder.hasMany(models.analytics_dashboard, {
      foreignKey: 'folder_id',
      as: 'dashboards',
    });
  };

  return AnalyticsDashboardFolder;
};

export default AnalyticsDashboardFolders;
