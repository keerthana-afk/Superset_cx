'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // Check if the column already exists
    const tableInfo = await queryInterface.describeTable('applications');
    if (!tableInfo.od_middleware_id) {
      await queryInterface.addColumn('applications', 'od_middleware_id', {
        type: Sequelize.INTEGER,
        allowNull: true,
      });
    }
  },

  down: async (queryInterface, Sequelize) => {
    const tableInfo = await queryInterface.describeTable('applications');
    if (tableInfo.od_middleware_id) {
      await queryInterface.removeColumn('applications', 'od_middleware_id');
    }
  }
};
