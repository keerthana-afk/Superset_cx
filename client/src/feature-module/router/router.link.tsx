import { Navigate, Route } from "react-router";
import { all_routes } from "./all_routes";
import Login from "../auth/login/login";
import Error404 from "../pages/error/error-404";
import RolesPage from "../../pages/user-management/role/roles";
import UserDetails from "../../pages/user-management/employee/details";
import AuditLogsPage from "../../pages/audit-management/audit-logs";
import AuthSuccess from "../auth/authenticating/authenticating";
import UsersList from "../../pages/user-management/employee/list";
import { permissionSchema } from "../../core/data/constants";
import Uploads from "../../pages/uploads/list";
import DashboardReportsList from "../../pages/dashboard-reports";

import AssignDashboards from "../../pages/dashboard-reports/assign";
import ManageDashboards from "../../pages/dashboard-reports/manage";
import GeneralSettings from "../../pages/general-settings";
import ThemeSettingsPage from "../../pages/theme-settings";
import AuthProviderConfigList from "../../pages/auth-provider-config/list";
import AudioGroupList from "../../pages/audio-groups/list";

import WorkflowGroupList from "../../pages/cx-designer/workflow-groups/list";
import WorkflowList from "../../pages/cx-designer/workflows/list";

import NodeConfigPage from "../../pages/cx-designer/node-config/page";
import HolidayListPage from "../../pages/cx-designer/holiday-list/page";
import HolidayListTreePage from "../../pages/cx-designer/holiday-list/tree";
import WorkflowDesignerPage from "../../pages/cx-designer/workflows/designer/page";
import ApplicationsPage from "../../pages/cx-designer/applications/page";

import DashboardListPage, { ViewManagerPage } from "../../pages/analytics/dashboard/page";
import DashboardCreatePage from "../../pages/analytics/dashboard/create/page";
import DashboardEditPage from "../../pages/analytics/dashboard/edit/page";
import DashboardPublishPage from "../../pages/analytics/dashboard/publish/page";
import ViewCreatePage from "../../pages/analytics/dashboard/view/create/page";
import ViewEditPage from "../../pages/analytics/dashboard/view/edit/page";
import BiDashboards from "../../pages/bi-studio/dashboards";
import BiReportFoldersView from "../../pages/bi-studio/report-folders-view";
import BiDashboardView from "../../pages/bi-studio/dashboard-view";
import BiDashboardEditor from "../../pages/bi-studio/dashboard-editor";
import BiCharts from "../../pages/bi-studio/charts";
import BiChartBuilder from "../../pages/bi-studio/chart-builder";
import BiDatasets from "../../pages/bi-studio/datasets";
import BiRls from "../../pages/bi-studio/row-security";
import BiSqlLab from "../../pages/bi-studio/sql-lab";
import BiDataSources from "../../pages/bi-studio/data-sources";
import BiMetaConnection from "../../pages/bi-studio/metadata-connection";

const routes = all_routes;

export const publicRoutes = [
  {
    path: "/",
    name: "Root",
    element: <Navigate to={all_routes.workflowGroups} />,
    route: Route,
  },
  {
    path: routes.uploads,
    element: <Uploads />,
  },
  {
    path: routes.reports,
    element: <DashboardReportsList />,
    permission: [
      permissionSchema.VIEW_DASHBOARD_REPORTS,
      permissionSchema.VIEW_HISTORICAL_REPORTS,
      permissionSchema.VIEW_LIVE_REPORTS,
    ],
  },
  {
    path: routes.assignDashboards,
    element: <AssignDashboards />,
    permission: [
      permissionSchema.MANAGE_DASHBOARD_REPORTS,
      permissionSchema.VIEW_REPORT_SETTINGS,
    ],
  },
  {
    path: routes.manageDashboards,
    element: <ManageDashboards />,
    permission: [
      permissionSchema.MANAGE_DASHBOARD_REPORTS,
      permissionSchema.VIEW_REPORT_SETTINGS,
    ],
  },
  {
    path: routes.users,
    element: <UsersList />,
    permission: permissionSchema.VIEW_USER,
  },
  {
    path: routes.rolePermission,
    element: <RolesPage />,
    permission: permissionSchema.VIEW_ROLE,
  },
  {
    path: routes.employeedetails,
    element: <UserDetails />,
    route: Route,
  },
  {
    path: routes.usersEdit,
    element: <UserDetails />,
    route: Route,
    permission: [permissionSchema.VIEW_USER, permissionSchema.UPDATE_USER],
  },
  {
    path: routes.myProfile,
    element: <UserDetails />,
    route: Route,
  },
  {
    path: routes.auditLogs,
    element: <AuditLogsPage />,
    route: Route,
    permission: permissionSchema.VIEW_AUDIT_LOGS,
  },

  {
    path: routes.generalSettings,
    element: <GeneralSettings />,
    route: Route,
    permission: permissionSchema.VIEW_GENERAL_SETTINGS,
  },
  {
    path: routes.themeSettings,
    element: <Navigate to={`${routes.generalSettings}?tab=theme`} replace />,
    route: Route,
  },
  {
    path: routes.authProviders,
    element: <AuthProviderConfigList />,
    route: Route,
    permission: permissionSchema.VIEW_AUTH_PROVIDER,
  },
  {
    path: routes.audioGroups,
    element: <AudioGroupList />,
    route: Route,
    permission: permissionSchema.VIEW_AUDIO_GROUPS,
  },
  // ── CX Designer ───────────────────────────────────────────────────
  {
    path: routes.workflowGroups,
    element: <WorkflowGroupList />,
    route: Route,
    permission: [
      permissionSchema.VIEW_WORKFLOW,
      permissionSchema.VIEW_WORKFLOW_GROUP,
    ],
  },
  {
    path: routes.workflows,
    element: <WorkflowList />,
    route: Route,
    permission: permissionSchema.VIEW_WORKFLOW,
  },

  {
    path: routes.nodeConfig,
    element: <NodeConfigPage />,
    route: Route,
    permission: [
      permissionSchema.VIEW_PROPERTIES,
      permissionSchema.VIEW_NODE_CONFIG,
    ],
  },
  {
    path: routes.holidayList,
    element: <HolidayListPage />,
    route: Route,
    permission: permissionSchema.VIEW_HOLIDAY_LIST,
  },
  {
    path: routes.holidayListTemplate,
    element: <HolidayListTreePage />,
    route: Route,
    permission: permissionSchema.VIEW_HOLIDAY_LIST,
  },
  {
    path: routes.applications,
    element: <ApplicationsPage />,
    route: Route,
    permission: permissionSchema.VIEW_APPLICATIONS,
  },
  {
    path: routes.workflowDesigner,
    element: <WorkflowDesignerPage />,
    route: Route,
    permission: permissionSchema.VIEW_WORKFLOW, // Uses view workflow permission
  },
  // ── Analytics ───────────────────────────────────────────────────
  {
    path: routes.analyticsDashboardList,
    element: <DashboardListPage />,
    route: Route,
    permission: permissionSchema.VIEW_DASHBOARD_REPORTS,
  },
  {
    path: routes.analyticsViewManager,
    element: <ViewManagerPage />,
    route: Route,
    permission: permissionSchema.VIEW_DASHBOARD_REPORTS,
  },
  {
    path: routes.analyticsDashboardCreate,
    element: <DashboardCreatePage />,
    route: Route,
    permission: permissionSchema.MANAGE_DASHBOARD_REPORTS,
  },
  {
    path: routes.analyticsDashboardEdit,
    element: <DashboardEditPage />,
    route: Route,
    permission: permissionSchema.MANAGE_DASHBOARD_REPORTS,
  },
  {
    path: routes.analyticsDashboardPublish,
    element: <DashboardPublishPage />,
    route: Route,
    permission: permissionSchema.MANAGE_DASHBOARD_REPORTS,
  },
  {
    path: routes.analyticsViewCreate,
    element: <ViewCreatePage />,
    route: Route,
    permission: permissionSchema.MANAGE_DASHBOARD_REPORTS,
  },
  {
    path: routes.analyticsViewCreateStandalone,
    element: <ViewCreatePage />,
    route: Route,
    permission: permissionSchema.MANAGE_DASHBOARD_REPORTS,
  },
  {
    path: routes.analyticsViewEdit,
    element: <ViewEditPage />,
    route: Route,
    permission: permissionSchema.MANAGE_DASHBOARD_REPORTS,
  },
  {
    path: routes.analyticsViewEditStandalone,
    element: <ViewEditPage />,
    route: Route,
    permission: permissionSchema.MANAGE_DASHBOARD_REPORTS,
  },
  // ── BI Studio ───────────────────────────────────────────────────
  { path: routes.biViewer, element: <BiReportFoldersView />, route: Route, permission: permissionSchema.VIEW_DASHBOARD_REPORTS },
  { path: routes.biViewerDashboard, element: <BiDashboardView viewOnly />, route: Route, permission: permissionSchema.VIEW_DASHBOARD_REPORTS },
  { path: routes.biStudio, element: <Navigate to={routes.biDashboards} replace />, route: Route },
  { path: routes.biDashboards, element: <BiDashboards />, route: Route, permission: [permissionSchema.VIEW_DASHBOARD_REPORTS, permissionSchema.MANAGE_DASHBOARD_REPORTS] },
  { path: routes.biDashboardView, element: <BiDashboardView />, route: Route, permission: [permissionSchema.VIEW_DASHBOARD_REPORTS, permissionSchema.MANAGE_DASHBOARD_REPORTS] },
  { path: routes.biDashboardEdit, element: <BiDashboardEditor />, route: Route, permission: permissionSchema.MANAGE_DASHBOARD_REPORTS },
  { path: routes.biCharts, element: <BiCharts />, route: Route, permission: permissionSchema.MANAGE_DASHBOARD_REPORTS },
  { path: routes.biChartEdit, element: <BiChartBuilder />, route: Route, permission: permissionSchema.MANAGE_DASHBOARD_REPORTS },
  { path: routes.biDatasets, element: <BiDatasets />, route: Route, permission: permissionSchema.MANAGE_DASHBOARD_REPORTS },
  { path: routes.biRls, element: <BiRls />, route: Route, permission: permissionSchema.MANAGE_DASHBOARD_REPORTS },
  { path: routes.biSqlLab, element: <BiSqlLab />, route: Route, permission: permissionSchema.MANAGE_DASHBOARD_REPORTS },
  { path: routes.biDataSources, element: <BiDataSources />, route: Route, permission: permissionSchema.MANAGE_DASHBOARD_REPORTS },
  { path: routes.biMetaConnection, element: <BiMetaConnection />, route: Route, permission: permissionSchema.UPDATE_GENERAL_SETTINGS },

];

export const authRoutes = [
  {
    path: routes.login,
    element: <Login />,
    route: Route,
  },
  {
    path: routes.error404,
    element: <Error404 />,
    route: Route,
  },
  {
    path: routes.authenticating,
    element: <AuthSuccess />,
  },
  {
    path: "*",
    element: <Navigate to={routes.error404} />,
    route: Route,
  },
];
