import { DataTypes, Sequelize } from 'sequelize';
import { getJsonGetter, getJsonSetter } from '../../utils/core/dialect-helper';

const AnalyticsViews = (sequelize: any) => {
  const AnalyticsView = sequelize.define(
    'analytics_view',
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
      type_of_view: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      type_of_data: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      websocket_connector: {
        type: DataTypes.INTEGER,
        allowNull: true,
        defaultValue: null,
      },
      campaign_id: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null,
      },
      measures: {
        type: DataTypes.JSON,
        defaultValue: null,
        get: getJsonGetter('measures'),
        set: getJsonSetter('measures'),
      },
      is_default: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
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
      tableName: 'analytics_views',
      freezeTableName: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      deletedAt: 'deleted_at',
      paranoid: true,
    },
  );

  AnalyticsView.associate = (models: any) => {
    
    AnalyticsView.belongsTo(models.analytics_view_folder, {
      foreignKey: 'folder_id',
      as: 'folder',
    });
  };

  return AnalyticsView;
};

export default AnalyticsViews;
