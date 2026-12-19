'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    const tableInfo = await queryInterface.describeTable('workflow_flows');
    if (!tableInfo.is_mapped) {
      await queryInterface.addColumn('workflow_flows', 'is_mapped', {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        comment: 'True when at least one Application row references this flow. Maintained by application create/update/delete.',
      });
    }

    // Back-fill: mark any flow that already has an application row as mapped
    await queryInterface.sequelize.query(`
      UPDATE workflow_flows SET is_mapped = 1 WHERE EXISTS ( SELECT 1 FROM applications a WHERE a.flow_id = workflow_flows.flow_id )
    `);
  },

  down: async (queryInterface) => {
    const tableInfo = await queryInterface.describeTable('workflow_flows');
    if (tableInfo.is_mapped) {
      await queryInterface.removeColumn('workflow_flows', 'is_mapped');
    }
  },
};
