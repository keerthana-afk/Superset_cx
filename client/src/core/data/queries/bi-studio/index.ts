import { gql } from "@apollo/client";

// ── Status ──────────────────────────────────────────────────────────
export const BI_STATUS = gql`
  query BiStatus {
    biStatus
  }
`;

// ── Data sources ────────────────────────────────────────────────────
export const BI_DATABASES = gql`
  query BiDatabases {
    biDatabases
  }
`;
export const BI_DATABASE_SCHEMAS = gql`
  query BiDatabaseSchemas($databaseId: Int!) {
    biDatabaseSchemas(databaseId: $databaseId)
  }
`;
export const BI_DATABASE_TABLES = gql`
  query BiDatabaseTables($databaseId: Int!, $schema: String!) {
    biDatabaseTables(databaseId: $databaseId, schema: $schema)
  }
`;
export const BI_TEST_DATABASE = gql`
  mutation BiTestDatabase($input: JSON!) {
    biTestDatabase(input: $input)
  }
`;
export const BI_SAVE_DATABASE = gql`
  mutation BiSaveDatabase($id: Int, $input: JSON!) {
    biSaveDatabase(id: $id, input: $input)
  }
`;
export const BI_DELETE_DATABASE = gql`
  mutation BiDeleteDatabase($id: Int!) {
    biDeleteDatabase(id: $id)
  }
`;

// ── Datasets ────────────────────────────────────────────────────────
export const BI_DATASETS = gql`
  query BiDatasets($search: String, $page: Int, $pageSize: Int) {
    biDatasets(search: $search, page: $page, pageSize: $pageSize)
  }
`;
export const BI_DATASET = gql`
  query BiDataset($id: Int!) {
    biDataset(id: $id)
  }
`;
export const BI_SAVE_DATASET = gql`
  mutation BiSaveDataset($id: Int, $input: JSON!) {
    biSaveDataset(id: $id, input: $input)
  }
`;
export const BI_REFRESH_DATASET = gql`
  mutation BiRefreshDataset($id: Int!) {
    biRefreshDataset(id: $id)
  }
`;
export const BI_DELETE_DATASET = gql`
  mutation BiDeleteDataset($id: Int!) {
    biDeleteDataset(id: $id)
  }
`;

// ── SQL Lab ─────────────────────────────────────────────────────────
export const BI_RUN_SQL = gql`
  mutation BiRunSql($databaseId: Int!, $sql: String!, $schema: String, $limit: Int) {
    biRunSql(databaseId: $databaseId, sql: $sql, schema: $schema, limit: $limit)
  }
`;

// ── Charts ──────────────────────────────────────────────────────────
export const BI_CHARTS = gql`
  query BiCharts($search: String, $datasetId: Int, $page: Int, $pageSize: Int) {
    biCharts(search: $search, datasetId: $datasetId, page: $page, pageSize: $pageSize)
  }
`;
export const BI_CHART = gql`
  query BiChart($id: Int!) {
    biChart(id: $id)
  }
`;
export const BI_CHART_DATA = gql`
  query BiChartData($chartId: Int!, $filters: JSON) {
    biChartData(chartId: $chartId, filters: $filters)
  }
`;
export const BI_PREVIEW_CHART = gql`
  mutation BiPreviewChart($spec: JSON!) {
    biPreviewChart(spec: $spec)
  }
`;
export const BI_SAVE_CHART = gql`
  mutation BiSaveChart($id: Int, $input: JSON!) {
    biSaveChart(id: $id, input: $input)
  }
`;
export const BI_DELETE_CHART = gql`
  mutation BiDeleteChart($id: Int!) {
    biDeleteChart(id: $id)
  }
`;

// ── Dashboards ──────────────────────────────────────────────────────
export const BI_DASHBOARDS = gql`
  query BiDashboards($search: String, $page: Int, $pageSize: Int, $publishedOnly: Boolean) {
    biDashboards(search: $search, page: $page, pageSize: $pageSize, publishedOnly: $publishedOnly)
  }
`;
/** Historical Report page: dashboards grouped by Report Settings folders. */
export const BI_REPORT_FOLDERS = gql`
  query BiReportFolders {
    biReportFolders
  }
`;
export const BI_DASHBOARD = gql`
  query BiDashboard($id: Int!) {
    biDashboard(id: $id)
  }
`;
export const BI_DASHBOARD_CHART_DATA = gql`
  query BiDashboardChartData($dashboardId: Int!, $chartId: Int!, $filters: JSON) {
    biDashboardChartData(dashboardId: $dashboardId, chartId: $chartId, filters: $filters)
  }
`;
export const BI_DASHBOARD_FILTER_VALUES = gql`
  query BiDashboardFilterValues($dashboardId: Int!, $filterId: String!, $search: String) {
    biDashboardFilterValues(dashboardId: $dashboardId, filterId: $filterId, search: $search)
  }
`;

export const BI_DASHBOARD_PERMISSIONS = gql`
  query BiDashboardPermissions($id: Int!) {
    biDashboardPermissions(id: $id) {
      restricted
      roles { id name }
      grants { roleId canFilter canDownload }
    }
  }
`;

export const BI_SAVE_DASHBOARD_PERMISSIONS = gql`
  mutation BiSaveDashboardPermissions($id: Int!, $restricted: Boolean!, $grants: [BiDashboardRoleGrantInput!]!) {
    biSaveDashboardPermissions(id: $id, restricted: $restricted, grants: $grants)
  }
`;

export const BI_DASHBOARD_CHART_CSV = gql`
  query BiDashboardChartCsv($dashboardId: Int!, $chartId: Int!, $filters: JSON) {
    biDashboardChartCsv(dashboardId: $dashboardId, chartId: $chartId, filters: $filters)
  }
`;
export const BI_SAVE_DASHBOARD = gql`
  mutation BiSaveDashboard($id: Int, $input: JSON!) {
    biSaveDashboard(id: $id, input: $input)
  }
`;
export const BI_DELETE_DASHBOARD = gql`
  mutation BiDeleteDashboard($id: Int!) {
    biDeleteDashboard(id: $id)
  }
`;

// ── Superset metadata connection (admin) ────────────────────────────
export const BI_META_CONFIG = gql`
  query BiMetaConfig {
    biMetaConfig
  }
`;
export const BI_SAVE_META_CONFIG = gql`
  mutation BiSaveMetaConfig($input: JSON!) {
    biSaveMetaConfig(input: $input)
  }
`;
export const BI_TEST_META_DB = gql`
  mutation BiTestMetaDb($input: JSON!) {
    biTestMetaDb(input: $input)
  }
`;
export const BI_TEST_META_REDIS = gql`
  mutation BiTestMetaRedis($input: JSON!) {
    biTestMetaRedis(input: $input)
  }
`;
export const BI_APPLY_META_CONFIG = gql`
  mutation BiApplyMetaConfig {
    biApplyMetaConfig
  }
`;
export const BI_META_MIGRATION_STATUS = gql`
  query BiMetaMigrationStatus {
    biMetaMigrationStatus
  }
`;
export const BI_START_META_MIGRATION = gql`
  mutation BiStartMetaMigration($input: JSON!) {
    biStartMetaMigration(input: $input)
  }
`;
export const BI_RESET_META_CONFIG = gql`
  mutation BiResetMetaConfig {
    biResetMetaConfig
  }
`;

// ── Import / export (Superset ZIP bundles) ─────────────────────────────────
export const BI_EXPORT_ASSETS = gql`
  mutation BiExportAssets($kind: String!, $ids: [Int!]!) {
    biExportAssets(kind: $kind, ids: $ids)
  }
`;

export const BI_IMPORT_ASSETS = gql`
  mutation BiImportAssets($kind: String!, $input: JSON!) {
    biImportAssets(kind: $kind, input: $input)
  }
`;
