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

type Dash = { id: number; title: string; changedOn?: string };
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
  const { data, loading, error } = useQuery(BI_REPORT_FOLDERS, { fetchPolicy: "network-only" });
  const result = data?.biReportFolders;

  const folders: Folder[] = result?.folders || [];
  const other: Dash[] = result?.other || [];
  const groups: Folder[] = other.length
    ? [...folders, { id: "other", name: folders.length ? "Other reports" : "Reports", dashboards: other }]
    : folders;

  const activeFolder = groups.find((folder) => String(folder.id) === params.get("folder"));
  const query = search.trim().toLowerCase();
  const matchingReports = (folder: Folder) =>
    folder.name.toLowerCase().includes(query)
      ? folder.dashboards
      : folder.dashboards.filter((report) => report.title.toLowerCase().includes(query));
  const visibleFolders = groups.filter((folder) => matchingReports(folder).length > 0);
  const activeReports = activeFolder ? matchingReports(activeFolder) : [];
  const emptyMessage = query
    ? "No reports match your search"
    : "No reports have been assigned to your role yet";

  return (
    <StudioShell
      title={activeFolder?.name || "Historical Report"}
      breadcrumb={activeFolder
        ? ["Analytics", "Historical Report", activeFolder.name]
        : ["Analytics", "Historical Report"]}
      hideTabs
      actions={
        <Input.Search
          allowClear
          placeholder="Search folders and reports"
          onSearch={setSearch}
          onChange={(event) => !event.target.value && setSearch("")}
          style={{ width: 260 }}
        />
      }
    >
      {result?.canManage && !activeFolder && (
        <Alert
          className="mb-3"
          type="info"
          showIcon
          message={
            <span>
              You see every report. Folders and which roles see them are set in{" "}
              <Link to={`${all_routes.assignDashboards}?tab=folders`}>Report Settings</Link>. After building a new dashboard in BI Studio, use
              Sync Catalog there to add it to a folder.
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
              <ArrowLeftOutlined /> All folders
            </Link>
            {activeFolder.description && <p>{activeFolder.description}</p>}
            {activeReports.length === 0 ? (
              <Empty description={emptyMessage} />
            ) : (
              <ul className="list-none p-0 m-0">
                {activeReports.map((report) => (
                  <li key={report.id}>
                    <Link
                      to={{
                        pathname: all_routes.biViewerDashboard.replace(":id", String(report.id)),
                        search: `?folder=${activeFolder.id}`,
                      }}
                      className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-gray-50"
                    >
                      <i aria-hidden="true" className="ti ti-file-analytics text-theme-primary" />
                      <div className="min-w-0 flex-1">
                        <div className="font-medium truncate">{report.title}</div>
                        {report.changedOn && <div className="text-xs text-gray-500">Updated {report.changedOn}</div>}
                      </div>
                      <i aria-hidden="true" className="ti ti-chevron-right text-gray-400" />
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
