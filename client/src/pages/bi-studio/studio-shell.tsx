import { ReactNode } from "react";
import { useQuery } from "@apollo/client";
import { Alert, Tabs } from "antd";
import { useLocation, useNavigate } from "react-router-dom";
import CommonBreadcrumb from "../../common/breadcrumb";
import { all_routes } from "../../feature-module/router/all_routes";
import { BI_STATUS } from "../../core/data/queries/bi-studio";

const TABS = [
  { key: all_routes.biDashboards, label: "Dashboards", icon: "ti ti-layout-dashboard", manage: false },
  { key: all_routes.biCharts, label: "Charts", icon: "ti ti-chart-bar", manage: true },
  { key: all_routes.biDatasets, label: "Datasets", icon: "ti ti-table", manage: true },
  { key: all_routes.biRls, label: "Row-Level Security", icon: "ti ti-shield-lock", manage: true },
  { key: all_routes.biSqlLab, label: "SQL Lab", icon: "ti ti-terminal-2", manage: true },
  { key: all_routes.biDataSources, label: "Data Sources", icon: "ti ti-database", manage: true },
  { key: all_routes.biMetaConnection, label: "Metadata Connection", icon: "ti ti-database-cog", manage: true, admin: true },
];

type Props = {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
  /** Hide section tabs (e.g. full-screen builders). */
  hideTabs?: boolean;
  breadcrumb?: string[];
};

export function useBiStatus() {
  // Re-check on every page: a cached answer from another login, or from a
  // moment the server was restarting, would hide the BI Studio tabs.
  const { data } = useQuery(BI_STATUS, { fetchPolicy: "cache-and-network", nextFetchPolicy: "cache-first" });
  return (data?.biStatus || {}) as {
    configured?: boolean;
    reachable?: boolean;
    message?: string;
    canManage?: boolean;
    canAdmin?: boolean;
  };
}

export default function StudioShell({ title, actions, children, hideTabs, breadcrumb }: Props) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const status = useBiStatus();
  const active = TABS.slice().sort((a, b) => b.key.length - a.key.length).find((t) => pathname.startsWith(t.key))?.key;
  const tabs = TABS.filter(
    (t) => (!t.manage || status.canManage === true) && (!(t as any).admin || status.canAdmin === true),
  );

  return (
    <div className="page-wrapper">
      <div className="content bi-studio">
        <style>{`
          .bi-studio .ant-btn-primary { background-color: var(--primary-color); border-color: var(--primary-color); }
          .bi-studio .bi-card { background: #fff; border: 1px solid #eef0f3; border-radius: 10px; }
          .bi-studio .bi-tabs .ant-tabs-nav { margin-bottom: 12px; }
          .bi-studio .bi-report-tabs .ant-tabs-nav { margin: 0 0 12px; padding: 0 16px; background: #fff; border-radius: 8px 8px 0 0; }
          .bi-studio .bi-report-tabs > .ant-tabs-nav .ant-tabs-tab + .ant-tabs-tab { margin-left: 28px; }
          .bi-studio .bi-report-tabs > .ant-tabs-nav .ant-tabs-tab { padding: 12px 2px; font-size: 15px; }
          .bi-studio .bi-report-tabs .ant-tabs-tab-active .ant-tabs-tab-btn { color: var(--primary-color); }
          .bi-studio .bi-report-tabs .ant-tabs-ink-bar { background: var(--primary-color); }
          .bi-studio .bi-sub-tabs > .ant-tabs-nav { margin: 0 0 14px; padding: 0 16px; border-radius: 8px; background: #fafbfc; border: 1px solid #eef0f3; }
          .bi-studio .bi-sub-tabs > .ant-tabs-nav .ant-tabs-tab { padding: 10px 2px; font-size: 14px; }
          .bi-studio .bi-sub-tabs > .ant-tabs-nav .ant-tabs-tab + .ant-tabs-tab { margin-left: 24px; }
          .bi-studio .bi-table .ant-table-thead > tr > th { font-weight: 600; line-height: 1.3; }
          .bi-studio .bi-table .ant-table-tbody > tr > td { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
          .bi-studio .bi-viz-option { cursor: pointer; border: 1px solid #e5e7eb; border-radius: 8px; padding: 8px 4px; text-align: center; font-size: 12px; transition: all .15s; }
          .bi-studio .bi-viz-option:hover { border-color: var(--primary-color); }
          .bi-studio .bi-viz-option.active { border-color: var(--primary-color); background: color-mix(in srgb, var(--primary-color) 10%, white); color: var(--primary-color); }
          .bi-studio .bi-viz-option i { font-size: 20px; display: block; margin-bottom: 2px; }
          .bi-studio .bi-section-title { font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; color: #6b7280; margin: 14px 0 6px; }
        `}</style>
        <div className="flex justify-between items-start w-full gap-3 flex-wrap">
          <CommonBreadcrumb data={(breadcrumb || ["BI Studio", title]).map((t) => ({ title: t }))} title={title} />
          {actions && <div className="flex gap-2 items-center flex-wrap">{actions}</div>}
        </div>

        {status.configured === false && (
          <Alert
            className="mb-3"
            type="warning"
            showIcon
            message="BI engine is not configured"
            description="Set the BI engine (Superset) URL and service account in General Settings → BI Tools."
          />
        )}
        {status.configured && status.reachable === false && (
          <Alert className="mb-3" type="error" showIcon message="BI engine is unreachable" description={status.message} />
        )}

        {!hideTabs && (
          <Tabs
            className="bi-tabs"
            activeKey={active}
            onChange={(k) => navigate(k)}
            items={tabs.map((t) => ({
              key: t.key,
              label: (
                <span>
                  <i className={`${t.icon} me-1`} />
                  {t.label}
                </span>
              ),
            }))}
          />
        )}
        {children}
      </div>
    </div>
  );
}

export const gqlError = (e: any) =>
  e?.graphQLErrors?.[0]?.message || e?.networkError?.result?.errors?.[0]?.message || e?.message || "Something went wrong";
