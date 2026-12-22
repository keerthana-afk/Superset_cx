import { useEffect, useMemo, useState, useRef, useCallback } from "react";
import { useDispatch } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import { all_routes } from "../../feature-module/router/all_routes";
import {
  useLazyQuery,
  useMutation,
  useQuery,
  useApolloClient,
} from "@apollo/client";
import {
  Button,
  Input,
  Select,
  Spin,
  Tag,
  Empty,
  Tabs,
  Modal,
  Dropdown,
  Table,
  Popconfirm,
  Checkbox,
  Alert,
  Tooltip,
  AutoComplete,
} from "antd";
import type { MenuProps, TableProps } from "antd";
import {
  CloseCircleOutlined,
  PlusOutlined,
  FilterOutlined,
  FullscreenOutlined,
  DownOutlined,
  RightOutlined,
  UpOutlined,
  AreaChartOutlined,
  SettingOutlined,
  FolderOutlined,
  FolderAddOutlined,
  EditOutlined,
  DeleteOutlined,
  DashboardOutlined,
  FileTextOutlined,
  SearchOutlined,
  ThunderboltOutlined,
  AppstoreOutlined,
  ToolOutlined,
  BarChartOutlined,
  BulbOutlined,
  InfoCircleOutlined,
  ExclamationCircleOutlined,
  SaveOutlined,
  LoadingOutlined,
  SyncOutlined,
} from "@ant-design/icons";
import { toast } from "react-toastify";
import Breadcrumbs from "../../common/breadcrumb";
import Footer from "../../common/footer";
import { setMiniSidebar } from "../../core/data/redux/sidebarSlice";
import { GET_ROLES } from "../../core/data/queries/roles";
import UserReports from "./user-reports";
import RowSecurity from "../bi-studio/row-security";
import {
  ASSIGN_DASHBOARDS_TO_ROLE,
  GET_ALL_DASHBOARDS,
  SYNC_EXTERNAL_DASHBOARDS,
  REMOVE_ORPHAN_DASHBOARDS,
  RESET_DASHBOARD_CATALOG,
  GET_ROLE_DASHBOARDS,
  UPDATE_DASHBOARD_EMBEDDED_CONFIG,
  BULK_UPDATE_DASHBOARD_EMBEDDED_CONFIG,
  GET_DASHBOARD_EMBED,
  GET_SUPERSET_DASHBOARD_FILTERS,
} from "../../core/data/queries/dashboard-reports/index";
import {
  GET_REPORT_FOLDERS,
  UPSERT_REPORT_FOLDER,
  DELETE_REPORT_FOLDER,
  SET_FOLDER_DASHBOARDS,
} from "../../core/data/queries/report-folders/index";
import { GET_GENERAL_SETTINGS } from "../../core/data/queries/general-settings";
import FolderForm, { getFolderColorHex } from "./folder-form";
import FolderTreeTable from "./folder-tree-table";
import AssignReportsModal from "./assign-reports-modal";
import EmbedStatusTag from "./embed-status-tag";
import { AssignIndividualDashboardsModal } from "./assign-individual-modal";
import { disableLoader } from "../../utils/loader";
import { ArrowLeftOutlined } from "@ant-design/icons";
import "./reports.css";

const { Option, OptGroup } = Select;

type FilterConfig = {
  filter_by: string;
  values: string[];
};

type AssignmentState = Record<string, FilterConfig[]>;

const getDashboardKey = (d: any): string | null => {
  if (!d) return null;
  const identifier = d.external_id || d.slug || (d.id ? String(d.id) : null);
  if (!identifier || identifier === "undefined" || identifier === "null")
    return null;
  const source = d.source || "dashboard";
  return `${source}_${identifier}`;
};

const formatTimestamp = (v: any) => {
  if (typeof v === "number" && v > 900000000000) {
    const d = new Date(v);
    if (!isNaN(d.getTime())) {
      return d.toLocaleString();
    }
  }
  return String(v);
};

const SupersetEmbed = ({ embed }: { embed: any }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let cancelled = false;
    if (mountRef.current && embed?.source === "superset") {
      import("@superset-ui/embedded-sdk")
        .then(({ embedDashboard }) => {
          embedDashboard({
            id: embed.dashboardUuid,
            supersetDomain: embed.supersetDomain,
            mountPoint: mountRef.current as HTMLElement,
            fetchGuestToken: () => Promise.resolve(embed.guestToken),
            dashboardUiConfig: { hideTitle: true, hideChartControls: false },
          });
        })
        .catch(() => {
          if (!cancelled) toast.error("Failed to load dashboard preview");
        });
    }
    return () => {
      cancelled = true;
    };
  }, [embed]);
  return <div ref={mountRef} className="superset-embed-container" />;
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
      return { error: `Invalid format: "${trimmed}". Remove spaces and use commas to separate domains.` };
    }
    if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
      return { error: `Invalid domain: "${trimmed}". Must start with http:// or https://` };
    }
    if (trimmed.length > 255) {
      return { error: `Invalid domain: "${trimmed.substring(0, 30)}...". URL is too long.` };
    }
    try {
      new URL(trimmed);
    } catch (e) {
      return { error: `Invalid URL format: "${trimmed}".` };
    }
    domains.push(trimmed);
  }
  
  if (domains.length === 0) {
    return { error: "Please enter at least one valid domain." };
  }
  
  return { valid: true, domains };
};

const AssignDashboards = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [roleId, setRoleId] = useState<number | undefined>();
  const [selectedDashboardIds, setSelectedDashboardIds] = useState<string[]>(
    [],
  );
  const [assignedFolderIds, setAssignedFolderIds] = useState<number[]>([]);
  const [configurations, setConfigurations] = useState<AssignmentState>({});
  const [isFoldersSectionOpen, setIsFoldersSectionOpen] = useState(true);
  const [isIndividualSectionOpen, setIsIndividualSectionOpen] = useState(true);

  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [folderModalSource, setFolderModalSource] = useState<
    "header" | "general_assignments" | "folders_tab"
  >("header");
  const [editingFolder, setEditingFolder] = useState<any>(null);
  const [assigningFolder, setAssigningFolder] = useState<any>(null);
  const [isIndividualModalOpen, setIsIndividualModalOpen] = useState(false);
  const [folderSearchText, setFolderSearchText] = useState("");
  const [folderFilterType, setFolderFilterType] = useState("all");
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const activeMainTab = requestedTab && ["rls", "folders", "individual"].includes(requestedTab) ? requestedTab : "roles";
  const setActiveMainTab = (key: string) => {
    const newParams = new URLSearchParams(searchParams);
    newParams.set("tab", key);
    setSearchParams(newParams);
  };

  // Dashboard Filters tab: search text
  const [reportConfigSearch, setReportConfigSearch] = useState("");
  const [openFilterDashboards, setOpenFilterDashboards] = useState<string[]>([]);

  // Superset native filter columns cache: dashboardId -> { filters: [...] }
  const [supersetFilterCache, setSupersetFilterCache] = useState<Record<string, { name: string; column: string; values: string[] }[]>>({});
  const [loadingFiltersDashId, setLoadingFiltersDashId] = useState<string | null>(null);

  const client = useApolloClient();
  const [isAssignRolesModalOpen, setIsAssignRolesModalOpen] = useState(false);
  const [foldersToAssign, setFoldersToAssign] = useState<string[]>([]);
  const [selectedRoleIdsForAssignment, setSelectedRoleIdsForAssignment] =
    useState<number[]>([]);
  const [roleSearchText, setRoleSearchText] = useState("");
  const [resetFolderSelectionTrigger, setResetFolderSelectionTrigger] = useState(0);
  const [isAssigningRoles, setIsAssigningRoles] = useState(false);

  const [previewDashboard, setPreviewDashboard] = useState<any>(null);

  useEffect(() => {
    return () => {
      dispatch(setMiniSidebar(false));
    };
  }, [dispatch]);
  const [embedError, setEmbedError] = useState<string | null>(null);
  const [fetchEmbed, { data: embedData, loading: embedLoading }] = useLazyQuery(
    GET_DASHBOARD_EMBED,
    {
      fetchPolicy: "network-only",
      onError: (err) => {
        const msg = err?.message || "Failed to load this report";
        setEmbedError(msg);
        toast.error(msg);
      },
    },
  );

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

  const [setFolderDashboards] = useMutation(SET_FOLDER_DASHBOARDS, {
    onCompleted: (data) => {
      toast.success(
        data?.setFolderDashboards?.message || "Folder assignments saved successfully",
      );
      refetchFolders();
    },
    onError: (err: any) => toast.error(err?.message || "Failed to save folder assignments"),
  });

  const [isEmbeddedModalOpen, setIsEmbeddedModalOpen] = useState(false);
  const [embeddedDomains, setEmbeddedDomains] = useState<
    Record<string, string>
  >({});
  const [initialEmbeddedDomains, setInitialEmbeddedDomains] = useState<
    Record<string, string>
  >({});
  const [selectedEmbeddedDashboard, setSelectedEmbeddedDashboard] =
    useState<any>(null);

  // ── Bulk embedded config state ─────────────────────────────────────
  const [bulkSelectedSlugs, setBulkSelectedSlugs] = useState<string[]>([]);
  const [bulkDomains, setBulkDomains] = useState<string>("");
  const [bulkSearchText, setBulkSearchText] = useState<string>("");
  const [embedListSearch, setEmbedListSearch] = useState<string>("");
  const [activeEmbedTab, setActiveEmbedTab] = useState<string>("single");

  const [biSettings, setBiSettings] = useState({
    SUPERSET_URL: import.meta.env.VITE_SUPERSET_URL || "",
    GRAFANA_URL: import.meta.env.VITE_GRAFANA_URL || "",
    GRAFANA_USERNAME: import.meta.env.VITE_GRAFANA_USERNAME || "",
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

  const GRAFANA_URL = biSettings.GRAFANA_URL;
  const GRAFANA_USERNAME = biSettings.GRAFANA_USERNAME;

  const getEmbedKey = (d: any) =>
    d?.external_id || d?.slug || (d?.id ? String(d.id) : "");

  const embedDomainKeys = (d: any): string[] =>
    [d?.external_id, d?.slug, d?.id, d?.name]
      .filter((k) => k != null && String(k).trim() !== "")
      .map((k) => String(k));

  const embedDomainText = (d: any): string => {
    const raw = d?.allowed_domains;
    if (Array.isArray(raw)) {
      return raw.map((v) => String(v).trim()).filter(Boolean).join(", ");
    }
    if (typeof raw === "string" && raw.trim()) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.map((v) => String(v).trim()).filter(Boolean).join(", ");
        }
      } catch {
        return raw.trim();
      }
    }
    return "";
  };

  const applyCatalogDomains = (
    prev: Record<string, string>,
    rows: any[],
    onlyIds?: Set<string>,
  ) => {
    const next = { ...prev };
    rows.forEach((d) => {
      const keys = embedDomainKeys(d);
      if (onlyIds && onlyIds.size > 0 && !keys.some((k) => onlyIds.has(k))) return;
      const text = embedDomainText(d);
      keys.forEach((k) => {
        next[k] = text;
      });
    });
    return next;
  };

  const getEmbedDomainsForDashboard = (d: any) => {
    if (!d) return "";
    const keys = embedDomainKeys(d);
    const catalog = embedDomainText(d);
    for (const k of keys) {
      if (embeddedDomains[k] === undefined) continue;
      const current = embeddedDomains[k];
      const initial = initialEmbeddedDomains[k];
      // The box is filled once when the window opens. A bulk save updates the
      // catalog after that, so an untouched empty box must follow the catalog.
      if (!String(current || "").trim() && current === (initial ?? current) && catalog) {
        return catalog;
      }
      return current;
    }
    return catalog;
  };

  const setEmbedDomainsForDashboard = (d: any, value: string) => {
    if (!d) return;
    const keys = [
      d.external_id ? String(d.external_id) : null,
      d.slug ? String(d.slug) : null,
      d.id ? String(d.id) : null,
      d.name ? String(d.name) : null,
    ].filter((k): k is string => Boolean(k));

    setEmbeddedDomains((prev) => {
      const next = { ...prev };
      keys.forEach((k) => {
        next[k] = value;
      });
      return next;
    });
  };

  const openEmbeddedSettings = () => {
    const initialDomains: Record<string, string> = {};
    const historicalList = (
      dashboardsData?.dashboards?.dashboards || []
    ).filter(
      (d: any) =>
        d.source === "superset" ||
        (d.dashboard_type && d.dashboard_type.toLowerCase() === "historical"),
    );
    historicalList.forEach((d: any) => {
      const domains =
        d.allowed_domains && Array.isArray(d.allowed_domains)
          ? d.allowed_domains.join(", ")
          : "";

      const keys = [
        d.external_id ? String(d.external_id) : null,
        d.slug ? String(d.slug) : null,
        d.id ? String(d.id) : null,
        d.name ? String(d.name) : null,
      ].filter((k): k is string => Boolean(k));

      keys.forEach((k) => {
        initialDomains[k] = domains;
      });
    });
    setEmbeddedDomains(initialDomains);
    setInitialEmbeddedDomains(initialDomains);
    if (historicalList.length > 0) {
      setSelectedEmbeddedDashboard(historicalList[0]);
    }
    setIsEmbeddedModalOpen(true);
  };

  const { data: rolesData, loading: rolesLoading } = useQuery(GET_ROLES, {
    variables: { limit: 1000, orderBy: "name", orderDirection: "ASC" },
    fetchPolicy: "network-only",
  });

  // Catalog from the local DB, filtered server-side to dashboards that still
  // exist on Superset/Grafana (same as AgnoCon). Use "Sync Catalog" to pull
  // new / renamed dashboards from the BI tools.
  const {
    data: dashboardsData,
    loading: dashboardsLoading,
    refetch: refetchDashboards,
  } = useQuery(GET_ALL_DASHBOARDS, {
    variables: { limit: 1000, offset: 0, orderBy: "name", orderDirection: "ASC" },
    fetchPolicy: "network-only",
  });

  // Dedupe by catalog id only. The old name-based dedupe hid a second
  // dashboard with the same title, which then showed as "Missing / Deleted".
  const dashboards = useMemo(() => {
    const raw = dashboardsData?.dashboards?.dashboards || [];
    const seen = new Set<string>();
    return raw.filter((d: any) => {
      const key = String(d.id);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [dashboardsData]);

  // ── Sync Catalog + orphan review ──────────────────────────────────
  const [orphanReports, setOrphanReports] = useState<any[]>([]);
  const [selectedOrphanIds, setSelectedOrphanIds] = useState<number[]>([]);
  const [isOrphanModalOpen, setIsOrphanModalOpen] = useState(false);
  const autoSyncedRef = useRef(false);

  const [syncCatalog, { loading: syncing }] = useLazyQuery(
    SYNC_EXTERNAL_DASHBOARDS,
    {
      fetchPolicy: "network-only",
      onCompleted: async (data) => {
        const result = data?.syncExternalDashboards;
        const orphans = result?.orphans || [];
        if ((result?.syncedSources || []).length === 0) {
          toast.warning(result?.message || "No BI tool reachable. Check BI settings.");
        } else {
          toast.success(result?.message || "Catalog synced");
        }
        await Promise.all([refetchDashboards(), refetchFolders()]);
        setOrphanReports(orphans);
        setSelectedOrphanIds(
          orphans.map((d: any) => Number(d.id)).filter((id: number) => Number.isFinite(id)),
        );
        setIsOrphanModalOpen(orphans.length > 0);
      },
      onError: (e: any) =>
        toast.error(e?.message || "Failed to sync catalog. Check BI settings."),
    },
  );

  const [removeOrphanDashboards, { loading: removingOrphans }] = useMutation(
    REMOVE_ORPHAN_DASHBOARDS,
    {
      onCompleted: async (data) => {
        const result = data?.removeOrphanDashboards;
        if (result?.success) toast.success(result?.message || "Removed");
        else toast.warning(result?.message || "Some reports could not be removed");
        setIsOrphanModalOpen(false);
        setOrphanReports([]);
        setSelectedOrphanIds([]);
        await Promise.all([refetchDashboards(), refetchFolders()]);
      },
      onError: (e: any) => toast.error(e?.message || "Failed to remove reports"),
    },
  );

  // ── Reset Catalog (Superset / Grafana instance changed) ───────────
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState("");
  const [resetSource, setResetSource] = useState<"" | "superset" | "grafana">("");
  const [resyncAfterReset, setResyncAfterReset] = useState(true);

  const closeResetModal = () => {
    setIsResetModalOpen(false);
    setResetConfirmText("");
    setResetSource("");
    setResyncAfterReset(true);
  };

  const [resetDashboardCatalog, { loading: resetting }] = useMutation(
    RESET_DASHBOARD_CATALOG,
    {
      onCompleted: async (data) => {
        const result = data?.resetDashboardCatalog;
        toast.success(result?.message || "Catalog reset");
        closeResetModal();
        setOrphanReports([]);
        setSelectedOrphanIds([]);
        await Promise.all([
          refetchDashboards(),
          refetchFolders(),
          roleId ? fetchRoleDashboards({ variables: { roleId } }) : Promise.resolve(),
        ]);
      },
      onError: (e: any) => toast.error(e?.message || "Failed to reset the catalog"),
    },
  );

  // First visit with an empty catalog: sync once automatically.
  useEffect(() => {
    if (
      !autoSyncedRef.current &&
      !dashboardsLoading &&
      dashboardsData &&
      (dashboardsData?.dashboards?.totalCount ?? 0) === 0
    ) {
      autoSyncedRef.current = true;
      syncCatalog();
    }
  }, [dashboardsData, dashboardsLoading, syncCatalog]);

  const historicalDashboards = useMemo(
    () =>
      dashboards.filter(
        (d: any) =>
          d.source === "superset" ||
          (d.dashboard_type && d.dashboard_type.toLowerCase() === "historical"),
      ),
    [dashboards],
  );

  // Selected dashboard, refreshed from the latest catalog data so the embed
  // status updates right after Save / Sync (selection itself is a snapshot).
  const liveSelectedEmbedded = useMemo(() => {
    if (!selectedEmbeddedDashboard) return null;
    const key = getEmbedKey(selectedEmbeddedDashboard);
    return (
      historicalDashboards.find((d: any) => getEmbedKey(d) === key) ||
      selectedEmbeddedDashboard
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [historicalDashboards, selectedEmbeddedDashboard]);

  const liveDashboards = useMemo(
    () =>
      dashboards.filter(
        (d: any) =>
          d.source === "grafana" ||
          (d.dashboard_type && d.dashboard_type.toLowerCase() === "live"),
      ),
    [dashboards],
  );

  const [fetchRoleDashboards, { data: roleDashboardsData, loading: roleDashboardsLoading }] =
    useLazyQuery(GET_ROLE_DASHBOARDS, {
      fetchPolicy: "network-only",
    });

  const [fetchSupersetFilters] = useLazyQuery(GET_SUPERSET_DASHBOARD_FILTERS, {
    fetchPolicy: "network-only",
  });

  // Fetch Superset filter metadata for a dashboard (cached per dashboardId)
  const loadSupersetFilters = useCallback(async (dashboardId: string, slug?: string) => {
    const identifier = slug || dashboardId.replace(/^superset_/, "");
    if (supersetFilterCache[identifier] !== undefined) return;
    setLoadingFiltersDashId(identifier);
    try {
      const res = await fetchSupersetFilters({ variables: { dashboardId: identifier } });
      const filters = res?.data?.supersetDashboardFilters?.filters || [];
      setSupersetFilterCache(prev => ({ ...prev, [identifier]: filters }));
    } catch {
      setSupersetFilterCache(prev => ({ ...prev, [identifier]: [] }));
    } finally {
      setLoadingFiltersDashId(null);
    }
  }, [fetchSupersetFilters, supersetFilterCache]);

  useEffect(() => {
    if (!roleId || !roleDashboardsData) return;
    const roleDbs = roleDashboardsData.roleDashboards || [];
    const config: AssignmentState = {};
    const assignedDbIds = new Set<number>();
    const allRoleDbKeys: string[] = [];

    roleDbs.forEach((rd: any) => {
      if (!rd?.dashboard) return;
      const fullDb =
        dashboards.find(
          (d: any) => Number(d.id) === Number(rd.dashboard.id),
        ) || rd.dashboard;
      if (fullDb?.id) assignedDbIds.add(Number(fullDb.id));

      const dId = getDashboardKey(fullDb);
      if (!dId) return;
      allRoleDbKeys.push(dId);

      const filters = rd?.filters || [];
      config[dId] = filters.map((f: any) => ({
        filter_by: f.filter_by || "",
        values: Array.isArray(f.values) ? f.values : [],
      }));
    });

    // Use explicit folder assignments from the backend
    const matchedFolderIds: number[] = roleDashboardsData.roleFolders || [];
    setAssignedFolderIds(matchedFolderIds);

    const folderDashboardKeys = new Set<string>();
    (reportFoldersData?.reportFolders || []).forEach((folder: any) => {
      if (!matchedFolderIds.includes(Number(folder.id))) return;
      (folder.dashboards || []).forEach((d: any) => {
        const key = getDashboardKey(d);
        if (key) folderDashboardKeys.add(key);
      });
    });

    // Folder reports stay on the folder assignment. Only dashboards chosen
    // on their own are shown as individual dashboards.
    const individualSelectIds = roleDbs
      .map((rd: any) => {
        const fullDb = dashboards.find((d: any) => Number(d.id) === Number(rd.dashboard?.id || rd.id)) || rd.dashboard || rd;
        return getDashboardKey(fullDb);
      })
      .filter((key): key is string => !!key && !folderDashboardKeys.has(key));
    
    setSelectedDashboardIds(individualSelectIds);
    setConfigurations(config);
  }, [roleDashboardsData, dashboards, reportFoldersData, roleId]);

  const [assignDashboards, { loading: saving }] = useMutation(
    ASSIGN_DASHBOARDS_TO_ROLE,
    {
      onError: (error: any) => toast.error(error?.message),
    },
  );

  const [updateEmbeddedConfig, { loading: updatingEmbedded }] = useMutation(
    UPDATE_DASHBOARD_EMBEDDED_CONFIG,
    {
      onCompleted: (data) => {
        toast.success(
          data?.updateDashboardEmbeddedConfig?.message ||
            "Updated successfully",
        );
        refetchDashboards();
      },
      onError: (error: any) => toast.error(error?.message),
    },
  );

  const [bulkUpdateEmbeddedConfig, { loading: bulkUpdating }] = useMutation(
    BULK_UPDATE_DASHBOARD_EMBEDDED_CONFIG,
    {
      onCompleted: async (data, options) => {
        const result = data?.bulkUpdateDashboardEmbeddedConfig;
        if (result?.success) {
          toast.success(
            result.message || `Updated ${result.updatedCount} dashboard(s) successfully`,
          );
        } else {
          toast.warning(
            result?.message || "Some dashboards could not be updated",
          );
        }
        const savedIds = new Set<string>(
          (((options?.variables as any)?.dashboardIds as any[]) || []).map((id) =>
            String(id),
          ),
        );
        setBulkSelectedSlugs([]);
        setBulkDomains("");
        const refetched = await refetchDashboards();
        const rows = refetched?.data?.dashboards?.dashboards || [];
        setEmbeddedDomains((prev) => applyCatalogDomains(prev, rows, savedIds));
        setInitialEmbeddedDomains((prev) => applyCatalogDomains(prev, rows, savedIds));
      },
      onError: (error: any) => toast.error(error?.message),
    },
  );

  const roleOptions = useMemo(
    () =>
      (rolesData?.roles?.roles || []).map((r: any) => ({
        label: r.name,
        value: Number(r.id),
      })),
    [rolesData],
  );

  const filteredRoleOptions = useMemo(() => {
    const list = rolesData?.roles?.roles || [];
    if (!roleSearchText.trim()) {
      return list.map((r: any) => ({ label: r.name, value: Number(r.id) }));
    }
    const query = roleSearchText.toLowerCase().trim();
    return list
      .filter((r: any) => (r.name || "").toLowerCase().includes(query))
      .map((r: any) => ({ label: r.name, value: Number(r.id) }));
  }, [rolesData, roleSearchText]);

  const allFilteredRoleIds = useMemo(
    () => filteredRoleOptions.map((r) => r.value),
    [filteredRoleOptions],
  );
  const isAllFilteredSelected =
    allFilteredRoleIds.length > 0 &&
    allFilteredRoleIds.every((id) => selectedRoleIdsForAssignment.includes(id));

  useEffect(() => {
    if (roleId) {
      setSelectedDashboardIds([]);
      setAssignedFolderIds([]);
      setConfigurations({});
      fetchRoleDashboards({ variables: { roleId } });
    }
  }, [roleId, fetchRoleDashboards]);

  useEffect(() => {
    const timer = setTimeout(() => disableLoader(0), 100);
    return () => clearTimeout(timer);
  }, []);

  const handleDashboardChange = (values: string[]) => {
    setSelectedDashboardIds(values);

    setConfigurations((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((key) => {
        if (!values.includes(key)) {
          delete next[key];
        }
      });
      return next;
    });
  };

  const addFilterRow = (dashboardId: string) => {
    setConfigurations((prev) => {
      const current = prev[dashboardId] || [];
      return {
        ...prev,
        [dashboardId]: [...current, { filter_by: "", values: [] }],
      };
    });
  };

  const removeFilterRow = (dashboardId: string, index: number) => {
    setConfigurations((prev) => {
      const current = prev[dashboardId] || [];
      return {
        ...prev,
        [dashboardId]: current.filter((_, i) => i !== index),
      };
    });
  };

  const updateFilter = (
    dashboardId: string,
    index: number,
    field: "filter_by" | "values",
    value: string | string[],
  ) => {
    setConfigurations((prev) => {
      const current = [...(prev[dashboardId] || [])];
      if (current[index]) {
        current[index] = { ...current[index], [field]: value };
      }
      return { ...prev, [dashboardId]: current };
    });
  };

  const handleSave = async () => {
    if (!roleId) {
      toast.error("Select a role first");
      return;
    }

    const payloadMap = new Map<string, any>();
    let hasEmptyFilterError = false;
    selectedDashboardIds.forEach((dId) => {
      const configFilters = configurations[dId] || [];
      if (configFilters.some((c: any) => !c.filter_by?.trim() || !c.values?.length || c.values.some((v: string) => !v.trim()))) {
        hasEmptyFilterError = true;
      }
    });
    if (hasEmptyFilterError) {
      toast.error('Please fill out both Column and Values for all filter rows, or remove empty rows.');
      return;
    }

    // Individual dashboards only. Folder access is saved through assignedFolders.
    selectedDashboardIds.forEach((dId) => {
      const dashboardDetails = dashboards.find(
        (d: any) => getDashboardKey(d) === dId,
      );
      if (dashboardDetails) {
        if (!payloadMap.has(dId)) {
          const configFilters = configurations[dId] || [];
          const validFilters = configFilters
            .filter((c) => c.filter_by.trim() && c.values.length)
            .map((c) => ({
              filter_by: c.filter_by.trim(),
              values: c.values,
            }));

          payloadMap.set(dId, {
            dashboard_id: Number(dashboardDetails.id),
            filters: validFilters,
          });
        }
      }
    });

    const payload = Array.from(payloadMap.values());
    const res = await assignDashboards({
      variables: { roleId, dashboards: payload, assignedFolders: assignedFolderIds },
    });
    if (res?.data?.assignDashboardsToRole?.success) {
      toast.success(
        res?.data?.assignDashboardsToRole?.message ||
          "Assignments saved successfully",
      );
      fetchRoleDashboards({ variables: { roleId }, fetchPolicy: "network-only" });
    }
  };

  const selectedHistorical = historicalDashboards.filter((d: any) => {
    const key = getDashboardKey(d);
    return key && selectedDashboardIds.includes(key);
  });

  // Removed dynamicFolderDashboardKeys and standaloneDashboards as we now use strict separation via is_individual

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
        window.open(GRAFANA_URL || "https://yourdomain.com", "_blank"),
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
      onClick: openEmbeddedSettings,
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
                <div className="d-flex my-xl-auto right-content align-items-center flex-wrap gap-2">
                  <Button
                    type="default"
                    className="d-flex align-items-center gap-2 shadow-sm rounded-3 me-1"
                    onClick={() => {
                      setFolderModalSource("header");
                      setEditingFolder(null);
                      setIsFolderModalOpen(true);
                    }}
                  >
                    <FolderAddOutlined className="text-primary" />
                    <span>Create Folder</span>
                  </Button>
                  <Tooltip title="Pull all dashboards from Superset / Grafana and find reports that were deleted there">
                    <Button
                      type="default"
                      className="d-flex align-items-center gap-2 shadow-sm rounded-3 me-1"
                      loading={syncing}
                      icon={!syncing ? <SyncOutlined className="text-primary" /> : undefined}
                      onClick={() => syncCatalog()}
                    >
                      <span>Sync Catalog</span>
                    </Button>
                  </Tooltip>
                  <Tooltip title="Superset / Grafana changed? Remove every report from the catalog, folders and roles (folder names are kept)">
                    <Button
                      danger
                      className="d-flex align-items-center gap-2 shadow-sm rounded-3 me-1"
                      icon={<DeleteOutlined />}
                      onClick={() => setIsResetModalOpen(true)}
                    >
                      <span>Reset Catalog</span>
                    </Button>
                  </Tooltip>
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
                </div>
              }
            />

            <Tabs
              activeKey={activeMainTab}
              onChange={(key) => setActiveMainTab(key)}
              size="large"
              className="reports-main-tabs"
              tabBarStyle={{ marginBottom: 0, paddingLeft: "4px" }}
            >
              {/* ══════════════ TAB 1: ROLES & DASHBOARDS ══════════════ */}
              <Tabs.TabPane
                tab={
                  <span style={{ fontWeight: 600 }}>
                    Roles &amp; Dashboards
                  </span>
                }
                key="roles"
              >
                <div className="card">
                  <div className="card-body">
                    {/* Distinct Select Role Header Bar */}
                    <div className="settings-role-picker-bar">
                      <div className="d-flex align-items-center justify-content-between flex-wrap gap-3">
                        <div className="d-flex align-items-center gap-3">
                          <div
                            className="d-flex align-items-center justify-content-center rounded-3 settings-role-picker-icon-box border shadow-2xs text-theme-primary fs-20"
                            style={{ width: "42px", height: "42px" }}
                          >
                            <SettingOutlined />
                          </div>
                          <div>
                            <label className="form-label fw-bold fs-14 mb-0">
                              Target Role
                            </label>
                            <p className="text-muted fs-12 mb-0">
                              Choose which user role to configure report
                              permissions for
                            </p>
                          </div>
                        </div>
                        <div style={{ minWidth: "280px", flex: "0 1 360px" }}>
                          <Select
                            placeholder="Select a role to manage access"
                            size="large"
                            style={{ width: "100%" }}
                            options={roleOptions}
                            value={roleId}
                            onChange={(value: number) => setRoleId(value)}
                            showSearch
                            optionFilterProp="label"
                            className="rounded-3 shadow-2xs"
                          />
                        </div>
                      </div>
                    </div>

                    {roleDashboardsLoading ? (
                      <div className="text-center py-5">
                        <Spin size="large" />
                      </div>
                    ) : !roleId ? (
                      <div className="text-center py-5 text-muted">
                        <Empty description="Select a role above to manage its dashboard assignments" />
                      </div>
                    ) : (
                      <>
                        <Tabs
                          defaultActiveKey="1"
                          type="card"
                          className="settings-subtabs"
                        >
                          <Tabs.TabPane
                            tab={<span><AppstoreOutlined className="me-1" />General Assignments</span>}
                            key="1"
                          >
                            <div className="mt-2 d-flex flex-column gap-3">
                              {/* ── SECTION 1: FOLDER ASSIGNMENT ── */}
                              <div className="settings-section-card">
                                {/* Distinct Green-Tinted Header - Compact with Collapse Button */}
                                <div
                                  className="settings-section-header-folders"
                                  style={{ cursor: "pointer" }}
                                  onClick={() =>
                                    setIsFoldersSectionOpen((prev) => !prev)
                                  }
                                >
                                  <div className="d-flex align-items-center gap-2.5">
                                    <div
                                      className="d-flex align-items-center justify-content-center rounded-3 shadow-2xs flex-shrink-0"
                                      style={{
                                        width: "32px",
                                        height: "32px",
                                        background: "#dcfce7",
                                        color: "#16a34a",
                                        fontSize: "16px",
                                      }}
                                    >
                                      <FolderOutlined />
                                    </div>
                                    <div>
                                      <div className="d-flex align-items-center gap-2">
                                        <span
                                          className="badge rounded-pill px-2 py-0.5 fs-10 fw-bold"
                                          style={{
                                            background: "#dcfce7",
                                            color: "#15803d",
                                            border: "1px solid #bbf7d0",
                                          }}
                                        >
                                          FOLDERS
                                        </span>
                                        <h5 className="fw-bolder mb-0 fs-14">
                                          Assign by Report Folders
                                        </h5>
                                      </div>
                                      <p className="text-muted fs-11 mb-0">
                                        Assign entire folders to automatically
                                        grant access to every dashboard grouped
                                        inside.
                                      </p>
                                    </div>
                                  </div>

                                  <div className="d-flex align-items-center gap-2">
                                    <span className="badge settings-header-badge border rounded-pill px-2.5 py-1 fs-11 shadow-2xs text-dark">
                                      {assignedFolderIds.length} of{" "}
                                      {reportFoldersData?.reportFolders
                                        ?.length || 0}{" "}
                                      Folders Assigned
                                    </span>
                                    <Button
                                      type="text"
                                      size="small"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setIsFoldersSectionOpen(
                                          (prev) => !prev,
                                        );
                                      }}
                                      className="d-flex align-items-center justify-content-center p-0 rounded-circle text-muted settings-collapse-btn"
                                      style={{
                                        width: "28px",
                                        height: "28px",
                                      }}
                                      title={
                                        isFoldersSectionOpen
                                          ? "Collapse section"
                                          : "Expand section"
                                      }
                                    >
                                      {isFoldersSectionOpen ? (
                                        <UpOutlined
                                          style={{ fontSize: "11px" }}
                                        />
                                      ) : (
                                        <DownOutlined
                                          style={{ fontSize: "11px" }}
                                        />
                                      )}
                                    </Button>
                                  </div>
                                </div>

                                {isFoldersSectionOpen && (
                                  <>
                                    {/* Search bar & Filter - Compact */}
                                    {(reportFoldersData?.reportFolders
                                      ?.length ?? 0) > 0 && (
                                      <div className="px-3 pt-2.5 pb-2 settings-section-body-bg">
                                        <div className="d-flex align-items-center gap-2 p-2 rounded-2 settings-search-bar-box">
                                          <div
                                            style={{
                                              flex: 1,
                                              maxWidth: "300px",
                                            }}
                                          >
                                            <Input
                                              prefix={
                                                <SearchOutlined
                                                  style={{ color: "#94a3b8" }}
                                                />
                                              }
                                              placeholder="Search folders by name…"
                                              value={folderSearchText}
                                              onChange={(e) =>
                                                setFolderSearchText(
                                                  e.target.value,
                                                )
                                              }
                                              allowClear
                                              size="small"
                                              style={{
                                                borderRadius: "6px",
                                              }}
                                            />
                                          </div>
                                          <div>
                                            <Select
                                              value={folderFilterType}
                                              onChange={setFolderFilterType}
                                              size="small"
                                              style={{ width: 125 }}
                                              options={[
                                                {
                                                  value: "all",
                                                  label: "All Folders",
                                                },
                                                {
                                                  value: "live",
                                                  label: "Live",
                                                },
                                                {
                                                  value: "historical",
                                                  label: "Historical",
                                                },
                                              ]}
                                            />
                                          </div>
                                        </div>
                                      </div>
                                    )}

                                    {/* Scrollable folder list */}
                                    <div
                                      className="px-3 pb-2 settings-section-body-bg"
                                      style={{
                                        maxHeight: "340px",
                                        overflowY: "auto",
                                      }}
                                    >
                                      <div className="row g-3">
                                        {(() => {
                                          const allFolders: any[] =
                                            reportFoldersData?.reportFolders ||
                                            [];
                                          const query = folderSearchText
                                            .trim()
                                            .toLowerCase();
                                          const filtered = allFolders.filter(
                                            (f) => {
                                              const matchesSearch = query
                                                ? (f.name || "")
                                                    .toLowerCase()
                                                    .includes(query)
                                                : true;
                                              let matchesType = true;
                                              if (folderFilterType === "live")
                                                matchesType =
                                                  f.folder_type === "live";
                                              if (
                                                folderFilterType ===
                                                "historical"
                                              )
                                                matchesType =
                                                  f.folder_type !== "live";
                                              return (
                                                matchesSearch && matchesType
                                              );
                                            },
                                          );

                                          if (allFolders.length === 0) {
                                            return (
                                              <div
                                                className="text-center py-3 rounded-3 mb-1 settings-empty-placeholder"
                                                style={{
                                                  width: "100%",
                                                }}
                                              >
                                                No report folders created yet.
                                              </div>
                                            );
                                          }

                                          if (filtered.length === 0) {
                                            return (
                                              <div
                                                className="text-center py-3 rounded-3 mb-1 settings-empty-placeholder"
                                                style={{
                                                  width: "100%",
                                                }}
                                              >
                                                No folders match your search.
                                              </div>
                                            );
                                          }

                                          return filtered.map((folder: any) => {
                                            const isAssigned =
                                              assignedFolderIds.includes(
                                                Number(folder.id),
                                              );
                                            const isLive =
                                              folder.folder_type === "live";
                                            const reports = folder.dashboards || [];
                                            const folderColor =
                                              getFolderColorHex(folder.color);

                                            return (
                                              <div
                                                className="col-12 col-md-6 col-lg-4"
                                                key={folder.id}
                                              >
                                                <div
                                                  className={`rounded-3 d-flex flex-column transition-all settings-folder-card ${
                                                    isAssigned ? "assigned" : ""
                                                  }`}
                                                  style={{
                                                    padding: "10px 14px",
                                                    cursor: "pointer",
                                                    backgroundColor: isAssigned ? "#dcfce7" : "#ffffff",
                                                    border: `1px solid ${isAssigned ? "#bbf7d0" : "#e2e8f0"}`,
                                                    height: "max-content",
                                                  }}
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    if (reports.length === 0) {
                                                      toast.info(
                                                        `Folder '${folder.name}' has no reports assigned to it yet.`,
                                                      );
                                                      return;
                                                    }
                                                    const folderReportKeys = reports
                                                      .map((d: any) => getDashboardKey(d))
                                                      .filter(Boolean) as string[];
                                                    if (isAssigned) {
                                                      setAssignedFolderIds(
                                                        (prev) =>
                                                          prev.filter(
                                                            (id) =>
                                                              id !==
                                                              Number(folder.id),
                                                          ),
                                                      );
                                                    } else {
                                                      setAssignedFolderIds(
                                                        (prev) => [
                                                          ...prev,
                                                          Number(folder.id),
                                                        ],
                                                      );
                                                      setSelectedDashboardIds((prev) =>
                                                        prev.filter(
                                                          (id) =>
                                                            !folderReportKeys.includes(id),
                                                        ),
                                                      );
                                                      setConfigurations((prev) => {
                                                        const next = { ...prev };
                                                        folderReportKeys.forEach((key) => {
                                                          delete next[key];
                                                        });
                                                        return next;
                                                      });
                                                    }
                                                  }}
                                                >
                                                  {/* Top: icon + name + count */}
                                                  <div className="d-flex align-items-center gap-2.5 mb-2">
                                                    <div
                                                      className="d-flex align-items-center justify-content-center flex-shrink-0 rounded-3"
                                                      style={{
                                                        width: 32,
                                                        height: 32,
                                                        background: isAssigned
                                                          ? `${folderColor}30`
                                                          : `${folderColor}1a`,
                                                      }}
                                                    >
                                                      <FolderOutlined
                                                        style={{
                                                          fontSize: "16px",
                                                          color: folderColor,
                                                        }}
                                                      />
                                                    </div>
                                                    <div className="text-truncate">
                                                      <span
                                                        className="fw-bold d-block text-truncate settings-folder-card-name"
                                                        style={{
                                                          fontSize: "13.5px",
                                                          lineHeight: 1.2,
                                                        }}
                                                      >
                                                        {folder.name}
                                                      </span>
                                                      <span
                                                        className="text-muted d-block fw-medium"
                                                        style={{
                                                          fontSize: "11px",
                                                        }}
                                                      >
                                                        {reports.length} Reports
                                                      </span>
                                                    </div>
                                                  </div>

                                                  {/* Bottom: type badge and assign button */}
                                                  <div className="d-flex align-items-center justify-content-between mt-auto pt-1.5 border-top settings-folder-card-footer">
                                                    <span
                                                      className="fw-bold text-uppercase"
                                                      style={{
                                                        fontSize: "9.5px",
                                                        letterSpacing: "0.4px",
                                                        padding: "2px 8px",
                                                        borderRadius: "12px",
                                                        background: isLive
                                                          ? "#dcfce7"
                                                          : "#fef9ec",
                                                        color: isLive
                                                          ? "#16a34a"
                                                          : "#92400e",
                                                        border: isLive
                                                          ? "1px solid #bbf7d0"
                                                          : "1px solid #fde68a",
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: "4px",
                                                      }}
                                                    >
                                                      {isLive && (
                                                        <span
                                                          style={{
                                                            width: 5,
                                                            height: 5,
                                                            borderRadius: "50%",
                                                            background:
                                                              "#16a34a",
                                                            display:
                                                              "inline-block",
                                                          }}
                                                        />
                                                      )}
                                                      {isLive
                                                        ? "Live"
                                                        : "Historical"}
                                                    </span>

                                                    <Button
                                                      type="text"
                                                      size="small"
                                                      className="settings-folder-manage-btn hover-primary p-0"
                                                      style={{
                                                        fontSize: "11.5px",
                                                        height: "22px",
                                                      }}
                                                      icon={
                                                        <SettingOutlined
                                                          style={{
                                                            fontSize: "11px",
                                                          }}
                                                        />
                                                      }
                                                      onClick={(e) => {
                                                        e.stopPropagation();
                                                        setAssigningFolder(
                                                          folder,
                                                        );
                                                      }}
                                                    >
                                                      Manage
                                                    </Button>
                                                  </div>
                                                </div>
                                              </div>
                                            );
                                          });
                                        })()}
                                      </div>
                                    </div>

                                    {/* Footer: Create Folder button */}
                                    <div className="px-3 py-2 settings-section-body-bg border-top">
                                      <Button
                                        type="default"
                                        size="small"
                                        icon={<PlusOutlined />}
                                        onClick={() => {
                                          setFolderModalSource(
                                            "general_assignments",
                                          );
                                          setEditingFolder(null);
                                          setIsFolderModalOpen(true);
                                        }}
                                        className="settings-btn-create-folder"
                                        style={{
                                          borderRadius: "6px",
                                          fontWeight: 600,
                                          fontSize: "12px",
                                          height: "28px",
                                        }}
                                      >
                                        Create Folder
                                      </Button>
                                    </div>
                                  </>
                                )}
                              </div>

                              {/* ── SECTION 2: INDIVIDUAL DASHBOARD SELECTION ── */}
                              <div className="settings-section-card">
                                {/* Distinct Blue-Tinted Header - Compact with Collapse Button */}
                                <div
                                  className="settings-section-header-individual"
                                  style={{ cursor: "pointer" }}
                                  onClick={() =>
                                    setIsIndividualSectionOpen((prev) => !prev)
                                  }
                                >
                                  <div className="d-flex align-items-center gap-2.5">
                                    <div
                                      className="d-flex align-items-center justify-content-center rounded-3 shadow-2xs flex-shrink-0"
                                      style={{
                                        width: "32px",
                                        height: "32px",
                                        background: "#dbeafe",
                                        color: "#2563eb",
                                        fontSize: "16px",
                                      }}
                                    >
                                      <DashboardOutlined />
                                    </div>
                                    <div>
                                      <div className="d-flex align-items-center gap-2">
                                        <span
                                          className="badge rounded-pill px-2 py-0.5 fs-10 fw-bold"
                                          style={{
                                            background: "#dbeafe",
                                            color: "#1d4ed8",
                                            border: "1px solid #bfdbfe",
                                          }}
                                        >
                                          STANDALONE
                                        </span>
                                        <h5 className="fw-bolder mb-0 fs-14">
                                          Select Individual Dashboards
                                        </h5>
                                      </div>
                                      <p className="text-muted fs-11 mb-0">
                                        Grant access to individual standalone
                                        reports outside of assigned folders.
                                      </p>
                                    </div>
                                  </div>

                                  <div className="d-flex align-items-center gap-2">
                                    <Button
                                      type="primary"
                                      size="small"
                                      icon={<PlusOutlined />}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setIsIndividualModalOpen(true);
                                      }}
                                      className="fw-semibold btn-theme-primary shadow-2xs d-flex align-items-center gap-1"
                                      style={{
                                        borderRadius: "6px",
                                        height: "30px",
                                        paddingInline: "12px",
                                        fontSize: "12px",
                                      }}
                                    >
                                      <span>Select Individual Dashboards</span>
                                      <span className="badge settings-header-badge rounded-pill px-1.5 py-0.5 fs-10 ms-1">
                                        {selectedDashboardIds.length}
                                      </span>
                                    </Button>
                                    <Button
                                      type="text"
                                      size="small"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setIsIndividualSectionOpen(
                                          (prev) => !prev,
                                        );
                                      }}
                                      className="d-flex align-items-center justify-content-center p-0 rounded-circle text-muted settings-collapse-btn"
                                      style={{
                                        width: "28px",
                                        height: "28px",
                                      }}
                                      title={
                                        isIndividualSectionOpen
                                          ? "Collapse section"
                                          : "Expand section"
                                      }
                                    >
                                      {isIndividualSectionOpen ? (
                                        <UpOutlined
                                          style={{ fontSize: "11px" }}
                                        />
                                      ) : (
                                        <DownOutlined
                                          style={{ fontSize: "11px" }}
                                        />
                                      )}
                                    </Button>
                                  </div>
                                </div>

                                {/* Body: Tags & Next Step Alert - Compact */}
                                {isIndividualSectionOpen && (
                                  <div className="p-3 settings-section-body-bg">
                                    {selectedDashboardIds.length === 0 ? (
                                      <div className="text-center py-3 rounded-2 settings-empty-placeholder">
                                        No individual dashboards selected. Click{" "}
                                        <strong>
                                          + Select Individual Dashboards
                                        </strong>{" "}
                                        above to add standalone reports.
                                      </div>
                                    ) : (
                                      <div className="d-flex flex-wrap gap-1.5 p-2 rounded-2 settings-selected-tags-box">
                                        {selectedDashboardIds.map((dId) => {
                                          const dashboardDetails =
                                            dashboards.find(
                                              (d: any) =>
                                                getDashboardKey(d) === dId,
                                            );
                                          if (!dashboardDetails) return null;
                                          const isLive =
                                            dashboardDetails.source ===
                                              "grafana" ||
                                            dashboardDetails.dashboard_type ===
                                              "live";
                                          return (
                                            <Tag
                                              key={dId}
                                              color={isLive ? "green" : "blue"}
                                              closable
                                              onClose={() =>
                                                handleDashboardChange(
                                                  selectedDashboardIds.filter(
                                                    (id) => id !== dId,
                                                  ),
                                                )
                                              }
                                              className="py-0.5 px-2 d-flex align-items-center gap-1 m-0 shadow-2xs"
                                              style={{
                                                borderRadius: "16px",
                                                fontSize: "11.5px",
                                              }}
                                            >
                                              {isLive ? (
                                                <DashboardOutlined />
                                              ) : (
                                                <FileTextOutlined />
                                              )}
                                              <span className="fw-semibold">
                                                {dashboardDetails.name}
                                              </span>
                                            </Tag>
                                          );
                                        })}
                                      </div>
                                    )}

                                    <div className="d-flex align-items-start gap-1.5 mt-2 p-2 rounded-2 settings-info-alert">
                                      <InfoCircleOutlined
                                        style={{
                                          fontSize: "13px",
                                          flexShrink: 0,
                                          marginTop: "2px",
                                          color: "#0ea5e9",
                                        }}
                                      />
                                      <span
                                        style={{
                                          fontSize: "11.5px",
                                        }}
                                      >
                                        <strong>Next Step:</strong> If you
                                        selected any Historical Reports, go to
                                        the{" "}
                                        <strong>Dashboard Filters</strong>{" "}
                                        tab to set up custom data filters. Live
                                        Reports do not require filter
                                        configuration.
                                      </span>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </Tabs.TabPane>

                          <Tabs.TabPane
                            tab={
                              <span>
                                <ToolOutlined className="me-1" />Dashboard Filters
                                {selectedHistorical.length > 0 && (
                                  <Tag
                                    color="blue"
                                    className="ms-1.5 rounded-pill border-0 px-2 py-0 fs-11"
                                  >
                                    {selectedHistorical.length}
                                  </Tag>
                                )}
                              </span>
                            }
                            key="2"
                          >
                            <div className="mt-3">
                              {selectedHistorical.length === 0 ? (
                                <Empty
                                  description={
                                    <div>
                                      <p className="fw-bold mb-1 fs-16">
                                        No Historical Reports Selected
                                      </p>
                                      <span className="text-muted fs-14">
                                        Please select at least one Historical
                                        Report in the General tab.
                                      </span>
                                    </div>
                                  }
                                  className="py-5 settings-empty-placeholder rounded border border-dashed"
                                />
                              ) : (
                                <div className="d-flex flex-column gap-4">
                                  <div className="alert alert-info mb-0">Viewers must match every filter and one listed value per filter. Use Row-level security for dataset rules by role or user, including folder access.</div>
                                  <div className="d-flex align-items-center gap-2">
                                    <Input
                                      prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
                                      placeholder="Search reports by name..."
                                      value={reportConfigSearch}
                                      onChange={(e) => setReportConfigSearch(e.target.value)}
                                      allowClear
                                      style={{ maxWidth: 320 }}
                                      className="rounded-3 shadow-2xs"
                                    />
                                    {reportConfigSearch && (
                                      <span className="text-muted fs-12">
                                        {selectedHistorical.filter((d: any) =>
                                          (d.name || "").toLowerCase().includes(reportConfigSearch.toLowerCase())
                                        ).length} of {selectedHistorical.length} shown
                                      </span>
                                    )}
                                  </div>
                                  {selectedHistorical
                                    .filter((d: any) =>
                                      !reportConfigSearch.trim() ||
                                      (d.name || "").toLowerCase().includes(reportConfigSearch.trim().toLowerCase())
                                    )
                                    .map((d: any) => {
                                      const dId = getDashboardKey(d)!;
                                      const configs = configurations[dId] || [];

                                      return (
                                        <div
                                          key={dId}
                                          className="border rounded shadow-sm bg-white"
                                        >
                                          <div 
                                            className="settings-config-header p-3 border-bottom d-flex justify-content-between align-items-center rounded-top"
                                            style={{ cursor: "pointer" }}
                                            onClick={(e) => {
                                              // Don't toggle if they clicked the Add Rule button
                                              if ((e.target as HTMLElement).closest('.add-filter-btn')) return;
                                              setOpenFilterDashboards(prev => {
                                                if (prev.includes(dId)) {
                                                  return prev.filter(id => id !== dId);
                                                } else {
                                                  // Pre-load filters for this dashboard when opening the panel
                                                  const dbRecord = dashboards.find((db: any) => getDashboardKey(db) === dId);
if (dbRecord) loadSupersetFilters(dId, dbRecord.slug || dbRecord.external_id);
                                                  return [...prev, dId];
                                                }
                                              });
                                            }}
                                          >
                                            <div>
                                              <h5 className="mb-0 fw-bold d-flex align-items-center gap-2" style={{ transition: "all 0.3s" }}>
                                                {openFilterDashboards.includes(dId) 
                                                  ? <DownOutlined className="fs-14 text-muted" /> 
                                                  : <RightOutlined className="fs-14 text-muted" />
                                                }
                                                <BarChartOutlined style={{ color: "#2563eb" }} /> {d.name}
                                              </h5>
                                              <small className="text-muted ms-4 ps-2">
                                                {configs.length} rule(s)
                                              </small>
                                            </div>
                                            <div>
                                              <Button
                                                type="primary"
                                                ghost
                                                className="add-filter-btn"
                                                icon={<PlusOutlined />}
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  addFilterRow(dId);
                                                  if (!openFilterDashboards.includes(dId)) {
                                                    setOpenFilterDashboards(prev => [...prev, dId]);
                                                  }
                                                  // Also pre-load Superset filters for this dashboard
                                                  const dbRecord = dashboards.find((db: any) => getDashboardKey(db) === dId);
                                                  if (dbRecord) loadSupersetFilters(dId, dbRecord.slug || dbRecord.external_id);
                                                }}
                                              >
                                                Add Rule
                                              </Button>
                                            </div>
                                          </div>

                                          {openFilterDashboards.includes(dId) && (
                                            <div className="p-3">
                                              {configs.length === 0 ? (
                                                <div className="text-center text-muted py-4 border rounded border-dashed settings-config-header">
                                                  <FilterOutlined className="fs-3 mb-2 text-secondary" />
                                                  <p className="mb-0">
                                                    No filters configured for this
                                                    dashboard.
                                                  </p>
                                                </div>
                                              ) : (
                                                <div className="d-flex flex-column gap-3">
                                                  {configs.map((config, index) => {
                                                    // Resolve Superset filter column options for this dashboard
                                                    const dbRecord = dashboards.find((db: any) => getDashboardKey(db) === dId);
                                                    const cacheKey = dbRecord?.slug || dbRecord?.external_id || dId.replace(/^superset_/, "");
                                                    const filterOptions = supersetFilterCache[cacheKey] || [];
                                                    const isLoadingFilters = loadingFiltersDashId === cacheKey;

                                                    // Get available values for the currently selected column
                                                    const selectedCol = config.filter_by;
                                                    const matchedFilter = filterOptions.find(f => f.column === selectedCol || f.name === selectedCol);
                                                    const availableValues = matchedFilter?.values || [];

                                                    // Current values as array for Select
                                                    const currentValuesArr = config.values;

                                                    return (
                                                    <div
                                                      key={index}
                                                      className="d-flex gap-3 align-items-start settings-config-row p-3 rounded border"
                                                    >
                                                      <div
                                                        style={{
                                                          flex: "0 0 250px",
                                                        }}
                                                      >
                                                        <label className="form-label fs-12 fw-bold text-uppercase text-muted mb-2">
                                                          <FilterOutlined className="me-1" />{" "}
                                                          Filter By
                                                        </label>
                                                        <Select
                                                          showSearch
                                                          allowClear
                                                          style={{ width: "100%" }}
                                                          mode="tags" maxCount={1} placeholder="Select or type a column"
                                                          value={config.filter_by ? [config.filter_by] : []}
                                                          onChange={(val) =>
                                                            updateFilter(dId, index, "filter_by", val?.[0] || "")
                                                          }
                                                          onDropdownVisibleChange={(open) => {
                                                            if (open && dbRecord) {
                                                              loadSupersetFilters(dId, dbRecord.slug || dbRecord.external_id);
                                                            }
                                                          }}
                                                          onFocus={() => {
                                                            if (dbRecord && supersetFilterCache[cacheKey] === undefined) {
                                                              loadSupersetFilters(dId, dbRecord.slug || dbRecord.external_id);
                                                            }
                                                          }}
                                                          options={
                                                            filterOptions.length > 0
                                                              ? filterOptions.map((f: any) => ({
                                                                  label: (
                                                                    <span>
                                                                      <FilterOutlined className="me-1 text-primary" />
                                                                      <strong>{f.name}</strong>
                                                                      <span className="text-muted ms-1 fs-12">({f.column})</span>
                                                                    </span>
                                                                  ),
                                                                  value: f.column,
                                                                  disabled: configs.some(c => c.filter_by === f.column && c.filter_by !== config.filter_by)
                                                                }))
                                                              : []
                                                          }
                                                          filterOption={(input, option) =>
                                                            String(option?.value || "").toLowerCase().includes(input.toLowerCase())
                                                          }
                                                        />
                                                      </div>
                                                      <div style={{ flex: "1" }}>
                                                        <label className="form-label fs-12 fw-bold text-uppercase text-muted mb-2">
                                                          Values
                                                        </label>
                                                        <Select
                                                          mode="tags"
                                                          style={{ width: "100%" }}
                                                          placeholder="Select or type values (Enter to add)"
                                                          value={currentValuesArr}
                                                          onChange={(vals: string[]) =>
                                                            updateFilter(dId, index, "values", vals)
                                                          }
                                                          onFocus={() => {
                                                            if (dbRecord && supersetFilterCache[cacheKey] === undefined) {
                                                              loadSupersetFilters(dId, dbRecord.slug || dbRecord.external_id);
                                                            }
                                                          }}
                                                          options={availableValues.map((v: any) => ({ label: formatTimestamp(v), value: String(v) }))}
                                                          notFoundContent={
                                                            availableValues.length === 0 ? (
                                                              <div className="text-center py-2 text-muted fs-12">
                                                                <BulbOutlined className="me-1" />
                                                                Type a value and press Enter to add it
                                                              </div>
                                                            ) : null
                                                          }
                                                          allowClear
                                                        />
                                                        <div className="fs-12 text-muted mt-1 d-flex align-items-center gap-1">
                                                          <BulbOutlined style={{ color: "#f59e0b", fontSize: "12px" }} />
                                                          {availableValues.length > 0
                                                            ? `${availableValues.length} values available — select or type custom values`
                                                            : "Type values and press Enter to add multiple"}
                                                        </div>
                                                      </div>
                                                      <div className="pt-4 d-flex flex-column gap-1">
                                                        <Tooltip title="Remove filter">
                                                          <Button
                                                            danger
                                                            type="default"
                                                            className="hover-bg-danger-light"
                                                            icon={
                                                              <DeleteOutlined style={{ fontSize: "16px" }} />
                                                            }
                                                            onClick={() =>
                                                              removeFilterRow(
                                                                dId,
                                                                index,
                                                              )
                                                            }
                                                          />
                                                        </Tooltip>
                                                      </div>
                                                    </div>
                                                  );
                                                  })}
                                                </div>
                                              )}

                                              {/* Dashboard-level save button for filters */}
                                              {configs.length > 0 && (
                                                <div className="d-flex justify-content-end mt-4 pt-3 border-top">
                                                  <Button
                                                    type="primary"
                                                    icon={<SaveOutlined />}
                                                    onClick={handleSave}
                                                    loading={saving}
                                                    className="px-4"
                                                    style={{ borderRadius: "6px" }}
                                                  >
                                                    Save Dashboard Filters
                                                  </Button>
                                                </div>
                                              )}
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}
                                </div>
                              )}
                            </div>
                          </Tabs.TabPane>
                        </Tabs>

                        <div className="mt-3 pt-2.5 border-top">
                          <Button
                            type="primary"
                            size="middle"
                            loading={saving}
                            onClick={handleSave}
                            className="btn-theme-primary px-4 fw-semibold"
                            style={{ height: "36px", borderRadius: "6px" }}
                          >
                            Save Role Assignments
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </Tabs.TabPane>

              {/* ══════════════ TAB 2: REPORT FOLDERS ══════════════ */}
              <Tabs.TabPane
                tab={
                  <span style={{ fontWeight: 600 }}>
                    <FolderOutlined className="me-1" />Report Folders{" "}
                    {reportFoldersData?.reportFolders?.length > 0 && (
                      <Tag color="blue" className="ms-1 rounded-pill border-0">
                        {reportFoldersData.reportFolders.length}
                      </Tag>
                    )}
                  </span>
                }
                key="folders"
              >
                {/* ── FOLDER MANAGEMENT ── */}

                <FolderTreeTable
                  folders={reportFoldersData?.reportFolders || []}
                  allDashboards={dashboards.map((d: any) => ({
                    id: d.id || d.slug,
                    name: d.name,
                    description: d.description,
                    source: d.source,
                    dashboard_type: d.dashboard_type,
                    // Needed so folder saves store the canonical external_id
                    external_id: d.external_id,
                    slug: d.slug,
                  }))}
                  onCreateFolder={() => {
                    setFolderModalSource("folders_tab");
                    setEditingFolder(null);
                    setIsFolderModalOpen(true);
                  }}
                  onEditFolder={(folder) => {
                    setFolderModalSource("folders_tab");
                    setEditingFolder(folder);
                    setIsFolderModalOpen(true);
                  }}
                  onSaveFolderAssignments={async (data) => {
                    const res = await setFolderDashboards({
                      variables: data,
                    });
                    return !!res?.data?.setFolderDashboards?.success;
                  }}
                  onDeleteFolder={(folderId) => {
                    deleteReportFolder({
                      variables: { id: Number(folderId) },
                    });
                  }}
                  onAssignToRole={(folderIds) => {
                    setFoldersToAssign(folderIds);
                    setSelectedRoleIdsForAssignment([]);
                    setIsAssignRolesModalOpen(true);
                  }}
                  onViewDashboard={(dash) => {
                    setPreviewDashboard(dash);
                    setEmbedError(null);
                    dispatch(setMiniSidebar(true));
                    fetchEmbed({
                      variables: { dashboardId: Number(dash.id) },
                    });
                  }}
                  onRemoveReport={async (folderId, reportId) => {
                    const folder = reportFoldersData?.reportFolders?.find(
                      (f: any) => String(f.id) === String(folderId),
                    );
                    if (folder) {
                      const updatedDashboards = (folder.dashboards || [])
                        .filter((d: any) => String(d.id) !== String(reportId))
                        .map((d: any) => ({
                          external_id: d.external_id || String(d.id),
                          source: d.source || "dashboard",
                        }));
                      const data = {
                        folder_id: Number(folder.id),
                        dashboards: updatedDashboards,
                      };
                      await setFolderDashboards({ variables: data });
                    }
                  }}
                  canManage={true}
                  resetSelectionTrigger={resetFolderSelectionTrigger}
                />
              </Tabs.TabPane>
              <Tabs.TabPane tab="User assignments" key="individual"><UserReports /></Tabs.TabPane>
              <Tabs.TabPane tab="Row-level security" key="rls"><RowSecurity embedded /></Tabs.TabPane>
            </Tabs>

            <Modal
              open={isEmbeddedModalOpen}
              onCancel={() => {
                setIsEmbeddedModalOpen(false);
                setBulkSelectedSlugs([]);
                setBulkDomains("");
                setBulkSearchText("");
                setEmbedListSearch("");
                setActiveEmbedTab("single");
              }}
              title={
                <div className="d-flex align-items-center gap-2">
                  <SettingOutlined className="text-info" />
                  <span>Embedded Configurations</span>
                </div>
              }
              footer={null}
              width={980}
              centered
              destroyOnClose
            >
              <div className="alert alert-info mb-3 flex-shrink-0" style={{ fontSize: 13 }}>
                <i className="feather-info me-2"></i>
                Configure the allowed domains for embedding Superset dashboards.
                Multiple domains should be separated by commas (e.g.{" "}
                <code>http://192.168.1.100, https://yourdomain.com</code>).
              </div>

              <Tabs
                activeKey={activeEmbedTab}
                onChange={setActiveEmbedTab}
                type="card"
                size="small"
                className="embed-config-tabs"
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
                      <div
                        className="d-flex overflow-hidden border rounded"
                        style={{ height: 420 }}
                      >
                        {/* Left: dashboard list, same width as the tabs above it */}
                        <div
                          className="p-0 border-end d-flex flex-column flex-shrink-0"
                          style={{ background: "#f8f9fa", height: "100%", width: 280 }}
                        >
                          <div className="p-3 border-bottom bg-white fw-bold shadow-sm z-1 flex-shrink-0">
                            Dashboards List
                          </div>
                          <div className="px-2 py-2 border-bottom bg-white flex-shrink-0">
                            <Input
                              prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
                              placeholder="Search dashboards..."
                              value={embedListSearch}
                              onChange={(e) => setEmbedListSearch(e.target.value)}
                              allowClear
                              size="small"
                            />
                          </div>
                          <div
                            className="overflow-auto flex-grow-1"
                            style={{ minHeight: 0 }}
                          >
                            {historicalDashboards.length === 0 ? (
                              <Empty
                                className="mt-5"
                                description="No historical dashboards available"
                              />
                            ) : (
                              (() => {
                                const query = embedListSearch.trim().toLowerCase();
                                const filtered = historicalDashboards.filter((d: any) =>
                                  (d.name || "").toLowerCase().includes(query),
                                );
                                if (filtered.length === 0) {
                                  return (
                                    <Empty
                                      className="mt-4"
                                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                                      description={`No dashboards match "${embedListSearch.trim()}"`}
                                    />
                                  );
                                }
                                return (
                                  <div className="list-group list-group-flush rounded-0">
                                    {filtered.map((d: any) => {
                                      const key = getEmbedKey(d);
                                      const isSelected =
                                        getEmbedKey(selectedEmbeddedDashboard) === key;
                                      return (
                                        <button
                                          key={key || d.name}
                                          type="button"
                                          className={`list-group-item list-group-item-action py-3 px-3 border-bottom-0 border-top ${
                                            isSelected ? "active fw-bold" : ""
                                          }`}
                                          onClick={() => setSelectedEmbeddedDashboard(d)}
                                          style={{ cursor: "pointer" }}
                                        >
                                          <div className="d-flex align-items-center justify-content-between gap-2">
                                            <span className="text-truncate" title={d.name}>
                                              {d.name}
                                            </span>
                                            <EmbedStatusTag dashboard={d} compact />
                                          </div>
                                        </button>
                                      );
                                    })}
                                  </div>
                                );
                              })()
                            )}
                          </div>
                        </div>

                        {/* Right: domain config */}
                        <div
                          className="p-0 d-flex flex-column bg-white flex-grow-1"
                          style={{ height: "100%", minWidth: 0 }}
                        >
                          {selectedEmbeddedDashboard ? (
                            <div
                              className="p-3 h-100 d-flex flex-column"
                              style={{ height: "100%" }}
                            >
                              <div className="mb-2 pb-2 border-bottom d-flex align-items-center justify-content-between gap-2 flex-shrink-0">
                                <h5
                                  className="mb-0 text-primary text-truncate"
                                  title={selectedEmbeddedDashboard.name}
                                >
                                  {selectedEmbeddedDashboard.name}
                                </h5>
                                <EmbedStatusTag dashboard={liveSelectedEmbedded} />
                              </div>
                              {liveSelectedEmbedded?.source === "superset" &&
                                !liveSelectedEmbedded?.embedding_ready && (
                                  <Alert
                                    type="warning"
                                    showIcon
                                    className="mb-2 py-1 flex-shrink-0"
                                    style={{ fontSize: 12 }}
                                    message={
                                      liveSelectedEmbedded?.embedding_enabled
                                        ? "Embedding is on but has no allowed domains. Add this application's domain below and Save."
                                        : "Embedding is not active in Superset. Add a domain below and Save to activate it."
                                    }
                                  />
                                )}

                              <div className="mb-4 overflow-auto flex-grow-1 pe-2">
                                <label className="form-label fw-bold text-muted small text-uppercase">
                                  Allowed Domains
                                </label>
                                <Input.TextArea
                                  placeholder="e.g. enter IP or domain"
                                  value={getEmbedDomainsForDashboard(
                                    liveSelectedEmbedded,
                                  )}
                                  onChange={(e) =>
                                    setEmbedDomainsForDashboard(
                                      liveSelectedEmbedded,
                                      e.target.value,
                                    )
                                  }
                                  autoSize={{ minRows: 4, maxRows: 6 }}
                                  size="large"
                                  className="font-monospace"
                                />
                                <div className="d-flex align-items-center gap-2 mt-2 flex-wrap">
                                  <small className="text-muted fw-bold me-1">
                                    Quick Add URLs:
                                  </small>
                                  <Button
                                    size="small"
                                    type="dashed"
                                    onClick={() => {
                                      const current = getEmbedDomainsForDashboard(
                                        liveSelectedEmbedded,
                                      );
                                      const domains = current
                                        ? current.split(",").map((s) => s.trim())
                                        : [];
                                      if (!domains.includes("https://yourdomain.com")) {
                                        domains.push("https://yourdomain.com");
                                      }
                                      setEmbedDomainsForDashboard(
                                        liveSelectedEmbedded,
                                        domains.join(", "),
                                      );
                                    }}
                                  >
                                    + Frontend (https://yourdomain.com)
                                  </Button>
                                  <Button
                                    size="small"
                                    type="dashed"
                                    onClick={() => {
                                      const current = getEmbedDomainsForDashboard(
                                        liveSelectedEmbedded,
                                      );
                                      const domains = current
                                        ? current.split(",").map((s) => s.trim())
                                        : [];
                                      if (!domains.includes("https://yourdomain.com")) {
                                        domains.push("https://yourdomain.com");
                                      }
                                      setEmbedDomainsForDashboard(
                                        liveSelectedEmbedded,
                                        domains.join(", "),
                                      );
                                    }}
                                  >
                                    + Backend (https://yourdomain.com)
                                  </Button>
                                </div>
                                <div className="form-text mt-2 text-muted">
                                  List domains where this dashboard is allowed to be
                                  embedded (e.g. Frontend &amp; Backend API URLs).
                                </div>
                              </div>

                              <div className="mt-auto flex-shrink-0 d-flex justify-content-end border-top pt-3 bg-white">
                                <Button
                                  type="primary"
                                  size="large"
                                  loading={updatingEmbedded}
                                  onClick={async () => {
                                    const k = getEmbedKey(liveSelectedEmbedded);
                                    const currentVal = getEmbedDomainsForDashboard(
                                      liveSelectedEmbedded,
                                    );
                                    const validationResult = validateDomains(currentVal || "");
                                    if (validationResult.error) {
                                      toast.warning(validationResult.error);
                                      return;
                                    }

                                    try {
                                      await updateEmbeddedConfig({
                                        variables: {
                                          dashboardId: k,
                                          allowedDomains: validationResult.domains,
                                        },
                                      });
                                      setEmbedDomainsForDashboard(
                                        selectedEmbeddedDashboard,
                                        currentVal,
                                      );
                                    } catch (e) {}
                                  }}
                                  style={{ minWidth: "150px" }}
                                >
                                  {liveSelectedEmbedded?.source === "superset" &&
                                  !liveSelectedEmbedded?.embedding_enabled
                                    ? "Activate embedding & Save"
                                    : "Save"}
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <div className="d-flex align-items-center justify-content-center h-100 text-muted">
                              <Empty description="Select a dashboard from the left to configure" />
                            </div>
                          )}
                        </div>
                      </div>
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
                      const allSlugs = historicalDashboards
                        .map((d: any) => d.slug || getEmbedKey(d))
                        .filter(Boolean) as string[];

                      const handleBulkSubmit = () => {
                        if (bulkSelectedSlugs.length === 0) {
                          toast.warning("Please select at least one dashboard.");
                          return;
                        }
                        const validationResult = validateDomains(bulkDomains);
                        if (validationResult.error) {
                          toast.warning(validationResult.error);
                          return;
                        }
                        bulkUpdateEmbeddedConfig({
                          variables: {
                            dashboardIds: bulkSelectedSlugs,
                            allowedDomains: validationResult.domains,
                          },
                        });
                      };

                      return (
                        <div>

                          {/* Dashboard multi-select */}
                          <div className="mb-3">
                            {/* Header row: label + Select All / Clear */}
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

                            {/* Search box */}
                            <Input
                              prefix={<SearchOutlined style={{ color: "#aaa" }} />}
                              placeholder="Search dashboards..."
                              value={bulkSearchText}
                              onChange={(e) => setBulkSearchText(e.target.value)}
                              allowClear
                              className="mb-2"
                              style={{ borderRadius: 6 }}
                            />

                            {/* Checkbox list — full width, single column */}
                            <div
                              className="border rounded"
                              style={{
                                maxHeight: 200,
                                overflowY: "auto",
                                overflowX: "hidden",
                                background: "#fff",
                              }}
                            >
                              {(() => {
                                const filtered = historicalDashboards.filter((d: any) =>
                                  (d.name || "").toLowerCase().includes(bulkSearchText.toLowerCase()),
                                );
                                if (filtered.length === 0) {
                                  return (
                                    <Empty
                                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                                      description={
                                        bulkSearchText
                                          ? `No dashboards match "${bulkSearchText}"`
                                          : "No historical dashboards found"
                                      }
                                      style={{ padding: "24px 0" }}
                                    />
                                  );
                                }
                                return (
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
                                        padding: "16px",
                                      }}
                                    >
                                      {filtered.map((d: any) => {
                                        const slug = d.slug || getEmbedKey(d);
                                        return (
                                          <Checkbox
                                            key={slug}
                                            value={slug}
                                            style={{ marginInlineStart: 0, alignItems: "flex-start" }}
                                          >
                                            <span
                                              style={{
                                                fontSize: 15,
                                                fontWeight: 600,
                                                color: "#1a1a2e",
                                                display: "inline-block",
                                                lineHeight: 1.3,
                                                marginTop: 2,
                                              }}
                                            >
                                              {d.name}
                                            </span>
                                          </Checkbox>
                                        );
                                      })}
                                    </div>
                                  </Checkbox.Group>
                                );
                              })()}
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
                            <div className="mt-2 d-flex gap-2 flex-wrap">
                              <small className="text-muted fw-bold me-1">
                                Quick Add URLs:
                              </small>
                              {["https://yourdomain.com", "https://yourdomain.com"].map(
                                (url) => (
                                  <Button
                                    key={url}
                                    size="small"
                                    type="dashed"
                                    onClick={() => {
                                      setBulkDomains((prev) => {
                                        const existing = prev
                                          .split(",")
                                          .map((v) => v.trim())
                                          .filter(Boolean);
                                        if (!existing.includes(url)) {
                                          return [...existing, url].join(", ");
                                        }
                                        return prev;
                                      });
                                    }}
                                  >
                                    + {url}
                                  </Button>
                                ),
                              )}
                            </div>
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

            {/* Folder Create/Edit Modal */}
            <Modal
              open={isFolderModalOpen}
              onCancel={() => {
                setIsFolderModalOpen(false);
                setEditingFolder(null);
              }}
              title={
                editingFolder ? "Edit Report Folder" : "Create Report Folder"
              }
              footer={null}
              width={700}
              destroyOnClose
            >
              <FolderForm
                initialData={editingFolder || {}}
                availableDashboards={dashboards.map((d: any) => ({
                  id: d.id || d.slug,
                  name: d.name,
                  description: d.description,
                  source: d.source,
                  dashboard_type: d.dashboard_type,
                }))}
                canEdit={true}
                onClose={() => {
                  setIsFolderModalOpen(false);
                  setEditingFolder(null);
                }}
                onSave={async (data) => {
                  const res = await upsertReportFolder({ variables: data });
                  if (res?.data?.upsertReportFolder?.success) {
                    setIsFolderModalOpen(false);
                    setEditingFolder(null);
                    if (folderModalSource !== "general_assignments") {
                      setActiveMainTab("folders"); // Direct to Report Folders tab only when triggered from header or folders tab
                    }
                    await refetchFolders();
                    const savedFolder = res?.data?.upsertReportFolder?.folder;
                    // If this is a newly created folder, automatically open the Choose Dashboards modal
                    if (!data.id && savedFolder) {
                      setAssigningFolder(savedFolder);
                    }
                    return true;
                  }
                  return false;
                }}
              />
            </Modal>

            {/* Assign Reports Modal */}
            {assigningFolder && (
              <AssignReportsModal
                open={!!assigningFolder}
                folder={assigningFolder}
                availableDashboards={dashboards.map((d: any) => ({
                  id: d.id,
                  name: d.name,
                  description: d.description,
                  source: d.source,
                  dashboard_type: d.dashboard_type,
                  external_id: d.external_id,
                  slug: d.slug,
                }))}
                onClose={() => setAssigningFolder(null)}
                onSave={async (data) => {
                  const res = await setFolderDashboards({ variables: data });
                  if (res?.data?.setFolderDashboards?.success) {
                    refetchFolders();
                    return true;
                  }
                  return false;
                }}
              />
            )}

            {/* Reset Catalog — Superset/Grafana instance changed */}
            <Modal
              open={isResetModalOpen}
              centered
              title={<span className="fw-bold text-danger">Reset Report Catalog</span>}
              onCancel={() => !resetting && closeResetModal()}
              okText="Reset Catalog"
              okButtonProps={{
                danger: true,
                loading: resetting,
                disabled: resetConfirmText.trim() !== "RESET",
              }}
              cancelButtonProps={{ disabled: resetting }}
              onOk={() =>
                resetDashboardCatalog({
                  variables: {
                    confirmText: resetConfirmText.trim(),
                    source: resetSource || null,
                    resyncAfterReset,
                  },
                })
              }
              destroyOnClose
            >
              <Alert
                type="error"
                showIcon
                icon={<ExclamationCircleOutlined />}
                className="mb-3 reset-catalog-alert"
                message={
                  <>
                    This cannot be undone. Reports are cleared from the catalog, folders, and roles.
                    <br />
                    Folders stay. Superset and Grafana are not changed.
                  </>
                }
              />
              <div className="mb-3">
                <label className="form-label fw-semibold fs-13">Which reports</label>
                <Select
                  className="w-100"
                  value={resetSource}
                  onChange={(v) => setResetSource(v)}
                  options={[
                    { value: "", label: "All sources (Superset + Grafana)" },
                    { value: "superset", label: "Superset reports only" },
                    { value: "grafana", label: "Grafana reports only" },
                  ]}
                />
              </div>
              <Checkbox
                className="mb-3 reset-catalog-check"
                checked={resyncAfterReset}
                onChange={(e) => setResyncAfterReset(e.target.checked)}
              >
                Import reports from the current BI settings right after the reset
              </Checkbox>
              <div>
                <label className="form-label fw-semibold fs-13">
                  Type <code>RESET</code> to confirm
                </label>
                <Input
                  value={resetConfirmText}
                  onChange={(e) => setResetConfirmText(e.target.value)}
                  placeholder="RESET"
                  autoComplete="off"
                />
              </div>
            </Modal>

            {/* Orphan reports found by Sync Catalog (deleted in Superset/Grafana) */}
            <Modal
              open={isOrphanModalOpen}
              onCancel={() => {
                if (removingOrphans) return;
                setIsOrphanModalOpen(false);
              }}
              title="Reports no longer found in Superset / Grafana"
              width={760}
              destroyOnClose
              footer={[
                <Button
                  key="keep"
                  size="large"
                  disabled={removingOrphans}
                  onClick={() => {
                    setIsOrphanModalOpen(false);
                    toast.info("Kept these reports in the catalog");
                  }}
                >
                  Keep All
                </Button>,
                <Button
                  key="remove"
                  type="primary"
                  danger
                  size="large"
                  loading={removingOrphans}
                  disabled={selectedOrphanIds.length === 0}
                  onClick={() =>
                    removeOrphanDashboards({ variables: { ids: selectedOrphanIds } })
                  }
                >
                  Remove Selected ({selectedOrphanIds.length})
                </Button>,
              ]}
            >
              <Alert
                type="warning"
                showIcon
                className="mb-3"
                message="These reports exist in this app's catalog but were not returned by Superset / Grafana during sync — they were deleted or moved there."
                description="Remove deletes them from this app only (role access + folder entries), never from Superset / Grafana. They are already hidden from folders and pickers."
              />
              <Table
                size="middle"
                pagination={false}
                rowKey={(r: any) => String(r.id)}
                rowSelection={{
                  selectedRowKeys: selectedOrphanIds.map(String),
                  onChange: (keys) =>
                    setSelectedOrphanIds(
                      keys.map((k) => Number(k)).filter((n) => Number.isFinite(n)),
                    ),
                }}
                dataSource={orphanReports}
                columns={[
                  {
                    title: "Report",
                    dataIndex: "name",
                    key: "name",
                    ellipsis: true,
                    render: (name: string, row: any) => (
                      <div style={{ minWidth: 0 }}>
                        <div className="fw-semibold text-truncate" title={name}>
                          {name}
                        </div>
                        <div className="text-muted fs-12 text-truncate">
                          {row.source}
                          {row.slug ? ` · id ${row.slug}` : ""}
                          {row.external_id ? ` · ${row.external_id}` : ""}
                        </div>
                      </div>
                    ),
                  },
                  {
                    title: "Type",
                    dataIndex: "dashboard_type",
                    key: "dashboard_type",
                    width: 120,
                    render: (t: string) => <Tag>{t || "—"}</Tag>,
                  },
                ]}
              />
            </Modal>

            {/* Assign Individual Dashboards Modal */}
            <AssignIndividualDashboardsModal
              open={isIndividualModalOpen}
              onClose={() => setIsIndividualModalOpen(false)}
              dashboards={dashboards}
              selectedKeys={selectedDashboardIds}
              onSave={(keys) => handleDashboardChange(keys)}
              getDashboardKey={getDashboardKey}
            />

            {/* Assign Folders To Multiple Roles Modal */}
            <Modal
              open={isAssignRolesModalOpen}
              onCancel={() => {
                setIsAssignRolesModalOpen(false);
                setSelectedRoleIdsForAssignment([]);
                setFoldersToAssign([]);
                setRoleSearchText("");
              }}
              title="Assign Folders to Roles"
              width={520}
              onOk={async () => {
                if (selectedRoleIdsForAssignment.length === 0) {
                  toast.error("Please select at least one role");
                  return;
                }
                setIsAssigningRoles(true);
                try {
                  let newlyAssignedCount = 0;
                  let alreadyAssignedRolesCount = 0;

                  for (const rId of selectedRoleIdsForAssignment) {
                    // 1. Fetch current assignments for this role
                    const res = await client.query({
                      query: GET_ROLE_DASHBOARDS,
                      variables: { roleId: rId },
                      fetchPolicy: "network-only",
                    });

                    const existingDashboards = (
                      res.data?.roleDashboards || []
                    ).map((rd: any) => ({
                      dashboard_id: Number(rd.dashboard.id),
                      filters: rd.filters || [],
                    }));

                    const existingFolders = res.data?.roleFolders || [];
                    
                    // 2. Add the new folders
                    // CRITICAL: We MUST map foldersToAssign to Number. GraphQL expects [Int], but the UI stores them as strings!
                    const newFoldersSet = new Set([
                      ...existingFolders.map(Number),
                      ...foldersToAssign.map(Number)
                    ]);
                    
                    if (newFoldersSet.size === existingFolders.length) {
                      alreadyAssignedRolesCount++;
                      continue;
                    }

                    // 3. Save
                    await assignDashboards({
                      variables: {
                        roleId: rId,
                        dashboards: existingDashboards,
                        assignedFolders: Array.from(newFoldersSet),
                      },
                    });
                    newlyAssignedCount++;
                  }

                  if (newlyAssignedCount > 0) {
                    toast.success(
                      "Folders successfully assigned to selected roles",
                    );
                  } else if (alreadyAssignedRolesCount > 0) {
                    toast.info(
                      "The selected folders are already assigned to the chosen role(s).",
                    );
                  }

                  setIsAssignRolesModalOpen(false);
                  setResetFolderSelectionTrigger((prev) => prev + 1);
                  setFoldersToAssign([]);
                  setSelectedRoleIdsForAssignment([]);
                  setRoleSearchText("");
                } catch (err: any) {
                  toast.error(
                    err?.message || "Failed to assign folders to roles",
                  );
                } finally {
                  setIsAssigningRoles(false);
                }
              }}
              confirmLoading={isAssigningRoles}
            >
              <div className="py-2">
                <div className="d-flex align-items-center justify-content-between mb-2">
                  <label className="form-label fw-bold mb-0">
                    Select Roles
                  </label>
                  <span className="text-muted fs-12">
                    {selectedRoleIdsForAssignment.length} of{" "}
                    {roleOptions.length} roles selected
                  </span>
                </div>

                {/* Search Input for Roles */}
                <div className="mb-3">
                  <Input
                    placeholder="Search roles..."
                    prefix={<SearchOutlined className="text-muted" />}
                    value={roleSearchText}
                    onChange={(e) => setRoleSearchText(e.target.value)}
                    allowClear
                    size="middle"
                    className="rounded-3"
                  />
                </div>

                {/* Quick Select All / Deselect All Toolbar */}
                <div className="d-flex align-items-center justify-content-between mb-2 px-1">
                  <Checkbox
                    indeterminate={
                      selectedRoleIdsForAssignment.length > 0 &&
                      !isAllFilteredSelected
                    }
                    checked={isAllFilteredSelected}
                    onChange={(e) => {
                      if (e.target.checked) {
                        const newSet = new Set([
                          ...selectedRoleIdsForAssignment,
                          ...allFilteredRoleIds,
                        ]);
                        setSelectedRoleIdsForAssignment(Array.from(newSet));
                      } else {
                        const filteredSet = new Set(allFilteredRoleIds);
                        setSelectedRoleIdsForAssignment(
                          selectedRoleIdsForAssignment.filter(
                            (id) => !filteredSet.has(id),
                          ),
                        );
                      }
                    }}
                  >
                    <span className="fs-13 fw-semibold">
                      {isAllFilteredSelected ? "Deselect All" : "Select All"}
                    </span>
                  </Checkbox>
                  {selectedRoleIdsForAssignment.length > 0 && (
                    <Button
                      type="link"
                      size="small"
                      className="p-0 text-danger fs-12"
                      onClick={() => setSelectedRoleIdsForAssignment([])}
                    >
                      Clear Selection
                    </Button>
                  )}
                </div>

                {/* Scrolling Roles List */}
                <div
                  className="border rounded-3 p-2 settings-roles-modal-list"
                  style={{
                    maxHeight: "260px",
                    overflowY: "auto",
                    scrollbarWidth: "thin",
                  }}
                >
                  {filteredRoleOptions.length === 0 ? (
                    <div className="text-center py-4 text-muted fs-13">
                      No roles found matching "{roleSearchText}"
                    </div>
                  ) : (
                    <div className="d-flex flex-column gap-1">
                      {filteredRoleOptions.map((role: any) => {
                        const isChecked = selectedRoleIdsForAssignment.includes(
                          role.value,
                        );
                        return (
                          <div
                            key={`role_assign_${role.value}`}
                            className={`d-flex align-items-center justify-content-between p-2 rounded-2 transition-all settings-role-item ${
                              isChecked
                                ? "checked shadow-2xs border"
                                : "bg-transparent"
                            }`}
                            style={{ cursor: "pointer" }}
                            onClick={() => {
                              if (isChecked) {
                                setSelectedRoleIdsForAssignment(
                                  selectedRoleIdsForAssignment.filter(
                                    (id) => id !== role.value,
                                  ),
                                );
                              } else {
                                setSelectedRoleIdsForAssignment([
                                  ...selectedRoleIdsForAssignment,
                                  role.value,
                                ]);
                              }
                            }}
                          >
                            <div className="d-flex align-items-center gap-2">
                              <Checkbox
                                checked={isChecked}
                                onChange={(e) => {
                                  e.stopPropagation();
                                  if (e.target.checked) {
                                    setSelectedRoleIdsForAssignment([
                                      ...selectedRoleIdsForAssignment,
                                      role.value,
                                    ]);
                                  } else {
                                    setSelectedRoleIdsForAssignment(
                                      selectedRoleIdsForAssignment.filter(
                                        (id) => id !== role.value,
                                      ),
                                    );
                                  }
                                }}
                              />
                              <span className="fw-medium fs-14">
                                {role.label}
                              </span>
                            </div>
                            {isChecked && (
                              <Tag
                                color="blue"
                                className="rounded-pill px-2 py-0 fs-11 m-0"
                              >
                                Selected
                              </Tag>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </Modal>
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
                    title="preview"
                    src={embedData.dashboardEmbed.embedUrl}
                    style={{
                      width: "100%",
                      height: "100%",
                      border: 0,
                      display: "block",
                    }}
                  />
                ) : (
                  <SupersetEmbed embed={embedData.dashboardEmbed} />
                )
              ) : (
                <div className="d-flex flex-column justify-content-center align-items-center h-100 py-5 gap-3">
                  <Empty
                    description={
                      <span className="text-muted">No preview available</span>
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
    </div>
  );
};

export default AssignDashboards;
