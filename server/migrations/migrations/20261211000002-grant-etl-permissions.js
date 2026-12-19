"use strict";

// Gives super-admin roles the two ETL Scheduler permissions. Other roles get them
// through Roles & Permissions in the UI.
const PERMS = ["viewEtlScheduler", "manageEtlScheduler"];

module.exports = {
  async up(queryInterface) {
    const q = queryInterface.sequelize;
    const roles = await q.query("SELECT id, permissions, is_super_admin FROM roles", {
      type: q.QueryTypes.SELECT,
    });
    for (const role of roles) {
      const isSuper = role.is_super_admin === true || role.is_super_admin === 1 || role.is_super_admin === "1";
      if (!isSuper) continue;
      const current = String(role.permissions || "")
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);
      const merged = Array.from(new Set([...current, ...PERMS]));
      if (merged.length === current.length) continue;
      await q.query("UPDATE roles SET permissions = :permissions WHERE id = :id", {
        replacements: { permissions: merged.join(","), id: role.id },
      });
    }
  },

  async down(queryInterface) {
    const q = queryInterface.sequelize;
    const roles = await q.query("SELECT id, permissions FROM roles", { type: q.QueryTypes.SELECT });
    for (const role of roles) {
      const kept = String(role.permissions || "")
        .split(",")
        .map((p) => p.trim())
        .filter((p) => p && !PERMS.includes(p));
      await q.query("UPDATE roles SET permissions = :permissions WHERE id = :id", {
        replacements: { permissions: kept.join(","), id: role.id },
      });
    }
  },
};
