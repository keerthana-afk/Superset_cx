import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import CommonTable from "../../common/data-table";
import { useMutation, useQuery, useLazyQuery } from "@apollo/client";
import { useDispatch, useSelector } from "react-redux";
import { GET_GENERAL_SETTINGS } from "../../core/data/queries/general-settings";
import {
  DELETE_DASHBOARD,
  GET_ALL_DASHBOARDS,
  UPSERT_DASHBOARD,
  AVAILABLE_EXTERNAL_DASHBOARDS,
  UPDATE_DASHBOARD_EMBEDDED_CONFIG,
  BULK_UPDATE_DASHBOARD_EMBEDDED_CONFIG,
  GET_DASHBOARD_EMBED,
} from "../../core/data/queries/dashboard-reports/index";
import {
  GET_REPORT_FOLDERS,
  UPSERT_REPORT_FOLDER,
  DELETE_REPORT_FOLDER,
} from "../../core/data/queries/report-folders/index";
import CommonModal from "../../common/modal";
import {
  Button,
  Input,
  Popconfirm,
  Tag,
  Tooltip,
  Modal,
  Table,
  Dropdown,
  Tabs,
  Spin,
  Empty,
  Checkbox,
  Alert,
} from "antd";
import type { MenuProps } from "antd";
import { toast } from "react-toastify";
import { Link, useNavigate } from "react-router-dom";
import { RootState } from "../../core/data/redux/store";
import { setMiniSidebar } from "../../core/data/redux/sidebarSlice";
import EmbedStatusTag, { isEmbedActive } from "./embed-status-tag";
import _ from "lodash";
import {
  AreaChartOutlined,
  SettingOutlined,
  DownOutlined,
  FolderOutlined,
  FolderAddOutlined,
  EditOutlined,
  DeleteOutlined,
  ArrowLeftOutlined,
  ThunderboltOutlined,
  DashboardOutlined,
  BarChartOutlined,
} from "@ant-design/icons";
import Footer from "../../common/footer";
import Breadcrumbs from "../../common/breadcrumb";
import DashboardForm from "./form";
import FolderForm from "./folder-form";
import FolderTreeTable from "./folder-tree-table";
import { disableLoader } from "../../utils/loader";
import { permissionSchema } from "../../core/data/constants";
import { all_routes } from "../../feature-module/router/all_routes";
import "./reports.css";

const SOURCE_COLOR: Record<string, string> = {
  superset: "blue",
  grafana: "orange",
};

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

const validateDomains = (input: string) => {
  if (!input || !input.trim()) {
    return { error: "Please enter at least one domain." };
  }
  const rawDomains = input.split(",");
  const domains: string[] = [];
  
  for (let i = 0; i < rawDomains.length; i++) {
    const raw = rawDomains[i];
    const trimmed = raw.trim();
    if (!trimmed) continue;
    
    if (trimmed.includes(" ")) {
      return { error: `Invalid format: "". Remove spaces and use commas to separate domains.` };
    }
    if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
      return { error: `Invalid domain: "". Must start with http:// or https://` };
    }
    if (trimmed.length > 255) {
      return { error: `Invalid domain: "...". URL is too long.` };
    }
    try {
      new URL(trimmed);
    } catch (e) {
      return { error: `Invalid URL format: "".` };
    }
    domains.push(trimmed);
  }
  
  if (domains.length === 0) {
    return { error: "Please enter at least one valid domain." };
  }
  
  return { valid: true, domains };
};

const ManageDashboards = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [previewDashboard, setPreviewDashboard] = useState<any>(null);
  const [orderBy, setOrderBy] = useState<string | undefined>();
  const [orderDirection, setOrderDirection] = useState<
    "ASC" | "DESC" | undefined
  >();
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(1000);
  const [searchText, setSearchText] = useState<string>("");
  const [isEmbeddedModalOpen, setIsEmbeddedModalOpen] = useState(false);
  const [embeddedDomains, setEmbeddedDomains] = useState<
    Record<string, string>
  >({});
  // Slugs saved in this session: Superset verified embedding is active with
  // domains, so show them as Active without re-running a full sync.
  const [activatedSlugs, setActivatedSlugs] = useState<Set<string>>(new Set());
  const withEmbedStatus = (d: any) =>
    activatedSlugs.has(String(d?.slug))
      ? { ...d, embedding_enabled: true, embedding_ready: true }
      : d;

  // ── Bulk embedded config state ─────────────────────────────────────
  const [bulkSelectedSlugs, setBulkSelectedSlugs] = useState<string[]>([]);
  const [bulkDomains, setBulkDomains] = useState<string>("");
  const [activeEmbedTab, setActiveEmbedTab] = useState<string>("single");

  const [biSettings, setBiSettings] = useState({
    SUPERSET_URL: import.meta.env.VITE_SUPERSET_URL || "",
    GRAFANA_URL: import.meta.env.VITE_GRAFANA_URL || "",
  });

  useQuery(GET_GENERAL_SETTINGS, {
    fetchPolicy: "network-only",
    onCompleted: (data) => {
      const nextSettings = { ...biSettings };
      data?.generalSettings?.forEach((s: any) => {
        if (s.value && nextSettings.hasOwnProperty(s.field)) {
          (nextSettings as any)[s.field] = s.value;
        }
      });
      setBiSettings(nextSettings);
    },
  });

  const [fetchExternalDashboards, { data: dashboardsData }] = useLazyQuery(
    AVAILABLE_EXTERNAL_DASHBOARDS,
    {
      fetchPolicy: "network-only",
      onCompleted: (data) => {
        const initialDomains: Record<string, string> = {};
        (data?.availableExternalDashboards || [])
          .filter((d: any) => d.dashboard_type === "historical")
          .forEach((d: any) => {
            initialDomains[d.slug] = (d.allowed_domains || []).join(", ");
          });
        setEmbeddedDomains(initialDomains);
        setIsEmbeddedModalOpen(true);
      },
    },
  );

  const [fetchEmbed, { data: embedData, loading: embedLoading }] = useLazyQuery(
    GET_DASHBOARD_EMBED,
    {
      fetchPolicy: "network-only",
      onError: (error: any) => {
        toast.error(error?.message || "Failed to load this report");
        setPreviewDashboard(null);
      },
    },
  );

  useEffect(() => {
    return () => {
      dispatch(setMiniSidebar(false));
    };
  }, [dispatch]);

  const [updateEmbeddedConfig, { loading: updatingEmbedded }] = useMutation(
    UPDATE_DASHBOARD_EMBEDDED_CONFIG,
    {
      onCompleted: (data, options) => {
        const slug = String((options?.variables as any)?.dashboardId || "");
        if (slug) setActivatedSlugs((prev) => new Set(prev).add(slug));
        toast.success(
          data?.updateDashboardEmbeddedConfig?.message ||
            "Updated successfully",
        );
      },
      onError: (error: any) => toast.error(error?.message),
    },
  );

  const [bulkUpdateEmbeddedConfig, { loading: bulkUpdating }] = useMutation(
    BULK_UPDATE_DASHBOARD_EMBEDDED_CONFIG,
    {
      onCompleted: (data) => {
        const result = data?.bulkUpdateDashboardEmbeddedConfig;
        if (result?.success) {
          toast.success(result.message || `Updated ${result.updatedCount} dashboard(s) successfully`);
        } else {
          toast.warning(result?.message || "Some dashboards could not be updated");
        }
        setBulkSelectedSlugs([]);
        setBulkDomains("");
      },
      onError: (error: any) => toast.error(error?.message),
    },
  );

  const permissions = useSelector(
    (state: RootState) => state.auth.permissions || [],
  );
  const canManage = permissions?.includes(
    permissionSchema.MANAGE_DASHBOARD_REPORTS,
  );

  const {
    data: dashboardResponse,
    loading,
    refetch,
  } = useQuery(GET_ALL_DASHBOARDS, {
    variables: {
      limit: pageSize,
      offset: (currentPage - 1) * pageSize,
      searchText: searchText || null,
      orderBy: orderBy || null,
      orderDirection: orderDirection || null,
    },
    fetchPolicy: "network-only",
  });

  const [upsertDashboard] = useMutation(UPSERT_DASHBOARD, {
    onCompleted: (data) => {
      toast.success(
        data?.upsertDashboard?.message || "Dashboard saved successfully",
      );
      refetch();
    },
    onError: (error: any) => toast.error(error?.message),
  });

  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<any>(null);

  const { data: reportFoldersData, refetch: refetchFolders } = useQuery(
    GET_REPORT_FOLDERS,
    {
      fetchPolicy: "network-only",
    },
  );

  const [upsertReportFolder] = useMutation(UPSERT_REPORT_FOLDER, {
    onCompleted: (data) => {
      toast.success(
        data?.upsertReportFolder?.message || "Folder saved successfully",
      );
      refetchFolders();
    },
    onError: (err: any) => toast.error(err?.message || "Failed to save folder"),
  });

  const [deleteReportFolder] = useMutation(DELETE_REPORT_FOLDER, {
    onCompleted: (data) => {
      toast.success(
        data?.deleteReportFolder?.message || "Folder deleted successfully",
      );
      refetchFolders();
    },
    onError: (err: any) =>
      toast.error(err?.message || "Failed to delete folder"),
  });

  const [deleteDashboard] = useMutation(DELETE_DASHBOARD, {
    onCompleted: (data) => {
      toast.success(
        data?.deleteDashboard?.message || "Dashboard deleted successfully",
      );
      refetch();
    },
    onError: (error: any) => toast.error(error?.message),
  });

  const handlePageChange = (page: number, pageSize: number) => {
    setCurrentPage(page);
    setPageSize(pageSize);
    refetch({
      limit: pageSize,
      offset: (page - 1) * pageSize,
      searchText,
      orderBy,
      orderDirection,
    });
  };

  const handleDelete = useCallback(
    async (id: any) => {
      if (!canManage) return;
      await deleteDashboard({ variables: { id: Number(id) } });
    },
    [canManage, deleteDashboard],
  );

  const allAssignedIds = useMemo(() => {
    const ids = new Set<string | number>();
    reportFoldersData?.reportFolders?.forEach((f: any) => {
      f.dashboards?.forEach((d: any) => ids.add(d.id));
    });
    return ids;
  }, [reportFoldersData]);

  const unassignedDashboards = useMemo(() => {
    return (dashboardResponse?.dashboards?.dashboards || []).filter(
      (d: any) => !allAssignedIds.has(d.id),
    );
  }, [dashboardResponse, allAssignedIds]);

  useEffect(() => {
    setCurrentPage(1);
    refetch({
      limit: pageSize,
      offset: 0,
      searchText,
      orderBy,
      orderDirection,
    });
  }, [searchText, pageSize, refetch, orderBy, orderDirection]);

  useEffect(() => {
    const timer = setTimeout(() => disableLoader(0), 100);
    return () => clearTimeout(timer);
  }, []);

  const adminMenu: MenuProps["items"] = [
    {
      key: "2",
      label: (
        <span className="dashboard-settings-dropdown-text">
          Manage Live Reports
        </span>
      ),
      icon: <AreaChartOutlined className="dashboard-settings-dropdown-icon" />,
      onClick: () =>
        window.open(
          biSettings.GRAFANA_URL || "http://localhost:3000",
          "_blank",
        ),
    },
    {
      type: "divider",
    },
    {
      key: "3",
      label: (
        <span className="dashboard-settings-dropdown-text">
          Historical Embedded Settings
        </span>
      ),
      icon: <SettingOutlined className="dashboard-settings-dropdown-icon" />,
      onClick: () => fetchExternalDashboards(),
    },
  ];

  return (
    <div
      className={`page-wrapper ${previewDashboard ? "dashboard-active-wrapper p-0" : ""}`}
      style={previewDashboard ? { padding: 0, boxSizing: "border-box" } : {}}
    >
      <div
        className={`content ${previewDashboard ? "dashboard-active-content p-0" : ""}`}
        style={
          previewDashboard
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
        {!previewDashboard ? (
          <>
            <Breadcrumbs
              title="Report Settings"
              data={[{ title: "Administration" }, { title: "Report Settings" }]}
              rightContent={
                <div className="d-flex my-xl-auto right-content align-items-center flex-wrap">
                  <div className="mb-2 d-flex gap-2">
                    {canManage && (
                      <Button
                        type="default"
                        className="d-flex align-items-center gap-2 shadow-sm rounded-3 me-1"
                        onClick={() => {
                          setEditingFolder(null);
                          setIsFolderModalOpen(true);
                        }}
                      >
                        <FolderAddOutlined className="text-primary" />
                        <span>Create Folder</span>
                      </Button>
                    )}
                    {canManage && (
                      <Dropdown
                        menu={{ items: adminMenu }}
                        trigger={["click"]}
                        placement="bottomRight"
                        overlayClassName="dashboard-settings-menu-popup"
                      >
                        <Button
                          type="primary"
                          className="btn-theme-primary d-flex align-items-center gap-2 shadow-sm rounded-3"
                        >
                          <SettingOutlined />
                          <span>Dashboard Settings</span>
                          <DownOutlined style={{ fontSize: "12px" }} />
                        </Button>
                      </Dropdown>
                    )}
                    <Link to={all_routes.assignDashboards}>
                      <Button type="default" className="ms-2">
                        Assign to Roles
                      </Button>
                    </Link>
                  </div>
                  {canManage && (
                    <div className="mb-2 ms-2">
                      <CommonModal
                        title="Add Dashboard"
                        triggerText="Add Dashboard"
                        width={600}
                        okButtonProps={{ disabled: !canManage, loading }}
                        view={
                          <DashboardForm
                            handleSubmit={async (data) => {
                              const response = await upsertDashboard({
                                variables: {
                                  name: data?.name,
                                  description: data?.description,
                                  source: data?.source,
                                  dashboard_type: data?.dashboard_type,
                                  external_id: data?.external_id,
                                  slug: data?.slug,
                                  is_active: data?.is_active,
                                },
                              });
                              return !!response?.data?.upsertDashboard?.success;
                            }}
                            canEdit={canManage}
                          />
                        }
                        okText="Create"
                      />
                    </div>
                  )}
                </div>
              }
            />

            {/* Report Folders Management Overview (Expandable Tree Table UI) */}
            {reportFoldersData?.reportFolders?.length > 0 && (
              <FolderTreeTable
                folders={reportFoldersData.reportFolders}
                allDashboards={dashboardResponse?.dashboards?.dashboards || []}
                onCreateFolder={() => {
                  setEditingFolder(null);
                  setIsFolderModalOpen(true);
                }}
                onEditFolder={(folder) => {
                  setEditingFolder(folder);
                  setIsFolderModalOpen(true);
                }}
                onSaveFolderAssignments={async (data) => {
                  const res = await upsertReportFolder({ variables: data });
                  return !!res?.data?.upsertReportFolder?.success;
                }}
                onDeleteFolder={(folderId) => {
                  deleteReportFolder({ variables: { id: Number(folderId) } });
                }}
                onRemoveReport={async (folderId, reportId) => {
                  const folder = reportFoldersData?.reportFolders?.find(
                    (f: any) => String(f.id) === String(folderId),
                  );
                  if (folder) {
                    const rawIds = Array.isArray(folder.dashboard_ids)
                      ? folder.dashboard_ids.map(Number)
                      : JSON.parse(folder.dashboard_ids || "[]").map(Number);
                    const updatedIds = rawIds.filter(
                      (id: number) => String(id) !== String(reportId),
                    );
                    const data = {
                      id: Number(folder.id),
                      name: folder.name,
                      description: folder.description,
                      color: folder.color,
                      folder_type: folder.folder_type,
                      dashboard_ids: updatedIds,
                      is_active: folder.is_active !== false,
                    };
                    await upsertReportFolder({ variables: data });
                  }
                }}
                onViewDashboard={(dash) => {
                  setPreviewDashboard(dash);
                  dispatch(setMiniSidebar(true));
                  fetchEmbed({ variables: { dashboardId: Number(dash.id) } });
                }}
                canManage={canManage}
                unassignedDashboards={unassignedDashboards}
              />
            )}
          </>
        ) : (
          <div className="full-screen-report-wrapper">
            {/* Top Header with Back Button and Title on Left */}
            <div className="full-screen-report-header">
              <div className="d-flex align-items-center gap-3">
                <Button
                  type="primary"
                  size="middle"
                  icon={<ArrowLeftOutlined />}
                  onClick={() => {
                    setPreviewDashboard(null);
                    dispatch(setMiniSidebar(false));
                  }}
                  className="rounded-3 fw-medium btn-theme-action text-white"
                >
                  Back
                </Button>
                <div className="d-flex align-items-center gap-2">
                  <span className="fs-16">
                    {previewDashboard.dashboard_type === "live" ? (
                      <DashboardOutlined style={{ color: "#ef4444" }} />
                    ) : (
                      <BarChartOutlined style={{ color: "#2563eb" }} />
                    )}
                  </span>
                  <h6 className="fw-bold text-dark mb-0 fs-15">
                    {previewDashboard.name}
                  </h6>
                  <span className="badge bg-light text-secondary rounded-pill border fs-11 ms-2">
                    {previewDashboard.dashboard_type === "live"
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
              ) : embedData?.dashboardEmbed ? (
                <DashboardFrame embed={embedData.dashboardEmbed} />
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
      {!previewDashboard && <Footer />}

      {/* Folder Create/Edit Modal */}
      <Modal
        open={isFolderModalOpen}
        onCancel={() => {
          setIsFolderModalOpen(false);
          setEditingFolder(null);
        }}
        title={editingFolder ? "Edit Report Folder" : "Create Report Folder"}
        footer={null}
        width={700}
        destroyOnClose
      >
        <FolderForm
          initialData={editingFolder || {}}
          availableDashboards={dashboardResponse?.dashboards?.dashboards || []}
          canEdit={canManage}
          onClose={() => {
            setIsFolderModalOpen(false);
            setEditingFolder(null);
          }}
          onSave={async (data) => {
            const res = await upsertReportFolder({ variables: data });
            return !!res?.data?.upsertReportFolder?.success;
          }}
        />
      </Modal>

      <Modal
        open={isEmbeddedModalOpen}
        onCancel={() => {
          setIsEmbeddedModalOpen(false);
          setBulkSelectedSlugs([]);
          setBulkDomains("");
          setActiveEmbedTab("single");
        }}
        title="🔗 Embedded Configurations"
        footer={null}
        width={960}
        style={{ top: 20 }}
        destroyOnClose
      >
        <div className="alert alert-info mb-3" style={{ fontSize: 13 }}>
          <i className="feather-info me-2"></i>
          Configure the allowed domains for embedding Superset dashboards.
          Multiple domains should be separated by commas (e.g.{" "}
          <code>http://192.168.1.100, https://yourdomain.com</code>).
        </div>

        <Tabs
          activeKey={activeEmbedTab}
          onChange={setActiveEmbedTab}
          type="card"
          size="middle"
          items={[
            {
              key: "single",
              label: (
                <span>
                  <DashboardOutlined className="me-1" />
                  Single Dashboard
                </span>
              ),
              children: (
                <Table
                  dataSource={(
                    dashboardsData?.availableExternalDashboards || []
                  ).filter((d: any) => d.dashboard_type === "historical")}
                  rowKey="external_id"
                  pagination={{ pageSize: 10 }}
                  className="border rounded shadow-sm"
                  columns={[
                    {
                      title: "Dashboard Name",
                      dataIndex: "name",
                      key: "name",
                      width: "30%",
                      render: (text, record: any) => (
                        <div className="d-flex align-items-center gap-2" style={{ minWidth: 0 }}>
                          <span className="fw-bold text-truncate" title={text}>
                            {text}
                          </span>
                          <EmbedStatusTag dashboard={withEmbedStatus(record)} compact />
                        </div>
                      ),
                    },
                    {
                      title: "Allowed Domains",
                      key: "allowed_domains",
                      width: "55%",
                      render: (_, record: any) => (
                        <Input
                          placeholder="e.g. enter IP or domain"
                          value={embeddedDomains[record.slug] || ""}
                          onChange={(e) =>
                            setEmbeddedDomains((prev) => ({
                              ...prev,
                              [record.slug]: e.target.value,
                            }))
                          }
                          size="large"
                        />
                      ),
                    },
                    {
                      title: "Action",
                      key: "action",
                      width: "15%",
                      render: (_, record: any) => (
                        <Button
                          type="primary"
                          size="large"
                          loading={updatingEmbedded}
                          onClick={() => {
                            const domains = (embeddedDomains[record.slug] || "")
                              .split(",")
                              .map((v: string) => v.trim())
                              .filter(Boolean);
                            if (domains.length === 0) {
                              toast.warning("Please enter at least one domain.");
                              return;
                            }
                            updateEmbeddedConfig({
                              variables: {
                                dashboardId: record.slug,
                                allowedDomains: domains,
                              },
                            });
                          }}
                        >
                          {isEmbedActive(withEmbedStatus(record)) ? "Update" : "Activate"}
                        </Button>
                      ),
                    },
                  ]}
                />
              ),
            },
            {
              key: "bulk",
              label: (
                <span>
                  <ThunderboltOutlined className="me-1" />
                  Bulk Update
                </span>
              ),
              children: (() => {
                const historicalDashboards = (
                  dashboardsData?.availableExternalDashboards || []
                ).filter((d: any) => d.dashboard_type === "historical");

                const allSlugs = historicalDashboards
                  .map((d: any) => d.slug)
                  .filter(Boolean);

                const isAllSelected =
                  allSlugs.length > 0 &&
                  allSlugs.every((s: string) => bulkSelectedSlugs.includes(s));

                const handleBulkSubmit = () => {
                  if (bulkSelectedSlugs.length === 0) {
                    toast.warning("Please select at least one dashboard.");
                    return;
                  }
                  const domains = bulkDomains
                    .split(",")
                    .map((v) => v.trim())
                    .filter(Boolean);
                  if (domains.length === 0) {
                    toast.warning("Please enter at least one domain.");
                    return;
                  }
                  bulkUpdateEmbeddedConfig({
                    variables: {
                      dashboardIds: bulkSelectedSlugs,
                      allowedDomains: domains,
                    },
                  });
                };

                return (
                  <div>

                    {/* Dashboard multi-select */}
                    <div className="mb-3">
                      <div className="d-flex align-items-center justify-content-between mb-2">
                        <span className="fw-semibold" style={{ fontSize: 13 }}>
                          Select Dashboards
                        </span>
                        <div className="d-flex gap-2">
                          <Button
                            size="small"
                            type="link"
                            onClick={() => setBulkSelectedSlugs(allSlugs)}
                          >
                            Select All ({allSlugs.length})
                          </Button>
                          <Button
                            size="small"
                            type="link"
                            danger
                            onClick={() => setBulkSelectedSlugs([])}
                          >
                            Clear
                          </Button>
                        </div>
                      </div>
                      <div
                        className="border rounded p-3"
                        style={{
                          maxHeight: 180,
                          overflowY: "auto",
                          overflowX: "hidden",
                          background: "#fafafa",
                        }}
                      >
                        {historicalDashboards.length === 0 ? (
                          <Empty
                            image={Empty.PRESENTED_IMAGE_SIMPLE}
                            description="No historical dashboards found"
                          />
                        ) : (
                          <Checkbox.Group
                            value={bulkSelectedSlugs}
                            onChange={(vals) =>
                              setBulkSelectedSlugs(vals as string[])
                            }
                            style={{ width: "100%" }}
                          >
                            <div
                              style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
                                gap: "16px",
                              }}
                            >
                              {historicalDashboards.map((d: any) => (
                                <Checkbox
                                  key={d.slug}
                                  value={d.slug}
                                  style={{ marginInlineStart: 0, alignItems: "flex-start" }}
                                >
                                  <span style={{ fontSize: 15, fontWeight: 600, color: "#1a1a2e", display: "inline-block", lineHeight: 1.3, marginTop: 2 }}>
                                    {d.name}
                                  </span>
                                </Checkbox>
                              ))}
                            </div>
                          </Checkbox.Group>
                        )}
                      </div>
                      {bulkSelectedSlugs.length > 0 && (
                        <div className="mt-1 text-muted" style={{ fontSize: 12 }}>
                          {bulkSelectedSlugs.length} dashboard
                          {bulkSelectedSlugs.length !== 1 ? "s" : ""} selected
                        </div>
                      )}
                    </div>

                    {/* Domain input */}
                    <div className="mb-2">
                      <label
                        className="fw-semibold mb-1 d-block"
                        style={{ fontSize: 13 }}
                      >
                        Allowed Domains
                      </label>
                      <Input.TextArea
                        rows={3}
                        placeholder="e.g. enter IP or domain"
                        value={bulkDomains}
                        onChange={(e) => setBulkDomains(e.target.value)}
                      />
                      </div>

                    {/* Submit */}
                    <div className="d-flex justify-content-end mt-3">
                      <Button
                        type="primary"
                        size="large"
                        loading={bulkUpdating}
                        disabled={
                          bulkSelectedSlugs.length === 0 ||
                          bulkDomains.trim() === ""
                        }
                        onClick={handleBulkSubmit}
                        icon={<ThunderboltOutlined />}
                      >
                        Apply to Selected ({bulkSelectedSlugs.length})
                      </Button>
                    </div>
                  </div>
                );
              })(),
            },
          ]}
        />
      </Modal>
    </div>
  );
};

export default ManageDashboards;
