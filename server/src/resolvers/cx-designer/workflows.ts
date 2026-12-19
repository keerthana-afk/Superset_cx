import { GraphQLError } from "graphql";
import { Op } from "sequelize";
import { LIKE_OP } from '../../utils/core/dialect-helper';
import moment from "moment";
import { v4 as uuidv4 } from "uuid";
import axios from "axios";
import https from "https";
import { sequelize } from "../../models";

// ── Push workflow JSON to App Server on publish (mirrors Agnocon behaviour) ───
async function pushWorkflowToAppServer(
  flowId: number,
  flow: any,
  versionName: string,
  context: any
): Promise<void> {
  try {
    // Find all applications linked to this flow
    const apps = await context.models.application.findAll({
      where: { flow_id: flowId },
      include: [
        { model: context.models.workflow_version, as: 'workflow_version', attributes: ['version_name'] },
      ],
    });
    if (!apps || apps.length === 0) return; // No application uses this flow — skip

    // Load App Server config
    let providerRecord = await context.models.auth_provider.findOne({ where: { name: 'application_server' } });
    if (!providerRecord) return;

    const serverConfig = JSON.parse(providerRecord.config || '{}');
    const { apiKey, serverPools = [] } = serverConfig;
    if (!apiKey) return;

    const savedUrl = serverConfig['publishFlowUrl'];
    const endpointUrl = (savedUrl && String(savedUrl).trim()) ? String(savedUrl).trim() : '/CustomerIntegrationService/publishFlow';
    const verifySSL = serverConfig.tlsRejectUnauthorized !== false;
    const agent = new https.Agent({ rejectUnauthorized: verifySSL });

    const DEFAULT_FIELD_MAPPINGS = [
      { sourceField: 'flow_id', targetField: 'flow_Id' },
      { sourceField: 'flow_name', targetField: 'flowname' },
    ];

    const userMappings = (serverConfig.fieldMappings || {})['publishFlow'];
    const fieldMappings: any[] = (userMappings && userMappings.length > 0) ? userMappings : DEFAULT_FIELD_MAPPINGS;

    const sourceData: any = {
      flow_id: String(flowId),
      flow_name: flow.flow_name,
      version: versionName,
    };

    const payload: any = {};
    fieldMappings.forEach((m: any) => {
      if (m.sourceField && m.targetField && sourceData[m.sourceField] !== undefined) {
        payload[m.targetField] = sourceData[m.sourceField];
      }
    });

    // Push to every pool that has an app using this flow
    const pushedUrls = new Set<string>();
    for (const app of apps) {
      const pool = serverPools.find((p: any) => p.poolId === app.od_middleware_pool_id);
      if (!pool?.serverUrls?.length) continue;
      for (const serverUrl of pool.serverUrls) {
        if (pushedUrls.has(serverUrl)) continue;
        pushedUrls.add(serverUrl);
        const fullUrl = serverUrl.replace(/\/+$/, '') + endpointUrl;
        try {
          const res = await axios({
            method: 'POST',
            url: fullUrl,
            headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
            data: payload,
            httpsAgent: agent,
            timeout: 10000,
            validateStatus: () => true,
          });
        } catch (err: any) {
          console.warn(`[AppServerSync] publishFlow auto-push failed for ${fullUrl}:`, err.message);
        }
      }
    }
  } catch (err: any) {
    // Never block the publish — just log
    console.warn('[AppServerSync] pushWorkflowToAppServer error (non-blocking):', err.message);
  }
}

/**
 * Copies the current *_draft rows for a given flow/version into the
 * published tables, replacing whatever was there before. Shared by the
 * explicit "Save" action (saveWorkflow) and the background/periodic
 * sync (syncWorkflowDraft) mutations.
 */
async function syncDraftToPublished(
  flowId: number,
  versionId: number,
  context: any,
) {
  const t = await sequelize.transaction();
  try {
    const [pages, nodes, edges, globalsDraft] = await Promise.all([
      context.models.workflow_page_draft.findAll({
        where: { flow_id: flowId, version_id: versionId },
        transaction: t,
      }),
      context.models.workflow_node_draft.findAll({
        where: { flow_id: flowId, version_id: versionId },
        transaction: t,
      }),
      context.models.workflow_edge_draft.findAll({
        where: { flow_id: flowId, version_id: versionId },
        transaction: t,
      }),
      context.models.workflow_globals_draft.findOne({
        where: { flow_id: flowId, version_id: versionId },
        order: [["id", "DESC"]],
        transaction: t,
      }),
    ]);

    // Draft page ids need to be remapped so nodes/edges keep pointing at
    // the right page after being re-created in the published table.
    await context.models.workflow_node.destroy({
      where: { flow_id: flowId, version_id: versionId },
      transaction: t,
    });
    await context.models.workflow_edge.destroy({
      where: { flow_id: flowId, version_id: versionId },
      transaction: t,
    });
    await context.models.workflow_page.destroy({
      where: { flow_id: flowId, version_id: versionId },
      transaction: t,
    });

    const pageIdMap: Record<number, number> = {};
    for (const p of pages) {
      const created = await context.models.workflow_page.create(
        {
          flow_id: flowId,
          version_id: versionId,
          page_uuid: p.page_uuid,
          page_name: p.page_name,
          page_meta: p.page_meta,
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        },
        { transaction: t },
      );
      pageIdMap[p.id] = created.id;
    }

    if (nodes.length) {
      await context.models.workflow_node.bulkCreate(
        nodes.map((n: any) => ({
          flow_id: flowId,
          version_id: versionId,
          page_id: pageIdMap[n.page_id] || n.page_id,
          node_uuid: n.node_uuid,
          node_name: n.node_name,
          node_json: n.node_json,
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        })),
        { transaction: t },
      );
    }

    if (edges.length) {
      await context.models.workflow_edge.bulkCreate(
        edges.map((e: any) => ({
          flow_id: flowId,
          version_id: versionId,
          page_id: pageIdMap[e.page_id] || e.page_id,
          edge_uuid: e.edge_uuid,
          edge_label: e.edge_label,
          edge_json: e.edge_json,
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        })),
        { transaction: t },
      );
    }

    if (globalsDraft) {
      await context.models.workflow_globals.create(
        {
          flow_id: flowId,
          version_id: versionId,
          globals_json: globalsDraft.globals_json,
          created_by: context?.user?.id,
        },
        { transaction: t },
      );
    }

    await t.commit();
  } catch (err) {
    await t.rollback();
    throw err;
  }
}

/**
 * Copies a flow/version's pages, nodes, edges, globals and version-meta
 * into another (flow, version) pair. Pulls from the *_draft tables when a
 * draft exists for the source, falling back to the published tables
 * otherwise. Shared by copyWorkflow and duplicateWorkflowVersion — both
 * open their own transaction and pass it in so the whole operation (new
 * flow/version row + copied content) commits or rolls back together.
 */
async function copyFlowVersionContent({
  context,
  transaction,
  sourceFlowId,
  sourceVersionId,
  targetFlowId,
  targetVersionId,
}: {
  context: any;
  transaction: any;
  sourceFlowId: number;
  sourceVersionId: number;
  targetFlowId: number;
  targetVersionId: number;
}) {
  const whereSource = { flow_id: sourceFlowId, version_id: sourceVersionId };

  const draftExists = await context.models.workflow_page_draft.findOne({
    where: whereSource,
    transaction,
  });

  const pageModel = draftExists
    ? context.models.workflow_page_draft
    : context.models.workflow_page;
  const nodeModel = draftExists
    ? context.models.workflow_node_draft
    : context.models.workflow_node;
  const edgeModel = draftExists
    ? context.models.workflow_edge_draft
    : context.models.workflow_edge;
  const globalsModel = draftExists
    ? context.models.workflow_globals_draft
    : context.models.workflow_globals;
  const metaModel = draftExists
    ? context.models.workflow_version_meta_draft
    : context.models.workflow_version_meta;

  const [pagesRaw, nodesRaw, edgesRaw, globalsRow, metaRow] = await Promise.all(
    [
      pageModel.findAll({
        where: whereSource,
        order: [["id", "ASC"]],
        transaction,
      }),
      nodeModel.findAll({ where: whereSource, transaction }),
      edgeModel.findAll({ where: whereSource, transaction }),
      globalsModel.findOne({
        where: whereSource,
        order: [["id", "DESC"]],
        transaction,
      }),
      metaModel.findOne({
        where: whereSource,
        order: [["id", "DESC"]],
        transaction,
      }),
    ],
  );

  const pagesList = pagesRaw.map((p: any) =>
    p.get ? p.get({ plain: true }) : p,
  );
  const nodesList = nodesRaw.map((n: any) =>
    n.get ? n.get({ plain: true }) : n,
  );
  const edgesList = edgesRaw.map((e: any) =>
    e.get ? e.get({ plain: true }) : e,
  );
  const globalsData = globalsRow
    ? globalsRow.get
      ? globalsRow.get({ plain: true })
      : globalsRow
    : null;
  const metaData = metaRow
    ? metaRow.get
      ? metaRow.get({ plain: true })
      : metaRow
    : null;

  let pages = pagesList;
  const pageOrder = metaData?.meta_json?.page_order;
  if (Array.isArray(pageOrder)) {
    pages = [...pagesList].sort((a: any, b: any) => {
      const idA = a.page_uuid || a.id;
      const idB = b.page_uuid || b.id;
      const indexA = pageOrder.indexOf(idA);
      const indexB = pageOrder.indexOf(idB);
      if (indexA === -1 && indexB === -1) return 0;
      if (indexA === -1) return 1;
      if (indexB === -1) return -1;
      return indexA - indexB;
    });
  }

  // 1. Populate Published Tables
  const pageUuidToNewPubId = new Map<string, number>();
  for (const p of pages) {
    const created = await context.models.workflow_page.create(
      {
        flow_id: targetFlowId,
        version_id: targetVersionId,
        page_uuid: p.page_uuid,
        page_name: p.page_name,
        page_meta: p.page_meta,
        created_by: context?.user?.id,
        updated_by: context?.user?.id,
      },
      { transaction },
    );
    pageUuidToNewPubId.set(p.page_uuid, created.id);
  }

  if (nodesList.length) {
    const nodesToCreate = nodesList
      .map((n: any) => {
        const sourcePage = pagesList.find(
          (p: any) => Number(p.id) === Number(n.page_id),
        );
        if (!sourcePage) return null;
        const newPageId = pageUuidToNewPubId.get(sourcePage.page_uuid);
        if (!newPageId) return null;

        return {
          flow_id: targetFlowId,
          version_id: targetVersionId,
          page_id: newPageId,
          node_uuid: n.node_uuid,
          node_name: n.node_name,
          node_json: n.node_json,
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        };
      })
      .filter(Boolean);

    if (nodesToCreate.length) {
      await context.models.workflow_node.bulkCreate(nodesToCreate, {
        transaction,
      });
    }
  }

  if (edgesList.length) {
    const edgesToCreate = edgesList
      .map((e: any) => {
        const sourcePage = pagesList.find(
          (p: any) => Number(p.id) === Number(e.page_id),
        );
        if (!sourcePage) return null;
        const newPageId = pageUuidToNewPubId.get(sourcePage.page_uuid);
        if (!newPageId) return null;

        return {
          flow_id: targetFlowId,
          version_id: targetVersionId,
          page_id: newPageId,
          edge_uuid: e.edge_uuid,
          edge_label: e.edge_label,
          edge_json: e.edge_json,
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        };
      })
      .filter(Boolean);

    if (edgesToCreate.length) {
      await context.models.workflow_edge.bulkCreate(edgesToCreate, {
        transaction,
      });
    }
  }

  if (globalsData) {
    await context.models.workflow_globals.create(
      {
        flow_id: targetFlowId,
        version_id: targetVersionId,
        globals_json: globalsData.globals_json,
        created_by: context?.user?.id,
      },
      { transaction },
    );
  }

  if (metaData) {
    await context.models.workflow_version_meta.create(
      {
        flow_id: targetFlowId,
        version_id: targetVersionId,
        meta_json: metaData.meta_json,
      },
      { transaction },
    );
  }

  // 2. Also Populate Draft Tables for the target version
  const pageUuidToNewDraftId = new Map<string, number>();
  for (const p of pages) {
    const createdDraft = await context.models.workflow_page_draft.create(
      {
        flow_id: targetFlowId,
        version_id: targetVersionId,
        page_uuid: p.page_uuid,
        page_name: p.page_name,
        page_meta: p.page_meta,
        created_by: context?.user?.id,
        updated_by: context?.user?.id,
      },
      { transaction },
    );
    pageUuidToNewDraftId.set(p.page_uuid, createdDraft.id);
  }

  if (nodesList.length) {
    const draftNodesToCreate = nodesList
      .map((n: any) => {
        const sourcePage = pagesList.find(
          (p: any) => Number(p.id) === Number(n.page_id),
        );
        if (!sourcePage) return null;
        const newPageId = pageUuidToNewDraftId.get(sourcePage.page_uuid);
        if (!newPageId) return null;

        return {
          flow_id: targetFlowId,
          version_id: targetVersionId,
          page_id: newPageId,
          node_uuid: n.node_uuid,
          node_name: n.node_name,
          node_json: n.node_json,
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        };
      })
      .filter(Boolean);

    if (draftNodesToCreate.length) {
      await context.models.workflow_node_draft.bulkCreate(draftNodesToCreate, {
        transaction,
      });
    }
  }

  if (edgesList.length) {
    const draftEdgesToCreate = edgesList
      .map((e: any) => {
        const sourcePage = pagesList.find(
          (p: any) => Number(p.id) === Number(e.page_id),
        );
        if (!sourcePage) return null;
        const newPageId = pageUuidToNewDraftId.get(sourcePage.page_uuid);
        if (!newPageId) return null;

        return {
          flow_id: targetFlowId,
          version_id: targetVersionId,
          page_id: newPageId,
          edge_uuid: e.edge_uuid,
          edge_label: e.edge_label,
          edge_json: e.edge_json,
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        };
      })
      .filter(Boolean);

    if (draftEdgesToCreate.length) {
      await context.models.workflow_edge_draft.bulkCreate(draftEdgesToCreate, {
        transaction,
      });
    }
  }

  if (globalsData) {
    await context.models.workflow_globals_draft.create(
      {
        flow_id: targetFlowId,
        version_id: targetVersionId,
        globals_json: globalsData.globals_json,
        created_by: context?.user?.id,
      },
      { transaction },
    );
  }

  if (metaData) {
    await context.models.workflow_version_meta_draft.create(
      {
        flow_id: targetFlowId,
        version_id: targetVersionId,
        meta_json: metaData.meta_json,
      },
      { transaction },
    );
  }
}

export default {
  Query: {
    // ── Workflow Types ─────────────────────────────────────────────
    workflowTypes: async (_: any, __: any, context: any) => {
      try {
        return await context.models.workflow_type.findAll({
          order: [["name", "ASC"]],
        });
      } catch (e: any) {
        throw new GraphQLError("Failed to fetch workflow types", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    // ── Workflow Groups ────────────────────────────────────────────
    workflowGroups: async (_: any, args: any, context: any) => {
      try {
        const {
          limit = 50,
          offset = 0,
          searchText,
          orderBy = "name",
          orderDirection = "ASC",
        } = args;
        const where: any = { deleted_at: null };
        if (searchText) where.name = { [LIKE_OP]: `%${searchText}%` };

        const { count, rows } =
          await context.models.workflow_group.findAndCountAll({
            where,
            limit,
            offset,
            order: [[orderBy, orderDirection.toUpperCase()]],
            include: [
              {
                model: context.models.user,
                as: "creator",
                attributes: ["first_name", "last_name"],
                required: false,
              },
              {
                model: context.models.user,
                as: "updator",
                attributes: ["first_name", "last_name"],
                required: false,
              },
            ],
          });

        // Safe manual mapping for workflow counts
        const workflowGroups = await Promise.all(
          rows.map(async (r: any) => {
            const data = r.get();
            data.workflow_count = await context.models.workflow_flow.count({
              where: { group_id: data.id, deleted_at: null },
            });
            return data;
          }),
        );

        return {
          totalCount: count,
          workflowGroups,
        };
      } catch (e: any) {
        throw new GraphQLError("Failed to fetch workflow groups", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    // ── Workflow Flows ─────────────────────────────────────────────
    workflowFlows: async (_: any, args: any, context: any) => {
      try {
        const {
          limit = 20,
          offset = 0,
          searchText,
          groupId,
          status,
          orderBy = "flow_name",
          orderDirection = "ASC",
        } = args;
        const where: any = { deleted_at: null };
        if (searchText) where.flow_name = { [LIKE_OP]: `%${searchText}%` };
        if (groupId) where.group_id = groupId;
        if (status) where.status = status;

        const { count, rows } =
          await context.models.workflow_flow.findAndCountAll({
            where,
            limit,
            offset,
            order: [[orderBy, orderDirection.toUpperCase()]],
            include: [
              {
                model: context.models.workflow_group,
                as: "group",
                required: false,
              },
              {
                model: context.models.workflow_type,
                as: "workflow_type",
                required: false,
              },
              {
                model: context.models.user,
                as: "creator",
                attributes: ["first_name", "last_name"],
                required: false,
              },
              {
                model: context.models.user,
                as: "updator",
                attributes: ["first_name", "last_name"],
                required: false,
              },
              {
                model: context.models.workflow_version,
                as: "versions",
                where: { is_current: true },
                required: false,
                limit: 1,
              },
            ],
          });

        const workflowFlows = await Promise.all(
          rows.map(async (r: any) => {
            const d = r.get({ plain: true });
            let currentVer = d.versions?.[0] || null;
            if (!currentVer) {
              const latestVer = await context.models.workflow_version.findOne({
                where: { flow_id_pk: d.flow_id, deleted_at: null },
                order: [["version_id", "DESC"]],
              });
              if (latestVer) currentVer = latestVer.get({ plain: true });
            }
            d.current_version = currentVer;
            d.version = currentVer;    // AgnoCon alias
            d.workspace_id = null;     // AgnoCon compat — COJ has no workspace
            // is_mapped comes directly from the DB column — no extra query needed
            delete d.versions;
            return d;
          }),
        );

        return {
          totalCount: count,
          workflowFlows,
        };
      } catch (e: any) {
        throw new GraphQLError("Failed to fetch workflow flows", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    // ── Single Workflow Flow ───────────────────────────────────────
    workflowFlow: async (_: any, { flowId }: any, context: any) => {
      try {
        const flow = await context.models.workflow_flow.findOne({
          where: { flow_id: flowId },
          include: [
            {
              model: context.models.workflow_group,
              as: "group",
              required: false,
            },
            {
              model: context.models.workflow_type,
              as: "workflow_type",
              required: false,
            },
            {
              model: context.models.workflow_version,
              as: "versions",
              where: { is_current: true },
              required: false,
              limit: 1,
            },
          ],
        });
        if (!flow)
          throw new GraphQLError("Workflow flow not found", {
            extensions: { code: "NOT_FOUND" },
          });
        const d = flow.get({ plain: true });
        let currentVer = d.versions?.[0] || null;
        if (!currentVer) {
          const latestVer = await context.models.workflow_version.findOne({
            where: { flow_id_pk: flowId, deleted_at: null },
            order: [["version_id", "DESC"]],
          });
          if (latestVer) currentVer = latestVer.get({ plain: true });
        }
        d.current_version = currentVer;
        d.version = currentVer; // AgnoCon alias
        d.workspace_id = null;  // COJ has no workspace concept — return null for middleware compat
        delete d.versions;
        return d;
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to fetch workflow flow", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    // ── AgnoCon-compatible alias: workFlowById(flow_id, version_id) ───────────
    workFlowById: async (_: any, { flow_id, version_id }: any, context: any) => {
      try {
        const flow = await context.models.workflow_flow.findOne({
          where: { flow_id },
          include: [
            { model: context.models.workflow_group, as: "group", required: false },
            { model: context.models.workflow_type, as: "workflow_type", required: false },
            { model: context.models.workflow_version, as: "versions", required: false },
          ],
        });
        if (!flow)
          throw new GraphQLError("Workflow flow not found", { extensions: { code: "NOT_FOUND" } });

        const d = flow.get({ plain: true });
        const versions: any[] = d.versions || [];

        let pickedVersion: any = null;
        if (version_id) {
          pickedVersion = versions.find((v: any) => v.version_id === Number(version_id)) || null;
        } else {
          pickedVersion =
            versions.find((v: any) => v.is_current && v.status === 'published') ||
            versions.find((v: any) => v.status === 'published') ||
            versions.find((v: any) => v.is_current) ||
            null;
        }

        // Null-fill workspace_id — COJ has no workspace concept but middleware expects the field
        if (pickedVersion) pickedVersion.workspace_id = null;

        d.current_version = pickedVersion || {};
        d.version = pickedVersion || {}; // AgnoCon-compatible field name
        d.workspace_id = null;     // AgnoCon-compatible field — always null in COJ
        delete d.versions;
        return d;
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to fetch workflow by id", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    // ── Workflow Versions ──────────────────────────────────────────
    workflowVersions: async (_: any, { flowId }: any, context: any) => {
      try {
        const { count, rows } =
          await context.models.workflow_version.findAndCountAll({
            where: { flow_id_pk: flowId, deleted_at: null },
            order: [["created_at", "DESC"]],
          });
        return { totalCount: count, versions: rows.map((r: any) => r.get()) };
      } catch (e: any) {
        throw new GraphQLError("Failed to fetch versions", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    workflowVersion: async (_: any, { versionId }: any, context: any) => {
      try {
        const v = await context.models.workflow_version.findByPk(versionId);
        if (!v)
          throw new GraphQLError("Version not found", {
            extensions: { code: "NOT_FOUND" },
          });
        return v.get();
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to fetch version", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    // ── Workflow Canvas ────────────────────────────────────────────
    workflowCanvas: async (
      _: any,
      { flowId, versionId }: any,
      context: any,
    ) => {
      try {
        let targetVersionId = Number(versionId);
        if (!targetVersionId) {
          const activeVer =
            (await context.models.workflow_version.findOne({
              where: { flow_id_pk: Number(flowId), is_current: true },
            })) ||
            (await context.models.workflow_version.findOne({
              where: { flow_id_pk: Number(flowId) },
              order: [["version_id", "DESC"]],
            }));
          targetVersionId = activeVer?.version_id
            ? Number(activeVer.version_id)
            : targetVersionId;
        }

        const flowIdNum = Number(flowId);
        const versionIdNum = Number(targetVersionId);

        // 1. Check if draft pages exist
        let draftPages = await context.models.workflow_page_draft.findAll({
          where: { flow_id: flowIdNum, version_id: versionIdNum },
          order: [["id", "ASC"]],
        });

        const isDraft = draftPages && draftPages.length > 0;

        if (isDraft) {
          const [draftNodes, draftEdges, draftGlobals] = await Promise.all([
            context.models.workflow_node_draft.findAll({
              where: { flow_id: flowIdNum, version_id: versionIdNum },
            }),
            context.models.workflow_edge_draft.findAll({
              where: { flow_id: flowIdNum, version_id: versionIdNum },
            }),
            context.models.workflow_globals_draft.findOne({
              where: { flow_id: flowIdNum, version_id: versionIdNum },
              order: [["id", "DESC"]],
            }),
          ]);

          return {
            pages: draftPages.map((r: any) => r.get()),
            nodes: draftNodes.map((r: any) => r.get()),
            edges: draftEdges.map((r: any) => r.get()),
            globals: draftGlobals?.get() || null,
          };
        }

        // 2. Fallback to published tables
        const [pages, nodes, edges, globals] = await Promise.all([
          context.models.workflow_page.findAll({
            where: { flow_id: flowIdNum, version_id: versionIdNum },
            order: [["id", "ASC"]],
          }),
          context.models.workflow_node.findAll({
            where: { flow_id: flowIdNum, version_id: versionIdNum },
          }),
          context.models.workflow_edge.findAll({
            where: { flow_id: flowIdNum, version_id: versionIdNum },
          }),
          context.models.workflow_globals.findOne({
            where: { flow_id: flowIdNum, version_id: versionIdNum },
            order: [["id", "DESC"]],
          }),
        ]);

        return {
          pages: pages.map((r: any) => r.get()),
          nodes: nodes.map((r: any) => r.get()),
          edges: edges.map((r: any) => r.get()),
          globals: globals?.get() || null,
        };
      } catch (e: any) {
        throw new GraphQLError("Failed to fetch canvas", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    // ── Single page (draft) ────────────────────────────────────────
    workflowPage: async (
      _: any,
      { flowId, versionId, pageId }: any,
      context: any,
    ) => {
      try {
        const page = await context.models.workflow_page_draft.findOne({
          where: { id: pageId, flow_id: flowId, version_id: versionId },
        });
        if (!page) return null;

        const [nodes, edges] = await Promise.all([
          context.models.workflow_node_draft.findAll({
            where: { page_id: pageId, flow_id: flowId, version_id: versionId },
          }),
          context.models.workflow_edge_draft.findAll({
            where: { page_id: pageId, flow_id: flowId, version_id: versionId },
          }),
        ]);

        return {
          ...page.get(),
          nodes: nodes.map((n: any) => n.get()),
          edges: edges.map((e: any) => e.get()),
        };
      } catch (e: any) {
        throw new GraphQLError("Failed to fetch page", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    getWorkflowPage: async (_: any, args: any, context: any) => {
      try {
        const { flow_id, version_id, page_uuid } = args;

        let targetVersionId = Number(version_id);
        if (!targetVersionId) {
          const activeVer =
            (await context.models.workflow_version.findOne({
              where: { flow_id_pk: Number(flow_id), is_current: true },
            })) ||
            (await context.models.workflow_version.findOne({
              where: { flow_id_pk: Number(flow_id) },
              order: [["version_id", "DESC"]],
            }));
          targetVersionId = activeVer?.version_id
            ? Number(activeVer.version_id)
            : targetVersionId;
        }

        let page = await context.models.workflow_page_draft.findOne({
          where: {
            flow_id: Number(flow_id),
            version_id: targetVersionId,
            page_uuid: String(page_uuid),
          },
        });

        const isDraft = !!page;
        if (!page) {
          page = await context.models.workflow_page.findOne({
            where: {
              flow_id: Number(flow_id),
              version_id: targetVersionId,
              page_uuid: String(page_uuid),
            },
          });
        }

        if (!page)
          throw new GraphQLError("Page not found", {
            extensions: { code: "NOT_FOUND" },
          });

        const [nodes, edges] = await Promise.all([
          isDraft
            ? context.models.workflow_node_draft.findAll({
              where: {
                flow_id: Number(flow_id),
                version_id: targetVersionId,
                page_id: page.id,
              },
            })
            : context.models.workflow_node.findAll({
              where: {
                flow_id: Number(flow_id),
                version_id: targetVersionId,
                page_id: page.id,
              },
            }),
          isDraft
            ? context.models.workflow_edge_draft.findAll({
              where: {
                flow_id: Number(flow_id),
                version_id: targetVersionId,
                page_id: page.id,
              },
            })
            : context.models.workflow_edge.findAll({
              where: {
                flow_id: Number(flow_id),
                version_id: targetVersionId,
                page_id: page.id,
              },
            }),
        ]);

        return {
          page: page.get(),
          nodes: nodes.map((n: any) => n.get()),
          edges: edges.map((e: any) => e.get()),
        };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to fetch page", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    // ── Conversation Preview executions ───────────────────────────
    getExecution: async (_: any, { id }: any, context: any) => {
      try {
        return await context.models.workflow_execution.findByPk(id);
      } catch (e: any) {
        throw new GraphQLError("Failed to fetch execution", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    listExecutions: async (
      _: any,
      { flowId, limit = 500, offset = 0 }: any,
      context: any,
    ) => {
      try {
        return await context.models.workflow_execution.findAll({
          where: { flow_id: flowId },
          order: [["created_at", "DESC"]],
          limit,
          offset,
        });
      } catch (e: any) {
        throw new GraphQLError("Failed to fetch executions", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },
  },

  Mutation: {
    // ── Workflow Groups ────────────────────────────────────────────
    upsertWorkflowGroup: async (_: any, args: any, context: any) => {
      try {
        const { id, name } = args;
        const existing = id
          ? await context.models.workflow_group.findByPk(id)
          : null;

        // Duplicate name check
        const dup = await context.models.workflow_group.findOne({
          where: { name, deleted_at: null },
        });
        if (dup && (!existing || dup.id !== existing.id)) {
          throw new GraphQLError(`Group "${name}" already exists`, {
            extensions: { code: "BAD_USER_INPUT" },
          });
        }

        if (existing) {
          await context.models.workflow_group.update(
            {
              name,
              updated_by: context?.user?.id,
              updated_at: moment.utc().format(),
            },
            { where: { id } },
          );
        } else {
          await context.models.workflow_group.create({
            name,
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          });
        }
        await context.models.audit_log.create({
          action: id ? "Workflow Group Updated" : "Workflow Group Created",
          description: `Workflow group "${name}" ${id ? "updated" : "created"}`,
          type: "workflow-groups",
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        });
        return {
          success: true,
          message: id
            ? "Group updated successfully"
            : "Group created successfully",
        };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to upsert workflow group", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    deleteWorkflowGroup: async (_: any, { id }: any, context: any) => {
      try {
        const group = await context.models.workflow_group.findByPk(id);
        if (!group)
          throw new GraphQLError("Group not found", {
            extensions: { code: "NOT_FOUND" },
          });

        const count = await context.models.workflow_flow.count({
          where: { group_id: id, deleted_at: null },
        });
        if (count > 0)
          throw new GraphQLError(
            `Group "${group.name}" cannot be deleted — it has ${count} flow(s) assigned`,
            { extensions: { code: "FORBIDDEN" } },
          );

        await context.models.workflow_group.update(
          { deleted_at: moment.utc().format() },
          { where: { id } },
        );
        await context.models.audit_log.create({
          action: "Workflow Group Deleted",
          description: `Workflow group "${group.name}" deleted`,
          type: "workflow-groups",
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        });
        return { success: true, message: "Group deleted successfully" };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to delete group", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    // ── Workflow Flows ─────────────────────────────────────────────
    upsertWorkflowFlow: async (_: any, args: any, context: any) => {
      try {
        const {
          flowId,
          flowName,
          groupId,
          workflowTypeId = 1,
          status = "draft",
        } = args;
        const existing = flowId
          ? await context.models.workflow_flow.findOne({
            where: { flow_id: flowId, deleted_at: null },
          })
          : null;

        if (existing) {
          await context.models.workflow_flow.update(
            {
              flow_name: flowName,
              group_id: groupId,
              workflow_type_id: workflowTypeId,
              status,
              updated_by: context?.user?.id,
              updated_at: moment.utc().format(),
            },
            { where: { flow_id: flowId } },
          );
        } else {
          const newFlow = await context.models.workflow_flow.create({
            flow_name: flowName,
            group_id: groupId,
            workflow_type_id: workflowTypeId,
            status,
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          });
          // Auto-create initial draft version
          await context.models.workflow_version.create({
            flow_id_pk: newFlow.flow_id,
            version_name: "1.0",
            json_data: {},
            ivr_json: {},
            is_current: false,
            status: "draft",
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          });
          await context.models.audit_log.create({
            action: "Workflow Created",
            description: `Workflow "${flowName}" created`,
            type: "workflows",
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          });
          return {
            success: true,
            message: "Workflow created successfully",
            id: newFlow.flow_id,
          };
        }

        let groupName = "Unknown Group"; if (groupId) { const group = await context.models.workflow_group.findByPk(groupId); if (group) groupName = group.name; } await context.models.audit_log.create({ action: "Workflow Updated", description: `Workflow "${flowName}" properties updated (Group: ${groupName})`, type: "workflows", created_by: context?.user?.id, updated_by: context?.user?.id });
        return {
          success: true,
          message: "Workflow updated successfully",
          id: flowId,
        };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to upsert workflow", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    deleteWorkflowFlow: async (_: any, { flowId }: any, context: any) => {
      try {
        const flow = await context.models.workflow_flow.findOne({
          where: { flow_id: flowId, deleted_at: null },
        });
        if (!flow)
          throw new GraphQLError("Workflow not found", {
            extensions: { code: "NOT_FOUND" },
          });

        const currentPublishedVer =
          await context.models.workflow_version.findOne({
            where: {
              flow_id_pk: flowId,
              is_current: true,
              status: "published",
              deleted_at: null,
            },
          });

        if (currentPublishedVer) {
          throw new GraphQLError(
            "Cannot delete a workflow that has a current published version",
            {
              extensions: { code: "FORBIDDEN" },
            },
          );
        }

        await context.models.workflow_flow.update(
          { deleted_at: moment.utc().format() },
          { where: { flow_id: flowId } },
        );
        await context.models.audit_log.create({
          action: "Workflow Deleted",
          description: `Workflow "${flow.flow_name}" deleted`,
          type: "workflows",
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        });
        return { success: true, message: "Workflow deleted successfully" };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to delete workflow", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    // ── Workflow Versions ──────────────────────────────────────────
    createWorkflowVersion: async (_: any, args: any, context: any) => {
      try {
        const { flowId, versionName, jsonData, ivrJson } = args;
        const flow = await context.models.workflow_flow.findOne({
          where: { flow_id: flowId, deleted_at: null },
        });
        if (!flow)
          throw new GraphQLError("Flow not found", {
            extensions: { code: "NOT_FOUND" },
          });

        const newVersion = await context.models.workflow_version.create({
          flow_id_pk: flowId,
          version_name: versionName,
          json_data: jsonData || {},
          ivr_json: ivrJson || {},
          is_current: false,
          status: "draft",
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        });
        await context.models.audit_log.create({
          action: "Workflow Version Created",
          description: `Version "${versionName}" created in workflow "${flow?.flow_name || flowId}"`,
          type: "workflows",
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        });
        return {
          success: true,
          message: "Version created",
          id: newVersion.version_id,
        };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to create version", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    publishWorkflowVersion: async (
      _: any,
      { versionId }: any,
      context: any,
    ) => {
      try {
        const version =
          await context.models.workflow_version.findByPk(versionId);
        if (!version)
          throw new GraphQLError("Version not found", {
            extensions: { code: "NOT_FOUND" },
          });
        // Unpublish all others for the same flow
        await context.models.workflow_version.update(
          { is_current: false },
          { where: { flow_id_pk: version.flow_id_pk } },
        );
        await context.models.workflow_version.update(
          { is_current: true, status: "published" },
          { where: { version_id: versionId } },
        );
        // Snapshot meta await context.models.workflow_version_meta.create({ flow_id: version.flow_id_pk, version_id: versionId, meta_json: { published_by: context?.user?.id, published_at: moment.utc().format(), }, }); const flow = await context.models.workflow_flow.findByPk(version.flow_id_pk); await context.models.audit_log.create({ action: "Workflow Published", description: `Workflow "${flow?.flow_name || version.flow_id_pk}" version "${version.version_name}" was published`, type: "workflows", created_by: context?.user?.id, updated_by: context?.user?.id, }); return { success: true, message: "Version published successfully" };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to publish version", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    archiveWorkflowVersion: async (
      _: any,
      { versionId }: any,
      context: any,
    ) => {
      try {
        const version =
          await context.models.workflow_version.findByPk(versionId);
        if (!version)
          throw new GraphQLError("Version not found", {
            extensions: { code: "NOT_FOUND" },
          });
        await context.models.workflow_version.update(
          { status: "archived", is_current: false },
          { where: { version_id: versionId } },
        );
        const archivedFlow = await context.models.workflow_flow.findByPk(version.flow_id_pk);
        await context.models.audit_log.create({
          action: "Workflow Version Archived",
          description: `Version "${version.version_name}" archived in workflow "${archivedFlow?.flow_name || version.flow_id_pk}"`,
          type: "workflows",
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        });
        return { success: true, message: "Version archived" };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to archive version", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    // ── Save Canvas ────────────────────────────────────────────────
    saveWorkflowCanvas: async (_: any, args: any, context: any) => {
      try {
        const { flowId, versionId, pages, nodes, edges, globalsJson } = args;
        const t = await sequelize.transaction();
        try {
          // Clear existing canvas data for this version
          await context.models.workflow_node.destroy({
            where: { flow_id: flowId, version_id: versionId },
            transaction: t,
          });
          await context.models.workflow_edge.destroy({
            where: { flow_id: flowId, version_id: versionId },
            transaction: t,
          });
          await context.models.workflow_page.destroy({
            where: { flow_id: flowId, version_id: versionId },
            transaction: t,
          });

          // Re-insert pages
          if (pages?.length) {
            const pageInserts = pages.map((p: any) => ({
              ...p,
              flow_id: flowId,
              version_id: versionId,
              created_by: context?.user?.id,
              updated_by: context?.user?.id,
            }));
            await context.models.workflow_page.bulkCreate(pageInserts, {
              transaction: t,
            });
          }

          // Re-insert nodes
          if (nodes?.length) {
            const nodeInserts = nodes.map((n: any) => ({
              ...n,
              flow_id: flowId,
              version_id: versionId,
              created_by: context?.user?.id,
              updated_by: context?.user?.id,
            }));
            await context.models.workflow_node.bulkCreate(nodeInserts, {
              transaction: t,
            });
          }

          // Re-insert edges
          if (edges?.length) {
            const edgeInserts = edges.map((e: any) => ({
              ...e,
              flow_id: flowId,
              version_id: versionId,
              created_by: context?.user?.id,
              updated_by: context?.user?.id,
            }));
            await context.models.workflow_edge.bulkCreate(edgeInserts, {
              transaction: t,
            });
          }

          // Save globals (append-only snapshot)
          if (globalsJson) {
            await context.models.workflow_globals.create(
              {
                flow_id: flowId,
                version_id: versionId,
                globals_json: globalsJson,
                created_by: context?.user?.id,
              },
              { transaction: t },
            );
          }

          await t.commit();
          return { success: true, message: "Canvas saved successfully" };
        } catch (err) {
          await t.rollback();
          throw err;
        }
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to save canvas", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    // ── Draft autosave ───────────────────────────────────────────────

    saveNodeDraft: async (_: any, args: any, context: any) => {
      try {
        const { flowId, versionId, pageId, nodeUuid, nodeName, nodeJson } =
          args;
        const existing = await context.models.workflow_node_draft.findOne({
          where: {
            flow_id: flowId,
            version_id: versionId,
            page_id: pageId,
            node_uuid: nodeUuid,
          },
        });

        if (existing) {
          await existing.update({
            node_name: nodeName ?? existing.node_name,
            node_json: nodeJson ?? existing.node_json,
            updated_by: context?.user?.id,
          });
          try {
            if (nodeName && nodeName !== existing.node_name) {
              const flow = await context.models.workflow_flow.findByPk(flowId);
              await context.models.audit_log.create({
                action: "Workflow Node Updated",
                description: `Node renamed from "${existing.node_name}" to "${nodeName}" in workflow "${flow?.flow_name || flowId}"`,
                type: "workflows",
                created_by: context?.user?.id,
                updated_by: context?.user?.id,
              });
            }
          } catch (_) { }
          return {
            success: true,
            message: "Node draft saved",
            id: existing.id,
          };
        }

        const created = await context.models.workflow_node_draft.create({ flow_id: flowId, version_id: versionId, page_id: pageId, node_uuid: nodeUuid, node_name: nodeName || nodeUuid, node_json: nodeJson || {}, created_by: context?.user?.id, updated_by: context?.user?.id, }); const flow = await context.models.workflow_flow.findByPk(flowId); await context.models.audit_log.create({ action: "Workflow Node Added", description: `Added node "${nodeName || nodeUuid}" to workflow "${flow?.flow_name || flowId}"`, type: "workflows", created_by: context?.user?.id, updated_by: context?.user?.id, }); return { success: true, message: "Node draft created", id: created.id };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to save node draft", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    deleteNodeDraft: async (
      _: any,
      { flowId, versionId, nodeUuid }: any,
      context: any,
    ) => {
      try {
        const deletedNode = await context.models.workflow_node_draft.findOne({
          where: { flow_id: flowId, version_id: versionId, node_uuid: nodeUuid },
        });
        await context.models.workflow_node_draft.destroy({
          where: {
            flow_id: flowId,
            version_id: versionId,
            node_uuid: nodeUuid,
          },
        });
        try {
          const flow = await context.models.workflow_flow.findByPk(flowId);
          await context.models.audit_log.create({
            action: "Workflow Node Removed",
            description: `Node "${deletedNode?.node_name || nodeUuid}" removed from workflow "${flow?.flow_name || flowId}"`,
            type: "workflows",
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          });
        } catch (_) { }
        return { success: true, message: "Node draft deleted" };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to delete node draft", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    saveEdgeDraft: async (_: any, args: any, context: any) => {
      try {
        const { flowId, versionId, pageId, edgeUuid, edgeLabel, edgeJson } =
          args;
        const existing = await context.models.workflow_edge_draft.findOne({
          where: {
            flow_id: flowId,
            version_id: versionId,
            page_id: pageId,
            edge_uuid: edgeUuid,
          },
        });

        if (existing) {
          await existing.update({
            edge_label: edgeLabel ?? existing.edge_label,
            edge_json: edgeJson ?? existing.edge_json,
            updated_by: context?.user?.id,
          });
          return {
            success: true,
            message: "Edge draft saved",
            id: existing.id,
          };
        }

        const created = await context.models.workflow_edge_draft.create({
          flow_id: flowId,
          version_id: versionId,
          page_id: pageId,
          edge_uuid: edgeUuid,
          edge_label: edgeLabel || null,
          edge_json: edgeJson || {},
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        });
        return { success: true, message: "Edge draft created", id: created.id };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to save edge draft", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    deleteEdgeDraft: async (
      _: any,
      { flowId, versionId, edgeUuid }: any,
      context: any,
    ) => {
      try {
        const deletedEdge = await context.models.workflow_edge_draft.findOne({
          where: { flow_id: flowId, version_id: versionId, edge_uuid: edgeUuid },
        });
        await context.models.workflow_edge_draft.destroy({
          where: {
            flow_id: flowId,
            version_id: versionId,
            edge_uuid: edgeUuid,
          },
        });
        try {
          const flow = await context.models.workflow_flow.findByPk(flowId);
          await context.models.audit_log.create({
            action: "Workflow Connection Removed",
            description: `Connection "${deletedEdge?.edge_label || edgeUuid}" removed from workflow "${flow?.flow_name || flowId}"`,
            type: "workflows",
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          });
        } catch (_) { }
        return { success: true, message: "Edge draft deleted" };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to delete edge draft", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    createDraftPage: async (_: any, args: any, context: any) => {
      try {
        const { flowId, versionId, pageName, pageMeta } = args;
        const created = await context.models.workflow_page_draft.create({
          flow_id: flowId,
          version_id: versionId,
          page_uuid: uuidv4(),
          page_name: pageName,
          page_meta: pageMeta || {},
          created_by: context?.user?.id,
          updated_by: context?.user?.id,
        });
        try {
          const flow = await context.models.workflow_flow.findByPk(flowId);
          await context.models.audit_log.create({
            action: "Workflow Page Added",
            description: `Page "${pageName}" added to workflow "${flow?.flow_name || flowId}"`,
            type: "workflows",
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          });
        } catch (_) { }
        return { success: true, message: "Page draft created", id: created.id };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to create draft page", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    deleteDraftPage: async (
      _: any,
      { flowId, versionId, pageId }: any,
      context: any,
    ) => {
      try {
        const t = await sequelize.transaction();
        try {
          await context.models.workflow_node_draft.destroy({
            where: { flow_id: flowId, version_id: versionId, page_id: pageId },
            transaction: t,
          });
          await context.models.workflow_edge_draft.destroy({
            where: { flow_id: flowId, version_id: versionId, page_id: pageId },
            transaction: t,
          });
          await context.models.workflow_page_draft.destroy({
            where: { id: pageId, flow_id: flowId, version_id: versionId },
            transaction: t,
          });
          await t.commit();
          return { success: true, message: "Page draft deleted" };
        } catch (err) {
          await t.rollback();
          throw err;
        }
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to delete draft page", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    savePageDraft: async (_: any, args: any, context: any) => {
      try {
        const { flowId, versionId, pageId, pageName, pageMeta } = args;
        const page = await context.models.workflow_page_draft.findOne({
          where: { id: pageId, flow_id: flowId, version_id: versionId },
        });
        if (!page)
          throw new GraphQLError("Page draft not found", {
            extensions: { code: "NOT_FOUND" },
          });

        await page.update({
          page_name: pageName ?? page.page_name,
          page_meta: pageMeta ?? page.page_meta,
          updated_by: context?.user?.id,
        });
        return { success: true, message: "Page draft saved" };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to save page draft", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    saveGlobalsDraft: async (
      _: any,
      { flowId, versionId, globalsJson }: any,
      context: any,
    ) => {
      try {
        const existing = await context.models.workflow_globals_draft.findOne({
          where: { flow_id: flowId, version_id: versionId },
          order: [["id", "DESC"]],
        });

        if (existing) {
          await existing.update({ globals_json: globalsJson || {} });
        } else {
          await context.models.workflow_globals_draft.create({
            flow_id: flowId,
            version_id: versionId,
            globals_json: globalsJson || {},
            created_by: context?.user?.id,
          });
        }

        // The designer reads published globals when this version has no draft
        // pages. Keep that row current so the first Save is still there on reload.
        const draftPageCount = await context.models.workflow_page_draft.count({
          where: { flow_id: flowId, version_id: versionId },
        });
        if (!draftPageCount) {
          await context.models.workflow_globals.create({
            flow_id: flowId,
            version_id: versionId,
            globals_json: globalsJson || {},
            created_by: context?.user?.id,
          });
        }
        return { success: true, message: "Globals draft saved" };
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to save globals draft", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    saveVersionMetaDraft: async (
      _: any,
      { versionId, metaJson }: any,
      context: any,
    ) => {
      try {
        const version =
          await context.models.workflow_version.findByPk(versionId);
        if (!version)
          throw new GraphQLError("Version not found", {
            extensions: { code: "NOT_FOUND" },
          });

        const existing =
          await context.models.workflow_version_meta_draft.findOne({
            where: { flow_id: version.flow_id_pk, version_id: versionId },
            order: [["id", "DESC"]],
          });

        if (existing) {
          await existing.update({ meta_json: metaJson || {} });
        } else {
          await context.models.workflow_version_meta_draft.create({
            flow_id: version.flow_id_pk,
            version_id: versionId,
            meta_json: metaJson || {},
          });
        }
        return { success: true, message: "Version meta draft saved" };
      } catch (e: any) {
        throw new GraphQLError(
          e.message || "Failed to save version meta draft",
          { extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message } },
        );
      }
    },

    // ── Promote draft → published ────────────────────────────────────
    syncWorkflowDraft: async (_: any, args: any, context: any) => {
      const { flow_id, version_id, json_data } = args;
      const flowIdNum = Number(flow_id);
      const versionIdNum = Number(version_id);
      const userId = context?.user?.id;
      const t = await sequelize.transaction();

      try {
        const {
          pages = [],
          viewport,
          activeTabId,
          globalProperties,
        } = json_data || {};

        // 1. Clear existing drafts
        await Promise.all([
          context.models.workflow_page_draft.destroy({
            where: { flow_id: flowIdNum, version_id: versionIdNum },
            transaction: t,
          }),
          context.models.workflow_node_draft.destroy({
            where: { flow_id: flowIdNum, version_id: versionIdNum },
            transaction: t,
          }),
          context.models.workflow_edge_draft.destroy({
            where: { flow_id: flowIdNum, version_id: versionIdNum },
            transaction: t,
          }),
          context.models.workflow_globals_draft.destroy({
            where: { flow_id: flowIdNum, version_id: versionIdNum },
            transaction: t,
          }),
          context.models.workflow_version_meta_draft.destroy({
            where: { flow_id: flowIdNum, version_id: versionIdNum },
            transaction: t,
          }),
        ]);

        // 2. Create Pages and collect mapping
        const pageIdMap = new Map();

        for (const page of pages) {
          const newPage = await context.models.workflow_page_draft.create(
            {
              flow_id: flowIdNum,
              version_id: versionIdNum,
              user_id: userId,
              page_uuid: page.id || page.page_uuid,
              page_name: page.name || page.page_name,
              page_meta: {},
            },
            { transaction: t },
          );
          pageIdMap.set(page.id || page.page_uuid, newPage.id);

          // 3. Create Nodes for this page
          if (page.nodes && Array.isArray(page.nodes)) {
            await context.models.workflow_node_draft.bulkCreate(
              page.nodes.map((n: any) => {
                const { id, type, position, data, ...rest } = n;
                return {
                  flow_id: flowIdNum,
                  version_id: versionIdNum,
                  user_id: userId,
                  page_id: newPage.id,
                  node_uuid: id || n.node_uuid,
                  node_name: data?.nodeName || data?.label || type,
                  node_json: { type, position, data, ...rest },
                };
              }),
              { transaction: t },
            );
          }

          // 4. Create Edges for this page
          if (page.edges && Array.isArray(page.edges)) {
            await context.models.workflow_edge_draft.bulkCreate(
              page.edges.map((e: any) => {
                const {
                  id,
                  source,
                  target,
                  sourceHandle,
                  targetHandle,
                  ...rest
                } = e;
                return {
                  flow_id: flowIdNum,
                  version_id: versionIdNum,
                  user_id: userId,
                  page_id: newPage.id,
                  edge_uuid: id || e.edge_uuid,
                  edge_label: e.label || e.edge_label || "",
                  edge_json: {
                    source,
                    target,
                    sourceHandle,
                    targetHandle,
                    ...rest,
                  },
                };
              }),
              { transaction: t },
            );
          }
        }

        // 5. Re-create Global properties
        if (globalProperties) {
          await Promise.all([
            context.models.workflow_version_meta_draft.create(
              {
                flow_id: flowIdNum,
                version_id: versionIdNum,
                user_id: userId,
                meta_json: globalProperties,
              },
              { transaction: t },
            ),
            context.models.workflow_globals_draft.create(
              {
                flow_id: flowIdNum,
                version_id: versionIdNum,
                user_id: userId,
                globals_json: globalProperties,
              },
              { transaction: t },
            ),
          ]);
        }

        await t.commit();
        return {
          success: true,
          message: "Workflow synced successfully",
          version_meta: globalProperties,
        };
      } catch (error: any) {
        await t.rollback();
        throw new GraphQLError(error.message || "Failed to sync workflow", {
          extensions: {
            code: "INTERNAL_SERVER_ERROR",
            details: error.message,
          },
        });
      }
    },

    saveWorkflow: async (_: any, args: any, context: any) => {
      const { flow_id, version_id, status, is_current, ivr_json } = args;
      const flowIdNum = Number(flow_id);
      const versionIdNum = Number(version_id);
      const userId = context?.user?.id;
      const t = await sequelize.transaction();

      try {
        const existingVersion = version_id
          ? await context.models.workflow_version.findByPk(versionIdNum, {
            transaction: t,
          })
          : null;

        let resolvedStatus = status || existingVersion?.status || "draft";

        if (
          status !== undefined &&
          status !== null &&
          existingVersion?.status === "published" &&
          status !== "published"
        ) {
          resolvedStatus = "draft";
        }

        const allowedStatuses = ["draft", "published", "archived"];
        if (!allowedStatuses.includes(resolvedStatus)) {
          throw new GraphQLError("Invalid status", {
            extensions: { code: "INVALID_STATUS" },
          });
        }

        const existingWorkFlow = flow_id
          ? await context.models.workflow_flow.findByPk(flowIdNum, {
            transaction: t,
          })
          : null;

        if (!existingWorkFlow) {
          throw new GraphQLError("Workflow not found", {
            extensions: { code: "NOT_FOUND" },
          });
        }

        if (resolvedStatus === "published") {
          const [
            pageDrafts,
            nodeDrafts,
            edgeDrafts,
            globalsDrafts,
            metaDrafts,
          ] = await Promise.all([
            context.models.workflow_page_draft.findAll({
              where: { flow_id: flowIdNum, version_id: versionIdNum },
              transaction: t,
            }),
            context.models.workflow_node_draft.findAll({
              where: { flow_id: flowIdNum, version_id: versionIdNum },
              transaction: t,
            }),
            context.models.workflow_edge_draft.findAll({
              where: { flow_id: flowIdNum, version_id: versionIdNum },
              transaction: t,
            }),
            context.models.workflow_globals_draft.findOne({
              where: { flow_id: flowIdNum, version_id: versionIdNum },
              transaction: t,
            }),
            context.models.workflow_version_meta_draft.findOne({
              where: { flow_id: flowIdNum, version_id: versionIdNum },
              transaction: t,
            }),
          ]);

          const draftExists = !!(
            pageDrafts?.length ||
            nodeDrafts?.length ||
            edgeDrafts?.length ||
            globalsDrafts ||
            metaDrafts
          );

          if (draftExists) {
            await Promise.all([
              context.models.workflow_page.destroy({
                where: { flow_id: flowIdNum, version_id: versionIdNum },
                transaction: t,
              }),
              context.models.workflow_node.destroy({
                where: { flow_id: flowIdNum, version_id: versionIdNum },
                transaction: t,
              }),
              context.models.workflow_edge.destroy({
                where: { flow_id: flowIdNum, version_id: versionIdNum },
                transaction: t,
              }),
              context.models.workflow_globals.destroy({
                where: { flow_id: flowIdNum, version_id: versionIdNum },
                transaction: t,
              }),
              context.models.workflow_version_meta.destroy({
                where: { flow_id: flowIdNum, version_id: versionIdNum },
                transaction: t,
              }),
            ]);

            const pageIdMap = new Map();
            for (const pd of pageDrafts) {
              const createdPage = await context.models.workflow_page.create(
                {
                  flow_id: flowIdNum,
                  version_id: versionIdNum,
                  page_uuid: pd.page_uuid,
                  page_name: pd.page_name,
                  page_meta: pd.page_meta,
                  created_by: userId,
                  updated_by: userId,
                },
                { transaction: t },
              );
              pageIdMap.set(pd.id, createdPage.id);
            }

            if (nodeDrafts?.length) {
              await context.models.workflow_node.bulkCreate(
                nodeDrafts.map((nd: any) => ({
                  flow_id: flowIdNum,
                  version_id: versionIdNum,
                  page_id: pageIdMap.get(nd.page_id) || nd.page_id,
                  node_uuid: nd.node_uuid,
                  node_name: nd.node_name,
                  node_json: nd.node_json,
                  created_by: userId,
                  updated_by: userId,
                })),
                { transaction: t },
              );
            }

            if (edgeDrafts?.length) {
              await context.models.workflow_edge.bulkCreate(
                edgeDrafts.map((ed: any) => ({
                  flow_id: flowIdNum,
                  version_id: versionIdNum,
                  page_id: pageIdMap.get(ed.page_id) || ed.page_id,
                  edge_uuid: ed.edge_uuid,
                  edge_label: ed.edge_label,
                  edge_json: ed.edge_json,
                  created_by: userId,
                  updated_by: userId,
                })),
                { transaction: t },
              );
            }

            if (globalsDrafts) {
              await context.models.workflow_globals.create(
                {
                  flow_id: flowIdNum,
                  version_id: versionIdNum,
                  globals_json: globalsDrafts.globals_json,
                  created_by: userId,
                  updated_by: userId,
                },
                { transaction: t },
              );
            }

            if (metaDrafts) {
              await context.models.workflow_version_meta.create(
                {
                  flow_id: flowIdNum,
                  version_id: versionIdNum,
                  meta_json: metaDrafts.meta_json,
                  created_by: userId,
                  updated_by: userId,
                },
                { transaction: t },
              );
            }

            // Clear draft tables after promoting to published
            await Promise.all([
              context.models.workflow_page_draft.destroy({
                where: { flow_id: flowIdNum, version_id: versionIdNum },
                transaction: t,
              }),
              context.models.workflow_node_draft.destroy({
                where: { flow_id: flowIdNum, version_id: versionIdNum },
                transaction: t,
              }),
              context.models.workflow_edge_draft.destroy({
                where: { flow_id: flowIdNum, version_id: versionIdNum },
                transaction: t,
              }),
              context.models.workflow_globals_draft.destroy({
                where: { flow_id: flowIdNum, version_id: versionIdNum },
                transaction: t,
              }),
              context.models.workflow_version_meta_draft.destroy({
                where: { flow_id: flowIdNum, version_id: versionIdNum },
                transaction: t,
              }),
            ]);
          }
        }

        if (is_current === true) {
          // "Publish and Current": demote ALL other versions for this flow first,
          // then the version below will be promoted to is_current=true.
          await context.models.workflow_version.update(
            { is_current: false },
            { where: { flow_id_pk: flowIdNum }, transaction: t },
          );

          if (resolvedStatus === "published") {
            await context.models.workflow_flow.update(
              { status: "published", updated_by: userId },
              { where: { flow_id: flowIdNum }, transaction: t },
            );
          }
        }

        const updateData: any = {
          status: resolvedStatus,
          updated_by: userId,
        };

        if (resolvedStatus === "published") {
          // When publishing:
          //   - "Publish and Current"  → is_current = true
          //   - plain "Publish"        → is_current = false (explicitly)
          // This ensures that a plain Publish never leaves the version
          // marked as the current version.
          updateData.is_current = is_current === true ? true : false;
        }
        // For draft saves we do NOT touch is_current at all.

        if (ivr_json) {
          updateData.ivr_json = ivr_json;
        }

        if (existingVersion) {
          await existingVersion.update(updateData, { transaction: t });
        }

        await t.commit();

        // Audit log for save/publish
        try {
          const savedFlow = await context.models.workflow_flow.findByPk(flowIdNum);
          const savedVer = await context.models.workflow_version.findByPk(versionIdNum);
          if (savedFlow && savedVer) {
            const actionLabel = resolvedStatus === "published" ? "Workflow Version Published" : "Workflow Draft Saved";
            const desc = resolvedStatus === "published"
              ? `Version "${savedVer.version_name}" of workflow "${savedFlow.flow_name}" published${is_current === true ? " as current" : ""}`
              : `Draft of version "${savedVer.version_name}" in workflow "${savedFlow.flow_name}" saved`;
            await context.models.audit_log.create({
              action: actionLabel,
              description: desc,
              type: "workflows",
              created_by: userId,
              updated_by: userId,
            });
          }
        } catch (_) { }

        let warning: string | null = null;
        if (resolvedStatus === 'published') {
          try {
            const apps = await context.models.application.findAll({
              where: { flow_id: flowIdNum },
              attributes: ['app_name'],
            });
            if (apps && apps.length > 0) {
              const names = [...new Set(apps.map((app: any) => `"${app.app_name}"`))].join(', ');
              warning = `This workflow is used for App Server routing by ${names}. Publishing here only publishes the version in COJ. To send the flow to App Server, open CX Designer > Applications and use Publish Flow on those applications.`;
            }
          } catch (usageErr: any) {
            console.error('[saveWorkflow] Failed to check application routing usage:', usageErr);
          }
        }

        return {
          success: true,
          message:
            resolvedStatus === "published"
              ? "Workflow version published successfully"
              : "Workflow version saved successfully",
          warning,
        };
      } catch (error: any) {
        await t.rollback();
        throw new GraphQLError(error.message || "Failed to save workflow", {
          extensions: {
            code: "INTERNAL_SERVER_ERROR",
            details: error.message,
          },
        });
      }
    },

    importWorkflowDraft: async (
      _: any,
      { flowId, versionId, importData }: any,
      context: any,
    ) => {
      try {
        const rawData = importData?.flowData || importData;
        const { pages = [], globalProperties, globals } = rawData || {};
        const effectiveGlobals =
          globalProperties || globals || rawData?.version_meta || null;

        const t = await sequelize.transaction();
        try {
          // Clear existing draft records for this flow & version
          await Promise.all([
            context.models.workflow_node_draft.destroy({
              where: { flow_id: flowId, version_id: versionId },
              transaction: t,
            }),
            context.models.workflow_edge_draft.destroy({
              where: { flow_id: flowId, version_id: versionId },
              transaction: t,
            }),
            context.models.workflow_page_draft.destroy({
              where: { flow_id: flowId, version_id: versionId },
              transaction: t,
            }),
            context.models.workflow_globals_draft.destroy({
              where: { flow_id: flowId, version_id: versionId },
              transaction: t,
            }),
            context.models.workflow_version_meta_draft.destroy({
              where: { flow_id: flowId, version_id: versionId },
              transaction: t,
            }),
          ]);

          const pageIdMap: Record<string, number> = {};
          const pageList = Array.isArray(pages) ? pages : [];

          for (const p of pageList) {
            const createdPage = await context.models.workflow_page_draft.create(
              {
                flow_id: flowId,
                version_id: versionId,
                page_uuid: p.page_uuid || p.id || uuidv4(),
                page_name: p.page_name || p.name || "Page",
                page_meta: p.page_meta || p.meta || {},
                created_by: context?.user?.id,
                updated_by: context?.user?.id,
              },
              { transaction: t },
            );
            const newId = createdPage.id;
            if (p.id) pageIdMap[p.id] = newId;
            if (p.page_uuid) pageIdMap[p.page_uuid] = newId;
            if (p.page_id) pageIdMap[p.page_id] = newId;

            // Insert page-embedded nodes if present
            if (p.nodes && Array.isArray(p.nodes)) {
              const nodeInserts = p.nodes.map((n: any) => {
                const { id, ...nodeJson } = n;
                if (nodeJson.data) {
                  delete nodeJson.data.globalTemplateId;
                  delete nodeJson.data.sessionTemplateId;
                  delete nodeJson.data.templateId;
                }
                return {
                  flow_id: flowId,
                  version_id: versionId,
                  page_id: newId,
                  node_uuid: id || n.node_uuid || uuidv4(),
                  node_name:
                    n.data?.nodeName ||
                    n.data?.label ||
                    n.node_name ||
                    n.type ||
                    "Node",
                  node_json: n.node_json || nodeJson,
                  created_by: context?.user?.id,
                  updated_by: context?.user?.id,
                };
              });
              await context.models.workflow_node_draft.bulkCreate(nodeInserts, {
                transaction: t,
              });
            }

            // Insert page-embedded edges if present
            if (p.edges && Array.isArray(p.edges)) {
              const edgeInserts = p.edges.map((e: any) => {
                const { id, ...edgeJson } = e;
                return {
                  flow_id: flowId,
                  version_id: versionId,
                  page_id: newId,
                  edge_uuid: id || e.edge_uuid || uuidv4(),
                  edge_label: e.label || e.edge_label || null,
                  edge_json: e.edge_json || edgeJson,
                  created_by: context?.user?.id,
                  updated_by: context?.user?.id,
                };
              });
              await context.models.workflow_edge_draft.bulkCreate(edgeInserts, {
                transaction: t,
              });
            }
          }

          // Insert top-level nodes if present outside pages array
          if (rawData.nodes && Array.isArray(rawData.nodes)) {
            const topNodeInserts = rawData.nodes.map((n: any) => {
              const targetPageId =
                pageIdMap[n.page_id] || pageIdMap[n.page_uuid] || n.page_id;
              const { id, ...nodeJson } = n;
              if (nodeJson.data) {
                delete nodeJson.data.globalTemplateId;
                delete nodeJson.data.sessionTemplateId;
                delete nodeJson.data.templateId;
              }
              return {
                flow_id: flowId,
                version_id: versionId,
                page_id: targetPageId,
                node_uuid: n.node_uuid || id || uuidv4(),
                node_name:
                  n.node_name ||
                  n.data?.nodeName ||
                  n.data?.label ||
                  n.type ||
                  "Node",
                node_json: n.node_json || nodeJson,
                created_by: context?.user?.id,
                updated_by: context?.user?.id,
              };
            });
            await context.models.workflow_node_draft.bulkCreate(
              topNodeInserts,
              { transaction: t },
            );
          }

          // Insert top-level edges if present outside pages array
          if (rawData.edges && Array.isArray(rawData.edges)) {
            const topEdgeInserts = rawData.edges.map((e: any) => {
              const targetPageId =
                pageIdMap[e.page_id] || pageIdMap[e.page_uuid] || e.page_id;
              const { id, ...edgeJson } = e;
              return {
                flow_id: flowId,
                version_id: versionId,
                page_id: targetPageId,
                edge_uuid: e.edge_uuid || id || uuidv4(),
                edge_label: e.edge_label || e.label || null,
                edge_json: e.edge_json || edgeJson,
                created_by: context?.user?.id,
                updated_by: context?.user?.id,
              };
            });
            await context.models.workflow_edge_draft.bulkCreate(
              topEdgeInserts,
              { transaction: t },
            );
          }

          // Save Globals / Version Meta
          if (effectiveGlobals) {
            const cleanGlobals = JSON.parse(JSON.stringify(effectiveGlobals));
            if (cleanGlobals.data) {
              delete cleanGlobals.data.globalTemplateId;
              delete cleanGlobals.data.sessionTemplateId;
              delete cleanGlobals.data.templateId;
            } else {
              delete cleanGlobals.globalTemplateId;
              delete cleanGlobals.sessionTemplateId;
              delete cleanGlobals.templateId;
            }

            await Promise.all([
              context.models.workflow_version_meta_draft.create(
                {
                  flow_id: flowId,
                  version_id: versionId,
                  meta_json: cleanGlobals,
                },
                { transaction: t },
              ),
              context.models.workflow_globals_draft.create(
                {
                  flow_id: flowId,
                  version_id: versionId,
                  globals_json: cleanGlobals,
                  created_by: context?.user?.id,
                },
                { transaction: t },
              ),
            ]);
          }

          await t.commit();

          // Audit log for import
          try {
            const importedFlow = await context.models.workflow_flow.findByPk(flowId);
            const importedVer = await context.models.workflow_version.findByPk(versionId);
            await context.models.audit_log.create({
              action: "Workflow Draft Imported",
              description: `Flow data imported into version "${importedVer?.version_name || versionId}" of workflow "${importedFlow?.flow_name || flowId}"`,
              type: "workflows",
              created_by: context?.user?.id,
              updated_by: context?.user?.id,
            });
          } catch (_) { }

          const savedPages = await context.models.workflow_page_draft.findAll({
            where: { flow_id: flowId, version_id: versionId },
            order: [["id", "ASC"]],
          });

          const returnPages = savedPages.map((p: any) => ({
            page_uuid: p.page_uuid,
            page_name: p.page_name,
            page_id: p.id,
            id: p.id,
          }));

          return {
            success: true,
            message: "Workflow draft imported successfully",
            pages: returnPages,
            version_meta: effectiveGlobals,
          };
        } catch (err) {
          await t.rollback();
          throw err;
        }
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to import workflow draft", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    // ── API Node "Test" button ────────────────────────────────────────
    testApiNode: async (_: any, { input }: any) => {
      const { url, method, headers, bodyType, body, bodyFields } = input;

      try {
        const headersObj: Record<string, string> = {};
        if (Array.isArray(headers)) {
          headers.forEach((h: any) => {
            if (h && h.key && h.value) {
              headersObj[h.key] = String(h.value);
            }
          });
        } else if (headers && typeof headers === "object") {
          Object.entries(headers).forEach(([k, v]) => {
            if (k && v !== undefined && v !== null) {
              headersObj[k] = String(v);
            }
          });
        }

        const upperMethod = (method || "GET").toUpperCase();
        const isBodyMethod = ["POST", "PUT", "PATCH"].includes(upperMethod);
        const contentTypeKey =
          Object.keys(headersObj).find(
            (k) => k.toLowerCase() === "content-type",
          ) || "Content-Type";

        if (isBodyMethod) {
          headersObj[contentTypeKey] =
            bodyType === "urlencoded" || bodyType === "x-www-form-urlencoded"
              ? "application/x-www-form-urlencoded"
              : "application/json";
        }

        let requestBody: any = undefined;
        if (isBodyMethod) {
          if (
            bodyType === "urlencoded" ||
            bodyType === "x-www-form-urlencoded"
          ) {
            const params = new URLSearchParams();
            if (Array.isArray(bodyFields)) {
              bodyFields.forEach((f: any) => {
                if (f && f.key) {
                  params.append(f.key, f.value || "");
                }
              });
            } else if (bodyFields && typeof bodyFields === "object") {
              Object.entries(bodyFields).forEach(([k, v]) => {
                params.append(k, String(v));
              });
            }
            requestBody = params.toString();
          } else {
            requestBody = body;
          }
        }

        const response = await axios({
          url,
          method: upperMethod,
          headers: headersObj,
          data: requestBody,
          timeout: 30000,
          validateStatus: () => true,
          responseType: "text",
          httpsAgent: new https.Agent({ rejectUnauthorized: false }),
        });

        const contentType = response.headers["content-type"];
        let parsedData: any = response.data;

        if (typeof response.data === "string") {
          const trimmed = response.data.trimStart();
          const contentTypeStr =
            typeof contentType === "string" ? contentType : "";
          if (
            contentTypeStr.includes("application/json") ||
            trimmed.startsWith("{") ||
            trimmed.startsWith("[")
          ) {
            try {
              parsedData = JSON.parse(response.data);
            } catch {
              // not valid JSON, leave as text
            }
          }
        }

        return {
          status: response.status,
          statusText: response.statusText,
          data: parsedData,
          headers: response.headers,
        };
      } catch (error: any) {
        return {
          status: 500,
          statusText: error.message || "Error testing API",
          data: error.response?.data || error.message,
          headers: error.response?.headers || {},
        };
      }
    },

    // ── Duplicate a version within the same flow ──────────────────────
    duplicateWorkflowVersion: async (
      _: any,
      { flow_id, source_version_id, new_version_name }: any,
      context: any,
    ) => {
      const t = await sequelize.transaction();
      try {
        const sourceVersion = await context.models.workflow_version.findOne({
          where: { flow_id_pk: flow_id, version_id: source_version_id },
          transaction: t,
        });
        if (!sourceVersion) {
          throw new GraphQLError("Source version not found for this flow", {
            extensions: { code: "NOT_FOUND" },
          });
        }

        const nameExists = await context.models.workflow_version.findOne({
          where: { flow_id_pk: flow_id, version_name: new_version_name },
          transaction: t,
        });
        if (nameExists) {
          throw new GraphQLError(`Version ${new_version_name} already exists`, {
            extensions: { code: "BAD_USER_INPUT" },
          });
        }

        const newVersion = await context.models.workflow_version.create(
          {
            flow_id_pk: flow_id,
            version_name: new_version_name,
            status: "draft",
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          },
          { transaction: t },
        );
        const flow = await context.models.workflow_flow.findByPk(flow_id, { transaction: t });
        await context.models.audit_log.create(
          {
            action: "Workflow Version Duplicated",
            description: `Duplicated version "${sourceVersion.version_name}" to "${new_version_name}" in workflow "${flow?.flow_name || flow_id}"`,
            type: "workflows",
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          },
          { transaction: t }
        );
        await copyFlowVersionContent({
          context,
          transaction: t,
          sourceFlowId: flow_id,
          sourceVersionId: source_version_id,
          targetFlowId: flow_id,
          targetVersionId: newVersion.version_id,
        });

        await t.commit();
        return {
          success: true,
          id: newVersion.version_id,
          message: "Workflow version duplicated successfully",
        };
      } catch (e: any) {
        await t.rollback();
        throw new GraphQLError(
          e.message || "Failed to duplicate workflow version",
          {
            extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
          },
        );
      }
    },

    // ── Copy a flow (+ its current version content) into a brand-new flow
    copyWorkflow: async (
      _: any,
      { source_flow_id, source_version_id, new_flow_name, group_id }: any,
      context: any,
    ) => {
      const t = await sequelize.transaction();
      try {
        const sourceFlow = await context.models.workflow_flow.findByPk(
          source_flow_id,
          { transaction: t },
        );
        if (!sourceFlow) {
          throw new GraphQLError("Source flow not found", {
            extensions: { code: "NOT_FOUND" },
          });
        }

        const newFlow = await context.models.workflow_flow.create(
          {
            flow_name: new_flow_name,
            group_id: group_id ?? sourceFlow.group_id,
            workflow_type_id: sourceFlow.workflow_type_id,
            status: "draft",
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          },
          { transaction: t },
        );

        const newVersion = await context.models.workflow_version.create(
          {
            flow_id_pk: newFlow.flow_id,
            version_name: "1.0",
            status: "draft",
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          },
          { transaction: t },
        );
        await copyFlowVersionContent({
          context,
          transaction: t,
          sourceFlowId: source_flow_id,
          sourceVersionId: source_version_id,
          targetFlowId: newFlow.flow_id,
          targetVersionId: newVersion.version_id,
        });

        await context.models.audit_log.create(
          {
            action: "Workflow Copied",
            description: `Workflow "${sourceFlow.flow_name}" copied to new workflow "${new_flow_name}"`,
            type: "workflows",
            created_by: context?.user?.id,
            updated_by: context?.user?.id,
          },
          { transaction: t }
        );

        await t.commit();
        return {
          success: true,
          id: newFlow.flow_id,
          message: "Workflow copied successfully",
        };
      } catch (e: any) {
        await t.rollback();
        throw new GraphQLError(e.message || "Failed to copy workflow", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    // ── Conversation Preview executions ───────────────────────────
    createExecution: async (
      _: any,
      { flow_id, session_id, visitor_id, conversation_id, status }: any,
      context: any,
    ) => {
      try {
        const currentVersion = await context.models.workflow_version.findOne({
          where: { flow_id_pk: flow_id, is_current: true },
        });

        return await context.models.workflow_execution.create({
          flow_id,
          flow_version: currentVersion?.version_name || null,
          session_id: session_id || uuidv4(),
          visitor_id: visitor_id || null,
          conversation_id: conversation_id || uuidv4(),
          status: status || "STARTED",
          path: [],
          waiting_for_input: false,
        });
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to create execution", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },

    updateExecution: async (
      _: any,
      {
        id,
        session_id,
        visitor_id,
        conversation_id,
        path,
        current_node,
        waiting_for_input,
        current_page,
        status,
      }: any,
      context: any,
    ) => {
      try {
        const execution = await context.models.workflow_execution.findByPk(id);
        if (!execution) {
          throw new GraphQLError("Execution not found", {
            extensions: { code: "NOT_FOUND" },
          });
        }

        const updates: any = {};
        if (session_id !== undefined) updates.session_id = session_id;
        if (visitor_id !== undefined) updates.visitor_id = visitor_id;
        if (conversation_id !== undefined)
          updates.conversation_id = conversation_id;
        if (path !== undefined) updates.path = path;
        if (current_node !== undefined) updates.current_node = current_node;
        if (current_page !== undefined) updates.current_page = current_page;
        if (status !== undefined) updates.status = status;
        if (waiting_for_input !== undefined) {
          updates.waiting_for_input =
            status === "COMPLETED" ? false : waiting_for_input;
        }

        await execution.update(updates);
        return execution;
      } catch (e: any) {
        throw new GraphQLError(e.message || "Failed to update execution", {
          extensions: { code: "INTERNAL_SERVER_ERROR", details: e.message },
        });
      }
    },
  },
};
