import * as etl from "../../etl/service";

const uid = (ctx: any): number | null => ctx?.user?.id ?? null;

const etlResolver = {
  Query: {
    etlCatalog: () => etl.catalog(),
    etlOverview: () => etl.overview(),
    etlSystemStatus: () => etl.systemStatus(),

    etlProjects: () => etl.listProjects(),
    etlConnections: (_: any, a: any) => etl.listConnections(a.projectId),
    etlObjects: (_: any, a: any) => etl.listObjects(a.connectionId),
    etlColumns: (_: any, a: any) => etl.describeObject(a.connectionId, a.object),
    etlPreviewData: (_: any, a: any) => etl.previewData(a),

    etlJobs: (_: any, a: any) => etl.listJobs(a || {}),
    etlJob: (_: any, a: any) => etl.getJob(a.id),
    etlSchedules: () => etl.schedules(),
    etlValidateCron: (_: any, a: any) => etl.cronCheck(a.expression, a.timezone),

    etlRuns: (_: any, a: any) => etl.listRuns(a || {}),
    etlRun: (_: any, a: any) => etl.getRun(a.id),
    etlRunLogs: (_: any, a: any) => etl.runLogs(a.runId, a.afterId),

    etlProcessedFiles: (_: any, a: any) => etl.listProcessedFiles(a || {}),
    etlCsvFolders: () => etl.csvJobFolders(),

    etlRetentionPolicies: () => etl.listRetention(),
  },
  Mutation: {
    etlSaveProject: (_: any, a: any, ctx: any) => etl.saveProject(a, uid(ctx)),
    etlDeleteProject: (_: any, a: any) => etl.deleteProject(a.id),

    etlSaveConnection: (_: any, a: any, ctx: any) => etl.saveConnection(a.input || {}, uid(ctx)),
    etlDeleteConnection: (_: any, a: any) => etl.deleteConnection(a.id),
    etlTestConnection: (_: any, a: any) => etl.testConnection({ id: a.id, draft: a.draft }),

    etlSaveJob: (_: any, a: any, ctx: any) => etl.saveJob(a.input || {}, uid(ctx)),
    etlDeleteJob: (_: any, a: any) => etl.deleteJob(a.id),
    etlSetJobStatus: (_: any, a: any) => etl.setJobStatus(a.id, a.status),
    etlRunJob: (_: any, a: any, ctx: any) => etl.runJobNow(a.id, a.start ? { start: a.start, end: a.end } : null, uid(ctx)),
    etlPreviewJob: (_: any, a: any) => etl.previewJob(a.input || {}, a.start ? { start: a.start, end: a.end } : null),
    etlResetWatermark: (_: any, a: any) => etl.resetWatermark(a.id, a.lastMovedDate || null, a.lastValue || null),

    etlCancelRun: (_: any, a: any) => etl.cancelRun(a.id),
    etlRetryRun: (_: any, a: any, ctx: any) => etl.retryRun(a.id, uid(ctx)),

    etlReprocessFile: (_: any, a: any) => etl.reprocessFile(a.id),

    etlSaveRetention: (_: any, a: any, ctx: any) => etl.saveRetention(a.input || {}, uid(ctx)),
    etlDeleteRetention: (_: any, a: any) => etl.deleteRetention(a.id),
    etlPreviewRetention: (_: any, a: any) => etl.previewRetentionPolicy(a.input || {}),
    etlRunRetention: (_: any, a: any) => etl.runRetentionNow(a.id),
    etlImportLegacyRetention: (_: any, a: any, ctx: any) => etl.importRetention(a.connectionId, uid(ctx)),

    etlInstallPresets: (_: any, a: any, ctx: any) => etl.installMoiPresets(a.input || {}, uid(ctx)),
  },
};

export default etlResolver;
