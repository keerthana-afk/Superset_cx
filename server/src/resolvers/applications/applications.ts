import { GraphQLError } from "graphql";
import { Op } from "sequelize";
import { LIKE_OP } from '../../utils/core/dialect-helper';
import axios from "axios";
import * as https from "https";

// ── is_mapped sync helper ─────────────────────────────────────────────────────
// Recalculates is_mapped for a specific flow_id based on the live application table.
// Call this after ANY application create / update / delete that touches flow_id.
async function syncIsMapped(flowId: number | null | undefined, models: any): Promise<void> {
  if (!flowId) return;
  try {
    const count = await models.application.count({ where: { flow_id: flowId } });
    await models.workflow_flow.update(
      { is_mapped: count > 0 },
      { where: { flow_id: flowId } }
    );
  } catch (err: any) {
    // Never block the main operation — just log
    console.warn(`[is_mapped] sync failed for flow_id=${flowId}:`, err.message);
  }
}

// ── DNIS overlap helper ───────────────────────────────────────────────────────
function parseDnisRange(val: string): { start: number; end: number } | null {
  const trimmed = String(val || "").trim();
  if (trimmed.includes("-")) {
    const [s, e] = trimmed.split("-").map((v) => parseInt(v.trim(), 10));
    if (!isNaN(s) && !isNaN(e) && s <= e) return { start: s, end: e };
    return null;
  }
  const n = parseInt(trimmed, 10);
  if (!isNaN(n)) return { start: n, end: n };
  return null;
}


function dnisOverlaps(a: string, b: string): boolean {
  const ra = parseDnisRange(a);
  const rb = parseDnisRange(b);
  if (!ra || !rb) return false;
  return ra.start <= rb.end && ra.end >= rb.start;
}

function findDnisConflict(newDnis: string[], otherApps: any[]): string | null {
  for (const incoming of newDnis) {
    for (const app of otherApps) {
      for (const d of (app.dnis || [])) {
        if (dnisOverlaps(incoming, d)) {
          const flowName = app.workflow_flow?.flow_name || "Unknown Flow";
          return `DNIS "${incoming}" overlaps with existing "${d}" in application "${app.app_name}" (Flow: "${flowName}")`;
        }
      }
    }
  }
  return null;
}

// ── DNIS range expander ──────────────────────────────────────────────────────
// Converts stored DNIS array (which may contain ranges like "1000-1005") into
// a flat array of individual number strings that AgnoCon App Server expects.
function expandDnisArray(dnis: string[]): string[] {
  const result: string[] = [];
  for (const entry of (dnis || [])) {
    const trimmed = String(entry).trim();
    if (trimmed.includes('-')) {
      const [s, e] = trimmed.split('-').map((v) => parseInt(v.trim(), 10));
      if (!isNaN(s) && !isNaN(e) && s <= e) {
        for (let i = s; i <= e; i++) {
          result.push(String(i));
        }
        continue;
      }
    }
    // Single number or non-parseable — push as-is
    result.push(trimmed);
  }
  return result;
}

// ── App Server call helper ────────────────────────────────────────────────────
async function callAppServer(
  serverUrl: string,
  path: string,
  method: string,
  apiKey: string,
  body: any,
  verifySSL: boolean,
  passThroughStatus = false
) {
  const agent = new https.Agent({ rejectUnauthorized: verifySSL !== false });
  const fullUrl = serverUrl.replace(/\/+$/, "") + path;

  const res = await axios({
    method: method || "POST",
    url: fullUrl,
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    data: body,
    httpsAgent: agent,
    timeout: 10000,
    validateStatus: () => true, // Never throw on HTTP status — handle it ourselves
  });


  if (res.status === 401) {
    throw new Error(`Authentication failed (401) on ${fullUrl} — check your API key`);
  }
  if (!passThroughStatus && res.status === 404) {
    // 404 means the workflow JSON file hasn't been published to the App Server yet
    throw new Error(`Not found (404) on ${fullUrl} — the workflow JSON file does not exist on the App Server yet. Click "Publish Flow" first, then retry Check Status or Pull from App Server.`);
  }
  if (!passThroughStatus && res.status >= 500) {
    throw new Error(`Server error (${res.status}) on ${fullUrl}: ${res.data?.message || res.data?.StatusDescription || ''}`);
  }

  return { data: res.data, status: res.status, url: serverUrl };
}

// Calls the connector "Delete DNIS and Flow" endpoint. Skips when the
// connector, pool, or endpoint is not available so a local delete still works.
async function deleteApplicationOnAppServer(app: any, context: any): Promise<{ skipped?: boolean; blocked?: boolean; message?: string }> {
  let providerRecord = null;
  if (app.od_middleware_id) {
    providerRecord = await context.models.auth_provider.findByPk(app.od_middleware_id);
  } else {
    providerRecord = await context.models.auth_provider.findOne({
      where: { name: "application_server" },
    });
  }
  if (!providerRecord) return { skipped: true };

  const serverConfig = JSON.parse(providerRecord.config || "{}");
  if (serverConfig.deleteApplicationAndFlowEnabled === false) return { skipped: true };

  const { apiKey, serverPools = [] } = serverConfig;
  if (!apiKey) return { skipped: true };

  const pool = serverPools.find((p: any) => p.poolId === app.od_middleware_pool_id);
  if (!pool?.serverUrls?.length) return { skipped: true };

  const endpointName = "deleteApplicationAndFlow";
  const savedUrl = serverConfig[`${endpointName}Url`];
  const endpointUrl = (savedUrl && String(savedUrl).trim())
    ? String(savedUrl).trim()
    : "/CustomerIntegrationService/deleteApplicationAndFlow";
  const endpointMethod = serverConfig[`${endpointName}Method`] || "POST";
  const verifySSL = serverConfig.tlsRejectUnauthorized !== false;

  const defaultMappings = [
    { sourceField: "app_id", targetField: "appid" },
    { sourceField: "flow_name", targetField: "flowname" },
  ];
  const userMappings = (serverConfig.fieldMappings || {})[endpointName];
  const fieldMappings: any[] = (userMappings && userMappings.length > 0) ? userMappings : defaultMappings;

  const sourceData: any = {
    app_id: String(app.id),
    app_name: app.app_name,
    flow_id: app.flow_id ? String(app.flow_id) : undefined,
    flow_name: app.workflow_flow?.flow_name,
  };
  const payload: any = {};
  fieldMappings.forEach((m: any) => {
    if (m.sourceField && m.targetField && sourceData[m.sourceField] !== undefined) {
      payload[m.targetField] = sourceData[m.sourceField];
    }
  });

  const results = await Promise.allSettled(
    pool.serverUrls.map((url: string) =>
      callAppServer(url, endpointUrl, endpointMethod, apiKey, payload, verifySSL, true)
    )
  );

  const rejected = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
  if (rejected.length > 0) {
    const reasons = rejected.map((r) => r.reason?.message || "Unknown error").join("; ");
    return { blocked: true, message: reasons };
  }

  const fulfilled = results.filter((r) => r.status === "fulfilled") as PromiseFulfilledResult<any>[];
  const serverError = fulfilled.find((r) => Number(r.value?.status) >= 500);
  if (serverError) {
    const body = serverError.value?.data || {};
    return {
      blocked: true,
      message: body.message || body.StatusDescription || `Server error (${serverError.value.status})`,
    };
  }

  const messages = fulfilled
    .map((r) => r.value?.data?.message || r.value?.data?.StatusDescription)
    .filter(Boolean);
  return { message: messages[0] };
}

export default {
  Query: {
    applications: async (_: any, args: any, context: any) => {
      try {
        const { limit = 20, offset = 0, searchText } = args;
        const where: any = {};
        if (searchText) {
          where.app_name = { [LIKE_OP]: `%${searchText}%` };
        }
        const { count, rows } = await context.models.application.findAndCountAll({
          where,
          limit,
          offset,
          order: [["created_at", "DESC"]],
          include: [
            { model: context.models.workflow_flow, as: "workflow_flow", attributes: ["flow_id", "flow_name", "status"] },
            { model: context.models.workflow_version, as: "workflow_version", attributes: ["version_id", "version_name", "is_current"] },
          ],
        });
        return { totalCount: count, list: rows };
      } catch (error: any) {
        console.error("[Applications] Failed to fetch:", error.message);
        throw new GraphQLError("Failed to fetch applications", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },

    getWorkflowsForApps: async (_: any, __: any, context: any) => {
      try {
        const flows = await context.models.workflow_flow.findAll({
          where: { workflow_type_id: 1 }, // Voice only
          attributes: ["flow_id", "flow_name"],
          order: [["flow_name", "ASC"]],
        });
        return flows.map((f: any) => ({ label: f.flow_name, value: f.flow_id }));
      } catch (error: any) {
        console.error("[Applications] Failed to fetch workflows:", error.message);
        throw new GraphQLError("Failed to fetch workflows", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },

    getWorkflowVersionsForApps: async (_: any, { flowId }: any, context: any) => {
      try {
        const versions = await context.models.workflow_version.findAll({
          where: { flow_id_pk: flowId, deleted_at: null },
          order: [["created_at", "DESC"]],
        });
        return versions.map((v: any) => ({
          label: `${v.version_name}${v.is_current ? " (Current)" : ""}`,
          value: v.version_id,
          is_current: v.is_current,
        }));
      } catch (error: any) {
        console.error("Failed to fetch versions:", error);
        throw new GraphQLError("Failed to fetch workflow versions");
      }
    },

    // ── AgnoCon Middleware Compatibility Query ──
    getAllInternalDialingApplications: async (_: any, args: any, context: any) => {
      try {
        const apps = await context.models.application.findAll({
          include: [
            {
              model: context.models.workflow_flow,
              as: "workflow_flow",
              required: false,
              include: [{ model: context.models.workflow_type, as: "workflow_type", required: false }]
            },
            {
              model: context.models.workflow_version,
              as: "workflow_version",
              required: false,
            }
          ],
          order: [["id", "DESC"]],
        });

        const list = apps.map((appRaw: any) => {
          const app = appRaw.get({ plain: true });
          return {
            app_id: app.id,
            workspace_id: null,
            app_name: app.app_name,
            app_enabled: app.app_enabled,
            workflow_type_id: app.workflow_flow?.workflow_type_id || null,
            workflow_id: app.flow_id,
            workflow_version_id: app.version_id,
            routing_type: app.routing_type,
            application_url: app.application_url,
            config: null,
            medium_type: null,
            digital_profile_id: null,
            short_code: null,
            created_at: app.created_at,
            created_by: app.created_by,
            updated_at: app.updated_at,
            updated_by: app.updated_by,
            workflow_type: app.workflow_flow?.workflow_type || null,
            workflow: app.workflow_flow || null,
            workflow_version: app.workflow_version || null,
            digital_profile: {},
          };
        });

        return {
          total: list.length,
          list,
        };
      } catch (error: any) {
        console.error("Failed to fetch middleware applications:", error);
        throw new GraphQLError("Failed to fetch middleware applications");
      }
    },

    internalDialingApplications: async (_: any, args: any, context: any) => {
      try {
        const { limit = 10, offset = 0, searchText } = args;
        const where: any = {};
        if (searchText) {
          where.app_name = { [LIKE_OP]: `%${searchText}%` };
        }

        const { rows, count } = await context.models.application.findAndCountAll({
          where,
          limit,
          offset,
          include: [
            {
              model: context.models.workflow_flow,
              as: "workflow_flow",
              required: false,
              include: [{ model: context.models.workflow_type, as: "workflow_type", required: false }]
            },
            {
              model: context.models.workflow_version,
              as: "workflow_version",
              required: false,
            }
          ],
          order: [["id", "DESC"]],
        });

        const list = rows.map((appRaw: any) => {
          const app = appRaw.get({ plain: true });
          return {
            app_id: app.id,
            workspace_id: null,
            app_name: app.app_name,
            app_enabled: app.app_enabled,
            workflow_type_id: app.workflow_flow?.workflow_type_id || null,
            workflow_id: app.flow_id,
            workflow_version_id: app.version_id,
            routing_type: app.routing_type,
            application_url: app.application_url,
            config: null,
            medium_type: null,
            digital_profile_id: null,
            short_code: null,
            created_at: app.created_at,
            created_by: app.created_by,
            updated_at: app.updated_at,
            updated_by: app.updated_by,
            workflow_type: app.workflow_flow?.workflow_type || null,
            workflow: app.workflow_flow || null,
            workflow_version: app.workflow_version || null,
            digital_profile: {},
          };
        });

        return {
          total: count,
          list,
        };
      } catch (error: any) {
        console.error("Failed to fetch paginated middleware applications:", error);
        throw new GraphQLError("Failed to fetch paginated middleware applications");
      }
    },
  },

  Mutation: {
    createApplication: async (_: any, args: any, context: any) => {
      try {
        const { app_name, flow_id, version_id, routing_type, application_url, app_enabled, od_middleware_id, od_middleware_pool_id, dnis = [] } = args;
        const userId = context?.user?.id ?? null;
        console.log(`[Applications] Creating application "${app_name}"`);

        // Validate Duplicate App Name
        const duplicateCheck = await context.models.application.findOne({
          where: { app_name: { [LIKE_OP]: app_name } }
        });
        if (duplicateCheck) {
          throw new GraphQLError(`An application with the name "${app_name}" already exists.`, { extensions: { code: "BAD_USER_INPUT" } });
        }

        // Validate DNIS overlap
        if (dnis.length > 0) {
          const others = await context.models.application.findAll({
            attributes: ["app_name", "dnis"],
            include: [{
              model: context.models.workflow_flow,
              as: "workflow_flow",
              attributes: ["flow_name"]
            }]
          });
          const conflict = findDnisConflict(dnis, others);
          if (conflict) {
            throw new GraphQLError(conflict, { extensions: { code: "BAD_USER_INPUT" } });
          }
        }

        const app = await context.models.application.create({
          app_name, flow_id, version_id,
          routing_type: routing_type || "application",
          application_url: application_url || null,
          app_enabled: app_enabled !== false,
          od_middleware_id: od_middleware_id || null,
          od_middleware_pool_id: od_middleware_pool_id || null,
          dnis,
          created_by: userId, updated_by: userId,
        });
        console.log(`[Applications] ✅ Created id=${app.id}`);
        // Sync is_mapped on the referenced workflow
        await syncIsMapped(flow_id, context.models);
        // Audit log — include all key fields set at creation
        try {
          const linkedFlow = flow_id ? await context.models.workflow_flow.findByPk(flow_id) : null;
          const linkedVer = version_id ? await context.models.workflow_version.findByPk(version_id) : null;
          const details: string[] = [];
          if (linkedFlow) details.push(`Workflow: "${linkedFlow.flow_name}"`);
          if (linkedVer) details.push(`Version: "${linkedVer.version_name}"`);
          if (dnis && dnis.length > 0) details.push(`DNIS: [${dnis.join(", ")}]`);
          if (routing_type) details.push(`Routing: ${routing_type}`);
          if (application_url) details.push(`URL: ${application_url}`);
          await context.models.audit_log.create({
            action: "Application Created",
            description: `Application "${app_name}" created. ${details.join(" | ")}`,
            type: "workflows",
            created_by: userId,
            updated_by: userId,
          });
        } catch (_) {}
        return { success: true, message: "Application created successfully", id: app.id };
      } catch (error: any) {
        console.error("[Applications] Create failed:", error.message);
        throw new GraphQLError(error.message || "Failed to create application", {
          extensions: { code: error.extensions?.code || "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },

    updateApplication: async (_: any, args: any, context: any) => {
      try {
        const { id, app_name, flow_id, version_id, routing_type, application_url, app_enabled, od_middleware_id, od_middleware_pool_id, dnis } = args;
        const userId = context?.user?.id ?? null;
        const app = await context.models.application.findByPk(id);
        if (!app) throw new GraphQLError("Application not found", { extensions: { code: "NOT_FOUND" } });

        // Validate Duplicate App Name
        if (app_name !== undefined && app_name.trim() !== "") {
          const duplicateCheck = await context.models.application.findOne({
            where: { 
              app_name: { [LIKE_OP]: app_name },
              id: { [Op.ne]: id } 
            }
          });
          if (duplicateCheck) {
            throw new GraphQLError(`An application with the name "${app_name}" already exists.`, { extensions: { code: "BAD_USER_INPUT" } });
          }
        }

        // Validate DNIS overlap excluding self
        if (dnis && dnis.length > 0) {
          const others = await context.models.application.findAll({
            where: { id: { [Op.ne]: id } },
            attributes: ["app_name", "dnis"],
            include: [{
              model: context.models.workflow_flow,
              as: "workflow_flow",
              attributes: ["flow_name"]
            }]
          });
          const conflict = findDnisConflict(dnis, others);
          if (conflict) {
            throw new GraphQLError(conflict, { extensions: { code: "BAD_USER_INPUT" } });
          }
        }

        await app.update({
          ...(app_name !== undefined && { app_name }),
          ...(flow_id !== undefined && { flow_id }),
          ...(version_id !== undefined && { version_id }),
          ...(routing_type !== undefined && { routing_type }),
          ...(application_url !== undefined && { application_url }),
          ...(app_enabled !== undefined && { app_enabled }),
          ...(od_middleware_id !== undefined && { od_middleware_id }),
          ...(od_middleware_pool_id !== undefined && { od_middleware_pool_id }),
          ...(dnis !== undefined && { dnis }),
          updated_by: userId,
        });
        console.log(`[Applications] ✅ Updated id=${id}`);
        // Audit log — diff-based: report only what actually changed
        try {
          const currentAppName = app_name !== undefined ? app_name : app.app_name;
          const changes: string[] = [];

          if (app_name !== undefined && app_name !== app.app_name)
            changes.push(`Name: "${app.app_name}" → "${app_name}"`);

          if (flow_id !== undefined && flow_id !== app.flow_id) {
            const oldFlow = app.flow_id ? await context.models.workflow_flow.findByPk(app.flow_id) : null;
            const newFlow = flow_id ? await context.models.workflow_flow.findByPk(flow_id) : null;
            changes.push(`Workflow: "${oldFlow?.flow_name || app.flow_id}" → "${newFlow?.flow_name || flow_id}"`);
          } else if (flow_id !== undefined) {
            // flow unchanged — include it as context
            const linkedFlow = await context.models.workflow_flow.findByPk(flow_id);
            if (linkedFlow) changes.push(`Workflow: "${linkedFlow.flow_name}"`);
          }

          if (version_id !== undefined && version_id !== app.version_id) {
            const oldVer = app.version_id ? await context.models.workflow_version.findByPk(app.version_id) : null;
            const newVer = version_id ? await context.models.workflow_version.findByPk(version_id) : null;
            changes.push(`Version: "${oldVer?.version_name || app.version_id}" → "${newVer?.version_name || version_id}"`);
          }

          if (dnis !== undefined) {
            const oldDnis: string[] = Array.isArray(app.dnis) ? app.dnis : [];
            const newDnis: string[] = Array.isArray(dnis) ? dnis : [];
            const added = newDnis.filter((d: string) => !oldDnis.includes(d));
            const removed = oldDnis.filter((d: string) => !newDnis.includes(d));
            if (added.length) changes.push(`DNIS Added: [${added.join(", ")}]`);
            if (removed.length) changes.push(`DNIS Removed: [${removed.join(", ")}]`);
            if (!added.length && !removed.length && newDnis.length)
              changes.push(`DNIS: [${newDnis.join(", ")}]`);
          }

          if (app_enabled !== undefined && app_enabled !== app.app_enabled)
            changes.push(`Status: ${app.app_enabled ? "Enabled" : "Disabled"} → ${app_enabled ? "Enabled" : "Disabled"}`);

          if (application_url !== undefined && application_url !== app.application_url)
            changes.push(`URL: "${app.application_url || "none"}" → "${application_url || "none"}"`);

          if (routing_type !== undefined && routing_type !== app.routing_type)
            changes.push(`Routing: "${app.routing_type}" → "${routing_type}"`);

          const desc = changes.length
            ? `Application "${currentAppName}" updated. ${changes.join(" | ")}`
            : `Application "${currentAppName}" updated (no tracked field changes)`;

          await context.models.audit_log.create({
            action: "Application Updated",
            description: desc,
            type: "workflows",
            created_by: userId,
            updated_by: userId,
          });
        } catch (_) {}
        // Sync is_mapped: handle old flow_id (app may have changed flow) and new flow_id
        const oldFlowId = app.flow_id; // captured before update
        const newFlowId = flow_id !== undefined ? flow_id : oldFlowId;
        if (oldFlowId !== newFlowId) await syncIsMapped(oldFlowId, context.models);
        await syncIsMapped(newFlowId, context.models);
        return { success: true, message: "Application updated successfully", id };
      } catch (error: any) {
        console.error("[Applications] Update failed:", error.message);
        throw new GraphQLError(error.message || "Failed to update application", {
          extensions: { code: error.extensions?.code || "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },

    deleteApplication: async (_: any, { id }: any, context: any) => {
      try {
        const app = await context.models.application.findByPk(id, {
          include: [
            { model: context.models.workflow_flow, as: "workflow_flow", attributes: ["flow_id", "flow_name"] },
          ],
        });
        if (!app) throw new GraphQLError("Application not found", { extensions: { code: "NOT_FOUND" } });

        const remote = await deleteApplicationOnAppServer(app, context);
        if (remote.blocked) {
          return { success: false, message: remote.message || "Failed to delete the application on the App Server" };
        }

        const deletedFlowId = app.flow_id; // capture before destroy
        const deletedFlowName = app.workflow_flow?.flow_name;
        await app.destroy();
        console.log(`[Applications] ✅ Deleted id=${id}`);
        // Audit log
        try {
          await context.models.audit_log.create({
            action: "Application Deleted",
            description: `Application "${app.app_name}" deleted${deletedFlowName ? ` (was linked to workflow "${deletedFlowName}")` : ""}`,
            type: "workflows",
            created_by: context?.user?.id ?? null,
            updated_by: context?.user?.id ?? null,
          });
        } catch (_) {}
        // Sync is_mapped — flow may now have zero applications
        await syncIsMapped(deletedFlowId, context.models);
        return { success: true, message: remote.message || "Application deleted successfully" };
      } catch (error: any) {
        console.error("[Applications] Delete failed:", error.message);
        throw new GraphQLError(error.message || "Failed to delete application", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },

    // ── App Server Sync Actions ───────────────────────────────────────────────
    syncAppToServer: async (_: any, { appId }: any, context: any) => {
      return callAppServerForApp(appId, context, "specificDnis", "syncDnis");
    },
    pullFromAppServer: async (_: any, { appId }: any, context: any) => {
      const result = await callAppServerForApp(appId, context, "getWorkflowStatus", "pullStatus");
      if (!result.success || !result.data?.length) return result;

      const body = result.data[0]?.data || {};
      const code = String(body.StatusCode ?? result.data[0]?.status ?? "");
      if (code && code !== "200") {
        return {
          success: false,
          message: body.message || body.StatusDescription || result.message,
          data: result.data,
        };
      }

      const rawDnis = Array.isArray(body.DNIS_array)
        ? body.DNIS_array
        : Array.isArray(body.DNIS)
          ? body.DNIS
          : [];
      const nextDnis = rawDnis.map((v: any) => String(v ?? "").trim()).filter(Boolean);
      if (nextDnis.length === 0) {
        return {
          success: true,
          message: "No DNIS entries found on App Server for this application",
          data: result.data,
        };
      }

      const app = await context.models.application.findByPk(appId);
      if (!app) return { success: false, message: "Application not found", data: result.data };

      const others = await context.models.application.findAll({
        where: { id: { [Op.ne]: appId } },
        attributes: ["app_name", "dnis"],
        include: [{
          model: context.models.workflow_flow,
          as: "workflow_flow",
          attributes: ["flow_name"],
        }],
      });
      const conflict = findDnisConflict(nextDnis, others);
      if (conflict) {
        return { success: false, message: conflict, data: result.data };
      }

      await app.update({
        dnis: nextDnis,
        updated_by: context?.user?.id ?? null,
      });

      return {
        success: true,
        message: `Pulled ${nextDnis.length} DNIS entries and saved them on this application`,
        data: result.data,
      };
    },
    checkAppServerStatus: async (_: any, { appId }: any, context: any) => {
      return callAppServerForApp(appId, context, "getWorkflowStatus", "checkStatus");
    },
    publishFlowToAppServer: async (_: any, { appId }: any, context: any) => {
      return publishFlowToAppServer(appId, context);
    },
  },
};

// ── Dedicated publishFlow handler — sends ivr_json content to App Server ────────
async function publishFlowToAppServer(appId: number, context: any) {
  return callAppServerForApp(appId, context, "publishFlow", "publishFlow");
}

// ── Internal helper: load Application Server config and call endpoint ─────────
async function callAppServerForApp(appId: number, context: any, endpointName: string, action: string) {
  try {
    // Load the application
    const app = await context.models.application.findByPk(appId, {
      include: [
        { model: context.models.workflow_flow, as: "workflow_flow", attributes: ["flow_id", "flow_name"] },
        { model: context.models.workflow_version, as: "workflow_version", attributes: ["version_id", "version_name"] },
      ],
    });
    if (!app) return { success: false, message: "Application not found" };

    // Load Application Server config from auth_provider
    let providerRecord = null;
    if (app.od_middleware_id) {
      providerRecord = await context.models.auth_provider.findByPk(app.od_middleware_id);
    } else {
      providerRecord = await context.models.auth_provider.findOne({
        where: { name: "application_server" },
      });
    }
    if (!providerRecord) return { success: false, message: "Application Server is not configured. Please configure it in General Settings." };

    const serverConfig = JSON.parse(providerRecord.config || "{}");
    const { apiKey, serverPools = [] } = serverConfig;
    if (!apiKey) return { success: false, message: "Application Server API key is not configured." };

    // Find the pool matching this app's pool ID
    const pool = serverPools.find((p: any) => p.poolId === app.od_middleware_pool_id);
    if (!pool || !pool.serverUrls || pool.serverUrls.length === 0) {
      return { success: false, message: `Server folder not found or has no URLs.` };
    }

    // Default endpoint paths (same as Agnocon's OD_DEFAULT_ENDPOINT_PATHS)
    const DEFAULT_ENDPOINT_PATHS: Record<string, string> = {
      specificDnis:      '/CustomerIntegrationService/publishApplication',
      getWorkflowStatus: '/CustomerIntegrationService/getApplicationStatus',
      publishFlow:       '/CustomerIntegrationService/publishFlow',
    };

    // Get endpoint config — fall back to defaults if the saved URL is blank
    const savedUrl = serverConfig[`${endpointName}Url`];
    const endpointUrl = (savedUrl && String(savedUrl).trim()) ? String(savedUrl).trim() : (DEFAULT_ENDPOINT_PATHS[endpointName] || '');
    const endpointMethod = serverConfig[`${endpointName}Method`] || "POST";
    const verifySSL = serverConfig.tlsRejectUnauthorized !== false;


    const DEFAULT_FIELD_MAPPINGS: any = {
      syncDnis: [
        { sourceField: 'app_id', targetField: 'appid' },
        { sourceField: 'flow_name', targetField: 'flowname' },
        { sourceField: 'flow_id', targetField: 'flow_Id' },
        { sourceField: 'app_name', targetField: 'appname' },
        { sourceField: 'dnis_array', targetField: 'DNIS_array' },
      ],
      publishFlow: [
        { sourceField: 'flow_id', targetField: 'flow_Id' },
        { sourceField: 'flow_name', targetField: 'flowname' },
      ],
      checkStatus: [
        { sourceField: 'app_id', targetField: 'appid' },
      ],
      pullStatus: [
        { sourceField: 'app_id', targetField: 'appid' },
      ],
    };

    // Build payload using field mappings
    const userMappings = (serverConfig.fieldMappings || {})[endpointName];
    const fieldMappings: any[] = (userMappings && userMappings.length > 0) ? userMappings : (DEFAULT_FIELD_MAPPINGS[action] || []);
    
    let versionName = app.workflow_version?.version_name;
    if (!versionName && app.flow_id) {
      const currentVersion = await context.models.workflow_version.findOne({
        where: { flow_id_pk: app.flow_id, is_current: true }
      });
      if (currentVersion) {
        versionName = currentVersion.version_name;
      } else {
        versionName = '1.0';
      }
    }

    // Expand DNIS ranges (e.g. "1000-1005") into individual number strings
    // so the AgnoCon App Server receives a flat list it can process.
    const expandedDnis = expandDnisArray(app.dnis || []);

    const sourceData: any = {
      app_id: String(app.id),
      app_name: app.app_name,
      flow_id: app.flow_id ? String(app.flow_id) : undefined,
      flow_name: app.workflow_flow?.flow_name,
      version: versionName,
      dnis_array: expandedDnis,
      // AgnoCon compatibility fields:
      workspace_id: null,
      channel: 'ivr',
      media_type: 'voice',
      status: 'published'
    };
    const payload: any = {};
    fieldMappings.forEach((m: any) => {
      if (m.sourceField && m.targetField && sourceData[m.sourceField] !== undefined) {
        payload[m.targetField] = sourceData[m.sourceField];
      }
    });


    // Call all server URLs in the pool
    // Check Status must keep the middleware body, including HTTP 404,
    // so the page can show StatusCode, StatusDescription, and any other field.
    const passStatus = action === "checkStatus";
    const results = await Promise.allSettled(
      pool.serverUrls.map((url: string) =>
        callAppServer(url, endpointUrl, endpointMethod, apiKey, payload, verifySSL, passStatus)
      )
    );

    const failed = results.filter((r) => r.status === "rejected");
    const data = (results.filter((r) => r.status === "fulfilled") as PromiseFulfilledResult<any>[])
      .map((r) => r.value);

    if (failed.length > 0 && data.length === 0) {
      const reasons = (failed as PromiseRejectedResult[]).map((r) => r.reason?.message || "Unknown error").join("; ");
      return { success: false, message: `Sync failed on some servers: ${reasons}` };
    }

    const bodySaysOk = (row: any) => {
      const code = row?.data?.StatusCode ?? row?.status;
      return String(code) === "200";
    };
    const success =
      failed.length === 0 &&
      data.length > 0 &&
      (passStatus ? data.every(bodySaysOk) : true);
    const firstBody = data[0]?.data;
    const detail =
      (firstBody && typeof firstBody === "object" && (firstBody.message || firstBody.StatusDescription)) ||
      "";
    return {
      success,
      message: success
        ? `${action} completed on ${pool.serverUrls.length} server(s).`
        : detail || `${action} completed with errors.`,
      data,
    };
  } catch (error: any) {
    console.error(`[Applications] ${action} failed:`, error.message);
    return { success: false, message: error.message };
  }
}
