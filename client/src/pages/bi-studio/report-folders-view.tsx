import { useState } from "react";
import { ArrowLeftOutlined, FolderOutlined } from "@ant-design/icons";
import { useQuery } from "@apollo/client";
import { Alert, Empty, Input, Spin, Tag } from "antd";
import { Link, useSearchParams } from "react-router-dom";
import StudioShell, { gqlError } from "./studio-shell";
import { all_routes } from "../../feature-module/router/all_routes";
import { BI_REPORT_FOLDERS } from "../../core/data/queries/bi-studio";
import { getFolderColorHex, truncateDescription } from "../dashboard-reports/folder-form";
import "../dashboard-reports/reports.css";

type Dash = { id: number; title: string; published: boolean; changedOn?: string };
type Folder = {
  id: number | "other";
  name: string;
  description?: string | null;
  color?: string | null;
  dashboards: Dash[];
};

export default function ReportFoldersView() {
  const [params] = useSearchParams();
  const [search, setSearch] = useState("");
  const [list, setList] = useState(false);
  const { data, loading, error } = useQuery(BI_REPORT_FOLDERS, { fetchPolicy: "network-only" });
  const result = data?.biReportFolders;

  const folders: Folder[] = result?.folders || [];
  const other: Dash[] = result?.other || [];
  const groups: Folder[] = other.length
    ? [...folders, { id: "other", name: "Individual Reports", dashboards: other }]
    : folders;

  const activeFolder = groups.find((folder) => String(folder.id) === params.get("folder"));
  const query = search.trim().toLowerCase();
  const matchingReports = (folder: Folder) =>
    folder.name.toLowerCase().includes(query)
      ? folder.dashboards
      : folder.dashboards.filter((report) => report.title.toLowerCase().includes(query));
  const visibleFolders = groups.filter(folder => folder.name.toLowerCase().includes(query) || matchingReports(folder).length > 0);
  const activeReports = activeFolder ? matchingReports(activeFolder) : [];
  const emptyMessage = query
    ? "No reports match your search"
    : activeFolder ? "No reports are available in this folder yet" : "No reports have been assigned yet";

  return (
    <StudioShell
      title={activeFolder?.name || "Historical Report"}
      breadcrumb={activeFolder
        ? ["Analytics", "Historical Report", activeFolder.name]
        : ["Analytics", "Historical Report"]}
      hideTabs
      actions={
        <div className="d-flex gap-2">
        <Input.Search
          allowClear
          placeholder="Search folders and reports"
          onSearch={setSearch}
          onChange={(event) => setSearch(event.target.value)}
          style={{ width: 260 }}
        />
        {activeFolder && <button className="btn btn-light" aria-label={list ? "Grid view" : "List view"} onClick={() => setList(!list)}>
          <i className={list ? "ti ti-layout-grid" : "ti ti-list"} />
        </button>}
        </div>
      }
    >
      {result?.canManage && !activeFolder && (
        <Alert
          className="mb-3"
          type="info"
          showIcon
          message={
            <span>
              Managers can preview drafts. Publish dashboards in BI Studio and assign access in{" "}
              <Link to={`${all_routes.assignDashboards}?tab=folders`}>Report Settings</Link>.
            </span>
          }
        />
      )}
      <Spin spinning={loading}>
        {error ? (
          <Alert type="error" showIcon message={gqlError(error)} />
        ) : activeFolder ? (
          <div className="reports-unified-card p-3">
            <Link to={all_routes.biViewer} className="inline-flex items-center gap-2 mb-3">
              <ArrowLeftOutlined /> Back to Folders
            </Link>
            {activeFolder.description && <p>{activeFolder.description}</p>}
            {activeReports.length === 0 ? (
              <Empty description={emptyMessage} />
            ) : (
              <ul className={list ? "list-none p-0 m-0" : "reports-cards-grid list-none p-0 m-0"}>
                {activeReports.map((report) => (
                  <li key={report.id}>
                    <Link
                      to={{
                        pathname: all_routes.biViewerDashboard.replace(":id", String(report.id)),
                        search: `?folder=${activeFolder.id}`,
                      }}
                      className={list ? "flex items-center gap-3 px-3 py-2 rounded-md hover:bg-gray-50" : "report-grid-card h-100"}
                    >
                      <div className="report-card-top">
                        <i aria-hidden="true" className="ti ti-file-analytics report-card-icon-box historical" />
                        <Tag color={report.published ? "green" : "orange"}>{report.published ? "ACTIVE" : "DRAFT"}</Tag>
                      </div>
                      <div className="report-card-body min-w-0 flex-1">
                        <div className="report-card-title" title={report.title}>{report.title}</div>
                        <div className="report-card-meta">Dashboard ID: {report.id}<br />Type: Historical Report</div>
                      </div>
                      <span className={list ? "text-theme-primary" : "report-card-action-btn"}>View Dashboard</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : visibleFolders.length > 0 ? (
          <div className="reports-unified-card p-3">
            <div className="reports-cards-grid">
              {visibleFolders.map((folder) => {
                const color = getFolderColorHex(folder.color ?? undefined);
                const count = folder.dashboards.length;

                return (
                  <Link
                    key={folder.id}
                    to={{ pathname: all_routes.biViewer, search: `?folder=${folder.id}` }}
                    className={`folder-grid-card${folder.id === "other" ? " folder-card-dashed" : ""}`}
                    aria-label={`Open Folder: ${folder.name}`}
                  >
                    <div>
                      <div className="folder-card-top">
                        <div
                          className="folder-card-icon-box"
                          style={{
                            color,
                            backgroundColor: `color-mix(in srgb, ${color} 8%, transparent)`,
                            borderColor: `color-mix(in srgb, ${color} 19%, transparent)`,
                          }}
                        >
                          <FolderOutlined />
                        </div>
                        <Tag color="blue" className="rounded-pill px-2.5 py-0 fw-semibold fs-11 text-uppercase">
                          Historical
                        </Tag>
                      </div>
                      <div className="folder-card-body">
                        <h2 className="folder-card-title">{folder.name}</h2>
                        {folder.description && (
                          <p className="folder-card-desc">{truncateDescription(folder.description)}</p>
                        )}
                        <div className="folder-card-count-text">
                          Total {count === 1 ? "Report" : "Reports"}: {count}
                        </div>
                      </div>
                    </div>
                    <div className="folder-card-footer">
                      <span className="folder-card-btn">Open Folder</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        ) : !loading && (
          <div className="bi-card p-5">
            <Empty description={emptyMessage} />
          </div>
        )}
      </Spin>
    </StudioShell>
  );
}
