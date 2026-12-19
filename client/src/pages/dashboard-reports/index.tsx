import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useLazyQuery, useQuery } from "@apollo/client";
import { useDispatch } from "react-redux";
import {
  Spin,
  Empty,
  Tabs,
  Tag,
  Button,
  Input,
  Pagination,
  Tooltip,
} from "antd";
import {
  DashboardOutlined,
  FileTextOutlined,
  AppstoreOutlined,
  UnorderedListOutlined,
  SearchOutlined,
  FolderOutlined,
  FolderOpenOutlined,
  ArrowLeftOutlined,
  ArrowRightOutlined,
  RightOutlined,
  BarChartOutlined,
} from "@ant-design/icons";
import { toast } from "react-toastify";
import Breadcrumbs from "../../common/breadcrumb";
import Footer from "../../common/footer";
import { setMiniSidebar } from "../../core/data/redux/sidebarSlice";
import {
  GET_MY_DASHBOARDS,
  GET_DASHBOARD_EMBED,
} from "../../core/data/queries/dashboard-reports/index";
import { GET_MY_REPORT_FOLDERS } from "../../core/data/queries/report-folders/index";
import { getFolderColorHex, truncateDescription } from "./folder-form";
import { disableLoader } from "../../utils/loader";
import "./reports.css";

type MyDashboard = {
  id: string;
  name: string;
  description?: string;
  source: "superset" | "grafana";
  dashboard_type: "live" | "historical";
};

// Renders the actual embedded dashboard once we have a guest token / embed URL.
const DashboardFrame = ({ embed }: { embed: any }) => {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;

    if (embed?.source === "superset" && mountRef.current) {
      import("@superset-ui/embedded-sdk")
        .then(({ embedDashboard }) =>
          embedDashboard({
            id: embed.dashboardUuid,
            supersetDomain: embed.supersetDomain,
            mountPoint: mountRef.current as HTMLElement,
            fetchGuestToken: () => Promise.resolve(embed.guestToken),
            dashboardUiConfig: { hideTitle: true, hideChartControls: false },
          }),
        )
        .catch(() => {
          if (!cancelled) toast.error("Failed to load Superset dashboard");
        });
    }

    return () => {
      cancelled = true;
    };
  }, [embed]);

  if (!embed) return null;

  if (embed.source === "grafana") {
    return (
      <iframe
        title="dashboard"
        src={embed.embedUrl}
        style={{ width: "100%", height: "100%", border: 0, display: "block" }}
      />
    );
  }

  return (
    <div
      ref={mountRef}
      className="superset-embed-container"
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
      }}
    />
  );
};

const DashboardReportsList = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const query = new URLSearchParams(location.search);
  const typeParam = query.get("type") as "live" | "historical" | null;

  const [activeType, setActiveType] = useState<"live" | "historical">(
    typeParam === "live" ? "live" : "historical",
  );
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [searchText, setSearchText] = useState("");
  const [activeFolder, setActiveFolder] = useState<any | null>(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(8);

  const [filteredFolders, setFilteredFolders] = useState<any[]>([]);
  const [filteredNonFolderDashboards, setFilteredNonFolderDashboards] =
    useState<any[]>([]);

  useEffect(() => {
    if (typeParam && (typeParam === "live" || typeParam === "historical")) {
      setActiveType(typeParam);
      setActiveFolder(null);
      setSearchText("");
      setCurrentPage(1);
      setSelectedDashboard(null);
      dispatch(setMiniSidebar(false));
    }
  }, [typeParam]);

  const handleTabChange = (key: string) => {
    const validKey = key as "live" | "historical";
    setActiveType(validKey);
    setActiveFolder(null);
    setSearchText("");
    setCurrentPage(1);
    navigate(`${location.pathname}?type=${validKey}`);
  };

  const [selectedDashboard, setSelectedDashboard] =
    useState<MyDashboard | null>(null);

  const closeDashboard = () => {
    setSelectedDashboard(null);
    dispatch(setMiniSidebar(false));
  };

  const { data, loading } = useQuery(GET_MY_DASHBOARDS, {
    fetchPolicy: "network-only",
  });

  const { data: foldersData, loading: foldersLoading } = useQuery(
    GET_MY_REPORT_FOLDERS,
    {
      fetchPolicy: "network-only",
    },
  );

  useEffect(() => {
    if (data?.myDashboards && foldersData?.myReportFolders) {
      const myDashboardsArray = data.myDashboards || [];
      const myDashboardMap = new Map();
      myDashboardsArray.forEach((d: any) =>
        myDashboardMap.set(String(d.id), d),
      );

      // Filter folders: ONLY keep folders where all dashboards are assigned (fully assigned folder)
      // AND match the current active tab type (historical or live)!
      const folders = foldersData.myReportFolders || [];
      const userFolders = folders
        .map((f: any) => {
          const assignedDashboards = (f.dashboards || [])
            .filter((d: any) => d.id && d.dashboard_type === activeType)
            .map((d: any) => ({ ...d, filters: null })); // Folder dashboards don't use row-level filters

          return {
            ...f,
            dashboards: assignedDashboards,
            dashboards_count: assignedDashboards.length,
          };
        })
        .filter((f: any) => f.dashboards_count > 0);

      // Filter folders based on active tab and search
      const filtered = userFolders.filter((folder: any) => {
        let matchesType = true;
        if (folder.folder_type && folder.folder_type !== "all") {
          matchesType = folder.folder_type === activeType;
        }

        const matchesSearch =
          folder.name.toLowerCase().includes(searchText.toLowerCase()) ||
          (folder.dashboards || []).some((d: any) =>
            (d.name || "").toLowerCase().includes(searchText.toLowerCase()),
          );

        return matchesType && matchesSearch;
      });

      // Individual dashboards = ALL dashboards returned by myDashboards because the API now strictly separates them.
      const nonFolderDashboards = myDashboardsArray;

      const isUngroupedFolderMatch = 
        "individual reports".includes(searchText.toLowerCase()) || 
        "standalone".includes(searchText.toLowerCase());

      const filteredDashes = nonFolderDashboards.filter((d: any) => {
        const matchesType = d.dashboard_type === activeType;
        const matchesSearch = isUngroupedFolderMatch || (d.name || "")
          .toLowerCase()
          .includes(searchText.toLowerCase());
        return matchesSearch && matchesType;
      });

      setFilteredFolders(filtered);
      setFilteredNonFolderDashboards(filteredDashes);

      // Keep active folder synced if currently open
      if (activeFolder) {
        if (activeFolder.id === "ungrouped") {
          setActiveFolder({
            id: "ungrouped",
            name: "Individual Reports",
            description: "Reports not assigned to any specific folder.",
            dashboards: filteredDashes,
            folder_type: activeType,
          });
        } else {
          const updated = userFolders.find(
            (f: any) => String(f.id) === String(activeFolder.id),
          );
          if (updated) {
            setActiveFolder(updated);
          } else {
            setActiveFolder(null);
          }
        }
      }
    }
  }, [data, foldersData, activeType, searchText]);

  // Reset pagination when filter/search/folder changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchText, activeFolder, activeType, viewMode]);

  const [embedError, setEmbedError] = useState<string | null>(null);
  const [fetchEmbed, { data: embedData, loading: embedLoading }] = useLazyQuery(
    GET_DASHBOARD_EMBED,
    {
      fetchPolicy: "network-only",
      onError: (error: any) => {
        const msg = error?.message || "Failed to load this report";
        setEmbedError(msg);
        toast.error(msg);
      },
    },
  );

  const openDashboard = (dashboard: MyDashboard) => {
    setSelectedDashboard(dashboard);
    setEmbedError(null);
    dispatch(setMiniSidebar(true));
    fetchEmbed({ variables: { dashboardId: Number(dashboard.id) } });
  };

  useEffect(() => {
    !loading && !foldersLoading && disableLoader();
  }, [loading, foldersLoading]);

  useEffect(() => {
    return () => {
      dispatch(setMiniSidebar(false));
    };
  }, [dispatch]);

  useEffect(() => {
    const dashId = query.get("open");
    if (dashId && data?.myDashboards) {
      const dashboards = data.myDashboards;
      const dash = dashboards.find((d: any) => String(d.id) === dashId);
      if (dash && !selectedDashboard) {
        openDashboard(dash);
      }
    }
  }, [data, location.search]);

  // Render Single Report Grid Card (Matches Reference Picture 2)
  const renderReportCard = (dash: any) => {
    const isLive = dash.dashboard_type === "live";

    return (
      <div key={`dash_card_${dash.id}`} className="report-grid-card">
        <div>
          {/* Top Row: Icon badge & ACTIVE tag */}
          <div className="report-card-top">
            <div
              className={`report-card-icon-box ${isLive ? "live" : "historical"}`}
            >
              {isLive ? <DashboardOutlined /> : <FileTextOutlined />}
            </div>
            <span className="report-card-status-tag">ACTIVE</span>
          </div>

          {/* Body: Title & Metadata */}
          <div className="report-card-body">
            <Tooltip title={dash.name}>
              <h4 className="report-card-title">{dash.name}</h4>
            </Tooltip>
            <div className="report-card-meta">
              <div className="report-card-meta-item">
                <span>Dashboard ID: {dash.id || "N/A"}</span>
              </div>
              <div className="report-card-meta-item">
                <span>
                  Type: {isLive ? "Live Report" : "Historical Report"}
                </span>
              </div>
            </div>
            {dash.description && (
              <p className="report-card-description">
                {truncateDescription(dash.description)}
              </p>
            )}
          </div>
        </div>

        {/* Bottom Button: Full width dark blue button */}
        <button
          type="button"
          className="report-card-action-btn"
          onClick={() => openDashboard(dash)}
        >
          View Dashboard
        </button>
      </div>
    );
  };

  // Render Reports inside a Folder (or Ungrouped) in a Unified Attached Card
  const renderFolderReportsContent = (reports: any[], folderTitle: string) => {
    const filteredReports = reports.filter((dash: any) =>
      dash.name.toLowerCase().includes(searchText.toLowerCase()),
    );

    const totalCount = filteredReports.length;
    const startIndex = (currentPage - 1) * pageSize;
    const paginatedReports = filteredReports.slice(
      startIndex,
      startIndex + pageSize,
    );

    return (
      <div className="reports-unified-card">
        {/* Compact Attached Toolbar: Back Button + Search on Left, View Mode on Right */}
        <div className="reports-card-toolbar" style={{ borderTop: "none" }}>
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <Button
              type="primary"
              icon={<ArrowLeftOutlined />}
              onClick={() => {
                setActiveFolder(null);
                setSearchText("");
                setCurrentPage(1);
              }}
              className="rounded-3 fw-medium d-flex align-items-center btn-theme-action text-white"
            >
              {activeFolder?.id === "ungrouped" ? "Back to Reports" : "Back to Folders"}
            </Button>

            <Input
              placeholder="Search reports in folder..."
              prefix={<SearchOutlined className="text-muted" />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
              size="large"
              style={{ width: "260px" }}
              className="rounded-3 shadow-2xs"
            />
          </div>

          <div className="view-mode-toggle">
            <Tooltip title="Grid View">
              <button
                type="button"
                className={`view-mode-btn ${viewMode === "grid" ? "active" : ""}`}
                onClick={() => setViewMode("grid")}
              >
                <AppstoreOutlined />
              </button>
            </Tooltip>
            <Tooltip title="List View">
              <button
                type="button"
                className={`view-mode-btn ${viewMode === "list" ? "active" : ""}`}
                onClick={() => setViewMode("list")}
              >
                <UnorderedListOutlined />
              </button>
            </Tooltip>
          </div>
        </div>

        {/* Card Body: Content */}
        {totalCount === 0 ? (
          <div className="p-5 text-center">
            <Empty
              description="No reports found matching your search"
              image={Empty.PRESENTED_IMAGE_SIMPLE}
            />
          </div>
        ) : viewMode === "grid" ? (
          /* Grid View for Reports */
          <div
            className="reports-card-body"
            style={{ maxHeight: "540px", overflowY: "auto", padding: "16px" }}
          >
            <div className="reports-cards-grid">
              {filteredReports.map((dash: any) => renderReportCard(dash))}
            </div>
          </div>
        ) : (
          /* List View for Reports */
          <div className="table-responsive">
            <table className="reports-custom-table mb-0">
              <thead>
                <tr>
                  <th style={{ width: "40%" }}>Report Name</th>
                  <th style={{ width: "15%" }}>Type</th>
                  <th style={{ width: "12%" }}>Status</th>
                  <th style={{ width: "20%" }}>Description</th>
                  <th style={{ width: "13%" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedReports.map((dash: any) => {
                  const isLive = dash.dashboard_type === "live";
                  return (
                    <tr key={`dash_list_${dash.id}`}>
                      <td className="ps-4">
                        <div className="d-flex align-items-center gap-3">
                          <div
                            className={`report-card-icon-box ${isLive ? "live" : "historical"}`}
                            style={{
                              width: "36px",
                              height: "36px",
                              fontSize: "17px",
                            }}
                          >
                            {isLive ? (
                              <DashboardOutlined />
                            ) : (
                              <FileTextOutlined />
                            )}
                          </div>
                          <div>
                            <span className="fw-bold text-dark fs-14 d-block">
                              {dash.name}
                            </span>
                            <span className="text-muted fs-12">
                              Dashboard ID: {dash.id || "N/A"}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <Tag
                          color={isLive ? "green" : "blue"}
                          className="rounded-pill px-2.5 py-0.5 fw-semibold fs-11"
                        >
                          {isLive ? "Live Report" : "Historical Report"}
                        </Tag>
                      </td>
                      <td>
                        <span className="report-card-status-tag">ACTIVE</span>
                      </td>
                      <td className="text-muted fs-13 table-desc-cell">
                        {dash.description ? (
                          <span className="desc-line-clamp">
                            {truncateDescription(dash.description)}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="text-end pe-4">
                        <Button
                          type="primary"
                          size="middle"
                          className="rounded-3 fw-medium px-3 btn-theme-action text-white"
                          style={{ color: "#ffffff", fontWeight: 500 }}
                          onClick={() => openDashboard(dash)}
                        >
                          <span
                            className="text-white"
                            style={{ color: "#ffffff", fontWeight: 500 }}
                          >
                            View Dashboard
                          </span>
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Attached Footer: Pagination */}
        {viewMode === "list" && totalCount > pageSize && (
          <div className="reports-card-footer">
            <Pagination
              current={currentPage}
              pageSize={pageSize}
              total={totalCount}
              onChange={(page, size) => {
                setCurrentPage(page);
                setPageSize(size);
              }}
              showSizeChanger
              pageSizeOptions={["10", "20", "30", "50"]}
              locale={{ items_per_page: "" }}
              showTotal={(total, range) =>
                `Showing ${range[0]} - ${range[1]} of ${total} entries`
              }
              nextIcon={<i className="ti ti-chevron-right" />}
              prevIcon={<i className="ti ti-chevron-left" />}
            />
          </div>
        )}
      </div>
    );
  };

  // Render Root Folders List (Grid & List View)
  const renderFoldersView = () => {
    const hasUngrouped = filteredNonFolderDashboards.length > 0;

    // Removed early return for empty state to preserve toolbar

    return (
      <div className="reports-unified-card">
        {/* Attached Toolbar: Search on Left, View Mode on Right */}
        <div className="reports-card-toolbar" style={{ borderTop: "none" }}>
          <Input
            placeholder="Search folders or reports..."
            prefix={<SearchOutlined className="text-muted" />}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            allowClear
            size="large"
            style={{ width: "300px" }}
            className="rounded-3 shadow-2xs"
          />

          <div className="view-mode-toggle">
            <Tooltip title="Grid View">
              <button
                type="button"
                className={`view-mode-btn ${viewMode === "grid" ? "active" : ""}`}
                onClick={() => setViewMode("grid")}
              >
                <AppstoreOutlined />
              </button>
            </Tooltip>
            <Tooltip title="List View">
              <button
                type="button"
                className={`view-mode-btn ${viewMode === "list" ? "active" : ""}`}
                onClick={() => setViewMode("list")}
              >
                <UnorderedListOutlined />
              </button>
            </Tooltip>
          </div>
        </div>

        {filteredFolders.length === 0 && !hasUngrouped ? (
          <div className="card border-0 shadow-sm rounded-4 p-5 text-center m-4">
            <Empty
              description={searchText ? "No folders or reports match your search" : "No assigned report folders found for your role"}
              image={Empty.PRESENTED_IMAGE_SIMPLE}
            />
          </div>
        ) : viewMode === "grid" ? (
          /* Grid View for Folders */
          <div className="reports-card-body" style={{ maxHeight: "530px", overflowY: "auto", padding: "16px" }}>
            <div className="reports-cards-grid">
              {/* FOLDER CARDS */}
              {filteredFolders.map((folder: any) => {
                const reportsCount = (folder.dashboards || []).length;
                const folderColor = getFolderColorHex(folder.color);

                return (
                  <div
                    key={`folder_card_${folder.id}`}
                    className="folder-grid-card"
                    onClick={() => {
                      setActiveFolder(folder);
                      setSearchText("");
                      setCurrentPage(1);
                    }}
                  >
                    <div>
                      {/* Top: Folder Icon & Type Badge */}
                      <div className="folder-card-top">
                        <div
                          className="folder-card-icon-box"
                          style={{
                            backgroundColor: `${folderColor}15`,
                            borderColor: `${folderColor}30`,
                          }}
                        >
                          <FolderOutlined style={{ color: folderColor }} />
                        </div>
                        {folder.folder_type && (
                          <Tag
                            color={
                              folder.folder_type === "live" ? "green" : "blue"
                            }
                            className="rounded-pill px-2.5 py-0 fw-semibold fs-11 text-uppercase"
                          >
                            {folder.folder_type === "live"
                              ? "Live"
                              : "Historical"}
                          </Tag>
                        )}
                      </div>

                      {/* Body: Name, Description & Reports Count */}
                      <div className="folder-card-body">
                        <h4 className="folder-card-title">{folder.name}</h4>
                        {folder.description && (
                          <p className="folder-card-desc">
                            {truncateDescription(folder.description)}
                          </p>
                        )}
                        <div className="folder-card-count-text">
                          {reportsCount === 1
                            ? "Total Report:"
                            : "Total Reports:"}{" "}
                          {reportsCount}
                        </div>
                      </div>
                    </div>

                    {/* Footer: Action button */}
                    <div className="folder-card-footer">
                      <span className="folder-card-btn">
                        <span>Open Folder</span>
                      </span>
                    </div>
                  </div>
                );
              })}

              {/* INDIVIDUAL REPORTS CARD */}
              {hasUngrouped && (
                <div
                  className="folder-grid-card folder-card-dashed"
                  onClick={() => {
                    setActiveFolder({
                      id: "ungrouped",
                      name: "Individual Reports",
                      description:
                        "Reports not assigned to any specific folder.",
                      dashboards: filteredNonFolderDashboards,
                      folder_type: activeType,
                    });
                    setSearchText("");
                    setCurrentPage(1);
                  }}
                >
                  <div>
                    <div className="folder-card-top">
                      <div className="folder-card-icon-box">
                        <FolderOutlined
                          className="text-theme-primary"
                          style={{ color: "var(--primary-color)" }}
                        />
                      </div>
                      <Tag
                        color={activeType === "live" ? "green" : "blue"}
                        className="rounded-pill px-2.5 py-0 fw-semibold fs-11 text-uppercase"
                      >
                        {activeType === "live" ? "Live" : "Historical"}
                      </Tag>
                    </div>

                    <div className="folder-card-body">
                      <h4 className="folder-card-title">Individual Reports</h4>
                      <p className="folder-card-desc">
                        All standalone reports that do not belong to any folder.
                      </p>
                      <div className="folder-card-count-text">
                        {filteredNonFolderDashboards.length}{" "}
                        {filteredNonFolderDashboards.length === 1
                          ? "Report"
                          : "Reports"}
                      </div>
                    </div>
                  </div>

                  <div className="folder-card-footer">
                    <span className="folder-card-btn">
                      <span>Open Reports</span>
                      <ArrowRightOutlined style={{ fontSize: "11px" }} />
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* List View for Folders */
          <div className="table-responsive">
            <table className="reports-custom-table mb-0">
              <thead>
                <tr>
                  <th style={{ width: "35%" }}>Folder Name</th>
                  <th style={{ width: "15%" }}>Type</th>
                  <th style={{ width: "15%" }}>Reports</th>
                  <th style={{ width: "23%" }}>Description</th>
                  <th style={{ width: "12%" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const items = [...filteredFolders];
                  if (hasUngrouped) {
                    items.push({ _isUngrouped: true });
                  }
                  
                  return items
                    .slice((currentPage - 1) * pageSize, currentPage * pageSize)
                    .map((item: any) => {
                      if (item._isUngrouped) {
                        return (
                          <tr
                            key="ungrouped_row"
                            style={{ cursor: "pointer" }}
                            onClick={() => {
                      setActiveFolder({
                        id: "ungrouped",
                        name: "Individual Reports",
                        description:
                          "Reports not assigned to any specific folder.",
                        dashboards: filteredNonFolderDashboards,
                        folder_type: activeType,
                      });
                      setSearchText("");
                      setCurrentPage(1);
                    }}
                  >
                    <td className="ps-4">
                      <div className="d-flex align-items-center gap-3">
                        <FolderOutlined
                          style={{ fontSize: "20px", color: "#64748b" }}
                        />
                        <span className="fw-bold text-dark fs-14">
                          Individual Reports
                        </span>
                      </div>
                    </td>
                    <td>
                      <Tag
                        color={activeType === "live" ? "green" : "blue"}
                        className="rounded-pill px-2.5 py-0.5 fw-semibold fs-11"
                      >
                        {activeType === "live" ? "Live" : "Historical"}
                      </Tag>
                    </td>
                    <td>
                      <span className="badge bg-light text-dark border rounded-pill px-2.5 py-1 fs-12">
                        {filteredNonFolderDashboards.length} Reports
                      </span>
                    </td>
                    <td className="text-muted fs-13">
                      Standalone reports not assigned to any folder.
                    </td>
                    <td className="text-end pe-4">
                      <Button
                        type="default"
                        size="middle"
                        className="rounded-3 fw-medium d-inline-flex align-items-center gap-1"
                      >
                        <span>Open</span>
                        <RightOutlined style={{ fontSize: "11px" }} />
                      </Button>
                    </td>
                  </tr>
                );
              } else {
                const folder = item;
                const reportsCount = (folder.dashboards || []).length;
                const folderColor = getFolderColorHex(folder.color);

                return (
                  <tr
                    key={`folder_row_${folder.id}`}
                    style={{ cursor: "pointer" }}
                    onClick={() => {
                      setActiveFolder(folder);
                      setSearchText("");
                      setCurrentPage(1);
                    }}
                  >
                    <td className="ps-4">
                      <div className="d-flex align-items-center gap-3">
                        <div
                          className="d-flex align-items-center justify-content-center rounded-2 flex-shrink-0"
                          style={{
                            width: "36px",
                            height: "36px",
                            backgroundColor: `${folderColor}15`,
                            border: `1px solid ${folderColor}30`,
                          }}
                        >
                          <FolderOutlined
                            style={{
                              fontSize: "18px",
                              color: folderColor,
                            }}
                          />
                        </div>
                        <span className="fw-bold text-dark fs-14">
                          {folder.name}
                        </span>
                      </div>
                    </td>
                    <td>
                      {folder.folder_type && (
                        <Tag
                          color={
                            folder.folder_type === "live" ? "green" : "blue"
                          }
                          className="rounded-pill px-2.5 py-0.5 fw-semibold fs-11"
                        >
                          {folder.folder_type === "live"
                            ? "Live"
                            : "Historical"}
                        </Tag>
                      )}
                    </td>
                    <td>
                      <span className="badge bg-light text-dark border rounded-pill px-2.5 py-1 fs-12">
                        {reportsCount}{" "}
                        {reportsCount === 1 ? "Report" : "Reports"}
                      </span>
                    </td>
                    <td className="text-muted fs-13 table-desc-cell">
                      {folder.description ? (
                        <span className="desc-line-clamp">
                          {truncateDescription(folder.description)}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="text-end pe-4">
                      <Button
                        type="default"
                        size="middle"
                        className="rounded-3 fw-medium d-inline-flex align-items-center gap-1"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveFolder(folder);
                          setSearchText("");
                          setCurrentPage(1);
                        }}
                      >
                        <span>Open</span>
                        <RightOutlined style={{ fontSize: "11px" }} />
                      </Button>
                    </td>
                  </tr>
                );
              }
            })
          })()}
        </tbody>
            </table>
          </div>
        )}

        {/* Attached Footer: Pagination for List View */}
        {viewMode === "list" && (filteredFolders.length + (hasUngrouped ? 1 : 0)) > pageSize && (
          <div className="reports-card-footer">
            <Pagination
              current={currentPage}
              pageSize={pageSize}
              total={filteredFolders.length + (hasUngrouped ? 1 : 0)}
              onChange={(page, size) => {
                setCurrentPage(page);
                setPageSize(size);
              }}
              showSizeChanger
              pageSizeOptions={["10", "20", "30", "50"]}
              locale={{ items_per_page: "" }}
              showTotal={(total, range) =>
                `Showing ${range[0]} - ${range[1]} of ${total} entries`
              }
              nextIcon={<i className="ti ti-chevron-right" />}
              prevIcon={<i className="ti ti-chevron-left" />}
            />
          </div>
        )}
      </div>
    );
  };

  const renderTabContent = (isLive: boolean) => {
    if (loading || foldersLoading) {
      return (
        <div className="text-center py-5">
          <Spin size="large" />
        </div>
      );
    }

    if (activeFolder) {
      return renderFolderReportsContent(
        activeFolder.dashboards || [],
        activeFolder.name,
      );
    }

    return renderFoldersView();
  };

  // Compute Breadcrumb trail
  const breadcrumbData = useMemo(() => {
    const base: any[] = [{ title: "Analytics" }];
    if (activeFolder) {
      base.push({
        title: "Reports",
        onClick: () => {
          setActiveFolder(null);
          setSearchText("");
          setCurrentPage(1);
        },
      });
      base.push({ title: activeFolder.name });
    } else {
      base.push({ title: "Reports" });
    }
    return base;
  }, [activeFolder]);

  return (
    <div
      className={`page-wrapper ${selectedDashboard ? "dashboard-active-wrapper p-0" : ""}`}
      style={selectedDashboard ? { padding: 0, boxSizing: "border-box" } : {}}
    >
      <div
        className={`content ${selectedDashboard ? "dashboard-active-content p-0" : ""}`}
        style={
          selectedDashboard
            ? {
                padding: 0,
                margin: 0,
                maxWidth: "100%",
                width: "100%",
                boxSizing: "border-box",
              }
            : {}
        }
      >
        {!selectedDashboard && (
          <Breadcrumbs
            title={activeFolder ? activeFolder.name : "Reports"}
            data={breadcrumbData}
          />
        )}

        {!selectedDashboard ? (
          activeFolder ? (
            renderFolderReportsContent(
              activeFolder.dashboards || [],
              activeFolder.name,
            )
          ) : (
            <Tabs
              className="reports-main-tabs"
              activeKey={activeType}
              onChange={handleTabChange}
              items={[
                {
                  key: "historical",
                  label: "Historical Reports",
                  children: renderTabContent(false),
                },
                {
                  key: "live",
                  label: "Live Reports",
                  children: renderTabContent(true),
                },
              ]}
            />
          )
        ) : (
          <div className="full-screen-report-wrapper">
            {/* Top Header with Back Button and Title on Left */}
            <div className="full-screen-report-header d-flex justify-content-between align-items-center">
              <div className="d-flex align-items-center gap-3">
                <Button
                  type="primary"
                  size="middle"
                  icon={<ArrowLeftOutlined />}
                  onClick={closeDashboard}
                  className="rounded-3 fw-medium btn-theme-action text-white"
                >
                  Back
                </Button>
                <div className="d-flex align-items-center gap-2">
                  <span className="fs-16">
                    {selectedDashboard.dashboard_type === "live" ? (
                      <DashboardOutlined style={{ color: "#ef4444" }} />
                    ) : (
                      <BarChartOutlined style={{ color: "#2563eb" }} />
                    )}
                  </span>
                  <h6 className="fw-bold text-dark mb-0 fs-15">
                    {selectedDashboard.name}
                  </h6>
                  <span className="badge bg-light text-secondary rounded-pill border fs-11 ms-2">
                    {selectedDashboard.dashboard_type === "live"
                      ? "Live Report"
                      : "Historical Report"}
                  </span>
                </div>
              </div>
            </div>

            {/* Main Full-Width Report Body */}
            <div
              className="full-screen-report-body w-100 h-100"
              style={{ backgroundColor: "#ffffff" }}
            >
              {embedLoading ? (
                <div className="d-flex flex-column justify-content-center align-items-center h-100 py-5 gap-3">
                  <Spin size="large" />
                  <span className="text-muted fs-14 fw-medium">
                    Loading dashboard...
                  </span>
                </div>
              ) : embedError ? (
                <div className="d-flex flex-column justify-content-center align-items-center h-100 py-5 gap-3">
                  <Empty
                    description={
                      <span className="text-muted">Dashboard Not Available</span>
                    }
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                  />
                </div>
              ) : embedData?.dashboardEmbed ? (
                embedData.dashboardEmbed.source === "grafana" ? (
                  <iframe
                    title="dashboard"
                    src={embedData.dashboardEmbed.embedUrl}
                    style={{
                      width: "100%",
                      height: "100%",
                      border: 0,
                      display: "block",
                    }}
                  />
                ) : (
                  <DashboardFrame embed={embedData.dashboardEmbed} />
                )
              ) : (
                <div className="d-flex flex-column justify-content-center align-items-center h-100 py-5 gap-3">
                  <Empty
                    description={
                      <span className="text-muted">
                        Dashboard preview not available
                      </span>
                    }
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      {!selectedDashboard && <Footer />}
    </div>
  );
};

export default DashboardReportsList;
