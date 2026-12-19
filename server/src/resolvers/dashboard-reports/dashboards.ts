import { reportRules } from "../../utils/report-rls";
import { guestRules } from "../../utils/bi-studio/row-rules";
import { GraphQLError } from "graphql";
import { clearReportAccessCache } from "../../utils/bi-studio/report-access";
import moment from "moment";
import { Op } from "sequelize";
import { LIKE_OP } from '../../utils/core/dialect-helper';
import { sequelize } from "../../models";
import {
  getSupersetGuestToken,
  getAccessToken,
  getSupersetBaseUrl,
  buildSupersetRls,
  fetchSupersetDashboards,
  updateSupersetEmbeddedConfig,
  isUuid,
  toOrigin,
  SupersetEmbedNotAllowedError,
} from "../../utils/superset-client";
import {
  buildGrafanaEmbedUrl,
  fetchGrafanaDashboards,
} from "../../utils/grafana-client";
import {
  isSupersetConfigured,
  isGrafanaConfigured,
} from "../../utils/bi-env-config";
import {
  getLiveDashboardKeys,
  dashboardMatchesLiveKeys,
  clearLiveDashboardKeysCache,
} from "../../utils/bi-live-keys";

/** Superset numeric dashboard id for API calls (slug first — external_id may be a UUID). */
const supersetNumericId = (dash: any, fallback?: string): string => {
  const candidates = [dash?.slug, dash?.external_id, fallback]
    .map((v) => (v == null ? "" : String(v).trim()))
    .filter(Boolean);
  return candidates.find((v) => !isUuid(v)) || candidates[0] || String(dash?.id || "");
};

const normalizeDomains = (list: any[]): string[] =>
  Array.from(
    new Set(
      (list || [])
        .map((d: string) => {
          try {
            let u = String(d || "").trim();
            if (!u) return null;
            if (!u.startsWith("http")) u = "https://" + u;
            const parsed = new URL(u);
            if (
              process.env.NODE_ENV === "production" &&
              (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
            )
              return null;
            return parsed.origin;
          } catch {
            return null;
          }
        })
        .filter(Boolean) as string[],
    ),
  );

/**
 * Sync Catalog — upserts every dashboard from Superset (all pages) and Grafana
 * into the local `dashboards` table, then reports "orphans": local catalog rows
 * that no longer exist on the BI tool (deleted / renamed instance / stale id).
 * Orphans are NOT deleted here — the admin decides via removeOrphanDashboards.
 */
const syncCatalog = async (context: any) => {
  const synced: any[] = [];
  const syncedSources: string[] = [];
  const liveSupersetNumericIds = new Set<string>();
  const now = () => moment.utc().format();
  const toPayload = (record: any, overrides: Record<string, any> = {}) => {
    const data = record.toJSON ? record.toJSON() : record;
    return { ...data, id: Number(data.id), ...overrides };
  };

  if (await isSupersetConfigured()) {
    try {
      const supersetData = await fetchSupersetDashboards();
      syncedSources.push("superset");
      for (const d of supersetData || []) {
        if (d?.id == null || String(d.id).trim() === "") continue;
        liveSupersetNumericIds.add(String(d.id));
        const extId = d.embedded_uuid || String(d.id);
        const name = d.dashboard_title || "Superset Dashboard";
        const domains = d.allowed_domains || [];

        const findOrConditions: any[] = [
          { external_id: String(d.id) },
          { slug: String(d.id) },
        ];
        if (d.embedded_uuid) findOrConditions.push({ external_id: d.embedded_uuid });
        if (d.uuid) findOrConditions.push({ external_id: d.uuid });

        const existing = await context.models.dashboard.findOne({
          where: { source: "superset", [Op.or]: findOrConditions },
          order: [["id", "ASC"]],
        });

        // Superset is the source of truth for embedding: when it reports
        // embedding OFF (or no domains), the catalog must show that too —
        // never keep old local domains that are no longer active in Superset.
        // Only when the check itself failed ("unknown") keep the stored values.
        const embedKnown = d.embed_status !== "unknown";
        const record = existing
          ? await existing.update({
              name,
              slug: String(d.id),
              is_active: d.published ?? true,
              embedded_uuid: embedKnown ? d.embedded_uuid || null : existing.embedded_uuid,
              allowed_domains: embedKnown ? domains : existing.allowed_domains,
              updated_at: now(),
            })
          : await context.models.dashboard.create({
              name,
              description: null,
              source: "superset",
              dashboard_type: "historical",
              external_id: extId,
              slug: String(d.id),
              is_active: d.published ?? true,
              embedded_uuid: d.embedded_uuid || null,
              allowed_domains: domains,
              created_at: now(),
              updated_at: now(),
            });

        // Drafts (published=false) are kept with is_active=false so end users
        // never see them, but admins can still put them in folders.
        synced.push(
          toPayload(record, {
            allowed_domains: embedKnown ? domains : record.allowed_domains || [],
            embedded_uuid: embedKnown ? d.embedded_uuid || null : record.embedded_uuid || null,
            dashboard_type: "historical",
          }),
        );
      }
    } catch (e: any) {
      console.error("[Sync Catalog] Superset:", e.message);
    }
  }

  if (await isGrafanaConfigured()) {
    try {
      const grafanaData = await fetchGrafanaDashboards();
      syncedSources.push("grafana");
      for (const d of grafanaData || []) {
        const extId = d.uid;
        if (!extId) continue;
        const name = d.title || "Grafana Dashboard";
        const existing = await context.models.dashboard.findOne({
          where: { source: "grafana", external_id: extId },
        });
        const record = existing
          ? await existing.update({
              name,
              slug: d.slug || existing.slug,
              is_active: true,
              updated_at: now(),
            })
          : await context.models.dashboard.create({
              name,
              description: null,
              source: "grafana",
              dashboard_type: "live",
              external_id: extId,
              slug: d.slug || null,
              is_active: true,
              created_at: now(),
              updated_at: now(),
            });
        synced.push(toPayload(record, { allowed_domains: [], dashboard_type: "live" }));
      }
    } catch (e: any) {
      console.error("[Sync Catalog] Grafana:", e.message);
    }
  }

  // Orphans: catalog rows of a synced source that the sync did not touch,
  // or whose stored Superset id no longer exists live.
  const orphans: any[] = [];
  if (syncedSources.length > 0) {
    const syncedIds = new Set(synced.map((d) => Number(d.id)));
    const catalogRows = await context.models.dashboard.findAll({
      where: { source: { [Op.in]: syncedSources } },
    });
    for (const row of catalogRows) {
      const id = Number(row.id);
      let isOrphan = !syncedIds.has(id);
      if (!isOrphan && row.source === "superset" && liveSupersetNumericIds.size > 0) {
        const slug = String(row.slug || "").trim();
        if (slug && !isUuid(slug) && !liveSupersetNumericIds.has(slug)) isOrphan = true;
      }
      if (isOrphan) orphans.push(toPayload(row));
    }
  }

  clearLiveDashboardKeysCache();

  const parts = [
    `Synced ${synced.length} report${synced.length === 1 ? "" : "s"}`,
  ];
  if (syncedSources.length) parts.push(`from ${syncedSources.join(" + ")}`);
  else parts.push("(no BI tool reachable — check BI settings)");
  if (orphans.length) {
    parts.push(
      `${orphans.length} report${orphans.length === 1 ? "" : "s"} in the catalog no longer exist on the BI tool`,
    );
  }

  return { dashboards: synced, orphans, syncedSources, message: parts.join(" — ") };
};

const parseFilters = (filters: any) => {
  if (filters == null) return [];
  try {
    const parsed = typeof filters === "string" ? JSON.parse(filters) : filters;
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // Never display a corrupt assignment as unrestricted.
  }
  throw new GraphQLError("Invalid saved report filters");
};
// Resolves the role_id for the currently authenticated user.
const getCurrentUserRoleId = async (context: any) => {
  const user = await context.models.user.findByPk(Number(context?.user?.id), {
    attributes: ["id", "role_id"],
  });
  if (!user) {
    throw new GraphQLError("User not found", {
      extensions: { code: "UNAUTHORIZED" },
    });
  }
  return user.role_id;
};

export default {
  Dashboard: {
    // Embedding is usable only when Superset has an embed config (uuid) AND at
    // least one allowed domain. Grafana dashboards are not governed by this.
    embedding_enabled: (d: any) => (d?.source === "superset" ? Boolean(d?.embedded_uuid) : null),
    embedding_ready: (d: any) => {
      if (d?.source !== "superset") return null;
      const raw = d?.allowed_domains;
      let list: any[] = [];
      if (Array.isArray(raw)) list = raw;
      else if (typeof raw === "string") {
        try {
          list = JSON.parse(raw);
        } catch {
          list = [];
        }
      }
      return Boolean(d?.embedded_uuid) && Array.isArray(list) && list.filter(Boolean).length > 0;
    },
  },
  Query: {
    dashboards: async (_: any, args: any, context: any) => {
      try {
        const {
          limit = 10,
          offset = 0,
          searchText,
          source,
          orderBy,
          orderDirection = "ASC",
        } = args;

        if (limit <= 0 || offset < 0) {
          throw new GraphQLError(
            "Limit must be greater than 0, and offset cannot be negative.",
            {
              extensions: { code: "BAD_USER_INPUT" },
            },
          );
        }

        const where: any = {};
        if (searchText) where.name = { [LIKE_OP]: `%${searchText}%` };
        if (source) where.source = source;

        let order: any = [["name", "ASC"]];
        if (orderBy && orderDirection) {
          const direction = orderDirection.toUpperCase();
          if (!["ASC", "DESC"].includes(direction)) {
            throw new GraphQLError("Invalid order direction", {
              extensions: { code: "BAD_USER_INPUT" },
            });
          }
          order = [[orderBy, direction]];
        }

        // Hide catalog rows whose dashboard no longer exists on Superset/Grafana
        // (deleted there). Needs the full list, so paginate after filtering.
        const live = await getLiveDashboardKeys();

        const { count, rows } = await context.models.dashboard.findAndCountAll({
          attributes: [
            "id",
            "name",
            "description",
            "source",
            "dashboard_type",
            "external_id",
            "slug",
            "is_active",
            "embedded_uuid",
            "allowed_domains",
            "created_at",
            "created_by",
            "updated_at",
            "updated_by",
            [
              sequelize.cast(
                sequelize.literal(
                  "(SELECT COUNT(*) FROM role_dashboards rd WHERE rd.dashboard_id = dashboard.id)",
                ),
                "INTEGER",
              ),
              "assigned_roles_count",
            ],
          ],
          include: [
            {
              model: context.models.user,
              as: "creator",
              attributes: ["first_name", "last_name"],
            },
            {
              model: context.models.user,
              as: "updator",
              attributes: ["first_name", "last_name"],
            },
          ],
          where,
          ...(live.filterActive ? {} : { limit, offset }),
          order,
          distinct: true,
        });

        let dashboards = rows.map((d: any) => {
          const data = d.get();
          return {
            ...data,
            allowed_domains: d.allowed_domains,
            assigned_roles_count: Number(data.assigned_roles_count || 0),
          };
        });

        if (live.filterActive) {
          dashboards = dashboards.filter((d: any) =>
            dashboardMatchesLiveKeys(d, live.keys),
          );
          const totalCount = dashboards.length;
          return {
            totalCount,
            dashboards: dashboards.slice(offset, offset + limit),
          };
        }

        return { totalCount: count, dashboards };
      } catch (error: any) {
        console.log(error, "error");
        throw new GraphQLError("Failed to fetch dashboards", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },

    myDashboards: async (_: any, { dashboardType }: any, context: any) => {
      try {
        const roleId = await getCurrentUserRoleId(context);

        const dashboardWhere: any = { is_active: true };
        if (dashboardType) dashboardWhere.dashboard_type = dashboardType;

        // role_dashboards now stores ONLY individually-assigned dashboards
        const rows = await context.models.role_dashboard.findAll({
          where: { role_id: roleId },
          include: [
            {
              model: context.models.dashboard,
              as: "dashboard",
              where: dashboardWhere,
            },
          ],
          order: [
            [
              { model: context.models.dashboard, as: "dashboard" },
              "name",
              "ASC",
            ],
          ],
        });

        const result = rows.map((rd: any) => {
          const dashboard = rd.dashboard;
          return {
            id: dashboard.id,
            name: dashboard.name,
            description: dashboard.description,
            source: dashboard.source,
            dashboard_type: dashboard.dashboard_type,
            filters: parseFilters(rd.filters),
          };
        });

        console.log(
          `[Reports] role_id ${roleId} — individual dashboards: ${result.length}`,
        );
        return result;
      } catch (error: any) {
        console.log(error, "error");
        throw new GraphQLError("Failed to fetch your dashboards", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },

    dashboardEmbed: async (_: any, { dashboardId }: any, context: any) => {
      try {
        const roleId = await getCurrentUserRoleId(context);

        // Check 1: directly assigned (individual)
        let roleDashboard = await context.models.role_dashboard.findOne({
          where: { role_id: roleId, dashboard_id: dashboardId },
          include: [{ model: context.models.dashboard, as: "dashboard" }],
        });

        // Check 2: folder-based access — dashboard is in a folder assigned to this role
        if (!roleDashboard || !roleDashboard.dashboard?.is_active) {
          // Find the target dashboard's external_id + source for folder lookup
          // Load the FULL row — slug (Superset numeric id), name and embedded_uuid
          // are all needed for embed resolution below.
          const targetDash = await context.models.dashboard.findByPk(dashboardId);
          if (targetDash && targetDash.is_active) {
            // Folder rows may hold external_id, the numeric Superset id (slug),
            // the embed UUID, or the local id — match any of them.
            const possibleExtIds = [
              targetDash.external_id,
              targetDash.slug,
              targetDash.embedded_uuid,
              String(targetDash.id),
            ]
              .filter(Boolean)
              .map(String);
            const folderEntry = await context.models.folder_dashboard.findOne({
              where: {
                external_id: { [Op.in]: possibleExtIds },
                source: targetDash.source,
              },
              include: [
                {
                  model: context.models.report_folder,
                  as: "folder",
                  where: { is_active: true },
                  required: true,
                  include: [
                    {
                      model: context.models.role_folder,
                      as: "role_folders",
                      where: { role_id: roleId },
                      required: true,
                    },
                  ],
                },
              ],
            });
            if (folderEntry) {
              // Synthesize a minimal roleDashboard-like object for embed resolution below
              roleDashboard = {
                dashboard: targetDash,
                filters: null,
              };
            }
          }
        }

        if (!roleDashboard || !roleDashboard.dashboard) {
          throw new GraphQLError("Dashboard not found or access denied for this role", {
            extensions: { code: "FORBIDDEN" },
          });
        }

        const dashboard = roleDashboard.dashboard;
        const filters = parseFilters(roleDashboard.filters);

        if (dashboard.source === "superset") {
          if (!(await isSupersetConfigured())) {
            throw new GraphQLError(
              "Superset is not configured on the server (check .env or General Settings)",
              {
                extensions: { code: "INTERNAL_SERVER_ERROR" },
              },
            );
          }
          const rls = buildSupersetRls(reportRules(roleDashboard.filters));
          rls.push(...await guestRules({ roleId, userId: Number(context.user.id) }));
          console.log(
            `[Superset Embed] Opening dashboard "${dashboard.name}" (Local DB ID: ${dashboard.id}, external_id: "${dashboard.external_id}", slug: "${dashboard.slug}")`,
          );
          console.log(
            `[Superset Embed] Applying RLS rules:`,
            JSON.stringify(rls),
          );

          // Prefer the live numeric Superset id (slug) — catalog embed UUIDs go
          // stale when embedding is re-enabled or Superset is rebuilt. Keep the
          // catalog UUID as fallback, and the title for a last-resort rematch.
          const numericCandidates = [dashboard.slug, dashboard.external_id]
            .map((v: any) => (v == null ? "" : String(v).trim()))
            .filter((v: string) => v && !isUuid(v));
          const preferredNumericId = numericCandidates[0] || undefined;
          const catalogEmbedUuid = [dashboard.embedded_uuid, dashboard.external_id]
            .map((v: any) => (v == null ? "" : String(v).trim()))
            .find((v: string) => v && isUuid(v));
          const identifier =
            catalogEmbedUuid || preferredNumericId || dashboard.slug || String(dashboard.id);

          // Throws SupersetEmbedNotAllowedError when embedding is disabled or
          // has no allowed domains — the server never turns embedding on itself.
          const { token, uuid, supersetDomain, resolvedNumericId, allowedDomains } =
            await getSupersetGuestToken(
              String(identifier),
              rls,
              preferredNumericId,
              dashboard.name || undefined,
            );

          // STRICT: a guest token is only returned to a page whose origin is in
          // the dashboard's allowed domains. Browsers always send Origin on
          // POST /graphql; a request with no Origin/Referer (e.g. a script or
          // Postman without the header) is refused, not let through.
          // Superset additionally enforces the same list when the iframe loads.
          const callerOrigin = toOrigin(context?.requestOrigin);
          const allowed = new Set((allowedDomains || []).map(toOrigin).filter(Boolean));
          if (!callerOrigin || !allowed.has(callerOrigin)) {
            console.warn(
              `[Superset Embed] Refused "${dashboard.name}": origin ${callerOrigin || "(none)"} not in allowed domains [${[...allowed].join(", ")}]`,
            );
            throw new GraphQLError(
              callerOrigin
                ? `This application (${callerOrigin}) is not in the allowed domains for "${dashboard.name}". ` +
                    `Ask an admin to add it in Report Settings → Embedded Settings.`
                : `Request origin is missing, so "${dashboard.name}" cannot be embedded. Open it from the application.`,
              { extensions: { code: "EMBED_ORIGIN_NOT_ALLOWED" } },
            );
          }

          // Keep local catalog in sync when Superset issued a fresh embed UUID
          // or the dashboard was rematched to a new numeric id.
          const patch: Record<string, any> = {};
          if (uuid && String(dashboard.embedded_uuid || "") !== String(uuid)) {
            patch.embedded_uuid = uuid;
          }
          if (resolvedNumericId && String(dashboard.slug || "") !== String(resolvedNumericId)) {
            patch.slug = String(resolvedNumericId);
          }
          if (Object.keys(patch).length > 0 && typeof dashboard.update === "function") {
            await dashboard.update(patch).catch((e: any) =>
              console.warn(`[Superset Embed] Could not persist rematch for ${dashboard.id}: ${e?.message}`),
            );
          }

          console.log(
            `[Superset Embed] Prepared embed payload: supersetDomain="${supersetDomain}", dashboardUuid="${uuid}"`,
          );

          return {
            source: "superset",
            supersetDomain,
            dashboardUuid: uuid,
            guestToken: token,
          };
        }

        if (dashboard.source === "grafana") {
          if (!(await isGrafanaConfigured())) {
            throw new GraphQLError(
              "Grafana is not configured on the server (check .env or General Settings)",
              {
                extensions: { code: "INTERNAL_SERVER_ERROR" },
              },
            );
          }
          console.log(
            `[Grafana Embed] Generating Embed URL for dashboard external_id: ${dashboard.external_id}, slug: ${dashboard.slug}`,
          );
          console.log(
            `[Grafana Embed] Using filters:`,
            JSON.stringify(filters),
          );

          const embedUrl = await buildGrafanaEmbedUrl(
            dashboard.external_id,
            dashboard.slug,
            filters,
          );

          console.log(
            `[Grafana Embed] Successfully generated URL: ${embedUrl}`,
          );
          return { source: "grafana", embedUrl };
        }

        throw new GraphQLError("Unknown dashboard source", {
          extensions: { code: "INTERNAL_SERVER_ERROR" },
        });
      } catch (error: any) {
        if (error instanceof GraphQLError) throw error;
        if (error instanceof SupersetEmbedNotAllowedError) {
          console.warn(`[Superset Embed] Refused: ${error.message}`);
          throw new GraphQLError(error.message, {
            extensions: { code: "EMBED_NOT_ALLOWED", reason: error.reason },
          });
        }
        console.log(error, "error");
        const msg: string = error.message || "";
        const lower = msg.toLowerCase();
        const isCredentialError =
          lower.includes("invalid superset username") ||
          lower.includes("invalid username") ||
          lower.includes("authentication");
        const isDeleted = lower.includes("was not found on");
        const isStaleEmbed =
          lower.includes("embeddeddashboard not found") ||
          (lower.includes("guest token") && lower.includes("400"));
        const isNotConfigured =
          lower.includes("embedding") ||
          lower.includes("embed") ||
          lower.includes("not enabled") ||
          lower.includes("not configured");
        throw new GraphQLError(
          isCredentialError
            ? "Invalid Superset username or password in BI settings."
            : isDeleted
              ? "This report no longer exists in Superset (deleted or moved). Run Sync Catalog and remove it from folders."
              : isStaleEmbed
                ? "This dashboard's embed UUID is stale in Superset. Run Sync Catalog, then retry."
                : isNotConfigured
                  ? msg
                  : "Failed to load dashboard. Please try again later.",
          { extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message } },
        );
      }
    },

    roleDashboards: async (_: any, { roleId }: any, context: any) => {
      try {
        const rows = await context.models.role_dashboard.findAll({
          where: { role_id: roleId },
          include: [{ model: context.models.dashboard, as: "dashboard" }],
        });
        return rows.map((rd: any) => ({
          id: rd.id,
          role_id: rd.role_id,
          dashboard_id: rd.dashboard_id,
          filters: parseFilters(rd.filters),
          dashboard: rd.dashboard,
        }));
      } catch (error: any) {
        console.log(error, "error");
        throw new GraphQLError("Failed to fetch role dashboards", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },

    roleFolders: async (_: any, { roleId }: any, context: any) => {
      try {
        if (!context.models.role_folder) return [];
        const rows = await context.models.role_folder.findAll({
          where: { role_id: roleId },
        });
        return rows.map((rf: any) => rf.folder_id);
      } catch (error: any) {
        console.error(error);
        return [];
      }
    },

    // Backward compatible: runs Sync Catalog and returns the synced list.
    availableExternalDashboards: async (_: any, _args: any, context: any) => {
      try {
        const result = await syncCatalog(context);
        return result.dashboards;
      } catch (error: any) {
        console.log(error, "error");
        throw new GraphQLError("Failed to fetch external dashboards", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },

    // Sync Catalog button: sync + list of orphan catalog rows (deleted on the BI tool).
    syncExternalDashboards: async (_: any, _args: any, context: any) => {
      try {
        return await syncCatalog(context);
      } catch (error: any) {
        console.log(error, "error");
        throw new GraphQLError("Failed to sync external dashboards", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },

    /**
     * Fetches native filter columns and their available values from a Superset dashboard.
     * Uses GET /api/v1/dashboard/{id} to read json_metadata.native_filter_configuration
     * then for each filter column, fetches distinct values from the dataset.
     */
    supersetDashboardFilters: async (_: any, { dashboardId }: any, context: any) => {
      try {
        const supersetConfig = { baseUrl: await getSupersetBaseUrl() };
        if (!supersetConfig.baseUrl) {
          return { filters: [] };
        }

        const accessToken = await getAccessToken();

        // 1. Fetch dashboard metadata
        const dashRes = await fetch(
          `${supersetConfig.baseUrl}/api/v1/dashboard/${dashboardId}`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        if (!dashRes.ok) {
          console.warn(`[SupersetFilters] Dashboard fetch failed for ID "${dashboardId}": ${dashRes.status}`);
          return { filters: [] };
        }
        const dashData = await dashRes.json();
        const result = dashData?.result || {};

        // 2. Parse native_filter_configuration from json_metadata
        let nativeFilters: any[] = [];
        try {
          const meta =
            typeof result.json_metadata === "string"
              ? JSON.parse(result.json_metadata)
              : result.json_metadata || {};
          nativeFilters = meta.native_filter_configuration || [];
        } catch {
          nativeFilters = [];
        }

        if (!nativeFilters.length) {
          return { filters: [] };
        }

        // 3. Build filter list with column names
        const filterResults: { name: string; column: string; type: string; values: string[] }[] = [];

        for (const nf of nativeFilters) {
          if (!nf?.targets?.length) continue;
          const target = nf.targets[0];
          const column = target?.column?.name || target?.column || "";
          const filterName = nf.name || column || "Filter";
          const filterType = nf.filterType || "filter_select";

          if (!column) continue;

          // 4. Try to fetch distinct values for this column from its dataset
          let values: string[] = [];
          const datasetId = target?.datasetId;

          if (datasetId) {
            try {
              // Use the /api/v1/chart/data endpoint with a simple GROUP BY to get distinct values
              const chartDataPayload = {
                datasource: { id: datasetId, type: "table" },
                force: false,
                queries: [
                  {
                    columns: [column],
                    groupby: [column],
                    metrics: [],
                    row_limit: 200,
                    order_desc: false,
                    filters: [],
                    extras: { having: "", where: "" },
                    applied_time_extras: {},
                    time_range: "No filter",
                  },
                ],
                result_format: "json",
                result_type: "results",
              };

              const valRes = await fetch(
                `${supersetConfig.baseUrl}/api/v1/chart/data`,
                {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${accessToken}`,
                  },
                  body: JSON.stringify(chartDataPayload),
                }
              );

              if (valRes.ok) {
                const valData = await valRes.json();
                const rows: any[] = valData?.result?.[0]?.data || [];
                values = rows
                  .map((r: any) => {
                    const v = r[column];
                    return v !== null && v !== undefined ? String(v) : null;
                  })
                  .filter((v: any): v is string => v !== null)
                  .slice(0, 100);
              }
            } catch (e: any) {
              console.warn(`[SupersetFilters] Failed to fetch values for column "${column}":`, e.message);
            }
          }

          filterResults.push({ name: filterName, column, type: filterType, values });
        }

        return { filters: filterResults };
      } catch (error: any) {
        console.error("[SupersetFilters] Error:", error.message);
        return { filters: [] };
      }
    },
  },

  Mutation: {
    upsertDashboard: async (_: any, args: any, context: any) => {
      clearReportAccessCache(); // Historical Report access follows Report Settings
      const transaction = await sequelize.transaction();
      try {
        const { id, ...rest } = args;

        if (id) {
          await context.models.dashboard.update(
            {
              ...rest,
              updated_at: moment.utc().format(),
              updated_by: context?.user?.id,
            },
            { where: { id }, transaction },
          );
        } else {
          await context.models.dashboard.create(
            {
              ...rest,
              created_at: moment.utc().format(),
              created_by: context?.user?.id,
              updated_at: moment.utc().format(),
              updated_by: context?.user?.id,
            },
            { transaction },
          );
        }

        await context.models.audit_log.create(
          {
            action: id ? "Dashboard Updated" : "Dashboard Created",
            description: id
              ? `Dashboard "${args?.name}" updated`
              : `New dashboard "${args?.name}" created`,
            type: "dashboard-reports",
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          },
          { transaction },
        );

        await transaction.commit();
        return {
          success: true,
          message: id
            ? "Dashboard updated successfully"
            : "Dashboard created successfully",
        };
      } catch (error: any) {
        await transaction.rollback();
        console.log(error, "error");
        throw new GraphQLError("Failed to save dashboard", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },

    deleteDashboard: async (_: any, { id }: { id: number }, context: any) => {
      clearReportAccessCache(); // Historical Report access follows Report Settings
      try {
        const dashboard = await context.models.dashboard.findByPk(id);
        if (!dashboard) {
          throw new GraphQLError("Dashboard not found", {
            extensions: { code: "NOT_FOUND" },
          });
        }

        const assignedRoles = await context.models.role_dashboard.count({
          where: { dashboard_id: id },
        });
        if (assignedRoles > 0) {
          throw new GraphQLError(
            "Dashboard is assigned to one or more roles. Unassign it first.",
            {
              extensions: { code: "FORBIDDEN" },
            },
          );
        }

        await context.models.dashboard.destroy({ where: { id } });

        await context.models.audit_log.create({
          action: "Dashboard Deleted",
          description: `Dashboard "${dashboard?.name}" (ID: ${id}) deleted`,
          type: "dashboard-reports",
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        });

        return { success: true, message: "Dashboard deleted successfully" };
      } catch (error: any) {
        if (error instanceof GraphQLError) throw error;
        console.error(error);
        throw new GraphQLError("Failed to delete dashboard", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },

    assignDashboardsToRole: async (
      _: any,
      { roleId, dashboards, assignedFolders }: any,
      context: any,
    ) => {
      clearReportAccessCache(); // Historical Report access follows Report Settings
      const transaction = await sequelize.transaction();
      try {
        const role = await context.models.role.findByPk(roleId, { transaction });
        if (!role) {
          throw new GraphQLError("Role not found", {
            extensions: { code: "NOT_FOUND" },
          });
        }

        // Replace individual dashboard assignments only.
        // Folder-assigned dashboards are NOT stored here — they are resolved at query time
        // via role_folders → folder_dashboards → dashboards (by external_id).
        await context.models.role_dashboard.destroy({
          where: { role_id: roleId },
          transaction,
        });

        if (dashboards?.length) {
          // Deduplicate by dashboard_id
          const uniqueMap = new Map<number, any>();
          dashboards.forEach((d: any) => {
            const dId = Number(d.dashboard_id);
            if (dId && !uniqueMap.has(dId)) {
              uniqueMap.set(dId, d);
            }
          });

          const records = Array.from(uniqueMap.values()).map((d: any) => ({
            role_id: roleId,
            dashboard_id: Number(d.dashboard_id),
            filters: d.filters ? JSON.stringify(reportRules(d.filters)) : null,
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          }));

          if (records.length > 0) {
            await context.models.role_dashboard.bulkCreate(records, { transaction });
          }
        }

        // Replace folder assignments
        if (context.models.role_folder) {
          await context.models.role_folder.destroy({
            where: { role_id: roleId },
            transaction,
          });
          if (assignedFolders?.length > 0) {
            const folderRecords = assignedFolders.map((fId: number) => ({
              role_id: roleId,
              folder_id: fId,
              created_by: context?.user?.id,
              updated_by: context?.user?.id,
            }));
            await context.models.role_folder.bulkCreate(folderRecords, { transaction });
          }
        }

        await context.models.audit_log.create(
          {
            action: "Role Dashboards Updated",
            description: `Dashboard access updated for role "${role?.name}" — ${dashboards?.length || 0} individual dashboard(s), ${assignedFolders?.length || 0} folder(s)`,
            type: "dashboard-reports",
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          },
          { transaction },
        );

        await transaction.commit();
        return { success: true, message: "Dashboard access updated for role" };
      } catch (error: any) {
        await transaction.rollback();
        if (error instanceof GraphQLError) throw error;
        console.log(error, "error");
        throw new GraphQLError("Failed to update role dashboards", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },

    updateDashboardEmbeddedConfig: async (
      _: any,
      { dashboardId, allowedDomains }: any,
      context: any,
    ) => {
      try {
        allowedDomains = normalizeDomains(allowedDomains);
        if (allowedDomains.length === 0) {
          throw new GraphQLError("Please provide at least one valid allowed origin domain.", {
            extensions: { code: "BAD_USER_INPUT" }
          });
        }
        const dashboard = await context.models.dashboard.findOne({
          where: {
            source: "superset",
            [Op.or]: [
              { external_id: String(dashboardId) },
              { slug: String(dashboardId) },
              { embedded_uuid: String(dashboardId) },
            ],
          },
        });

        // Always call Superset with the numeric dashboard id (slug) — external_id
        // can be a stale embed UUID.
        const targetId = supersetNumericId(dashboard, String(dashboardId));

        console.log(
          `[Embedded Config] Updating allowed domains for dashboard "${
            dashboard?.name || dashboardId
          }" (Superset ID: "${targetId}") → [${allowedDomains.join(", ")}]`,
        );

        // updateSupersetEmbeddedConfig never throws — it returns success=false.
        // Previously the result was ignored, so failures showed as "success".
        const result = await updateSupersetEmbeddedConfig(targetId, allowedDomains);
        if (!result.success) {
          throw new Error(result.error || result.message || "Superset rejected the embed config");
        }

        // Persist exactly what Superset verified it stored (domains + embed UUID).
        const storedDomains = result.allowedDomains?.length ? result.allowedDomains : allowedDomains;
        if (dashboard) {
          await dashboard.update({
            allowed_domains: storedDomains,
            ...(result.uuid ? { embedded_uuid: result.uuid } : {}),
          });
        }
        clearLiveDashboardKeysCache();

        const descText = `${result.activated ? "Activated embedding" : "Updated allowed domains"} for dashboard "${dashboard?.name || dashboardId}": ${storedDomains.join(", ")}`;
        await context.models.audit_log.create({
          action: "Dashboard Embedded Config Updated",
          description: descText.length > 150 ? descText.substring(0, 147) + "..." : descText,
          type: "dashboard-reports",
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        });

        return {
          success: true,
          message: result.activated
            ? `Embedding activated with ${storedDomains.length} allowed domain(s)`
            : "Allowed domains updated successfully",
        };
      } catch (error: any) {
        console.error("[Embedded Config] Error:", error.message);

        // If it's our BAD_USER_INPUT, rethrow it so the user sees the friendly message
        if (error.extensions?.code === "BAD_USER_INPUT") {
          throw error;
        }

        // Admin-only screen: show the real reason (permission, feature flag,
        // verification mismatch…) instead of a generic message.
        throw new GraphQLError(
          `Embedding configuration could not be saved: ${error.message || "unknown error"}`,
          { extensions: { code: "INTERNAL_SERVER_ERROR" } },
        );
      }
    },

    /**
     * Bulk variant — updates allowed_domains for multiple (or all) Superset dashboards.
     *
     * The live dashboard list is always fetched directly from Superset so we
     * never rely on potentially-stale local DB records as the source of truth.
     *
     * dashboardIds: array of dashboard slugs/IDs to update, OR ["*"] to update ALL.
     */
    bulkUpdateDashboardEmbeddedConfig: async (
      _: any,
      { dashboardIds, allowedDomains }: { dashboardIds: string[]; allowedDomains: string[] },
      context: any,
    ) => {
      try {
        allowedDomains = normalizeDomains(allowedDomains);
        if (allowedDomains.length === 0) {
          throw new GraphQLError("Please provide at least one valid allowed origin domain.", {
            extensions: { code: "BAD_USER_INPUT" }
          });
        }
        // 1. Always fetch fresh list from Superset directly (all pages, not local DB)
        const supersetDashboards = await fetchSupersetDashboards();

        const applyToAll = dashboardIds.length === 1 && dashboardIds[0] === "*";

        // 2. Determine which dashboards to update
        const targets = applyToAll
          ? supersetDashboards
          : supersetDashboards.filter((d: any) => {
              const dSlug = d.id ? String(d.id) : null;
              return dashboardIds.some(
                (id) =>
                  id === dSlug ||
                  id === d.slug ||
                  id === d.embedded_uuid ||
                  id === String(d.id),
              );
            });

        console.log(
          `[Bulk Embedded Config] Updating ${targets.length} dashboard(s) with domains: [${(allowedDomains || []).join(", ")}]`,
        );

        const failedDashboards: string[] = [];
        let updatedCount = 0;
        let activatedCount = 0;

        // 3. Update each dashboard sequentially — Superset has no bulk endpoint
        for (const d of targets) {
          const targetId = d.id ? String(d.id) : d.slug;
          const dashboardName = d.dashboard_title || targetId;

          try {
            // Merge: keep existing domains and APPEND the new ones (deduplicated).
            // d.allowed_domains is already populated by fetchSupersetDashboards()
            // which hit Superset live, so it is always fresh.
            const existingDomains: string[] = d.allowed_domains || [];
            const mergedDomains: string[] = [
              ...new Set([...existingDomains, ...(allowedDomains || [])]),
            ];

            console.log(
              `[Bulk Embedded Config] "${dashboardName}": existing=[${existingDomains.join(", ")}] + new=[${(allowedDomains || []).join(", ")}] → merged=[${mergedDomains.join(", ")}]`,
            );

            const result = await updateSupersetEmbeddedConfig(targetId, mergedDomains);
            if (!result.success) {
              throw new Error(result.error || result.message || "Superset rejected the embed config");
            }

            // Also persist merged list in local DB if a matching record exists
            try {
              const localDashboard = await context.models.dashboard.findOne({
                where: {
                  source: "superset",
                  [Op.or]: [
                    ...(d.embedded_uuid ? [{ external_id: d.embedded_uuid }] : []),
                    ...(targetId ? [{ slug: targetId }, { external_id: targetId }] : []),
                  ],
                },
              });
              if (localDashboard) {
                await localDashboard.update({
                  allowed_domains: mergedDomains,
                  ...(result.uuid ? { embedded_uuid: result.uuid } : {}),
                });
              }
            } catch (dbErr: any) {
              // Non-fatal — Superset was already updated successfully
              console.warn(
                `[Bulk Embedded Config] Could not persist allowed_domains for "${dashboardName}" in local DB: ${dbErr.message}`,
              );
            }

            updatedCount++;
            if (result.activated) activatedCount++;
          } catch (err: any) {
            console.error(
              `[Bulk Embedded Config] Failed for dashboard "${dashboardName}": ${err.message}`,
            );
            failedDashboards.push(dashboardName);
          }
        }

        const descText = `Bulk updated allowed domains for ${updatedCount} dashboard(s): ${(allowedDomains || []).join(", ")}${failedDashboards.length > 0 ? `. Failed: ${failedDashboards.join(", ")}` : ""}`;
        await context.models.audit_log.create({
          action: "Bulk Dashboard Embedded Config Updated",
          description: descText.length > 150 ? descText.substring(0, 147) + "..." : descText,
          type: "dashboard-reports",
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        });

        const success = failedDashboards.length === 0;
        const message = success
          ? `Successfully updated ${updatedCount} dashboard(s)${activatedCount ? ` (embedding activated on ${activatedCount})` : ""}.`
          : `Updated ${updatedCount} dashboard(s). Failed: ${failedDashboards.join(", ")}`;

        return { success, message, updatedCount, failedDashboards };
      } catch (error: any) {
        console.error("[Bulk Embedded Config] Error:", error.message);
        
        // If it's our BAD_USER_INPUT, rethrow it
        if (error.extensions?.code === "BAD_USER_INPUT") {
          throw error;
        }

        throw new GraphQLError(
          "Bulk embedding configuration update failed. Please check if embedding is enabled in Superset.",
          { extensions: { code: "INTERNAL_SERVER_ERROR" } },
        );
      }
    },

    /**
     * Reset Catalog — for when the Superset/Grafana instance was changed and
     * every stored dashboard reference is now meaningless.
     *
     * Deletes (permanently, in one transaction):
     *   - role_dashboards   : every individual dashboard assignment to roles
     *   - folder_dashboards : every report placed inside a folder
     *   - dashboards        : the catalog itself (hard delete, incl. soft-deleted rows,
     *                         so ids from the new Superset can never collide with old rows)
     * Keeps:
     *   - report_folders    : folder names / colours / types
     *   - role_folders      : which roles a folder is assigned to (folders are just empty)
     * Never touches Superset/Grafana themselves.
     */
    resetDashboardCatalog: async (
      _: any,
      { confirmText, source, resyncAfterReset }: any,
      context: any,
    ) => {
      clearReportAccessCache(); // Historical Report access follows Report Settings
      if (String(confirmText || "").trim() !== "RESET") {
        throw new GraphQLError('Type "RESET" to confirm the catalog reset.', {
          extensions: { code: "BAD_USER_INPUT" },
        });
      }
      const src = source == null || source === "" ? null : String(source).toLowerCase();
      if (src !== null && src !== "superset" && src !== "grafana") {
        throw new GraphQLError('source must be "superset", "grafana" or empty (all).', {
          extensions: { code: "BAD_USER_INPUT" },
        });
      }

      const { dashboard, role_dashboard, folder_dashboard, report_folder } = context.models;
      const transaction = await sequelize.transaction();
      let removedRoleAssignments = 0;
      let removedFolderEntries = 0;
      let removedDashboards = 0;
      try {
        if (src === null) {
          removedRoleAssignments = await role_dashboard.destroy({ where: {}, transaction });
          removedFolderEntries = await folder_dashboard.destroy({ where: {}, transaction });
          removedDashboards = await dashboard.destroy({ where: {}, force: true, transaction });
        } else {
          // Subquery instead of an id list (MSSQL caps a query at 2100 parameters).
          // `src` is validated above, so the literal is safe.
          removedRoleAssignments = await role_dashboard.destroy({
            where: {
              dashboard_id: {
                [Op.in]: sequelize.literal(`(SELECT id FROM dashboards WHERE source = '${src}')`),
              },
            },
            transaction,
          });
          removedFolderEntries = await folder_dashboard.destroy({
            where: { source: src },
            transaction,
          });
          removedDashboards = await dashboard.destroy({
            where: { source: src },
            force: true,
            transaction,
          });
        }
        await transaction.commit();
      } catch (error: any) {
        await transaction.rollback().catch(() => null);
        console.error("[resetDashboardCatalog]", error);
        throw new GraphQLError("Failed to reset the dashboard catalog. Nothing was deleted.", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }

      clearLiveDashboardKeysCache();
      const keptFolders = await report_folder.count().catch(() => 0);

      const descText =
        `Reset catalog (${src || "all sources"}): removed ${removedDashboards} dashboard(s), ` +
        `${removedFolderEntries} folder entr${removedFolderEntries === 1 ? "y" : "ies"}, ` +
        `${removedRoleAssignments} role assignment(s); kept ${keptFolders} folder(s)`;
      await context.models.audit_log
        .create({
          action: "Dashboard Catalog Reset",
          description: descText.length > 150 ? descText.substring(0, 147) + "..." : descText,
          type: "dashboard-reports",
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        })
        .catch((e: any) => console.warn(`[resetDashboardCatalog] audit log failed: ${e?.message}`));

      // Optionally import the dashboards of the (new) BI instance right away.
      // A failed sync does not undo the reset — the admin can press Sync later.
      let sync: any = null;
      let syncNote = "";
      if (resyncAfterReset) {
        try {
          sync = await syncCatalog(context);
          syncNote = ` ${sync.message}.`;
        } catch (e: any) {
          syncNote = ` Re-sync failed (${e?.message || "unknown error"}) — check BI settings and press Sync Catalog.`;
        }
      }

      return {
        success: true,
        message:
          `Catalog reset: removed ${removedDashboards} report(s), ${removedFolderEntries} folder entr${
            removedFolderEntries === 1 ? "y" : "ies"
          } and ${removedRoleAssignments} individual assignment(s). ${keptFolders} folder(s) kept.` + syncNote,
        removedDashboards,
        removedRoleAssignments,
        removedFolderEntries,
        keptFolders,
        sync,
      };
    },

    /**
     * Removes catalog rows that Sync Catalog reported as orphans (deleted on
     * Superset/Grafana). Only touches this app's DB — never Superset/Grafana.
     * Also clears role links and folder mappings so folders stop showing them.
     */
    removeOrphanDashboards: async (_: any, { ids }: any, context: any) => {
      clearReportAccessCache(); // Historical Report access follows Report Settings
      try {
        const dashboardIds = (Array.isArray(ids) ? ids : [])
          .map((id: any) => Number(id))
          .filter((id: number) => Number.isFinite(id));
        if (dashboardIds.length === 0) {
          throw new GraphQLError("No dashboards selected to remove", {
            extensions: { code: "BAD_USER_INPUT" },
          });
        }

        let successCount = 0;
        const failures: string[] = [];
        const removedNames: string[] = [];

        for (const dashboardId of dashboardIds) {
          const transaction = await sequelize.transaction();
          try {
            const dash = await context.models.dashboard.findByPk(dashboardId, { transaction });
            if (!dash) {
              await transaction.rollback();
              failures.push(`#${dashboardId}: not found`);
              continue;
            }

            await context.models.role_dashboard.destroy({
              where: { dashboard_id: dashboardId },
              transaction,
            });

            const extKeys = [dash.external_id, dash.slug, dash.embedded_uuid, String(dash.id)]
              .map((v: any) => (v == null ? "" : String(v).trim()))
              .filter(Boolean);
            if (extKeys.length > 0) {
              await context.models.folder_dashboard.destroy({
                where: { source: dash.source, external_id: { [Op.in]: [...new Set(extKeys)] } },
                transaction,
              });
            }

            await dash.destroy({ transaction }); // paranoid → soft delete
            await transaction.commit();
            successCount += 1;
            removedNames.push(dash.name);
          } catch (err: any) {
            await transaction.rollback().catch(() => null);
            failures.push(`#${dashboardId}: ${err?.message || "failed"}`);
          }
        }

        clearLiveDashboardKeysCache();

        if (successCount > 0) {
          const descText = `Removed ${successCount} orphan report(s) from catalog: ${removedNames.join(", ")}`;
          await context.models.audit_log.create({
            action: "Orphan Dashboards Removed",
            description: descText.length > 150 ? descText.substring(0, 147) + "..." : descText,
            type: "dashboard-reports",
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          });
        }

        if (successCount === 0) {
          throw new GraphQLError(failures[0] || "Failed to remove selected reports", {
            extensions: { code: "BAD_USER_INPUT", details: failures },
          });
        }

        return {
          success: failures.length === 0,
          message:
            failures.length === 0
              ? `Removed ${successCount} report${successCount === 1 ? "" : "s"} from the catalog`
              : `Removed ${successCount}; skipped ${failures.length}. ${failures.slice(0, 2).join("; ")}`,
        };
      } catch (error: any) {
        if (error instanceof GraphQLError) throw error;
        console.error("[removeOrphanDashboards]", error);
        throw new GraphQLError("Failed to remove orphan dashboards", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: error.message },
        });
      }
    },
  },
};
