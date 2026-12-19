import { GraphQLError } from "graphql";
import models from "../../models";

export type DashboardActor = { canManage: boolean; roleId?: number; userId?: number };
export type RoleGrant = { roleId: number; canFilter: boolean; canDownload: boolean };

export const dashboardForbidden = (message = "You don't have access to this dashboard") =>
  new GraphQLError(message, { extensions: { code: "FORBIDDEN" } });

export function dashboardUuid(value: unknown): string {
  if (typeof value !== "string" || !/^[a-f0-9-]{36}$/i.test(value)) {
    throw new GraphQLError("The BI engine did not return a dashboard UUID", {
      extensions: { code: "BI_ERROR" },
    });
  }
  return value.toLowerCase();
}

export function dashboardAccess(actor: DashboardActor, grants: RoleGrant[] | null) {
  if (actor.canManage) return { canView: true, canFilter: true, canDownload: true };
  if (grants === null) return { canView: true, canFilter: true, canDownload: false };
  const grant = grants.find(({ roleId }) => roleId === actor.roleId);
  return {
    canView: !!grant,
    canFilter: grant?.canFilter === true,
    canDownload: grant?.canDownload === true,
  };
}

export async function getDashboardPolicy(uuid: string): Promise<RoleGrant[] | null> {
  const policy = await models.bi_dashboard_policy.findByPk(uuid);
  return policy ? JSON.parse(policy.grants) : null;
}

export async function dashboardPolicies() {
  const policies = await models.bi_dashboard_policy.findAll({ raw: true });
  return new Map<string, RoleGrant[]>(
    policies.map((policy: { dashboard_uuid: string; grants: string }) => [
      policy.dashboard_uuid,
      JSON.parse(policy.grants),
    ]),
  );
}

export async function dashboardRoleOptions(): Promise<{ id: number; name: string }[]> {
  const roles = await models.role.findAll({
    attributes: ["id", "name", "permissions"],
    order: [["name", "ASC"]],
    raw: true,
  });
  return roles.flatMap((role: { id: number; name: string; permissions: string }) => {
    const permissions = role.permissions.split(",").map((value) => value.trim());
    return permissions.includes("viewDashboardReports") && !permissions.includes("manageDashboardReports")
      ? [{ id: role.id, name: role.name }]
      : [];
  });
}

export async function saveDashboardPolicy(uuid: string, restricted: boolean, grants: RoleGrant[]) {
  if (!restricted) {
    await models.bi_dashboard_policy.destroy({ where: { dashboard_uuid: uuid } });
    return;
  }

  const eligible = new Set((await dashboardRoleOptions()).map(({ id }) => id));
  const savedGrants = new Map<number, RoleGrant>();
  for (const { roleId, canFilter, canDownload } of grants) {
    if (!eligible.has(roleId) || savedGrants.has(roleId)) {
      throw new GraphQLError("Choose each eligible dashboard viewer role only once", {
        extensions: { code: "BAD_USER_INPUT" },
      });
    }
    savedGrants.set(roleId, { roleId, canFilter, canDownload });
  }
  await models.bi_dashboard_policy.upsert({
    dashboard_uuid: uuid,
    grants: JSON.stringify([...savedGrants.values()]),
  });
}
