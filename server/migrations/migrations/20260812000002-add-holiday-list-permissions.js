'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Append viewHolidayList,createHolidayList,updateHolidayList,deleteHolidayList to all existing roles
    const newPermissions = ['viewHolidayList', 'createHolidayList', 'updateHolidayList', 'deleteHolidayList'];

    const roles = await queryInterface.sequelize.query(
      `SELECT id, permissions FROM roles;`,
      { type: Sequelize.QueryTypes.SELECT }
    );

    for (const role of roles) {
      let currentPerms = role.permissions ? role.permissions.split(',') : [];
      let updated = false;

      for (const p of newPermissions) {
        if (!currentPerms.includes(p)) {
          currentPerms.push(p);
          updated = true;
        }
      }

      if (updated) {
        await queryInterface.sequelize.query(
          `UPDATE roles SET permissions = :perms WHERE id = :id;`,
          {
            replacements: { perms: currentPerms.join(','), id: role.id },
            type: Sequelize.QueryTypes.UPDATE,
          }
        );
      }
    }
  },

  async down(queryInterface, Sequelize) {
    // Remove holiday list permissions if rolling back
    const newPermissions = ['viewHolidayList', 'createHolidayList', 'updateHolidayList', 'deleteHolidayList'];

    const roles = await queryInterface.sequelize.query(
      `SELECT id, permissions FROM roles;`,
      { type: Sequelize.QueryTypes.SELECT }
    );

    for (const role of roles) {
      let currentPerms = role.permissions ? role.permissions.split(',') : [];
      let updatedPerms = currentPerms.filter((p) => !newPermissions.includes(p));

      await queryInterface.sequelize.query(
        `UPDATE roles SET permissions = :perms WHERE id = :id;`,
        {
          replacements: { perms: updatedPerms.join(','), id: role.id },
          type: Sequelize.QueryTypes.UPDATE,
        }
      );
    }
  },
};
