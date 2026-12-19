import { gql } from "graphql-tag";

/**
 * ETL Scheduler — generic multi-source ETL (connections, jobs, schedules, runs, files, retention).
 * View   = viewEtlScheduler | manageEtlScheduler
 * Manage = manageEtlScheduler (anything that reads source data or changes state)
 */
const EtlSchema = gql`
  directive @auth(requires: [String]!) on FIELD_DEFINITION
  scalar JSON

  extend type Query {
    etlCatalog: JSON @auth(requires: ["viewEtlScheduler", "manageEtlScheduler"])
    etlOverview: JSON @auth(requires: ["viewEtlScheduler", "manageEtlScheduler"])
    etlSystemStatus: JSON @auth(requires: ["viewEtlScheduler", "manageEtlScheduler"])

    etlProjects: JSON @auth(requires: ["viewEtlScheduler", "manageEtlScheduler"])
    etlConnections(projectId: Int): JSON @auth(requires: ["viewEtlScheduler", "manageEtlScheduler"])
    etlObjects(connectionId: Int!): JSON @auth(requires: ["manageEtlScheduler"])
    etlColumns(connectionId: Int!, object: String!): JSON @auth(requires: ["manageEtlScheduler"])
    etlPreviewData(connectionId: Int!, object: String, query: String, limit: Int): JSON @auth(requires: ["manageEtlScheduler"])

    etlJobs(search: String, status: String, group: String, projectId: Int): JSON @auth(requires: ["viewEtlScheduler", "manageEtlScheduler"])
    etlJob(id: Int!): JSON @auth(requires: ["viewEtlScheduler", "manageEtlScheduler"])
    etlSchedules: JSON @auth(requires: ["viewEtlScheduler", "manageEtlScheduler"])
    etlValidateCron(expression: String!, timezone: String): JSON @auth(requires: ["viewEtlScheduler", "manageEtlScheduler"])

    etlRuns(jobId: Int, status: String, from: String, to: String, search: String, limit: Int, offset: Int): JSON
      @auth(requires: ["viewEtlScheduler", "manageEtlScheduler"])
    etlRun(id: Int!): JSON @auth(requires: ["viewEtlScheduler", "manageEtlScheduler"])
    etlRunLogs(runId: Int!, afterId: Int): JSON @auth(requires: ["viewEtlScheduler", "manageEtlScheduler"])

    etlProcessedFiles(jobId: Int, status: String, limit: Int, offset: Int): JSON @auth(requires: ["viewEtlScheduler", "manageEtlScheduler"])
    etlCsvFolders: JSON @auth(requires: ["viewEtlScheduler", "manageEtlScheduler"])

    etlRetentionPolicies: JSON @auth(requires: ["viewEtlScheduler", "manageEtlScheduler"])
  }

  extend type Mutation {
    etlSaveProject(id: Int, name: String!, description: String, color: String): JSON @auth(requires: ["manageEtlScheduler"])
    etlDeleteProject(id: Int!): Boolean @auth(requires: ["manageEtlScheduler"])

    etlSaveConnection(input: JSON!): JSON @auth(requires: ["manageEtlScheduler"])
    etlDeleteConnection(id: Int!): Boolean @auth(requires: ["manageEtlScheduler"])
    etlTestConnection(id: Int, draft: JSON): JSON @auth(requires: ["manageEtlScheduler"])

    etlSaveJob(input: JSON!): JSON @auth(requires: ["manageEtlScheduler"])
    etlDeleteJob(id: Int!): Boolean @auth(requires: ["manageEtlScheduler"])
    etlSetJobStatus(id: Int!, status: String!): JSON @auth(requires: ["manageEtlScheduler"])
    etlRunJob(id: Int!, start: String, end: String): JSON @auth(requires: ["manageEtlScheduler"])
    etlPreviewJob(input: JSON!, start: String, end: String): JSON @auth(requires: ["manageEtlScheduler"])
    etlResetWatermark(id: Int!, lastMovedDate: String, lastValue: String): JSON @auth(requires: ["manageEtlScheduler"])

    etlCancelRun(id: Int!): JSON @auth(requires: ["manageEtlScheduler"])
    etlRetryRun(id: Int!): JSON @auth(requires: ["manageEtlScheduler"])

    etlReprocessFile(id: Int!): JSON @auth(requires: ["manageEtlScheduler"])

    etlSaveRetention(input: JSON!): JSON @auth(requires: ["manageEtlScheduler"])
    etlDeleteRetention(id: Int!): Boolean @auth(requires: ["manageEtlScheduler"])
    etlPreviewRetention(input: JSON!): JSON @auth(requires: ["manageEtlScheduler"])
    etlRunRetention(id: Int!): JSON @auth(requires: ["manageEtlScheduler"])
    etlImportLegacyRetention(connectionId: Int!): JSON @auth(requires: ["manageEtlScheduler"])

    etlInstallPresets(input: JSON!): JSON @auth(requires: ["manageEtlScheduler"])
  }
`;

export default EtlSchema;
