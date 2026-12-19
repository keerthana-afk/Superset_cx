import { DataTypes, Sequelize } from 'sequelize';
import { getJsonGetter, getJsonSetter } from '../../utils/core/dialect-helper';

const AnalyticsDashboards = (sequelize: any) => {
  const AnalyticsDashboard = sequelize.define(
    'analytics_dashboard',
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
      folder_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        defaultValue: null,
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
      layout_id: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      webhook_connector: {
        type: DataTypes.INTEGER,
        allowNull: true,
        defaultValue: null,
      },
      hide_billboard: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      widgets: {
        type: DataTypes.JSON,
        defaultValue: null,
        get: getJsonGetter('widgets'),
        set: getJsonSetter('widgets'),
      },
      is_default: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      visibility: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: 'public',
      },
      status: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: 'draft',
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
      tableName: 'analytics_dashboards',
      freezeTableName: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      deletedAt: 'deleted_at',
      paranoid: true,
    },
  );

  AnalyticsDashboard.associate = (models: any) => {
    
    AnalyticsDashboard.belongsTo(models.analytics_dashboard_folder, {
      foreignKey: 'folder_id',
      as: 'folder',
    });
  };

  return AnalyticsDashboard;
};

export default AnalyticsDashboards;
