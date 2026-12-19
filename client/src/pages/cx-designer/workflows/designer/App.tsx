import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useSelector } from "react-redux";
import {
  useQuery,
  useMutation,
  gql,
  useLazyQuery,
  useApolloClient,
} from "@apollo/client";
import { debounce } from "lodash";
import type { RootState } from "../../../../core/data/redux/store";
import {
  COPY_WORKFLOW,
  CREATE_DRAFT_PAGE,
  DELETE_DRAFT_PAGE,
  DELETE_EDGE_DRAFT,
  DELETE_NODE_DRAFT,
  DUPLICATE_WORKFLOW,
  GET_WORKFLOW_PAGE,
  GET_FULL_WORKFLOW,
  IMPORT_WORKFLOW_DRAFT,
  SAVE_EDGE_DRAFTED,
  SAVE_NODE_DRAFT,
  SAVE_GLOBALS_DRAFT,
  SAVE_PAGE_DRAFT,
  SAVE_VERSION_META_DRAFT,
  SAVE_WORKFLOW,
  SYNC_WORKFLOW_DRAFT,
} from "../../../../core/data/queries/cx-designer/workflows";
import { GET_ALL_AUDIO_FILES } from "../../../../core/data/queries/uploads";
import { GET_NODE_PROPERTIES } from "../../../../core/data/queries/workflow-module";
import { getExportJsonV2 } from "./top-tool-bar/export-json";
import { useWorkflowExecution } from "./hooks/workflow-execution";
import { copyChatUrlToClipboard } from "./top-tool-bar/copy-utils";
import { useImportJson } from "./top-tool-bar/import-json";
import { useNodeValidation } from "../../Utils/name-validation";
import JSZip from "jszip";
import * as dagre from "dagre";
import TabSection from "./tab-section";
import {
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";

import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  addEdge,
  type Connection,
  type Edge,
  ReactFlowProvider,
  Panel,
  MarkerType,
  applyNodeChanges,
  applyEdgeChanges,
  type EdgeChange,
  type EdgeRemoveChange,
  type NodeRemoveChange,
  SelectionMode,
  useOnSelectionChange,
  useUpdateNodeInternals,
} from "reactflow";
import "reactflow/dist/style.css";
import "./designer-theme.scss";
import Sidebar from "./node-sidebar";
import RightSidebar from "./right-sidebar";
import { nodeTypes } from "./node-types";
import { CustomEdge } from "./node-helper";
import { GroupStateRehydrationManager } from "./group-rehydration";
import "react-toastify/dist/ReactToastify.css";

import ConditionConfig from "./nodes/condition-config";
import { colorSchemes } from "../../../../theme/color-schemes";
import { lightTheme } from "./theme-config";
import { Dropdown, Button, Input, AutoComplete, Tooltip, Splitter } from "antd";
import type { MenuProps } from "antd";
import {
  FiSettings,
  FiGrid,
  FiFolder,
  FiFileText,
  FiCopy,
  FiGitBranch,
  FiChevronRight,
  FiLink,
  FiUpload,
  FiSearch,
  FiLayout,
  FiTag,
} from "react-icons/fi";
import {
  SaveOutlined,
  DeliveredProcedureOutlined,
  PlayCircleOutlined,
  LoadingOutlined,
  CloseOutlined,
  HistoryOutlined,
  UndoOutlined,
  RedoOutlined,
  LockOutlined,
} from "@ant-design/icons";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import CommonModal from "../../../../common/modal";
import ConversationPreviewModal from "./conversation-preview/conversation-preview-modal";
import WorkflowVersionForm from "./workflow-version-form";
import ExecutionHistoryDrawer from "./top-tool-bar/execution-history";
import IVRExecutionHistoryDrawer from "./top-tool-bar/ivr-execution-history";
import WorkflowFlowForm from "../flows/form";
import { usePermission } from "../../../../hooks/use-permissions";
import { permissionSchema } from "../../../../core/data/constants";
import { v4 as uuidv4 } from "uuid";

const edgeTypes = {
  default: CustomEdge,
};

const GET_LANGUAGES = gql`
  query GetLanguages($limit: Int) {
    languages(limit: $limit) {
      languages {
        id
        name
        language_code
      }
    }
  }
`;

interface AppProps {
  data: any;
  versions: any[];
  onVersionChange: (version: any) => void;
  onStatusChange: (status: string, is_current?: boolean) => void;
  onVersionSave: (flow_id: any, version_id: any, flow_name?: string) => void;
}

const defaultGlobalNode = {
  id: "global-properties",
  type: "properties",
  position: { x: 0, y: 0 },
  data: { label: "" },
  draggable: false,
  hidden: true,
};

const frameNodeData = (node: any) => {
  const { node_json, node_uuid } = node;
  const { type, position, data, ...rest } = node_json;
  const cleanData = { ...(data || {}) };
  delete cleanData.executionStatus;
  delete cleanData.isTurboDark;
  delete cleanData.themeColor;

  const isTurboDark = node_json.data?.isTurboDark;
  const baseClassName =
    type === "symbolic" || type === "Symbolic"
      ? "rf-node-symbolic"
      : type === "pageconnector" || type === "PageConnector"
        ? "rf-node-pageconnector"
        : type === "properties" || type === "Properties"
          ? "rf-node-properties"
          : "rf-node-common";

  return {
    id: node_uuid,
    type,
    position,
    data: cleanData,
    className: `${baseClassName} ${isTurboDark ? "dark" : ""}`,
    ...rest,
    hidden: (type || "").toLowerCase() === "properties" ? true : rest.hidden,
  };
};

const frameEdgeData = (node: any) => {
  const { edge_json, edge_uuid } = node;
  return {
    id: edge_uuid,
    ...edge_json,
  };
};

const frameMetaData = (node: any) => {
  const {
    id = "global-properties",
    position = { x: 0, y: 0 },
    type,
    data: metaData = {},
    hidden,
    page_order,
    meta_json,
  } = node || {};
  return {
    id,
    type: type || "properties",
    position,
    hidden,
    data: {
      ...metaData,
    },
    page_order: page_order || meta_json?.page_order,
  };
};

const sortPagesByOrder = (pages: any[], order?: string[]) => {
  if (!pages || pages.length === 0) return pages;
  const p = [...pages];

  // Sort pages based on the saved page_order
  if (order && Array.isArray(order)) {
    p.sort((a, b) => {
      const idA = a.page_uuid || a.id;
      const idB = b.page_uuid || b.id;
      const indexA = order.indexOf(idA);
      const indexB = order.indexOf(idB);

      // Put unknown pages at the end
      if (indexA === -1 && indexB === -1) return 0;
      if (indexA === -1) return 1;
      if (indexB === -1) return -1;
      return indexA - indexB;
    });
  }

  return p;
};

const FlowDesignerCore = ({
  data,
  versions,
  onVersionChange,
  onVersionSave,
}: AppProps) => {
  const {
    dataTheme: currentTheme,
    dataColor: colorScheme,
    dataColorAll: customColor,
  } = useSelector((state: RootState) => state.themeSetting);
  const client = useApolloClient();
  const isTurboDark = currentTheme === "dark";

  // Lock save/publish when the active version is already published AND marked as current
  const isLockedVersion = useMemo(() => {
    const activeVersion = versions?.find(
      (v: any) =>
        v.version_id?.toString() === data?.version_id?.toString() ||
        v.value?.toString() === data?.version_id?.toString(),
    );
    if (activeVersion) {
      return (
        activeVersion?.is_current === true &&
        activeVersion?.status === "published"
      );
    }
    return data?.is_current === true && data?.status === "published";
  }, [versions, data?.version_id, data?.is_current, data?.status]);

  // Wrap nodeTypes dynamically to inject the isLocked state to customizable nodes
  const flowNodeTypes = useMemo(
    () => ({
      ...nodeTypes,
      pageentry: (props: any) =>
        nodeTypes.pageentry({ ...props, isLocked: isLockedVersion }),
    }),
    [isLockedVersion],
  );

  const themeColor =
    customColor ||
    (colorScheme !== "custom"
      ? colorSchemes[colorScheme as keyof typeof colorSchemes]?.primary
      : undefined) ||
    lightTheme.primaryBtnBg;

  const getNodeStyle = useCallback((nodeType: string) => {
    const type = (nodeType || "").toLowerCase();
    if (type === "symbolic") {
      return { className: "rf-node-symbolic" };
    }
    if (type === "pageconnector") {
      return { className: "rf-node-pageconnector" };
    }
    if (type === "properties") {
      return { className: "rf-node-properties" };
    }
    return { className: "rf-node-common" };
  }, []);

  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const [selectedNode, setSelectedNode] = useState<any>(null);
  const [toolkitWidth, setToolkitWidth] = useState<number>(288);
  const [formData, setFormData] = useState<any>({});
  const [isConditionModalOpen, setIsConditionModalOpen] = useState(false);
  const [conditionNode, setConditionNode] = useState<any>(null);
  const [clipboardNodes, setClipboardNodes] = useState<any[]>([]);
  const mousePosition = useRef({ x: 0, y: 0 });
  const clickTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [isDuplicateModalOpen, setIsDuplicateModalOpen] = useState(false);
  const [isCopyModalOpen, setIsCopyModalOpen] = useState(false);

  const [nodes, setNodes] = useNodesState([]);
  const [edges, setEdges] = useEdgesState([]);
  const [isReady, setIsReady] = useState(false);
  const [isSwitchingPage, setIsSwitchingPage] = useState(false);
  const [pendingReplayId, setPendingReplayId] = useState<string | null>(null);
  const [pendingIVRHighlight, setPendingIVRHighlight] = useState<{
    nodeNames: string[];
    versionId: string;
  } | null>(null);

  useEffect(() => {
    document.documentElement.style.setProperty(
      "--primary-theme-color",
      themeColor,
    );
  }, [themeColor]);
  const [globals, setGlobals] = useState<any>(data?.version_meta || {});
  const [reactFlowInstance, setReactFlowInstance] = useState<any>(null);
  const updateNodeInternals = useUpdateNodeInternals();

  const [pages, setPages] = useState<any[]>(() => {
    const initialPages = data?.pages
      ? [...data.pages]
      : [{ id: "page-1", name: "Start" }];
    const order =
      data?.version_meta?.page_order ||
      data?.version_meta?.meta_json?.page_order;
    return sortPagesByOrder(initialPages, order);
  });

  const [activeTabId, setActiveTabId] = useState<string>(() => {
    const storageKey = `activePage_${data?.flow_id}_${data?.version_id}`;
    const savedPageId = localStorage.getItem(storageKey);
    const initialPages = data?.pages || [{ id: "page-1", name: "Start" }];
    const order = data?.version_meta?.page_order;

    if (savedPageId) {
      const exists = initialPages.find(
        (p: any) => (p.page_uuid || p.id) === savedPageId,
      );
      if (exists) return savedPageId;
    }

    // Determine the default first page ID (should be the "Start" page)
    let firstPageId = "page-1";
    const startPage = initialPages.find((page: any) => {
      const name = (page.page_name || page.name || "").toLowerCase().trim();
      return name === "start" || name === "page 1";
    });

    if (startPage) {
      firstPageId = startPage.page_uuid || startPage.id;
    } else if (initialPages.length > 0) {
      firstPageId = initialPages[0]?.page_uuid || initialPages[0]?.id;
    }

    if (order && Array.isArray(order) && order.length > 0) {
      // If we have a custom order, we still default to the first one in that order
      // UNLESS Start page is prioritized (which it should be at index 0 now)
      const possibleFirstId = order[0];
      const exists = initialPages.find(
        (p: any) => (p.page_uuid || p.id) === possibleFirstId,
      );
      if (exists) {
        firstPageId = possibleFirstId;
      }
    }

    return firstPageId;
  });

  const [highlightedUnnamedNodeIds, setHighlightedUnnamedNodeIds] = useState<
    Set<string>
  >(new Set());
  useEffect(() => {
    if (activeTabId && data?.flow_id && data?.version_id) {
      localStorage.setItem(
        `activePage_${data.flow_id}_${data.version_id}`,
        activeTabId,
      );
    }
  }, [activeTabId, data?.flow_id, data?.version_id]);

  const [deletedPageNames, setDeletedPageNames] = useState<string[]>([]);
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
  );

  const pagesRef = useRef<any[]>([]);
  useEffect(() => {
    pagesRef.current = pages;
  }, [pages]);

  const nodesRef = useRef<any[]>([]);
  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);

  const edgesRef = useRef<any[]>([]);
  useEffect(() => {
    edgesRef.current = edges;
  }, [edges]);
  const activeVersionIdRef = useRef<any>(null);

  const activeTabIdRef = useRef(activeTabId);
  useEffect(() => {
    activeTabIdRef.current = activeTabId;
  }, [activeTabId]);

  const reactFlowInstanceRef = useRef(reactFlowInstance);
  useEffect(() => {
    reactFlowInstanceRef.current = reactFlowInstance;
  }, [reactFlowInstance]);

  const pendingPageNamesRef = useRef<Set<string>>(new Set());

  const [createDraftPage] = useMutation(CREATE_DRAFT_PAGE);
  const [saveDraftPage] = useMutation(SAVE_PAGE_DRAFT);
  const [deleteDraftPage] = useMutation(DELETE_DRAFT_PAGE);
  const [saveDraftNode] = useMutation(SAVE_NODE_DRAFT);
  const [saveDraftEdge] = useMutation(SAVE_EDGE_DRAFTED);
  const [deleteDraftEdge] = useMutation(DELETE_EDGE_DRAFT);
  const [deleteDraftNode] = useMutation(DELETE_NODE_DRAFT);
  const [saveVersionMetaDraft] = useMutation(SAVE_VERSION_META_DRAFT);
  const [saveGlobalsDraft] = useMutation(SAVE_GLOBALS_DRAFT);
  const [saveWorkflow] = useMutation(SAVE_WORKFLOW);
  const [importWorkflowDraft] = useMutation(IMPORT_WORKFLOW_DRAFT);
  const [syncWorkflowDraft] = useMutation(SYNC_WORKFLOW_DRAFT);
  const [duplicateWorkflow] = useMutation(DUPLICATE_WORKFLOW);
  const [copyWorkflow] = useMutation(COPY_WORKFLOW);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [isIVRHistoryModalOpen, setIsIVRHistoryModalOpen] = useState(false);
  const [history, setHistory] = useState<{ nodes: any[]; edges: any[] }[]>([]);
  const [redoStack, setRedoStack] = useState<{ nodes: any[]; edges: any[] }[]>(
    [],
  );
  const historyRef = useRef<{ nodes: any[]; edges: any[] }[]>([]);
  const redoStackRef = useRef<{ nodes: any[]; edges: any[] }[]>([]);
  const initialLoadRef = useRef(true);

  useEffect(() => {
    historyRef.current = history;
  }, [history]);

  useEffect(() => {
    redoStackRef.current = redoStack;
  }, [redoStack]);

  const isUndoRedoRef = useRef(false);
  const [creationBox, setCreationBox] = useState<{
    start: { x: number; y: number };
    end: { x: number; y: number };
  } | null>(null);
  const [ctrlPressed, setCtrlPressed] = useState(false);
  const [selectedNonStickyIds, setSelectedNonStickyIds] = useState<string[]>(
    [],
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Control" || e.key === "Meta") setCtrlPressed(true);
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === "Control" || e.key === "Meta") setCtrlPressed(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  useOnSelectionChange({
    onChange: ({ nodes: selNodes }) => {
      const eligible = selNodes.filter(
        (n) => n.type !== "sticky" && n.type !== "properties" && !n.parentNode,
      );
      setSelectedNonStickyIds(eligible.map((n) => n.id));
    },
  });

  const takeSnapshot = useCallback(() => {
    if (isUndoRedoRef.current) return;
    const currentNodes = reactFlowInstance?.getNodes() || nodesRef.current;
    const currentEdges = reactFlowInstance?.getEdges() || edgesRef.current;

    setHistory((prev) => {
      const snapshot = {
        nodes: JSON.parse(JSON.stringify(currentNodes)),
        edges: JSON.parse(JSON.stringify(currentEdges)),
      };
      const newHistory = [...prev, snapshot];
      return newHistory.length > 50 ? newHistory.slice(1) : newHistory;
    });
    setRedoStack([]);
  }, [reactFlowInstance]);

  const [targetNodeIdToZoom, setTargetNodeIdToZoom] = useState<string | null>(
    null,
  );

  const {
    isPreviewOpen,
    isPaused,
    previewPath,
    replayExecutionId,
    isPreviewCompleted,
    setIsPreviewCompleted,
    handlePreviewPathChange,
    handleReplay,
    stopExecution,
    toggleExecution,
  } = useWorkflowExecution({
    nodes,
    setNodes,
    edges,
    setEdges,
    tabs: pages,
    setTabs: setPages,
    getNodeStyle,
    activeTabId,
    themeColor,
    isTurboDark,
  });

  const allNodes = useMemo(() => {
    const currentTabId = activeTabId;
    const others = pages
      .filter((p) => (p.page_uuid || p.id) !== currentTabId)
      .flatMap((p) => p.nodes || []);
    return [...others, ...nodes];
  }, [pages, nodes, activeTabId]);

  const { validateNodeName } = useNodeValidation(allNodes, pages);

  const globalSettings = useMemo(() => {
    if (!globals?.data) return undefined;
    return {
      ...(globals.data as any),
      languages: (globals.data as any).languages || [],
      audioGroup: (globals.data as any).audioGroupId
        ? {
            id: (globals.data as any).audioGroupId,
            label: (globals.data as any).audioGroupLabel,
          }
        : undefined,
      flow_id: data?.flow_id,
    };
  }, [globals?.data, data?.flow_id]);

  const allEdges = useMemo(() => {
    const currentTabId = activeTabId;
    const others = pages
      .filter((p) => (p.page_uuid || p.id) !== currentTabId)
      .flatMap((p) => p.edges || []);
    return [...others, ...edges];
  }, [pages, edges, activeTabId]);

  const [searchValue, setSearchValue] = useState("");
  const [hasHighlights, setHasHighlights] = useState(false);

  const searchOptions = useMemo(() => {
    if (!searchValue) return [];
    const query = searchValue.toLowerCase();
    return allNodes
      .filter((n) => {
        if (["pageconnector", "symbolic", "pageentry"].includes(n.type || ""))
          return false;
        const label = (
          n.data?.label ||
          n.data?.nodeName ||
          n.type ||
          ""
        ).toLowerCase();
        return label.includes(query);
      })
      .map((n) => ({
        value: n.id,
        label: (
          <div className="flex flex-col">
            <span className="font-medium">
              {n.data?.label || n.data?.nodeName || n.type}
            </span>
            <span className="text-[10px] text-gray-400">
              Page:{" "}
              {pages.find((p) =>
                (p.nodes || []).some((node: any) => node.id === n.id),
              )?.page_name || "Current"}
            </span>
          </div>
        ),
        searchValue: (
          n.data?.label ||
          n.data?.nodeName ||
          n.type ||
          ""
        ).toLowerCase(),
      }));
  }, [allNodes, searchValue, pages]);

  useEffect(() => {
    if (targetNodeIdToZoom && reactFlowInstance && nodes.length > 0) {
      const node = nodes.find((n) => n.id === targetNodeIdToZoom);
      if (node) {
        const x = node.position.x + (node.width || 150) / 2;
        const y = node.position.y + (node.height || 40) / 2;
        const zoom = 1.2;

        setTargetNodeIdToZoom(null);

        setNodes((nds) =>
          nds.map((n) => ({
            ...n,
            selected: n.id === node.id,
          })),
        );

        setTimeout(() => {
          reactFlowInstance.setCenter(x, y, { zoom, duration: 800 });
          setIsSwitchingPage(false);
        }, 100);
      }
    }
  }, [
    targetNodeIdToZoom,
    reactFlowInstance,
    nodes,
    setNodes,
    setIsSwitchingPage,
  ]);

  useEffect(() => {
    if (edges.length > 0) {
      setEdges((eds) =>
        eds.map((edge) => {
          const className = edge.className || "";
          const isTraversed = className.includes("ivr-traversed-edge");
          const isMuted = className.includes("ivr-muted-edge");
          const hasHighlight =
            isTraversed ||
            isMuted ||
            /rf-edge-active|rf-edge-dimmed/.test(className);

          const baseClass = hasHighlight ? className : "designer-workflow-edge";
          const markerColor = isTraversed
            ? "#08895e"
            : isMuted
              ? "#d1d5db"
              : "var(--primary-theme-color)";

          return {
            ...edge,
            className: baseClass,
            animated: isTraversed ? true : hasHighlight ? edge.animated : false,
            markerEnd:
              typeof edge.markerEnd === "object"
                ? { ...edge.markerEnd, color: markerColor }
                : {
                    type: MarkerType.ArrowClosed,
                    color: markerColor,
                  },
          };
        }),
      );
    }
  }, [themeColor, setEdges, edges.length]);

  const frameApiNodeData = useCallback(
    (node: any) => {
      if (!node) return null;
      try {
        const currentNodes = reactFlowInstance
          ? reactFlowInstance.getNodes()
          : nodesRef.current;
        const enrichedNode =
          GroupStateRehydrationManager.enrichNodeDataForSerialization(
            node,
            currentNodes,
          );

        const {
          type = "default",
          position,
          id,
          data: nodeData,
          width,
          height,
          zIndex,
          parentNode,
          extent,
          style,
          hidden,
          draggable,
          selectable,
          deletable,
        } = enrichedNode;

        const page = pages?.find(
          (p: any) => (p.page_uuid || p.id) === activeTabId,
        );

        const payload = {
          nodeUuid: id || `node_${uuidv4()}`,
          nodeName:
            nodeData?.label ||
            (type ? `${type.charAt(0).toUpperCase() + type.slice(1)}` : "Node"),
          nodeJson: {
            type,
            position,
            width,
            height,
            zIndex,
            parentNode,
            extent,
            style,
            hidden,
            draggable,
            selectable,
            deletable,
            data: {
              ...(nodeData || {}),
              label: nodeData?.label || "",
            },
          },
          pageId: Number(
            page?.page_id || page?.id || pages?.[0]?.page_id || pages?.[0]?.id,
          ),
          flowId: Number(data?.flow_id),
          versionId: Number(data?.version_id),
        };

        if (!payload.flowId || !payload.versionId || !payload.pageId) {
          return null;
        }

        return payload;
      } catch (e: any) {
        console.error("frameApiNodeData error:", e);
        return null;
      }
    },
    [pages, data?.flow_id, data?.version_id, activeTabId, reactFlowInstance],
  );

  const debouncedSaveNode = useMemo(
    () =>
      debounce(async (nodeToSave: any) => {
        const payload = frameApiNodeData(nodeToSave);
        if (payload) {
          try {
            await saveDraftNode({ variables: payload });
          } catch (err) {
            console.error("Failed to save node rename", err);
          }
        }
      }, 500),
    [frameApiNodeData, saveDraftNode],
  );

  const handleNodeLabelChange = useCallback(
    (id: string, newLabel: string) => {
      setNodes((nds) => {
        const node = nds.find((n) => n.id === id);
        if (!node) return nds;

        const hasLabel = newLabel?.trim();
        const currentClassName = node.className || "";
        const newClassName = hasLabel
          ? currentClassName.replace("unnamed-node-highlight", "").trim()
          : currentClassName;

        const updatedNode = {
          ...node,
          className: newClassName,
          data: { ...node.data, label: newLabel },
        };
        setTimeout(() => debouncedSaveNode(updatedNode), 0);

        if (hasLabel) {
          setHighlightedUnnamedNodeIds((prev) => {
            if (prev.has(id)) {
              const next = new Set(prev);
              next.delete(id);
              return next;
            }
            return prev;
          });
        }

        return nds.map((n) => (n.id === id ? updatedNode : n));
      });
    },
    [setNodes, debouncedSaveNode, setHighlightedUnnamedNodeIds],
  );

  /** Persists background colour change for a sticky/group node */
  const handleStickyColorChange = useCallback(
    (id: string, backgroundColor: string) => {
      setNodes((nds) => {
        const node = nds.find((n) => n.id === id);
        if (!node) return nds;

        const updatedNode = {
          ...node,
          data: { ...node.data, backgroundColor },
        };

        setTimeout(() => debouncedSaveNode(updatedNode), 0);

        return nds.map((n) => (n.id === id ? updatedNode : n));
      });
    },
    [setNodes, debouncedSaveNode],
  );

  const handleStickyStyleChange = useCallback(
    (id: string, styleUpdates: any) => {
      setNodes((nds) => {
        const node = nds.find((n) => n.id === id);
        if (!node) return nds;

        const updatedNode = {
          ...node,
          data: { ...node.data, ...styleUpdates },
        };

        setTimeout(() => debouncedSaveNode(updatedNode), 0);

        return nds.map((n) => (n.id === id ? updatedNode : n));
      });
    },
    [setNodes, debouncedSaveNode],
  );

  const handleNodeNotesChange = useCallback(
    (id: string, updatedData: any) => {
      setNodes((nds) => {
        const node = nds.find((n) => n.id === id);
        if (!node) return nds;

        const updatedNode = {
          ...node,
          data: updatedData,
        };

        setTimeout(() => debouncedSaveNode(updatedNode), 0);

        return nds.map((n) => (n.id === id ? updatedNode : n));
      });
    },
    [setNodes, debouncedSaveNode],
  );

  const handleOpenNotes = useCallback(
    (id: string) => {
      setNodes((nds) =>
        nds.map((n) => {
          if (n.id === id) {
            return {
              ...n,
              data: { ...n.data, showNotes: true, notesMinimized: false },
            };
          }
          return n;
        }),
      );
    },
    [setNodes],
  );

  const handleAddEdge = useCallback(
    async (edge: Connection | Edge) => {
      try {
        const { source, target, sourceHandle, targetHandle } = edge;
        const edgeId = `reactflow__edge-${source}${
          sourceHandle || ""
        }-${target}${targetHandle || ""}`;

        const newEdge = {
          edgeUuid: edgeId,
          edgeJson: {
            ...edge,
          },
          pageId: Number(
            pages?.find((p: any) => (p.page_uuid || p.id) === activeTabId)
              ?.page_id ||
              pages?.[0]?.page_id ||
              pages?.[0]?.id,
          ),
          flowId: Number(data?.flow_id),
          versionId: Number(data?.version_id),
        };
        const result = await saveDraftEdge({
          variables: newEdge,
        });
        return result?.data?.saveEdgeDraft?.success;
      } catch (e: any) {
        toast.error(e.message);
        return false;
      }
    },
    [activeTabId, data?.flow_id, data?.version_id, pages, saveDraftEdge],
  );

  const handleRemoveEdge = useCallback(
    async (edge: EdgeRemoveChange) => {
      try {
        const { id } = edge;
        deleteDraftEdge({
          variables: {
            flowId: Number(data?.flow_id),
            versionId: Number(data?.version_id),
            edgeUuid: id,
          },
        });
      } catch (e: any) {
        toast.error(e.message);
      }
    },
    [data?.flow_id, data?.version_id, deleteDraftEdge],
  );

  const handleRemoveNode = useCallback(
    async (nodeChange: NodeRemoveChange) => {
      try {
        const id = nodeChange.id;
        if (!id) return;
        const connectedEdges = (
          reactFlowInstance?.getEdges() || edgesRef.current
        ).filter((edge: any) => edge.source === id || edge.target === id);
        for (const edge of connectedEdges) {
          deleteDraftEdge({
            variables: {
              flowId: data?.flow_id,
              versionId: data?.version_id,
              edgeUuid: edge.id,
            },
          }).catch((err) =>
            console.error("Error deleting edge during node removal", err),
          );
        }
        deleteDraftNode({
          variables: {
            flowId: data?.flow_id,
            versionId: data?.version_id,
            nodeUuid: id,
          },
        }).catch((err) => console.error("Error deleting node", err));
        if (connectedEdges.length > 0) {
          setEdges((eds) =>
            eds.filter((edge) => edge.source !== id && edge.target !== id),
          );
        }
      } catch (e: any) {
        console.error("handleRemoveNode error:", e);
      }
    },
    [
      data?.flow_id,
      data?.version_id,
      deleteDraftNode,
      deleteDraftEdge,
      setEdges,
      reactFlowInstance,
    ],
  );

  const handleUngroupNode = useCallback(
    (groupId: string) => {
      const currentNodes = reactFlowInstance
        ? reactFlowInstance.getNodes()
        : nodes;
      const updatedChildren =
        GroupStateRehydrationManager.computeUngroupedNodes(
          groupId,
          currentNodes,
        );

      setNodes(updatedChildren);
      handleRemoveNode({ id: groupId } as any);

      setSelectedNonStickyIds([]);
      takeSnapshot();

      setTimeout(async () => {
        const detachedNodes = updatedChildren.filter(
          (n: any) => !n.parentNode || n.data?.parentGroupId === null,
        );
        for (const child of detachedNodes) {
          const apiNode = frameApiNodeData(child);
          if (apiNode) await saveDraftNode({ variables: apiNode });
        }
      }, 50);
    },
    [
      setNodes,
      handleRemoveNode,
      takeSnapshot,
      frameApiNodeData,
      saveDraftNode,
      reactFlowInstance,
      nodes,
    ],
  );

  const debouncedSavePositions = useMemo(
    () =>
      debounce(async (nodeToSave: any) => {
        const payload = frameApiNodeData(nodeToSave);
        if (payload) {
          try {
            await saveDraftNode({ variables: payload });
          } catch (err) {
            console.error("Failed to save node position shift", err);
          }
        }
      }, 250),
    [frameApiNodeData, saveDraftNode],
  );

  const handleUpdateNodePosition = useCallback(
    async (change: any) => {
      try {
        const nodeDetails = nodesRef.current?.find(
          (n: any) => n.id === change.id,
        );
        if (!nodeDetails) return;

        const updatedNode = {
          ...nodeDetails,
          position: change.position || nodeDetails.position,
        };
        if (
          !change.dragging &&
          Math.abs(nodeDetails.position.x - updatedNode.position.x) < 0.5 &&
          Math.abs(nodeDetails.position.y - updatedNode.position.y) < 0.5
        ) {
          return;
        }

        debouncedSavePositions(updatedNode);
        return true;
      } catch (e: any) {
        console.error(e.message);
        return false;
      }
    },
    [debouncedSavePositions],
  );

  const debouncedSaveDimensions = useMemo(
    () =>
      debounce(async (nodeToSave: any) => {
        const payload = frameApiNodeData(nodeToSave);
        if (payload) {
          try {
            await saveDraftNode({ variables: payload });
          } catch (err) {
            console.error("Failed to save node dimension shift", err);
          }
        }
      }, 400),
    [frameApiNodeData, saveDraftNode],
  );

  const handleUpdateNodeDimensions = useCallback(
    async (change: any) => {
      try {
        const nodeDetails = nodesRef.current?.find(
          (n: any) => n.id === change.id,
        );
        if (!nodeDetails || nodeDetails.type !== "sticky") return;

        const updatedNode = {
          ...nodeDetails,
          width: change.dimensions?.width ?? nodeDetails.width,
          height: change.dimensions?.height ?? nodeDetails.height,
          style: {
            ...nodeDetails.style,
            width: change.dimensions?.width ?? nodeDetails.width,
            height: change.dimensions?.height ?? nodeDetails.height,
          },
        };
        if (
          Math.abs((nodeDetails.width || 0) - (updatedNode.width || 0)) < 1 &&
          Math.abs((nodeDetails.height || 0) - (updatedNode.height || 0)) < 1
        ) {
          return;
        }

        debouncedSaveDimensions(updatedNode);
        return true;
      } catch (e: any) {
        console.error(e.message);
        return false;
      }
    },
    [debouncedSaveDimensions],
  );

  const onLayout = useCallback(() => {
    const dagreGraph = new dagre.graphlib.Graph();
    dagreGraph.setDefaultEdgeLabel(() => ({}));
    dagreGraph.setGraph({
      rankdir: "LR",
      nodesep: 140, // Increased from 120
      ranksep: 280, // Increased from 250
      marginx: 50,
      marginy: 50,
      ranker: "network-simplex", // Better for minimizing crossings
    });

    const nodesToLayout = nodes.filter(
      (n) =>
        n.id !== "global-properties" &&
        n.type !== "properties" &&
        !n.hidden &&
        !n.parentNode,
    );

    const getNodeDimensions = (node: any) => {
      if (node.width && node.height) {
        return { width: node.width, height: node.height };
      }

      const type = (node.type || "").toLowerCase();
      switch (type) {
        case "start":
        case "end":
          return { width: 120, height: 80 };
        case "collect":
        case "api":
        case "menu":
        case "promptcollect":
        case "formbuilder": {
          const itemsCount =
            node.data?.options?.length ||
            node.data?.results?.length ||
            (type === "api" ? 3 : 1);
          const dynamicHeight = 100 + itemsCount * 45; // Approximate height based on items
          return { width: 250, height: Math.max(dynamicHeight, 180) };
        }
        case "validate":
          return { width: 220, height: 220 };
        case "symbolic":
          return { width: 100, height: 120 };
        case "pageconnector":
          return { width: 120, height: 120 };
        case "queueto": {
          const itemsCount =
            node.data?.events?.length || node.data?.eventVariables?.length || 1;
          const dynamicHeight = 120 + itemsCount * 45;
          return { width: 240, height: Math.max(dynamicHeight, 160) };
        }
        case "announcement":
        case "setvariable":
        case "transfer":
        case "sendmessage": {
          const itemsCount = node.data?.attachments?.length || 0;
          const dynamicHeight = 80 + itemsCount * 45;
          return { width: 200, height: Math.max(dynamicHeight, 100) };
        }
        case "sticky":
          return {
            width: node.width || node.style?.width || 300,
            height: node.height || node.style?.height || 200,
          };
        default:
          return { width: 200, height: 80 };
      }
    };

    nodesToLayout.forEach((node) => {
      const dimensions = getNodeDimensions(node);
      dagreGraph.setNode(node.id, dimensions);
    });

    const getTopParentId = (nodeId: string) => {
      let current = nodes.find((n) => n.id === nodeId);
      while (current?.parentNode) {
        const parentId = current.parentNode;
        const parent = nodes.find((n) => n.id === parentId);
        if (!parent) break;
        current = parent;
      }
      return current?.id;
    };

    edges.forEach((edge) => {
      const sourceParentId = getTopParentId(edge.source);
      const targetParentId = getTopParentId(edge.target);

      if (
        sourceParentId &&
        targetParentId &&
        sourceParentId !== targetParentId &&
        dagreGraph.hasNode(sourceParentId) &&
        dagreGraph.hasNode(targetParentId)
      ) {
        dagreGraph.setEdge(sourceParentId, targetParentId);
      }
    });

    dagre.layout(dagreGraph);
    const getHandleIndex = (node: any, handleId: string) => {
      if (!handleId) return 0;
      const type = (node.type || "").toLowerCase();
      const hId = handleId.toLowerCase();
      const normalizedHId = hId.replace(/\s+/g, "_");

      if (type === "menu" || type === "collect" || type === "promptcollect") {
        const isMenu = type === "menu";
        const rawItems = isMenu
          ? [...(node.data?.options || []), "No input", "No match", "Max Tries"]
          : node.data?.results || [
              "Valid",
              "No input",
              "No match",
              "Max Tries",
            ];

        return rawItems.findIndex((item: any, i: number) => {
          if (!item) return false;
          if (typeof item === "string") {
            const itemLow = item.toLowerCase();
            return (
              itemLow === hId ||
              itemLow.replace(/\s+/g, "_") === hId ||
              itemLow.replace(/\s+/g, "_") === normalizedHId
            );
          }
          if (typeof item === "object" && item !== null) {
            const digitId = item.digit?.toString().toLowerCase();
            const optionId = `option_${i}`;
            return digitId === hId || optionId === hId;
          }
          return false;
        });
      } else if (type === "api") {
        const standardResults = ["success", "failure", "exception"];
        const results = node.data?.results || standardResults;
        const idx = results.findIndex((r: any) => r.toLowerCase() === hId);
        return idx !== -1 ? idx : standardResults.indexOf(hId);
      } else if (type === "validate") {
        const results = node.data?.results || ["success", "failure"];
        return results.findIndex((r: any) => r.toLowerCase() === hId);
      } else if (type === "queueto" || type === "QueueTo") {
        const evs = node.data?.events || [];
        const evVars = node.data?.eventVariables || [];
        const items =
          evs.length > 0
            ? evs.map((e: any) => e.eventType?.toLowerCase())
            : evVars.map((e: any) => e.field?.toLowerCase());
        return items.indexOf(hId);
      } else if (type === "sendmessage") {
        if (hId === "next") return -1;
        const attachments = node.data?.attachments || [];
        return attachments.findIndex(
          (att: any, i: number) =>
            `button-${att.id || i}`.toLowerCase() === hId,
        );
      }
      return 0;
    };

    const layoutPositions = new Map<string, any>();
    nodesToLayout.forEach((n) => {
      const pos = dagreGraph.node(n.id);
      if (pos) layoutPositions.set(n.id, { ...pos });
    });
    nodesToLayout.forEach((sourceNode) => {
      const outgoingEdges = edges.filter(
        (e) => getTopParentId(e.source) === sourceNode.id,
      );
      if (outgoingEdges.length < 2) return;

      const targetsByRank = new Map<number, any[]>();
      outgoingEdges.forEach((edge) => {
        const targetId = getTopParentId(edge.target);
        if (!targetId || !dagreGraph.hasNode(targetId)) return;
        const targetPos = layoutPositions.get(targetId);
        if (!targetPos) return;

        const rank = Math.round(targetPos.x / 10) * 10; // Round to normalize ranks
        if (!targetsByRank.has(rank)) targetsByRank.set(rank, []);
        targetsByRank.get(rank)?.push({ edge, targetId });
      });

      targetsByRank.forEach((rankTargets) => {
        if (rankTargets.length < 2) return;
        const sortedTargets = rankTargets.sort(
          (a, b) =>
            getHandleIndex(sourceNode, a.edge.sourceHandle || "") -
            getHandleIndex(sourceNode, b.edge.sourceHandle || ""),
        );
        const yPositions = rankTargets
          .map((t) => layoutPositions.get(t.targetId).y)
          .sort((a, b) => a - b);
        sortedTargets.forEach((t, i) => {
          const pos = layoutPositions.get(t.targetId);
          if (pos) pos.y = yPositions[i];
        });
      });
    });

    const updatedNodes = nodes.map((node) => {
      const nodeWithPosition = layoutPositions.get(node.id); // Use resolved positions
      if (nodeWithPosition && !node.parentNode) {
        const dimensions = getNodeDimensions(node);
        const newPos = {
          x: nodeWithPosition.x - dimensions.width / 2,
          y: nodeWithPosition.y - dimensions.height / 2,
        };
        return {
          ...node,
          position: newPos,
        };
      }
      return node;
    });

    setNodes(updatedNodes);
    const nodesToSave = updatedNodes.filter((n) => {
      const original = nodes.find((on) => on.id === n.id);
      return (
        original &&
        (original.position.x !== n.position.x ||
          original.position.y !== n.position.y)
      );
    });

    if (nodesToSave.length > 0) {
      toast.info(`Aligning ${nodesToSave.length} nodes...`);
      const saveInSequence = async () => {
        for (const node of nodesToSave) {
          await handleUpdateNodePosition({
            id: node.id,
            position: node.position,
          });
        }
        toast.success("Workflow auto-aligned and saved");
      };
      saveInSequence();
    }
  }, [nodes, edges, setNodes, handleUpdateNodePosition]);

  const handleNodesChange = useCallback(
    (changes: any) => {
      try {
        // In read-only mode, block remove/position changes; allow selection/dimension changes for viewing
        if (isLockedVersion) {
          const viewOnlyChanges = changes.filter(
            (c: any) =>
              c.type !== "remove" &&
              c.type !== "position" &&
              c.type !== "dimensions",
          );
          if (viewOnlyChanges.length > 0) {
            setNodes((nds) => applyNodeChanges(viewOnlyChanges, nds));
          }
          return;
        }
        let snapshotTaken = false;

        const finalChanges = changes.filter((change: any) => {
          if (change.type === "remove") {
            const nodeToRemove = nodesRef.current.find(
              (n) => n.id === change.id,
            );
            if (nodeToRemove?.type === "start") {
              toast.warning("Start node cannot be deleted.");
              return false;
            }
          }
          return true;
        });

        if (finalChanges.length === 0) return;

        const removedStickyIds = new Set<string>(
          finalChanges
            .filter((c: any) => {
              if (c.type !== "remove") return false;
              const n = nodesRef.current.find((nn) => nn.id === c.id);
              return n?.type === "sticky";
            })
            .map((c: any) => c.id),
        );

        finalChanges.forEach((change: any) => {
          if (change.type === "remove") {
            if (!snapshotTaken) {
              takeSnapshot();
              snapshotTaken = true;
            }
            handleRemoveNode(change);
          }
          if (change.type === "position") {
            handleUpdateNodePosition(change);
          }
          if (change.type === "dimensions") {
            handleUpdateNodeDimensions(change);
          }
        });

        setNodes((nds) => {
          let updated = applyNodeChanges(finalChanges, nds);

          if (removedStickyIds.size > 0) {
            updated = updated.map((n) => {
              if (n.parentNode && removedStickyIds.has(n.parentNode)) {
                const oldSticky = nds.find((s) => s.id === n.parentNode);
                return {
                  ...n,
                  parentNode: undefined,
                  extent: undefined,
                  draggable: true,
                  selected: false,
                  position: {
                    x: (oldSticky?.position.x ?? 0) + n.position.x,
                    y: (oldSticky?.position.y ?? 0) + n.position.y,
                  },
                };
              }
              return n;
            });

            setSelectedNonStickyIds([]);
          }

          return updated;
        });
      } catch (e) {
        console.error("handleNodesChange error:", e);
      }
    },
    [
      handleRemoveNode,
      handleUpdateNodePosition,
      handleUpdateNodeDimensions,
      setNodes,
      takeSnapshot,
      isLockedVersion,
    ],
  );

  const handleMoveEnd = useCallback(
    (_: any, viewport: any) => {
      if (!isReady) return;
      setPages((prev) =>
        prev.map((p) =>
          (p.page_uuid || p.id) === activeTabId ? { ...p, viewport } : p,
        ),
      );
    },
    [activeTabId, isReady, setPages],
  );

  const handleAddNode = useCallback(
    async (node: any) => {
      try {
        const newNode = frameApiNodeData(node);
        if (!newNode) return false;
        const result = await saveDraftNode({ variables: newNode });
        return result?.data?.saveNodeDraft?.success;
      } catch (e: any) {
        toast.error(e.message);
        return false;
      }
    },
    [frameApiNodeData, saveDraftNode],
  );

  const handleNodeClick = useCallback(
    (event: any, node: any) => {
      if (selectedNode) return;
      if (event?.shiftKey) return;
      if (node.type === "sticky") return;

      if (event?.target && (event.target as HTMLElement).closest(".nodrag")) {
        return;
      }
      if (node.type === "pageentry") {
        setSelectedNode(null);
        return;
      }
      if (node.id === "global-properties" || node.type === "properties") {
        setSelectedNode(node);
        setFormData({
          ...node.data,
          id: node.id,
          type: "Properties",
        });
        return;
      }
      if (node.type?.toLowerCase() === "condition") {
        setConditionNode(node);
        const rawName = node.data?.label || node.data?.nodeName || "";
        setFormData({
          ...node.data,
          id: node.id,
          type: "Condition",
          nodeName: rawName === "Logic & Control" ? "" : rawName,
        });
        setIsConditionModalOpen(true);
        return;
      }
      setSelectedNode(node);
      setFormData({
        ...node.data,
        id: node.id,
        type:
          node.type === "start"
            ? "Start"
            : node.type === "collect"
              ? "Collect"
              : node.type === "validate"
                ? "Validate"
                : node.type === "pageconnector"
                  ? "PageConnector"
                  : node.type === "setvariable"
                    ? "SetVariable"
                    : node.type === "timewindow"
                      ? "TimeWindow"
                      : node.type === "eventhandler"
                        ? "EventHandler"
                        : node.type === "queueto"
                          ? "QueueTo"
                          : node.type === "sendmessage"
                            ? "SendMessage"
                            : node.type
                              ? node.type.charAt(0).toUpperCase() +
                                node.type.slice(1)
                              : "Unknown",
        nodeName: node.data?.label || "",
      });
    },
    [selectedNode],
  );

  const handlePasteNode = useCallback(
    async (nodeToPaste?: any, position?: { x: number; y: number }) => {
      let sourceNodes = (nodeToPaste ? [nodeToPaste] : clipboardNodes).filter(
        (n: any) => n.type !== "start",
      );

      if (sourceNodes.length === 0) return;

      if (reactFlowInstance) {
        const currentNodes = reactFlowInstance.getNodes();
        sourceNodes = sourceNodes.map((sn: any) => {
          const fresh = currentNodes.find((n: any) => n.id === sn.id);
          return fresh ? JSON.parse(JSON.stringify(fresh)) : sn;
        });
      }

      // If we are pasting a single group node, try to include its children if they are known
      if (nodeToPaste && nodeToPaste.type === "sticky") {
        const currentNodes = reactFlowInstance
          ? reactFlowInstance.getNodes()
          : nodesRef.current;
        const children = currentNodes.filter(
          (n: any) => n.parentNode === nodeToPaste.id,
        );
        if (children.length > 0) {
          sourceNodes = [
            ...sourceNodes,
            ...JSON.parse(JSON.stringify(children)),
          ];
        }
      }

      const idMap: Record<string, string> = {};
      const newNodes: any[] = [];

      const namesSet = new Set<string>();
      const currentCanvasNodes = reactFlowInstance
        ? reactFlowInstance.getNodes()
        : nodesRef.current;
      currentCanvasNodes.forEach((n: any) => {
        [n.data?.label, n.data?.nodeName].forEach((val) => {
          if (val && typeof val === "string" && val.trim())
            namesSet.add(val.trim().toLowerCase());
        });
      });
      pages.forEach((p) =>
        (p.nodes || []).forEach((n: any) => {
          [
            n.data?.label,
            n.data?.nodeName,
            n.node_json?.data?.label,
            n.node_json?.data?.nodeName,
          ].forEach((val) => {
            if (val && typeof val === "string" && val.trim())
              namesSet.add(val.trim().toLowerCase());
          });
        }),
      );

      // 1. Pre-map all IDs so we can resolve parentNode correctly
      sourceNodes.forEach((sn: any) => {
        idMap[sn.id] = `node_${uuidv4()}`;
      });

      // 2. Identify "root" nodes in the selection (those whose parent is not in the selection)
      // This is crucial for correct position calculation
      const rootsInSelection = sourceNodes.filter(
        (sn: any) => !sn.parentNode || !idMap[sn.parentNode],
      );

      let pasteOffset = { x: 50, y: 50 };
      if (position && rootsInSelection.length > 0) {
        const minX = Math.min(
          ...rootsInSelection.map((n: any) => n.position.x),
        );
        const minY = Math.min(
          ...rootsInSelection.map((n: any) => n.position.y),
        );
        pasteOffset = { x: position.x - minX, y: position.y - minY };
      }

      for (const sn of sourceNodes) {
        const newId = idMap[sn.id];
        const hasParentInSelection = sn.parentNode && idMap[sn.parentNode];

        const baseLabel = sn.data?.label || sn.data?.nodeName || sn.type;
        const cleanBaseLabel = baseLabel.replace(/-\d+$/i, "").trim();

        let index = 1;
        let newLabel = `${cleanBaseLabel}-${index}`;
        while (namesSet.has(newLabel.toLowerCase().trim())) {
          index++;
          newLabel = `${cleanBaseLabel}-${index}`;
        }
        namesSet.add(newLabel.toLowerCase().trim());

        const newNode: any = {
          ...JSON.parse(JSON.stringify(sn)),
          id: newId,
          // If it's a child being pasted with its parent, keep relative position.
          // Otherwise, apply pasteOffset.
          position: {
            x: sn.position.x + (hasParentInSelection ? 0 : pasteOffset.x),
            y: sn.position.y + (hasParentInSelection ? 0 : pasteOffset.y),
          },
          // Map parentNode to the new ID if the parent was also pasted
          parentNode: hasParentInSelection ? idMap[sn.parentNode] : undefined,
          extent: hasParentInSelection ? sn.extent : undefined,
          selected: false,
        };

        newNode.data = {
          ...newNode.data,
          label: newLabel,
          nodeName: newLabel,
          nodeId: uuidv4(),
          onLabelChange: handleNodeLabelChange,
          onNotesChange: handleNodeNotesChange,
          onAddNote: () => handleOpenNotes(newId),
          onEdit: (n: any) =>
            handleNodeClick(
              null,
              n || reactFlowInstanceRef.current?.getNode(newId) || newNode,
            ),
          onDelete: (id: string) => {
            const nodeId = id || newNode.id;
            if (newNode.type === "start") {
              toast.warning("Start node cannot be deleted.");
              return;
            }
            handleRemoveNode({ id: nodeId } as any);
            setNodes((nds) => nds.filter((n) => n.id !== nodeId));
          },
          onCopy: () =>
            handlePasteNode(
              reactFlowInstanceRef.current?.getNode(newId) || newNode,
            ),
          onBackgroundColorChange: handleStickyColorChange,
          onUngroup: handleUngroupNode,
        };
        newNodes.push(newNode);
      }

      setNodes((nds: any[]) =>
        nds.map((n: any) => ({ ...n, selected: false })).concat(newNodes),
      );

      try {
        takeSnapshot();
        for (const node of newNodes) {
          await handleAddNode(node);
        }
        toast.success(`${newNodes.length} item(s) pasted`);
      } catch (err) {
        console.error("Error pasting selection:", err);
        toast.error("Failed to paste some items");
      }
    },
    [
      clipboardNodes,
      pages,
      handleNodeLabelChange,
      handleNodeNotesChange,
      handleOpenNotes,
      handleNodeClick,
      handleRemoveNode,
      setNodes,
      handleAddNode,
      reactFlowInstance,
      takeSnapshot,
      handleStickyColorChange,
      handleUngroupNode,
    ],
  );

  const applyUnnamedHighlight = useCallback(
    (n: any, unnamedIds: Set<string>) => {
      const nodeId = n.id || n.node_uuid;
      const isUnnamed = unnamedIds.has(nodeId);
      const className = (n.className || n.node_json?.className || "")
        .replace("unnamed-node-highlight", "")
        .trim();
      const newClassName = isUnnamed
        ? `${className} unnamed-node-highlight`.trim()
        : className;

      if (n.node_json) {
        return {
          ...n,
          node_json: { ...n.node_json, className: newClassName },
        };
      }
      return { ...n, className: newClassName };
    },
    [],
  );

  const attachHandlersToNodes = useCallback(
    (nodesToProcess: any[]) => {
      if (!Array.isArray(nodesToProcess)) return [];
      return nodesToProcess.map((node) => {
        if (node.data && typeof node.data.onLabelChange === "function") {
          return node;
        }

        return {
          ...node,
          data: {
            ...node.data,
            onLabelChange: handleNodeLabelChange,
            onNotesChange: handleNodeNotesChange,
            onBackgroundColorChange: handleStickyColorChange,
            onUngroup: handleUngroupNode,
            onAddNote: () => handleOpenNotes(node.id),
            onEdit: (n: any) =>
              handleNodeClick(
                null,
                n || reactFlowInstanceRef.current?.getNode(node.id) || node,
              ),
            onStyleChange: handleStickyStyleChange,
            onDelete: (id: string) => {
              const nodeId = id || node.id;
              if (node.type === "start") {
                toast.warning("Start node cannot be deleted.");
                return;
              }
              handleRemoveNode({ id: nodeId } as any);
              setNodes((nds) => nds.filter((n) => n.id !== nodeId));
            },
            onCopy: () =>
              handlePasteNode(
                reactFlowInstanceRef.current?.getNode(node.id) || node,
              ),
          },
        };
      });
    },
    [
      handleNodeLabelChange,
      handleNodeNotesChange,
      handleStickyColorChange,
      handleUngroupNode,
      handleOpenNotes,
      handleNodeClick,
      handleStickyStyleChange,
      handleRemoveNode,
      handlePasteNode,
      setNodes,
    ],
  );

  const handleNodeSearch = useCallback(
    (value: string) => {
      const node = allNodes.find((n) => n.id === value);
      if (!node) return;

      const isOnCurrentPage = nodesRef.current.some((n) => n.id === value);

      if (isOnCurrentPage) {
        setTargetNodeIdToZoom(value);
      } else {
        const page = pages.find((p) =>
          (p.nodes || []).some((node: any) => node.id === value),
        );
        if (page) {
          const currentViewport = reactFlowInstance?.getViewport();
          setPages((prev) =>
            prev.map((p) =>
              (p.page_uuid || p.id) === activeTabId
                ? {
                    ...p,
                    nodes: nodesRef.current,
                    edges: edgesRef.current,
                    viewport: currentViewport,
                    history: historyRef.current,
                    redoStack: redoStackRef.current,
                  }
                : p,
            ),
          );

          const targetPageId = page.page_uuid || page.id;
          const targetPage = pages.find(
            (p) => (p.page_uuid || p.id) === targetPageId,
          );

          if (targetPage) {
            if (targetPage.nodes && targetPage.nodes.length > 0) {
              const nodesWithHandlers = attachHandlersToNodes(targetPage.nodes);
              setNodes(nodesWithHandlers);
              setEdges(targetPage.edges || []);
            } else {
              setNodes([]);
              setEdges([]);
            }
            setHistory(targetPage.history || []);
            setRedoStack(targetPage.redoStack || []);
          }

          setIsSwitchingPage(true);
          setActiveTabId(targetPageId);
          setTargetNodeIdToZoom(value);
        }
      }
    },
    [
      allNodes,
      pages,
      activeTabId,
      reactFlowInstance,
      setActiveTabId,
      attachHandlersToNodes,
      setEdges,
      setNodes,
      setHistory,
      setRedoStack,
    ],
  );

  const undo = useCallback(() => {
    if (history.length === 0 || isUndoRedoRef.current) return;

    try {
      isUndoRedoRef.current = true;
      const prevState = history[history.length - 1];

      const currentNodes = reactFlowInstance?.getNodes() || nodesRef.current;
      const currentEdges = reactFlowInstance?.getEdges() || edgesRef.current;

      const currentState = {
        nodes: JSON.parse(JSON.stringify(currentNodes)),
        edges: JSON.parse(JSON.stringify(currentEdges)),
      };

      setRedoStack((prev) => [...prev, currentState]);
      setHistory((prev) => prev.slice(0, -1));

      const restoredNodes = attachHandlersToNodes(prevState.nodes);
      setNodes(restoredNodes);
      setEdges(prevState.edges);
    } catch (e) {
      console.error("Undo failed", e);
    } finally {
      setTimeout(() => {
        isUndoRedoRef.current = false;
      }, 50);
    }
  }, [history, reactFlowInstance, setNodes, setEdges, attachHandlersToNodes]);

  const redo = useCallback(() => {
    if (redoStack.length === 0 || isUndoRedoRef.current) return;

    try {
      isUndoRedoRef.current = true;
      const nextState = redoStack[redoStack.length - 1];

      const currentNodes = reactFlowInstance?.getNodes() || nodesRef.current;
      const currentEdges = reactFlowInstance?.getEdges() || edgesRef.current;

      const currentState = {
        nodes: JSON.parse(JSON.stringify(currentNodes)),
        edges: JSON.parse(JSON.stringify(currentEdges)),
      };

      setHistory((prev) => [...prev, currentState]);
      setRedoStack((prev) => prev.slice(0, -1));

      const restoredNodes = attachHandlersToNodes(nextState.nodes);
      setNodes(restoredNodes);
      setEdges(nextState.edges);

      toast.info("Redo", { autoClose: 600 });
    } catch (e) {
      console.error("Redo failed", e);
    } finally {
      setTimeout(() => {
        isUndoRedoRef.current = false;
      }, 50);
    }
  }, [redoStack, reactFlowInstance, setNodes, setEdges, attachHandlersToNodes]);

  const handleCopySelection = useCallback(() => {
    if (!reactFlowInstance) return;
    const allNodes = reactFlowInstance.getNodes();
    const selectedNodes = allNodes.filter(
      (n: any) => n.selected && n.type !== "properties" && n.type !== "start",
    );

    if (selectedNodes.length === 0) return;

    // Automatically include children of selected sticky nodes (groups)
    const selectedStickyIds = new Set(
      selectedNodes
        .filter((n: any) => n.type === "sticky")
        .map((n: any) => n.id),
    );
    const childrenOfSelectedGroups = allNodes.filter(
      (n: any) =>
        n.parentNode && selectedStickyIds.has(n.parentNode) && !n.selected,
    );

    const finalNodesToCopy = [...selectedNodes, ...childrenOfSelectedGroups];

    setClipboardNodes(JSON.parse(JSON.stringify(finalNodesToCopy)));
    toast.success(`${finalNodesToCopy.length} node(s) copied`);
  }, [reactFlowInstance, setClipboardNodes]);

  /** Groups the currently selected (non-sticky, non-child) nodes into a new sticky container */
  const handleGroupSelected = useCallback(() => {
    if (!reactFlowInstance) return;
    const currentNodes = reactFlowInstance.getNodes();
    const targets = currentNodes.filter(
      (n: any) =>
        n.selected &&
        n.type !== "sticky" &&
        n.type !== "properties" &&
        !n.parentNode,
    );
    if (targets.length < 2) {
      toast.info("Select at least 2 nodes to group");
      return;
    }

    const PADDING = 24;
    const minX = Math.min(...targets.map((n: any) => n.position.x)) - PADDING;
    const minY = Math.min(...targets.map((n: any) => n.position.y)) - PADDING;
    const maxX =
      Math.max(...targets.map((n: any) => n.position.x + (n.width || 150))) +
      PADDING;
    const maxY =
      Math.max(...targets.map((n: any) => n.position.y + (n.height || 40))) +
      PADDING;
    const groupW = maxX - minX;
    const groupH = maxY - minY;

    const newGroupId = `node_${uuidv4()}`;
    const newGroup: any = {
      id: newGroupId,
      type: "sticky",
      position: { x: minX, y: minY },
      width: groupW,
      height: groupH,
      style: { width: groupW, height: groupH },
      zIndex: -1,
      data: {
        label: "",
        onLabelChange: handleNodeLabelChange,
        onNotesChange: handleNodeNotesChange,
        onAddNote: () => handleOpenNotes(newGroupId),
        onEdit: (n: any) =>
          handleNodeClick(
            null,
            n || reactFlowInstanceRef.current?.getNode(newGroupId) || newGroup,
          ),
        onDelete: (id: string) => {
          const nodeId = id || newGroup.id;
          handleRemoveNode({ id: nodeId } as any);
          setNodes((nds) => {
            const sticky = nds.find((n) => n.id === nodeId);
            return nds
              .map((n) => {
                if (n.parentNode === nodeId) {
                  return {
                    ...n,
                    parentNode: undefined,
                    extent: undefined,
                    selected: false,
                    position: {
                      x: (sticky?.position.x ?? 0) + n.position.x,
                      y: (sticky?.position.y ?? 0) + n.position.y,
                    },
                  };
                }
                return n;
              })
              .filter((n) => n.id !== nodeId);
          });
        },
        onCopy: () =>
          handlePasteNode(
            reactFlowInstanceRef.current?.getNode(newGroupId) || newGroup,
          ),
        onBackgroundColorChange: handleStickyColorChange,
        onUngroup: handleUngroupNode,
      },
    };

    const targetIds = new Set(targets.map((n: any) => n.id));
    const updatedChildren: any[] = [];

    setNodes((nds) => {
      const withGroup = [newGroup, ...nds];
      return withGroup.map((n: any) => {
        if (!targetIds.has(n.id)) return n;
        const assignedChild = {
          ...n,
          parentNode: newGroupId,
          extent: "parent" as const,
          selected: false,
          position: { x: n.position.x - minX, y: n.position.y - minY },
        };
        updatedChildren.push(assignedChild);
        return assignedChild;
      });
    });

    setSelectedNonStickyIds([]);
    takeSnapshot();

    setTimeout(async () => {
      await handleAddNode(newGroup);
      for (const child of updatedChildren) {
        await handleAddNode(child);
      }
    }, 50);
  }, [
    reactFlowInstance,
    handleNodeLabelChange,
    handleNodeNotesChange,
    handleOpenNotes,
    handleNodeClick,
    handleRemoveNode,
    setNodes,
    handleAddNode,
    takeSnapshot,
    handlePasteNode,
    handleStickyColorChange,
    handleUngroupNode,
  ]);

  const onPaneMouseDown = useCallback(
    (event: React.MouseEvent) => {
      if (selectedNode) return;
      if ((event.ctrlKey || event.metaKey) && event.button === 0) {
        event.stopPropagation();
        const bounds = reactFlowWrapper.current?.getBoundingClientRect();
        if (!bounds) return;

        const x = event.clientX - bounds.left;
        const y = event.clientY - bounds.top;

        setCreationBox({ start: { x, y }, end: { x, y } });
      }
    },
    [selectedNode],
  );

  const onPaneMouseMove = useCallback((event: React.MouseEvent) => {
    setCreationBox((prev) => {
      if (!prev) return null;
      const bounds = reactFlowWrapper.current?.getBoundingClientRect();
      if (!bounds) return prev;

      const x = event.clientX - bounds.left;
      const y = event.clientY - bounds.top;
      return { ...prev, end: { x, y } };
    });
  }, []);

  const onPaneMouseUp = useCallback(() => {
    if (creationBox && reactFlowInstance) {
      const { start, end } = creationBox;
      const screenWidth = Math.abs(start.x - end.x);
      const screenHeight = Math.abs(start.y - end.y);

      if (screenWidth > 30 && screenHeight > 30) {
        const bounds = reactFlowWrapper.current?.getBoundingClientRect();
        if (bounds) {
          const screenX = Math.min(start.x, end.x) + bounds.left;
          const screenY = Math.min(start.y, end.y) + bounds.top;

          const position = reactFlowInstance.screenToFlowPosition({
            x: screenX,
            y: screenY,
          });

          const zoom = reactFlowInstance.getZoom();
          const flowWidth = screenWidth / zoom;
          const flowHeight = screenHeight / zoom;

          const groupX = position.x;
          const groupY = position.y;
          const groupRight = groupX + flowWidth;
          const groupBottom = groupY + flowHeight;

          const newNodeId = `node_${uuidv4()}`;

          const currentNodes = reactFlowInstance.getNodes();
          const enclosedNodeIds = new Set<string>();

          currentNodes.forEach((n: any) => {
            if (n.type === "sticky" || n.type === "properties") return;
            if (n.parentNode) return;
            const nw = n.width || 150;
            const nh = n.height || 40;
            const nx = n.position.x;
            const ny = n.position.y;
            if (
              nx >= groupX &&
              ny >= groupY &&
              nx + nw <= groupRight &&
              ny + nh <= groupBottom
            ) {
              enclosedNodeIds.add(n.id);
            }
          });

          const newNode: any = {
            id: newNodeId,
            type: "sticky",
            position: { x: groupX, y: groupY },
            width: flowWidth,
            height: flowHeight,
            style: { width: flowWidth, height: flowHeight },
            zIndex: -1,
            data: {
              label: "",
              onLabelChange: handleNodeLabelChange,
              onNotesChange: handleNodeNotesChange,
              onAddNote: () => handleOpenNotes(newNodeId),
              onEdit: (n: any) =>
                handleNodeClick(
                  null,
                  n ||
                    reactFlowInstanceRef.current?.getNode(newNodeId) ||
                    newNode,
                ),
              onDelete: (id: string) => {
                const nodeId = id || newNode.id;
                handleRemoveNode({ id: nodeId } as any);
                setNodes((nds) => {
                  const sticky = nds.find((n) => n.id === nodeId);
                  return nds
                    .map((n) => {
                      if (n.parentNode === nodeId) {
                        return {
                          ...n,
                          parentNode: undefined,
                          extent: undefined,
                          position: {
                            x: (sticky?.position.x ?? 0) + n.position.x,
                            y: (sticky?.position.y ?? 0) + n.position.y,
                          },
                        };
                      }
                      return n;
                    })
                    .filter((n) => n.id !== nodeId);
                });
              },
              onCopy: () =>
                handlePasteNode(
                  reactFlowInstanceRef.current?.getNode(newNodeId) || newNode,
                ),
              onBackgroundColorChange: handleStickyColorChange,
              onUngroup: handleUngroupNode,
            },
          };

          const updatedChildren: any[] = [];
          setNodes((nds) => {
            const withSticky = [newNode, ...nds];
            if (enclosedNodeIds.size === 0) return withSticky;

            return withSticky.map((n: any) => {
              if (!enclosedNodeIds.has(n.id)) return n;
              const assignedChild = {
                ...n,
                parentNode: newNodeId,
                extent: "parent" as const,
                position: {
                  x: n.position.x - groupX,
                  y: n.position.y - groupY,
                },
              };
              updatedChildren.push(assignedChild);
              return assignedChild;
            });
          });

          takeSnapshot();
          const currentViewport = reactFlowInstance.getViewport();
          setPages((prev) =>
            prev.map((p) =>
              (p.page_uuid || p.id) === activeTabId
                ? { ...p, viewport: currentViewport }
                : p,
            ),
          );

          setTimeout(async () => {
            await handleAddNode(newNode);
            for (const child of updatedChildren) {
              await handleAddNode(child);
            }
          }, 50);
        }
      }

      setCreationBox(null);
    }
  }, [
    creationBox,
    reactFlowInstance,
    handleNodeLabelChange,
    handleNodeNotesChange,
    handleOpenNotes,
    handleNodeClick,
    handleRemoveNode,
    setNodes,
    handleAddNode,
    takeSnapshot,
    handlePasteNode,
    handleStickyColorChange,
    handleUngroupNode,
    setPages,
    activeTabId,
  ]);

  useEffect(() => {
    if (pages.length > 0) {
      const firstPage = pages[0];
      const currentName = firstPage.page_name || firstPage.name;
      if (
        currentName?.toLowerCase() === "page 1" ||
        currentName?.toLowerCase() === "page1"
      ) {
        setPages((prev) => {
          const newPages = [...prev];
          newPages[0] = { ...newPages[0], page_name: "Start", name: "Start" };
          return newPages;
        });

        saveDraftPage({
          variables: {
            flowId: Number(data.flow_id),
            versionId: Number(data.version_id),
            pageId: Number(firstPage.page_id),
            pageName: "Start",
          },
        }).catch((err) =>
          console.error("Failed to rename Page 1 to Start", err),
        );
      }
    }
  }, [pages, data.flow_id, data.version_id, saveDraftPage]);

  const [getPageData] = useLazyQuery(GET_WORKFLOW_PAGE, {
    fetchPolicy: "network-only",
    onCompleted: (data) => {
      const result = data?.getWorkflowPage;
      let nodeData = (result?.nodes ?? [])?.map(frameNodeData) ?? [];
      const edgeData = (result?.edges ?? [])?.map(frameEdgeData) ?? [];

      nodeData = GroupStateRehydrationManager.rehydrateNodes(nodeData);

      const currentPages = pagesRef.current;
      const currentActiveTabId = activeTabIdRef.current;
      const firstPageId = currentPages[0]?.page_uuid || currentPages[0]?.id;
      const isFirstPage = !firstPageId || currentActiveTabId === firstPageId;

      if (isFirstPage) {
        // Ensure Start node exists on the first page
        if (!nodeData.some((n: any) => n.type === "start")) {
          nodeData.unshift({
            id: "node_1",
            type: "start",
            position: { x: 250, y: 150 },
            data: { label: "", nodeId: uuidv4() },
            deletable: false,
          });
        }
        // Ensure Global Properties node exists on the first page
        if (
          !nodeData.some(
            (n: any) => n.id === "global-properties" || n.type === "properties",
          )
        ) {
          nodeData.push({ ...defaultGlobalNode });
        }
      } else if (nodeData.length === 0) {
        // Entry point for sub-pages
        nodeData = [
          {
            id: `node_entry_${activeTabId}`,
            type: "pageentry",
            position: { x: 250, y: 150 },
            data: { label: "Page Entry" },
          },
        ];
      }

      nodeData.sort((a: any, b: any) => {
        if (!a.parentNode && b.parentNode) return -1;
        if (a.parentNode && !b.parentNode) return 1;
        return 0;
      });

      const nodesWithHandlers = attachHandlersToNodes(nodeData);
      const nodesWithHighlight =
        highlightedUnnamedNodeIds.size > 0
          ? nodesWithHandlers.map((n) =>
              applyUnnamedHighlight(n, highlightedUnnamedNodeIds),
            )
          : nodesWithHandlers;

      setNodes(nodesWithHighlight);
      setEdges(edgeData);

      setPages((prev) =>
        prev.map((p) =>
          (p.page_uuid || p.id) === activeTabId
            ? { ...p, nodes: [...nodesWithHighlight], edges: edgeData }
            : p,
        ),
      );
      requestAnimationFrame(() => {
        nodesWithHandlers.forEach((node: any) => {
          updateNodeInternals(node.id);
        });

        const currentPage = pagesRef.current.find(
          (p) => (p.page_uuid || p.id) === activeTabIdRef.current,
        );

        setTimeout(() => {
          if (reactFlowInstanceRef.current) {
            if (initialLoadRef.current) {
              initialLoadRef.current = false;
            } else if (currentPage?.viewport) {
              reactFlowInstanceRef.current.setViewport(currentPage.viewport);
            }
          }
          setIsReady(true);
          setIsSwitchingPage(false);
        }, 150);
      });
    },
    onError: (error) => {
      setIsSwitchingPage(false);
      toast.error(error.message);
    },
  });

  const refetchPageData = useCallback(() => {
    getPageData({
      variables: {
        page_uuid: activeTabId,
        flow_id: data.flow_id,
        version_id: data.version_id,
      },
    });
  }, [activeTabId, data.flow_id, data.version_id, getPageData]);

  const handleSwitchPage = useCallback(
    async (targetTabId: string) => {
      if (targetTabId === activeTabId) return;
      setIsSwitchingPage(true);

      const currentViewport = reactFlowInstance?.getViewport();
      setPages((prev) =>
        prev.map((p) =>
          (p.page_uuid || p.id) === activeTabId
            ? {
                ...p,
                nodes: nodesRef.current,
                edges: edgesRef.current,
                viewport: currentViewport,
                history: historyRef.current,
                redoStack: redoStackRef.current,
              }
            : p,
        ),
      );

      const targetPage = pagesRef.current.find(
        (p) => (p.page_uuid || p.id) === targetTabId,
      );

      if (targetPage?.nodes && targetPage.nodes.length > 0) {
        const nodesWithHandlers = attachHandlersToNodes(targetPage.nodes);
        setNodes(nodesWithHandlers);
        setEdges(targetPage.edges || []);
        setHistory(targetPage.history || []);
        setRedoStack(targetPage.redoStack || []);

        if (targetPage.viewport && reactFlowInstance) {
          reactFlowInstance.setViewport(targetPage.viewport);
        }

        setActiveTabId(targetTabId);
        setTimeout(() => setIsSwitchingPage(false), 100);
      } else {
        try {
          const { data: pageData } = await client.query({
            query: GET_WORKFLOW_PAGE,
            variables: {
              flow_id: data.flow_id,
              version_id: data.version_id,
              page_uuid: targetTabId,
            },
            fetchPolicy: "network-only",
          });

          const result = pageData?.getWorkflowPage;

          if (result) {
            let nodeData = (result?.nodes ?? [])?.map(frameNodeData) ?? [];
            const edgeData = (result?.edges ?? [])?.map(frameEdgeData) ?? [];

            nodeData = GroupStateRehydrationManager.rehydrateNodes(nodeData);
            const firstPageId = pages[0]?.page_uuid || pages[0]?.id;
            const isFirstPage = targetTabId === firstPageId;

            if (isFirstPage) {
              // Ensure Start node exists on the first page
              if (!nodeData.some((n: any) => n.type === "start")) {
                nodeData.unshift({
                  id: "node_1",
                  type: "start",
                  position: { x: 250, y: 150 },
                  data: { label: "", nodeId: uuidv4() },
                  deletable: false,
                });
              }
              // Ensure Global Properties node exists on the first page
              if (
                !nodeData.some(
                  (n: any) =>
                    n.id === "global-properties" || n.type === "properties",
                )
              ) {
                nodeData.push({ ...defaultGlobalNode });
              }
            } else if (nodeData.length === 0) {
              // Entry point for sub-pages
              nodeData = [
                {
                  id: `node_entry_${targetTabId}`,
                  type: "pageentry",
                  position: { x: 250, y: 150 },
                  data: { label: "Page Entry" },
                },
              ];
            }

            nodeData.sort((a: any, b: any) => {
              if (!a.parentNode && b.parentNode) return -1;
              if (a.parentNode && !b.parentNode) return 1;
              return 0;
            });

            const nodesWithHandlers = attachHandlersToNodes(nodeData);

            const nodesWithHighlight =
              highlightedUnnamedNodeIds.size > 0
                ? nodesWithHandlers.map((n: any) =>
                    applyUnnamedHighlight(n, highlightedUnnamedNodeIds),
                  )
                : nodesWithHandlers;

            setNodes(nodesWithHighlight);
            setEdges(edgeData);
            setHistory(targetPage?.history || []);
            setRedoStack(targetPage?.redoStack || []);

            const updatedPages = pagesRef.current.map((p) =>
              (p.page_uuid || p.id) === targetTabId
                ? {
                    ...p,
                    nodes: [...nodesWithHighlight],
                    edges: edgeData,
                  }
                : p,
            );
            setPages(updatedPages);
            pagesRef.current = updatedPages;

            if (reactFlowInstance) {
              if (targetPage?.viewport) {
                reactFlowInstance.setViewport(targetPage.viewport);
              }
            }

            setActiveTabId(targetTabId);
          }
        } catch (e: any) {
          console.error("Error switching page:", e);
          toast.error("Failed to load page data");
        } finally {
          setTimeout(() => {
            setIsSwitchingPage(false);
          }, 100);
        }
      }
    },
    [
      activeTabId,
      reactFlowInstance,
      attachHandlersToNodes,
      setEdges,
      setNodes,
      setHistory,
      setRedoStack,
      client,
      data.flow_id,
      data.version_id,
      pages,
      highlightedUnnamedNodeIds,
      applyUnnamedHighlight,
    ],
  );

  useEffect(() => {
    const syncPage = async () => {
      if (isPreviewOpen && previewPath.length > 0) {
        const lastNodeId = previewPath[previewPath.length - 1].nodeId;
        const isOnCurrentPage = nodes.some((n) => n.id === lastNodeId);

        if (!isOnCurrentPage) {
          const targetPage = pages.find(
            (p) =>
              (p.node_uuids || []).includes(lastNodeId) ||
              (p.nodes || []).some((n: any) => n.id === lastNodeId),
          );
          if (targetPage) {
            const targetTabId = targetPage.page_uuid || targetPage.id;
            await handleSwitchPage(targetTabId);
          }
        }
      }
    };
    syncPage();
  }, [previewPath, isPreviewOpen, nodes, pages, handleSwitchPage]);

  const handleCreateDraftPage = useCallback(
    async (page_uuid: string, page_name: string) => {
      try {
        const result = await createDraftPage({
          variables: {
            flowId: Number(data.flow_id),
            versionId: Number(data.version_id),
            pageName: page_name,
          },
        });
        return result?.data?.createDraftPage?.id;
      } catch (e) {
        console.error(e);
        return false;
      }
    },
    [createDraftPage, data.flow_id, data.version_id],
  );

  const handleNodeDoubleClick = useCallback(
    async (e: any, node: any) => {
      if (selectedNode) return;
      e.preventDefault();
      e.stopPropagation();

      if (clickTimeoutRef.current) {
        clearTimeout(clickTimeoutRef.current);
        clickTimeoutRef.current = null;
      }

      const type = (node.type || "").toLowerCase();

      if (["pageconnector", "symbolic"].includes(type)) {
        let targetId = null;

        if (type === "pageconnector") {
          targetId =
            node.data?.targetPageEntryId ||
            node.data?.mappedNodeId ||
            node.data?.targetNodeId;
        } else if (type === "symbolic") {
          targetId = node.data?.selectedNodeId;
        }

        if (targetId) {
          const existingNode = allNodes.find((n) => n.id === targetId);

          if (existingNode) {
            handleNodeSearch(targetId);
          } else {
            const foundPage = pages.find(
              (p) =>
                (p.node_uuids || []).includes(targetId) ||
                (p.nodes || []).some((n: any) => n.id === targetId),
            );

            if (foundPage) {
              const foundPageId = foundPage.page_uuid || foundPage.id;
              setNodes([]);
              setEdges([]);
              setHistory([]);
              setRedoStack([]);
              setSelectedNode(null);
              setFormData({});
              setTargetNodeIdToZoom(targetId);
              handleSwitchPage(foundPageId);
            } else {
              toast.warning("Target node not found in any page.");
            }
          }
        }
      }
    },
    [
      allNodes,
      pages,
      handleNodeSearch,
      handleSwitchPage,
      setTargetNodeIdToZoom,
      setNodes,
      setEdges,
      setHistory,
      setRedoStack,
      setSelectedNode,
      setFormData,
      selectedNode,
    ],
  );

  const handleDeleteDraftPage = useCallback(
    async (page_id: number) => {
      try {
        const result = await deleteDraftPage({
          variables: {
            flowId: Number(data.flow_id),
            versionId: Number(data.version_id),
            pageId: Number(page_id),
          },
        });
        return result?.data?.deleteDraftPage?.success;
      } catch (e) {
        console.error(e);
        return false;
      }
    },
    [data.flow_id, data.version_id, deleteDraftPage],
  );

  const handleAddPage = useCallback(async () => {
    if (isLockedVersion) return; // read-only lock
    const currentPages = pagesRef.current;
    const existingNames = currentPages.map((p) =>
      (p.page_name || p.name || "").toLowerCase().trim(),
    );
    const deletedLower = deletedPageNames.map((n) => n.toLowerCase());

    let counter = currentPages.length + 1;
    while (
      existingNames.includes(`page ${counter}`) ||
      deletedLower.includes(`page ${counter}`) ||
      pendingPageNamesRef.current.has(`page ${counter}`)
    ) {
      counter++;
    }
    const page_name = `Page ${counter}`;

    pendingPageNamesRef.current.add(`page ${counter}`);

    const page_uuid = `page-${uuidv4()}`;

    try {
      const response = await handleCreateDraftPage(page_uuid, page_name);
      if (!response) return;

      const currentViewport = reactFlowInstance?.getViewport();

      const isFirst = currentPages.length === 0;
      const initialNodes = isFirst
        ? [
            {
              id: "node_1",
              type: "start",
              position: { x: 250, y: 150 },
              data: { label: "", nodeId: uuidv4() },
              deletable: false,
            },
            { ...defaultGlobalNode },
          ]
        : [
            {
              id: `node_entry_${page_uuid}`,
              type: "pageentry",
              position: { x: 250, y: 150 },
              data: { label: "Page Entry" },
            },
          ];

      const newPage = {
        page_uuid,
        page_name,
        page_id: response,
        id: response,
        nodes: initialNodes,
        edges: [],
      };

      setPages((prev) => {
        const updated = prev.map((p) =>
          (p.page_uuid || p.id) === activeTabId
            ? {
                ...p,
                nodes: nodesRef.current,
                edges: edgesRef.current,
                viewport: currentViewport,
                history: historyRef.current,
                redoStack: redoStackRef.current,
              }
            : p,
        );
        const nextPages = [...updated, newPage];
        const pageOrder = nextPages.map((p) => p.page_uuid || p.id);
        const newMeta = { ...globals, page_order: pageOrder };
        setGlobals(newMeta);
        saveVersionMetaDraft({
          variables: {
            versionId: Number(data.version_id),
            metaJson: newMeta,
          },
        }).catch((err: any) =>
          console.error("Failed to save page order after adding page", err),
        );

        return nextPages;
      });

      setActiveTabId(page_uuid);
      const nodesWithHandlers = attachHandlersToNodes(initialNodes);
      setNodes(nodesWithHandlers);
      setEdges([]);

      initialNodes.forEach((node: any) => {
        const nodePayload = {
          nodeUuid: node.id,
          nodeName: node.data?.label || node.type || "Node",
          nodeJson: {
            type: node.type,
            position: node.position,
            data: node.data,
          },
          pageId: response,
          flowId: Number(data?.flow_id),
          versionId: Number(data?.version_id),
        };
        saveDraftNode({ variables: nodePayload }).catch((err: any) =>
          console.error(`Failed to save initial node ${node.id}`, err),
        );
      });
      setHistory([]);
      setRedoStack([]);
      setSelectedNode(null);
      setFormData({});

      // Silently create the initial page — no toast needed on auto-create
    } finally {
      pendingPageNamesRef.current.delete(`page ${counter}`);
    }
  }, [
    deletedPageNames,
    handleCreateDraftPage,
    reactFlowInstance,
    attachHandlersToNodes,
    setNodes,
    setEdges,
    data.flow_id,
    data.version_id,
    saveDraftNode,
    globals,
    saveVersionMetaDraft,
    activeTabId,
    isLockedVersion,
  ]);

  const isFlowEmptyRef = useRef(!data?.pages || data.pages.length === 0);

  useEffect(() => {
    if (isFlowEmptyRef.current) {
      isFlowEmptyRef.current = false;
      handleAddPage();
    }
  }, [handleAddPage]);

  const handleUpdatePageName = useCallback(
    async (id: string, newName: string) => {
      if (isLockedVersion) return; // read-only lock
      try {
        const targetPage = pages?.find(
          (p: any) => (p.page_uuid || p.id) === id,
        );
        const pageId = targetPage?.page_id || targetPage?.id;
        if (pageId) {
          await saveDraftPage({
            variables: {
              flowId: Number(data.flow_id),
              versionId: Number(data.version_id),
              pageId: Number(pageId),
              pageName: newName,
            },
          });
        }
        setPages((prev) =>
          prev.map((p) =>
            (p.page_uuid || p.id) === id
              ? { ...p, name: newName, page_name: newName }
              : p,
          ),
        );
      } catch (e: any) {
        toast.error(e.message);
      }
    },
    [
      data.flow_id,
      data.version_id,
      saveDraftPage,
      isLockedVersion,
      pages,
      setPages,
    ],
  );

  const handleRemovePage = useCallback(
    async (e: React.MouseEvent, tabId: string) => {
      e.stopPropagation();
      if (isLockedVersion) return; // read-only lock
      if (pages.length <= 1) return;

      const tabIndex = pages.findIndex((p) => (p.page_uuid || p.id) === tabId);
      if (tabIndex === 0) {
        toast.error("The Start page cannot be deleted.");
        return;
      }

      const page = pages.find((p) => (p.page_uuid || p.id) === tabId);
      if (!page) return;

      const result = await Swal.fire({
        title: "Are you sure?",
        text: `You are about to delete "${page.page_name || page.name}". This action cannot be undone!`,
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#d33",
        cancelButtonColor: "#3085d6",
        confirmButtonText: "Yes, delete it!",
      });

      if (result.isConfirmed) {
        const pageDbId = page.page_id || page.id;
        let success = true;
        if (pageDbId) {
          success = await handleDeleteDraftPage(pageDbId);
        }
        if (success) {
          const pageName = page.page_name || page.name || "";
          setDeletedPageNames((prev) => [...prev, pageName]);

          const remaining = pages.filter(
            (p) => (p.page_uuid || p.id) !== tabId,
          );
          setPages(remaining);
          pagesRef.current = remaining;
          const pageOrder = remaining.map((p) => p.page_uuid || p.id);
          const newMeta = { ...globals, page_order: pageOrder };
          setGlobals(newMeta);
          saveVersionMetaDraft({
            variables: {
              versionId: Number(data.version_id),
              metaJson: newMeta,
            },
          }).catch((err: any) =>
            console.error("Failed to save page order after removing page", err),
          );

          if (activeTabId === tabId) {
            const firstPage = remaining[0];
            const firstPageId = firstPage?.page_uuid || firstPage?.id || "";
            setSelectedNode(null);
            setFormData({});
            if (firstPageId) {
              handleSwitchPage(firstPageId);
            }
          }
          toast.success("Page deleted successfully");
        } else {
          toast.error("Failed to delete page");
        }
      }
    },
    [
      pages,
      activeTabId,
      handleDeleteDraftPage,
      globals,
      setGlobals,
      saveVersionMetaDraft,
      data.flow_id,
      data.version_id,
      handleSwitchPage,
      setSelectedNode,
      setFormData,
      isLockedVersion,
    ],
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      if (isLockedVersion) return; // read-only lock
      const { active, over } = event;
      if (!over || active.id === over.id) return;

      const oldIndex = pages.findIndex(
        (p) => (p.page_uuid || p.id) === active.id,
      );
      const newIndex = pages.findIndex(
        (p) => (p.page_uuid || p.id) === over.id,
      );
      // Prevent reordering of the first (Start) page
      if (oldIndex <= 0 || newIndex <= 0) return;

      const newPages = arrayMove(pages, oldIndex, newIndex);
      setPages(newPages);
      const pageOrder = newPages.map((p) => p.page_uuid || p.id);
      const newMeta = { ...globals, page_order: pageOrder };
      setGlobals(newMeta);

      saveVersionMetaDraft({
        variables: {
          versionId: Number(data.version_id),
          metaJson: newMeta,
        },
      }).catch((err: any) =>
        console.error("Failed to save page order in version_meta", err),
      );
    },
    [
      pages,
      setPages,
      globals,
      setGlobals,
      saveVersionMetaDraft,
      data.flow_id,
      data.version_id,
      isLockedVersion,
    ],
  );

  const { data: languagesData } = useQuery(GET_LANGUAGES, {
    variables: { limit: 500 },
    fetchPolicy: "network-only",
  });

  const fixLanguage = useCallback((ivrJson: any, languagesData: any) => {
    const flowKey = ivrJson?.IVRFlow
      ? "IVRFlow"
      : ivrJson?.DigitalFlow
        ? "DigitalFlow"
        : null;
    if (!flowKey || !ivrJson[flowKey]?.FlowNodes?.Pages) return ivrJson;

    const languages = languagesData?.languages?.languages || [];

    const getLanguageCode = (
      languageValue: string | number | undefined,
    ): string => {
      if (!languageValue) return "";
      const valueStr = String(languageValue).trim();

      const lang = languages.find(
        (l: any) =>
          String(l.id) === valueStr ||
          l.language_code === valueStr ||
          l.name === valueStr,
      );

      return lang?.language_code || lang?.code || valueStr;
    };

    const fixOverrideKeys = (overrides: any) => {
      if (!overrides || typeof overrides !== "object") return overrides;
      const fixed: any = {};
      Object.entries(overrides).forEach(([key, value]) => {
        const lang = languages.find(
          (l: any) =>
            String(l.id) === String(key) ||
            l.language_code === key ||
            l.name === key,
        );
        const newKey = lang?.language_code || lang?.code || key;

        const cleanedValue = Array.isArray(value)
          ? value.map((item: any) => {
              if (typeof item === "string") return item.replace(/^\d+-/, "");
              if (
                item &&
                typeof item === "object" &&
                typeof item.prompt === "string"
              ) {
                return { ...item, prompt: item.prompt.replace(/^\d+-/, "") };
              }
              return item;
            })
          : value;

        fixed[newKey] = cleanedValue;
      });
      return fixed;
    };

    Object.values(ivrJson[flowKey!].FlowNodes.Pages).forEach((page: any) => {
      if (page.nodes && Array.isArray(page.nodes)) {
        page.nodes.forEach((node: any) => {
          if (
            node.language &&
            (node.type === "Announcement" ||
              node.type === "Menu" ||
              node.type === "Collect")
          ) {
            node.language = getLanguageCode(node.language);
          }

          if (node.overrides) node.overrides = fixOverrideKeys(node.overrides);

          if (node.noInputLanguage) {
            node.noInputLanguage = getLanguageCode(node.noInputLanguage);
          }
          if (node.noMatchLanguage) {
            node.noMatchLanguage = getLanguageCode(node.noMatchLanguage);
          }
          if (node.maxTriesLanguage) {
            node.maxTriesLanguage = getLanguageCode(node.maxTriesLanguage);
          }

          if (node.noInputOverrides)
            node.noInputOverrides = fixOverrideKeys(node.noInputOverrides);
          if (node.noMatchOverrides)
            node.noMatchOverrides = fixOverrideKeys(node.noMatchOverrides);
          if (node.maxTriesOverrides)
            node.maxTriesOverrides = fixOverrideKeys(node.maxTriesOverrides);
        });
      }
    });
    return ivrJson;
  }, []);

  const { data: allAudioFilesData } = useQuery(GET_ALL_AUDIO_FILES, {
    variables: {
      workspace_id: data?.workspace_id,
      limit: 2000,
    },
    skip: !data?.workspace_id,
    fetchPolicy: "network-only",
  });

  const audioFilesMap = useMemo(() => {
    const map = new Map<string, string>();
    if (allAudioFilesData?.audioFiles?.list) {
      allAudioFilesData.audioFiles.list.forEach((f: any) => {
        const key = `${f.file_name}-${String(f.language_id)}`;
        map.set(key, f.file_path);
      });
    }
    return map;
  }, [allAudioFilesData]);

  const { data: nodePropertiesData } = useQuery(GET_NODE_PROPERTIES, {
    variables: { propertyType: null },
    fetchPolicy: "network-only",
  });

  const buildExportData = useCallback(
    (providedPages?: any[]) => {
      const cleanNodesForSerialization = (nodesList: any[]) => {
        return nodesList.map((n) => ({
          id: n.id,
          type: n.type,
          position: n.position,
          width: n.width,
          height: n.height,
          zIndex: n.zIndex,
          parentNode: n.parentNode,
          extent: n.extent,
          style: n.style,
          hidden: n.hidden,
          draggable: n.draggable,
          selectable: n.selectable,
          deletable: n.deletable,
          data: { ...n.data, type: n.type },
        }));
      };

      const sourcePages = providedPages || pages;

      const tabs = sourcePages.map((p) =>
        (p.page_uuid || p.id) === activeTabId ? { ...p, nodes, edges } : p,
      );

      const languagesWithIds = languagesData?.languages?.languages || [];

      const pagesPayload = tabs.map((t) => ({
        id: t.page_uuid || t.id,
        name: t.page_name || t.name,
        nodes: cleanNodesForSerialization(t.nodes || []),
        edges: t.edges || [],
      }));

      const globalPropertiesNode = nodes.find(
        (n) => n.id === "global-properties" || n.type === "properties",
      );

      const cleanedGlobalProps = globals?.data
        ? { ...globals, id: globals.id || "global-properties" }
        : globalPropertiesNode
          ? cleanNodesForSerialization([globalPropertiesNode])[0]
          : { data: {} };

      const flatNodes: any[] = [];
      const flatEdges: any[] = [];

      pagesPayload.forEach((p) => {
        flatNodes.push(...p.nodes);
        flatEdges.push(...p.edges);
      });

      if (
        cleanedGlobalProps &&
        "id" in cleanedGlobalProps &&
        cleanedGlobalProps.id
      ) {
        if (!flatNodes.find((n) => n.id === cleanedGlobalProps.id)) {
          flatNodes.push(cleanedGlobalProps);
        }
      }

      const raw = getExportJsonV2(
        flatNodes,
        flatEdges,
        {
          languages: {
            languages: languagesWithIds,
          },
        },
        tabs,
        audioFilesMap,
        nodePropertiesData?.getNodeProperties?.nodeProperties || [],
        [],
      );

      const General = {
        FlowId: data?.flow_id || 0,
        FlowName: data?.flow_name || "",
        FlowVersion: data?.version_name || "",
        AudioGroup: cleanedGlobalProps?.data?.audioGroupLabel || "",
        Language: (cleanedGlobalProps?.data?.languages || []).map(
          (l: any) => l.name,
        ),
        LanguageCode: (cleanedGlobalProps?.data?.languages || [])
          .map((l: any) => l.code)
          .join(","),
        DefaultLanguage: cleanedGlobalProps?.data?.defaultLanguage?.code || "",
      };

      const Global: any = {};
      (cleanedGlobalProps?.data?.dynamicFields || []).forEach((f: any) => {
        Global[f.field] = f.value;
      });

      const Session: any = {};
      (cleanedGlobalProps?.data?.callVariables || []).forEach((f: any) => {
        Session[f.field] = f.value;
      });

      const flowData = {
        pages: pagesPayload,
        settings: {
          languages: cleanedGlobalProps?.data?.languages || [],
          audioGroup: cleanedGlobalProps?.data?.audioGroupLabel
            ? {
                id: cleanedGlobalProps?.data?.audioGroupId,
                label: cleanedGlobalProps?.data?.audioGroupLabel,
              }
            : null,
          settingsType:
            cleanedGlobalProps?.data?.settingsType || "IVR Flow Settings",
          defaultLanguage: cleanedGlobalProps?.data?.defaultLanguage || null,
          digitalLanguages: cleanedGlobalProps?.data?.digitalLanguages || [],
          digitalDefaultLanguage:
            cleanedGlobalProps?.data?.digitalDefaultLanguage || null,
        },
        viewport: reactFlowInstance
          ? reactFlowInstance.getViewport()
          : { x: 0, y: 0, zoom: 1 },
        activeTabId,
        isTurboDark,
        globalProperties: cleanedGlobalProps,
      };

      const isDigitalFlow = Number(data?.workflow_type_id) === 2;
      const flowRootKey = isDigitalFlow ? "DigitalFlow" : "IVRFlow";
      const ivr_json = {
        [flowRootKey]: {
          General,
          Global,
          Session,
          ...(raw.IVRFlow.EventHandler
            ? { EventHandler: raw.IVRFlow.EventHandler }
            : {}),
          FlowNodes: raw.IVRFlow.FlowNodes,
        },
      };

      return { flowData, ivr_json };
    },
    [
      pages,
      nodes,
      edges,
      activeTabId,
      isTurboDark,
      languagesData,
      data,
      globals,
      audioFilesMap,
      nodePropertiesData,
      reactFlowInstance,
    ],
  );

  const handleExport = useCallback(async () => {
    try {
      const { data: fullData } = await client.query({
        query: GET_FULL_WORKFLOW,
        variables: {
          flowId: Number(data.flow_id),
          versionId: Number(data.version_id),
        },
        fetchPolicy: "network-only",
      });
      const canvasData = fullData?.workflowCanvas;
      const allFetchedPages = canvasData?.pages || [];
      const allFetchedNodes = canvasData?.nodes || [];
      const allFetchedEdges = canvasData?.edges || [];

      const allPages = pages.map((p) => {
        const isCurrent = (p.page_uuid || p.id) === activeTabId;
        if (isCurrent) return { ...p, nodes, edges };

        const pageId = String(p.id || p.page_id);
        const pageNodes = allFetchedNodes
          .filter((n: any) => String(n.page_id) === pageId)
          .map(frameNodeData);
        const pageEdges = allFetchedEdges
          .filter((e: any) => String(e.page_id) === pageId)
          .map(frameEdgeData);

        return {
          ...p,
          nodes: GroupStateRehydrationManager.rehydrateNodes(pageNodes),
          edges: pageEdges,
        };
      });

      const { flowData, ivr_json } = buildExportData(allPages);
      const fixedJson = fixLanguage(ivr_json, languagesData);

      const flowJsonFilename = `${data?.flow_name || "workflow"}.json`;
      const zip = new JSZip();
      zip.file(flowJsonFilename, JSON.stringify(fixedJson, null, 2));
      zip.file("raw.json", JSON.stringify(flowData, null, 2));

      const content = await zip.generateAsync({ type: "blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(content);
      a.download = `${data?.flow_name || "workflow"}_export.zip`;
      a.click();
      toast.success("Export completed successfully");
    } catch (error: any) {
      toast.error("Export failed: " + error.message);
    }
  }, [
    buildExportData,
    fixLanguage,
    languagesData,
    data?.flow_name,
    pages,
    activeTabId,
    nodes,
    edges,
    client,
    data?.flow_id,
    data?.version_id,
  ]);

  const { handleImport } = useImportJson({
    flow_id: data?.flow_id as string,
    version_id: data?.version_id as string,
    nodes,
    importWorkflowDraft,
    onImportComplete: useCallback(
      (newPages: any[], version_meta?: any) => {
        if (!newPages || newPages.length === 0) return;

        setPages(newPages);
        if (version_meta) {
          setGlobals(version_meta);
        }
        const firstPage = newPages[0];
        const firstPageId = firstPage.page_uuid || firstPage.page_id;
        setActiveTabId(firstPageId);

        getPageData({
          variables: {
            flow_id: data?.flow_id,
            version_id: data?.version_id,
            page_uuid: firstPageId,
          },
        });

        Swal.fire({
          title: "Import Successful",
          html: `
            <div style="text-align: left;">
              <p>The workflow has been imported successfully.</p>
              <ul style="list-style-type: none; padding: 0;">
                <li>✅ <b>${newPages.length}</b> Pages added</li>
                <li>✅ Global properties updated</li>
                <li>✅ State re-synchronized</li>
              </ul>
            </div>
          `,
          icon: "success",
          confirmButtonText: "Great!",
        });
      },
      [
        setPages,
        setGlobals,
        setActiveTabId,
        getPageData,
        data?.flow_id,
        data?.version_id,
      ],
    ),
  });

  const frameVersionMetaData = useCallback(
    (meta: any) => {
      try {
        const { id, type, position, data: metaData, page_order } = meta;
        return {
          meta_json: {
            id,
            type: type,
            position,
            data: {
              ...metaData,
            },
            page_order,
          },
          page_id:
            pages?.find((p: any) => (p.page_uuid || p.id) === activeTabId)
              ?.page_id ||
            pages?.find((p: any) => (p.page_uuid || p.id) === activeTabId)?.id,
          flow_id: data?.flow_id,
          version_id: data?.version_id,
        };
      } catch (e: any) {
        toast.error(e.message);
      }
    },
    [activeTabId, data?.flow_id, data?.version_id, pages],
  );

  const handleEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      if (isLockedVersion) return; // read-only lock
      let snapshotTaken = false;
      changes.forEach((change) => {
        switch (change.type) {
          case "remove":
            if (!snapshotTaken) {
              takeSnapshot();
              snapshotTaken = true;
            }
            handleRemoveEdge(change);
            break;
          default:
            break;
        }
      });

      setEdges((eds) => applyEdgeChanges(changes, eds));
    },
    [handleRemoveEdge, takeSnapshot, setEdges, isLockedVersion],
  );

  const handleFormChange = useCallback(
    (key: string, value: any) => {
      setFormData((prev: any) => ({ ...prev, [key]: value }));

      if ((key === "loopNoInput" || key === "loopNoMatch") && value === true) {
        const handleId = key === "loopNoInput" ? "no_input" : "no_match";
        setEdges((eds) => {
          const edgesToRemove = eds.filter(
            (e) => e.source === selectedNode?.id && e.sourceHandle === handleId,
          );
          if (edgesToRemove.length > 0) {
            edgesToRemove.forEach((edge) => {
              handleRemoveEdge({ type: "remove", id: edge.id } as any);
            });
            return eds.filter(
              (e) =>
                !(e.source === selectedNode?.id && e.sourceHandle === handleId),
            );
          }
          return eds;
        });
      }

      if (
        selectedNode?.id === "global-properties" ||
        selectedNode?.type === "properties"
      ) {
        setGlobals((prev: any) => ({
          ...prev,
          data: {
            ...prev.data,
            [key]: value,
          },
        }));
      }
    },
    [selectedNode, setGlobals, setEdges, handleRemoveEdge],
  );

  const handleCancel = useCallback(() => {
    setSelectedNode(null);
  }, []);

  const handleGlobalsSave = useCallback(
    async (meta: any) => {
      try {
        const mergedMeta = { ...globals, ...meta };
        const metaData = frameVersionMetaData(mergedMeta);
        const globalsJson = {
          ...(metaData?.meta_json || {}),
          page_order: pages.map((p: any) => p.page_uuid || p.id),
          viewport: reactFlowInstance?.getViewport(),
          activeTabId,
        };
        const versionId = Number(metaData?.version_id || data?.version_id);
        const flowId = Number(metaData?.flow_id || data?.flow_id);
        await Promise.all([
          saveVersionMetaDraft({
            variables: {
              versionId,
              metaJson: globalsJson,
            },
          }),
          saveGlobalsDraft({
            variables: {
              flowId,
              versionId,
              globalsJson,
            },
          }),
        ]);
        setGlobals(mergedMeta);
        setNodes((nds) =>
          nds.map((n) => (n.id === meta.id ? { ...n, ...meta } : n)),
        );
        setSelectedNode(null);
      } catch (e: any) {
        toast.error(e.message);
      }
    },
    [
      globals,
      frameVersionMetaData,
      saveVersionMetaDraft,
      saveGlobalsDraft,
      setNodes,
      setGlobals,
      pages,
      reactFlowInstance,
      activeTabId,
      data?.flow_id,
      data?.version_id,
    ],
  );

  const handleSave = useCallback(async () => {
    if (isLockedVersion) return; // read-only lock
    if (!selectedNode) return;
    const nodeDetails = nodes?.find((n: any) => n.id === selectedNode.id);

    if (
      selectedNode.type?.toLowerCase() === "properties" ||
      selectedNode.id === "global-properties"
    )
      return handleGlobalsSave({
        ...selectedNode,
        ...nodeDetails,
        data: { ...nodeDetails?.data, ...formData },
      });

    const newName = formData.nodeName?.trim();
    const type = selectedNode.type?.toLowerCase();
    const isExcluded = [
      "properties",
      "pageconnector",
      "symbolic",
      "pageentry",
    ].includes(type || "");

    if (newName && !isExcluded) {
      let isDuplicate = false;

      if (
        nodes.some(
          (n: any) =>
            n.id !== selectedNode.id &&
            n.type !== "pageentry" &&
            (n.data?.label === newName || n.data?.nodeName === newName),
        )
      ) {
        isDuplicate = true;
      }
      if (!isDuplicate) {
        pages.forEach((p) => {
          if ((p.page_uuid || p.id) === activeTabId) return;

          const pNodes = p.nodes || [];

          if (
            pNodes.some((n: any) => {
              const labelFramed = n.data?.label || n.data?.nodeName;
              const labelRaw =
                n.node_json?.data?.label || n.node_json?.data?.nodeName;

              const nameToCheck = labelFramed || labelRaw;
              const nid = n.id || n.node_uuid;
              if (nid === selectedNode.id) return false;

              const nType = n.type || n.node_json?.type || "";
              if (nType.toLowerCase() === "pageentry") return false;

              return nameToCheck === newName;
            })
          ) {
            isDuplicate = true;
          }
        });
      }

      if (isDuplicate) {
        toast.error(
          `Node name "${newName}" already exists. Please use a unique name.`,
        );
        return;
      }
    }

    const updatedNodeData = {
      ...nodeDetails?.data,
      ...formData,
      label: formData.nodeName,
    };

    const nodeData = frameApiNodeData({
      ...nodeDetails,
      data: updatedNodeData,
    });

    if (nodeData) {
      await saveDraftNode({ variables: nodeData });
    }
    takeSnapshot();

    setNodes((nds) =>
      nds.map((n) => {
        if (n.id === selectedNode.id) {
          const hasName = formData.nodeName?.trim();
          const currentClassName = n.className || "";
          const newClassName = hasName
            ? currentClassName.replace("unnamed-node-highlight", "").trim()
            : currentClassName;
          return { ...n, className: newClassName, data: updatedNodeData };
        }
        return n;
      }),
    );
    setSelectedNode(null);
  }, [
    activeTabId,
    formData,
    frameApiNodeData,
    handleGlobalsSave,
    nodes,
    pages,
    saveDraftNode,
    selectedNode,
    setNodes,
    takeSnapshot,
    isLockedVersion,
  ]);

  const isValidConnection = useCallback(
    (connection: Connection | Edge) => {
      const hasExistingSourceEdge = edges.some(
        (edge) =>
          edge.source === connection.source &&
          edge.sourceHandle === connection.sourceHandle &&
          nodes.some((n) => n.id === edge.target),
      );

      if (hasExistingSourceEdge) {
        return false;
      }

      return true;
    },
    [edges, nodes],
  );

  const onConnect = useCallback(
    (params: Connection | Edge) => {
      if (isLockedVersion || selectedNode) return; // read-only lock or sidebar open
      const sourceNode = nodes.find((n) => n.id === params.source);
      let label = "";
      if (sourceNode?.type === "menu") {
        if (
          params.sourceHandle &&
          !["No input", "No match", "Max Tries"].includes(params.sourceHandle)
        ) {
          label = params.sourceHandle;
        }
      }

      const edgeParams = {
        ...params,
        label,
        className: "designer-workflow-edge",
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: "var(--primary-theme-color)",
        },
      };
      takeSnapshot();
      handleAddEdge(edgeParams);

      setEdges((eds) => addEdge(edgeParams, eds));
    },
    [
      handleAddEdge,
      nodes,
      setEdges,
      takeSnapshot,
      isLockedVersion,
      selectedNode,
    ],
  );

  const onDragOver = useCallback(
    (event: React.DragEvent) => {
      if (selectedNode) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
    },
    [selectedNode],
  );

  const onDrop = useCallback(
    async (event: React.DragEvent) => {
      event.preventDefault();
      if (isLockedVersion || selectedNode) return; // read-only lock or sidebar open
      const type = event.dataTransfer
        .getData("application/reactflow")
        ?.toLowerCase();
      if (typeof type === "undefined" || !type) return;

      if (!reactFlowInstance) {
        console.warn("ReactFlow instance not ready");
        return;
      }

      try {
        const position = reactFlowInstance.screenToFlowPosition({
          x: event.clientX,
          y: event.clientY,
        });

        let label = "";
        if (type === "pageentry") {
          const entryCount = nodes.filter(
            (n: any) => n.type === "pageentry",
          ).length;
          label = `Page Entry ${entryCount + 1}`;
        }

        const newNodeId = `node_${uuidv4()}`;
        const newNode: any = {
          id: newNodeId,
          type: type,
          position,
          data: {
            label: label,
            nodeId: uuidv4(),
            onLabelChange: handleNodeLabelChange,
            onNotesChange: handleNodeNotesChange,
            onAddNote: () => handleOpenNotes(newNodeId),
            onEdit: (n: any) =>
              handleNodeClick(
                null,
                n ||
                  reactFlowInstanceRef.current?.getNode(newNodeId) ||
                  newNode,
              ),
            onDelete: (id: string) => {
              const nodeId = id || newNode.id;
              handleRemoveNode({ id: nodeId } as any);
              setNodes((nds) => nds.filter((n) => n.id !== nodeId));
            },
            onCopy: () =>
              handlePasteNode(
                reactFlowInstanceRef.current?.getNode(newNodeId) || newNode,
              ),
          },
        };

        takeSnapshot();
        setNodes((nds) => nds.concat(newNode));

        try {
          await handleAddNode(newNode);
        } catch (err) {
          console.error("Error adding node on drop (backend):", err);
        }
      } catch (error) {
        console.error("Error in onDrop handler:", error);
      }
    },
    [
      reactFlowInstance,
      handleNodeLabelChange,
      handleNodeNotesChange,
      handleOpenNotes,
      handleNodeClick,
      handleRemoveNode,
      handlePasteNode,
      handleAddNode,
      nodes,
      setNodes,
      takeSnapshot,
      isLockedVersion,
      selectedNode,
    ],
  );

  const handleCopyChatUrl = useCallback(async () => {
    if (!data?.flow_id) {
      toast.error("Error: Chat ID is missing.");
      return;
    }
    const success = await copyChatUrlToClipboard(
      data.flow_id,
      "/external-chat/",
    );
    if (success) {
      toast.success("Chat URL copied to clipboard!");
    } else {
      toast.error("Failed to copy URL. Please try manually.");
    }
  }, [data?.flow_id]);

  const loadAllPages = useCallback(async () => {
    const currentPages = pagesRef.current;
    const unloadedPages = currentPages.filter(
      (p) => !p.nodes || p.nodes.length === 0,
    );
    if (unloadedPages.length === 0) return currentPages;

    const updatedPages = [...currentPages];

    // Optimize: Fetch all pages in a single call if multiple pages are missing
    if (unloadedPages.length > 1) {
      try {
        const { data: fullData } = await client.query({
          query: GET_FULL_WORKFLOW,
          variables: {
            flowId: Number(data.flow_id),
            versionId: Number(data.version_id),
          },
          fetchPolicy: "network-only",
        });

        const canvas = fullData?.workflowCanvas;
        const canvasPages = canvas?.pages || [];
        const canvasNodes = canvas?.nodes || [];
        const canvasEdges = canvas?.edges || [];

        unloadedPages.forEach((page) => {
          const pageKey = String(page.page_uuid || page.id);
          const fetched = canvasPages.find(
            (fp: any) =>
              String(fp.page_uuid || fp.id) === pageKey ||
              String(fp.id) === String(page.id),
          );
          if (!fetched) return;

          const pageId = String(fetched.id);
          const rawNodes = canvasNodes
            .filter((n: any) => String(n.page_id) === pageId)
            .map(frameNodeData);
          const resNodes = GroupStateRehydrationManager.rehydrateNodes(
            rawNodes,
          ).map((n: any) => ({
            ...n,
            data: { ...n.data },
          }));
          const resEdges = canvasEdges
            .filter((e: any) => String(e.page_id) === pageId)
            .map(frameEdgeData);

          const index = updatedPages.findIndex(
            (p) => (p.page_uuid || p.id) === (page.page_uuid || page.id),
          );
          if (index !== -1) {
            updatedPages[index] = {
              ...updatedPages[index],
              nodes: resNodes,
              edges: resEdges,
            };
          }
        });

        const stillMissing = unloadedPages.some((page) => {
          const match = updatedPages.find(
            (p) => (p.page_uuid || p.id) === (page.page_uuid || page.id),
          );
          return match?.nodes === undefined;
        });
        if (!stillMissing) {
          setPages(updatedPages);
          pagesRef.current = updatedPages;
          return updatedPages;
        }
      } catch (e) {
        console.error("Failed to load all pages at once, falling back:", e);
      }
    }

    for (const page of unloadedPages) {
      try {
        const { data: pageData } = await client.query({
          query: GET_WORKFLOW_PAGE,
          variables: {
            flow_id: data.flow_id,
            version_id: data.version_id,
            page_uuid: page.page_uuid || page.id,
          },
          fetchPolicy: "network-only",
        });

        if (pageData?.getWorkflowPage) {
          const rawNodes = (pageData.getWorkflowPage.nodes || []).map(
            frameNodeData,
          );
          const resNodes = GroupStateRehydrationManager.rehydrateNodes(
            rawNodes,
          ).map((n: any) => ({
            ...n,
            data: { ...n.data },
          }));
          const resEdges = (pageData.getWorkflowPage.edges || []).map(
            frameEdgeData,
          );

          const index = updatedPages.findIndex(
            (p) => (p.page_uuid || p.id) === (page.page_uuid || page.id),
          );
          if (index !== -1) {
            updatedPages[index] = {
              ...updatedPages[index],
              nodes: resNodes,
              edges: resEdges,
            };
          }
        }
      } catch (e) {
        console.error("Error loading page:", e);
      }
    }

    setPages(updatedPages);
    pagesRef.current = updatedPages;
    return updatedPages;
  }, [client, data.flow_id, data.version_id]);

  const handleWorkflowSave = useCallback(
    async (status?: string, is_current?: boolean, skipToast?: boolean) => {
      const nameCounts: Record<string, number> = {};
      const duplicates = new Set<string>();
      const unnamedByPage: Record<
        string,
        { pageName: string; types: string[] }
      > = {};
      const unnamedNodeIds = new Set<string>();
      let totalUnnamedCount = 0;

      const nodeTypeLabels: Record<string, string> = {
        start: "Start Node",
        end: "End Node",
        menu: "Menu Node",
        setvariable: "Set Variable Node",
        transfer: "Transfer Node",
        api: "API Node",
        announcement: "Announcement Node",
        collect: "Collect Node",
        promptcollect: "Collect Node",
        validate: "Validate Node",
        timewindow: "Time Window Node",
        eventhandler: "Event Handler Node",
        queueto: "Queue To Node",
        sendmessage: "Send Message Node",
        formbuilder: "Form Builder Node",
      };

      pages.forEach((p) => {
        const pageId = p.page_uuid || p.id;
        const pageName = p.page_name || p.name || "Untitled Page";
        const pageNodes = pageId === activeTabId ? nodes : p.nodes || [];

        pageNodes.forEach((n: any) => {
          const type = (n.type || n.node_json?.type || "").toLowerCase();
          const rawLabel =
            n.data?.label ||
            n.data?.nodeName ||
            n.node_json?.data?.label ||
            n.node_json?.data?.nodeName;
          const label = rawLabel || (type === "start" ? "Start" : undefined);
          const name = label?.trim();

          if (
            [
              "properties",
              "pageconnector",
              "pageentry",
              "symbolic",
              "sticky",
            ].includes(type)
          )
            return;

          if (!name) {
            const typeLabel =
              nodeTypeLabels[type] ||
              (type
                ? `${type.charAt(0).toUpperCase() + type.slice(1)} Node`
                : "Unknown Node");
            if (!unnamedByPage[pageId]) {
              unnamedByPage[pageId] = { pageName, types: [] };
            }
            unnamedByPage[pageId].types.push(typeLabel);
            unnamedNodeIds.add(n.id || n.node_uuid);
            totalUnnamedCount++;
            return;
          }

          if (type !== "start" && nameCounts[name]) {
            duplicates.add(name);
          }
          if (type !== "start") {
            nameCounts[name] = (nameCounts[name] || 0) + 1;
          }
        });
      });

      if (totalUnnamedCount > 0) {
        setHighlightedUnnamedNodeIds(unnamedNodeIds);
        const applyHighlight = (n: any) =>
          applyUnnamedHighlight(n, unnamedNodeIds);

        setNodes((nds) => nds.map(applyHighlight));
        setPages((prevPages) =>
          prevPages.map((p) => ({
            ...p,
            nodes: (p.nodes || []).map(applyHighlight),
          })),
        );

        let html = `<div class="unnamed-nodes-validation-container">Found ${totalUnnamedCount} node(s) without a name:</div>`;

        html += `<div class="unnamed-nodes-scrollable">`;

        Object.values(unnamedByPage).forEach(({ pageName, types }) => {
          const typeCounts: Record<string, number> = {};
          types.forEach((t) => {
            typeCounts[t] = (typeCounts[t] || 0) + 1;
          });

          const typeList = Object.entries(typeCounts)
            .map(([type, count]) => {
              const countBadge =
                count > 1
                  ? `<span class="unnamed-node-count-badge">${count}</span>`
                  : "";
              return `<span class="unnamed-node-type-label">${type}</span>${countBadge}`;
            })
            .join(", ");

          html += `
            <div class="unnamed-page-group-card">
              <div class="unnamed-page-header">
                <svg viewBox="0 0 24 24"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path></svg>
                Page: ${pageName}
              </div>
              <div class="unnamed-node-type-list">${typeList}</div>
            </div>
          `;
        });

        html += `</div>`;

        html += `<div class="unnamed-nodes-footer-note">Please provide names for all nodes before saving.</div>`;

        Swal.fire({
          title: "Unnamed Nodes Found",
          html: html,
          icon: "warning",
          confirmButtonText: "Got it",
          confirmButtonColor: themeColor,
          width: "500px",
        });
        return;
      }
      const clearHighlight = (n: any) => {
        const className = (n.className || n.node_json?.className || "")
          .replace("unnamed-node-highlight", "")
          .trim();
        if (n.node_json) {
          return { ...n, node_json: { ...n.node_json, className } };
        }
        return { ...n, className };
      };
      setNodes((nds) => nds.map(clearHighlight));
      setPages((prevPages) =>
        prevPages.map((p) => ({
          ...p,
          nodes: (p.nodes || []).map(clearHighlight),
        })),
      );

      if (duplicates.size > 0) {
        toast.error(
          `Cannot save: Duplicate node names found: ${Array.from(duplicates).join(", ")}. Please ensure all node names are unique.`,
        );
        return;
      }

      const fullPages = await loadAllPages();
      const currentTabId = activeTabId;
      const currentViewport = reactFlowInstance?.getViewport();

      const allPagesData = fullPages.map((p: any) => {
        const isCurrent = (p.page_uuid || p.id) === currentTabId;
        return {
          id: p.page_uuid || p.id,
          name: p.page_name || p.name,
          nodes: (isCurrent ? nodesRef.current : p.nodes || []).map(
            (n: any) => {
              const { id, type, position, data, ...rest } = n;
              return { id, type, position, data, ...rest };
            },
          ),
          edges: (isCurrent ? edgesRef.current : p.edges || []).map(
            (e: any) => {
              const {
                id,
                source,
                target,
                sourceHandle,
                targetHandle,
                ...rest
              } = e;
              return {
                id,
                source,
                target,
                sourceHandle,
                targetHandle,
                ...rest,
              };
            },
          ),
        };
      });

      const jsonData = {
        pages: allPagesData,
        viewport: currentViewport || {},
        activeTabId: currentTabId,
        globalProperties: {
          ...frameVersionMetaData(globals)?.meta_json,
          page_order: pages.map((p: any) => p.page_uuid || p.id),
          viewport: currentViewport,
          activeTabId: currentTabId,
        },
      };

      try {
        await syncWorkflowDraft({
          variables: {
            flow_id: data?.flow_id,
            version_id: data?.version_id,
            json_data: jsonData,
          },
        });
      } catch (e: any) {
        console.error("Pre-save sync failed:", e);
        toast.error("Failed to sync workflow session before saving");
        return;
      }

      let fixedJson = null;
      if (status === "published") {
        const { ivr_json } = buildExportData(allPagesData);
        fixedJson = fixLanguage(ivr_json, languagesData);
      }

      const result = await saveWorkflow({
        variables: {
          flow_id: data?.flow_id,
          version_id: data?.version_id,
          status,
          is_current,
          ivr_json: fixedJson,
        },
      });
      if (result.data?.saveWorkflow?.success) {
        if (!skipToast) {
          toast.success(
            result?.data?.saveWorkflow?.message ||
              "Version saved successfully!",
          );
        }
        onVersionSave(data?.flow_id, data?.version_id);
      }
    },
    [
      data?.flow_id,
      data?.version_id,
      onVersionSave,
      saveWorkflow,
      nodes,
      pages,
      activeTabId,
      themeColor,
      setNodes,
      setPages,
      applyUnnamedHighlight,
      setHighlightedUnnamedNodeIds,
      syncWorkflowDraft,
      reactFlowInstance,
      frameVersionMetaData,
      globals,
      loadAllPages,
      buildExportData,
      fixLanguage,
      languagesData,
    ],
  );

  const handleCopyWorkflow = useCallback(
    async (flow_name: string) => {
      try {
        const result = await copyWorkflow({
          variables: {
            source_flow_id: Number(data?.flow_id),
            source_version_id: Number(data?.version_id),
            new_flow_name: flow_name,
            workspace_id: data?.workspace_id
              ? Number(data.workspace_id)
              : undefined,
            group_id: data?.group_id ? Number(data.group_id) : undefined,
          },
        });
        toast.success(result?.data?.copyWorkflow?.message);
        return result?.data?.copyWorkflow?.success;
      } catch (e: any) {
        toast.error(e.message);
        return false;
      }
    },
    [
      copyWorkflow,
      data?.flow_id,
      data?.group_id,
      data?.version_id,
      data?.workspace_id,
    ],
  );

  const handleDuplicateWorkflow = useCallback(
    async (version_name: string) => {
      try {
        // Sync current draft state before duplicating, WITHOUT calling saveWorkflow.
        // Calling handleWorkflowSave(undefined) would trigger the server-side
        // status reset from 'published' → 'draft' on the source version.
        // We only need to ensure the draft tables reflect the current canvas state.
        try {
          const fullPages = await loadAllPages();
          const currentTabId = activeTabIdRef.current;
          const livePages = pagesRef.current;
          const currentViewport = reactFlowInstance?.getViewport();
          const allPagesData = fullPages.map((p: any) => {
            const isCurrent = (p.page_uuid || p.id) === currentTabId;
            return {
              id: p.page_uuid || p.id,
              name: p.page_name || p.name,
              nodes: (isCurrent ? nodesRef.current : p.nodes || []).map(
                (n: any) => {
                  const { id, type, position, data: d, ...rest } = n;
                  return { id, type, position, data: d, ...rest };
                },
              ),
              edges: (isCurrent ? edgesRef.current : p.edges || []).map(
                (e: any) => {
                  const {
                    id,
                    source,
                    target,
                    sourceHandle,
                    targetHandle,
                    ...rest
                  } = e;
                  return {
                    id,
                    source,
                    target,
                    sourceHandle,
                    targetHandle,
                    ...rest,
                  };
                },
              ),
            };
          });
          await syncWorkflowDraft({
            variables: {
              flow_id: Number(data?.flow_id),
              version_id: Number(data?.version_id),
              json_data: {
                pages: allPagesData,
                viewport: currentViewport || {},
                activeTabId: currentTabId,
                globalProperties: {
                  ...frameVersionMetaData(globals)?.meta_json,
                  page_order: livePages.map((p: any) => p.page_uuid || p.id),
                  viewport: currentViewport,
                  activeTabId: currentTabId,
                },
              },
            },
          });
        } catch (syncErr: any) {
          console.warn(
            "[handleDuplicateWorkflow] Pre-duplicate sync failed (non-fatal):",
            syncErr,
          );
        }

        const result = await duplicateWorkflow({
          variables: {
            flow_id: Number(data?.flow_id),
            source_version_id: Number(data?.version_id),
            new_version_name: version_name,
          },
        });

        if (result?.data?.duplicateWorkflowVersion?.success) {
          toast.success(result?.data?.duplicateWorkflowVersion?.message);
          const newVersionId = result?.data?.duplicateWorkflowVersion?.id;
          await onVersionSave(Number(data?.flow_id), Number(data?.version_id));
          onVersionChange({
            value: newVersionId,
            label: version_name,
          });

          return true;
        }
        return false;
      } catch (e: any) {
        toast.error(e.message);
        return false;
      }
    },
    [
      data?.flow_id,
      data?.version_id,
      duplicateWorkflow,
      onVersionSave,
      onVersionChange,
      loadAllPages,
      reactFlowInstance,
      nodesRef,
      edgesRef,
      syncWorkflowDraft,
      frameVersionMetaData,
      globals,
    ],
  );

  const createSaveItem = useCallback(
    () => ({
      key: "Save",
      icon: <SaveOutlined />,
      label: (
        <div className="flex items-center justify-between min-w-[200px]">
          <span>Save</span>
          <span className="text-xs text-gray-400">⌘S</span>
        </div>
      ),
      onClick: () => handleWorkflowSave("draft"),
    }),
    [handleWorkflowSave],
  );

  const createPublishItem = useCallback(
    () => ({
      key: "Publish",
      icon: <DeliveredProcedureOutlined />,
      label: (
        <div className="flex items-center justify-between min-w-[200px]">
          <span>Publish</span>
          <span className="text-xs text-gray-400">⌘S</span>
        </div>
      ),
      onClick: () => handleWorkflowSave("published", false),
    }),
    [handleWorkflowSave],
  );

  const createVersionItem = (version: any) => {
    const isCurrentPublished =
      version?.is_current && version?.status === "published";
    const isPublished = !version?.is_current && version?.status === "published";

    return {
      key: version?.value?.toString() || version?.label,
      label: (
        <div className="flex items-center justify-between min-w-[150px]">
          <span>{version?.label}</span>
          <div className="flex items-center gap-2 ml-2">
            {isCurrentPublished ? (
              <span className="text-xs text-green-500">Current Published</span>
            ) : isPublished ? (
              <span className="text-xs text-blue-500">Published</span>
            ) : (
              <span className="text-xs text-gray-400">Draft</span>
            )}
          </div>
        </div>
      ),
      onClick: () => onVersionChange(version),
    };
  };

  const { checkPermission } = usePermission();
  const canCreate = checkPermission(permissionSchema.CREATE_WORKFLOW);
  const canUpdate = checkPermission(permissionSchema.UPDATE_WORKFLOW);
  const canPublish = checkPermission(
    (permissionSchema as any).PUBLISH_WORKFLOW ||
      permissionSchema.UPDATE_WORKFLOW,
  );
  const canPublishCurrent = checkPermission(
    (permissionSchema as any).PUBLISH_AND_CURRENT_WORKFLOW ||
      permissionSchema.UPDATE_WORKFLOW,
  );
  const showSave = canCreate || canUpdate || canPublish || canPublishCurrent;
  const showPublish = canPublish || canPublishCurrent;
  const showAll = canPublishCurrent;
  const hasEditAccess = showSave;

  const isDigital =
    globals?.data?.settingsType === "WhatsApp Settings" ||
    Number(data?.workflow_type_id) === 2;
  const isVoice =
    !isDigital &&
    (Number(data?.workflow_type_id) === 1 ||
      (globals?.data?.settingsType || "").toLowerCase().includes("ivr") ||
      (data?.service_type || "").toLowerCase().includes("ivr") ||
      Number(data?.workflow_type_id) !== 2);

  const moreMenuItems: MenuProps["items"] = [
    ...(showSave
      ? [
          {
            ...createSaveItem(),
            disabled: isLockedVersion,
            label: isLockedVersion ? (
              <div className="flex items-center justify-between min-w-[200px] opacity-50">
                <span>Save</span>
                <LockOutlined className="text-xs text-orange-400" />
              </div>
            ) : (
              createSaveItem().label
            ),
            onClick: isLockedVersion
              ? undefined
              : () => handleWorkflowSave("draft"),
          },
        ]
      : []),
    ...(showPublish
      ? [
          {
            ...createPublishItem(),
            disabled: isLockedVersion,
            label: isLockedVersion ? (
              <div className="flex items-center justify-between min-w-[200px] opacity-50">
                <span>Publish</span>
                <LockOutlined className="text-xs text-orange-400" />
              </div>
            ) : (
              createPublishItem().label
            ),
            onClick: isLockedVersion
              ? undefined
              : () => handleWorkflowSave("published", false),
          },
        ]
      : []),
    ...(showAll
      ? [
          {
            key: "publish_current",
            disabled: isLockedVersion,
            label: (
              <Tooltip
                title="Once published, this version cannot be modified."
                placement="left"
                align={{ offset: [-30, 0] }}
              >
                <div className="w-full h-full">
                  {isLockedVersion ? (
                    <div className="flex items-center justify-between min-w-[200px] opacity-50">
                      <span>Publish and Current</span>
                      <LockOutlined className="text-xs text-orange-400" />
                    </div>
                  ) : (
                    <div className="flex items-center justify-between min-w-[200px]">
                      <span>Publish and Current</span>
                      <span className="text-xs text-gray-400">⌘O</span>
                    </div>
                  )}
                </div>
              </Tooltip>
            ),
            icon: <FiFolder />,
            onClick: isLockedVersion
              ? undefined
              : () => handleWorkflowSave("published", true),
          },
        ]
      : []),
    ...(showAll && isDigital
      ? [
          {
            key: "copy_chat_url",
            label: "Copy Chat URL",
            icon: <FiLink />,
            onClick: handleCopyChatUrl,
          },
        ]
      : []),
    ...(showAll
      ? [
          {
            key: "import_json",
            disabled: isLockedVersion,
            label: isLockedVersion ? (
              <div className="flex items-center justify-between min-w-[200px] opacity-50">
                <span>Import JSON</span>
                <LockOutlined className="text-xs text-orange-400" />
              </div>
            ) : (
              <div className="flex items-center justify-between min-w-[200px]">
                <span>Import JSON</span>
                <span className="text-xs text-gray-400">⌘I</span>
              </div>
            ),
            icon: <FiUpload />,
            onClick: isLockedVersion
              ? undefined
              : () => fileInputRef.current?.click(),
          },
          {
            key: "export_json",
            label: (
              <div className="flex items-center justify-between min-w-[200px]">
                <span>Export JSON</span>
                <span className="text-xs text-gray-400">⌘J</span>
              </div>
            ),
            icon: <FiFileText />,
            onClick: handleExport,
          },
        ]
      : []),
    ...(isDigital
      ? [
          {
            key: "execution_history",
            label: "Execution History",
            icon: <HistoryOutlined />,
            onClick: () => setIsHistoryModalOpen(true),
          },
        ]
      : []),
    ...(isVoice
      ? [
          {
            key: "ivr_execution_history",
            label: "Execution History",
            icon: <HistoryOutlined />,
            onClick: () => setIsIVRHistoryModalOpen(true),
          },
        ]
      : []),
    ...(showAll ? [{ type: "divider" as const }] : []),
    ...(showAll
      ? [
          {
            key: "duplicate",
            label: "Duplicate",
            icon: <FiGitBranch />,
            onClick: () => setIsDuplicateModalOpen(true),
          },
        ]
      : []),
    ...(showAll
      ? [
          {
            key: "copy",
            label: "Copy",
            icon: <FiCopy />,
            onClick: () => setIsCopyModalOpen(true),
          },
        ]
      : []),
  ];

  const versionItems = (
    versions && versions.length > 0
      ? versions
      : [
          {
            value: data?.version_id,
            version_id: data?.version_id,
            label: data?.version_name || "Version 1",
            version_name: data?.version_name || "Version 1",
            is_current: false,
            status: data?.status || "draft",
          },
        ]
  ).map(createVersionItem);

  const rawSelectedLabel =
    versions?.find(
      (v: any) =>
        v.value?.toString() === data?.version_id?.toString() ||
        v.version_id?.toString() === data?.version_id?.toString(),
    )?.label ||
    data?.version_name ||
    "Unknown";
  const selectedVersionLabel =
    rawSelectedLabel === "v1.0 Draft" ? "1.0" : rawSelectedLabel;

  useEffect(() => {
    if (data) {
      const incomingPages = data.pages || [
        {
          id: "page-1",
          name: "Start",
        },
      ];
      const incomingActiveTabId =
        data.pages?.[0]?.page_uuid || data.pages?.[0]?.id || "page-1";
      const isVersionSwitch =
        activeVersionIdRef.current !== null &&
        activeVersionIdRef.current !== data.version_id;

      activeVersionIdRef.current = data.version_id;

      if (isVersionSwitch) {
        setIsReady(false);
        setNodes([]);
        setEdges([]);
        setHistory([]);
        setRedoStack([]);
        const clearedPages = incomingPages.map((p: any) => ({
          ...p,
          nodes: undefined,
          edges: undefined,
          history: [],
          redoStack: [],
        }));

        // Sort pages strictly by order so they appear in correct sequence immediately on version switch
        const order =
          data?.version_meta?.page_order ||
          data?.version_meta?.meta_json?.page_order;
        const sortedPages = sortPagesByOrder(clearedPages, order);

        // Explicitly set active tab to the sorted first page (Start page) of the newly loaded version
        const correctActiveTabId =
          sortedPages[0]?.page_uuid || sortedPages[0]?.id || "page-1";

        setPages(sortedPages);
        setActiveTabId(correctActiveTabId);

        if (data.flow_id && data.version_id && correctActiveTabId) {
          getPageData({
            variables: {
              page_uuid: correctActiveTabId,
              flow_id: data.flow_id,
              version_id: data.version_id,
            },
          });
        }
      } else {
        setPages((prev) => {
          const merged = incomingPages.map((p: any) => {
            const existing = prev.find(
              (ep) => (ep.page_uuid || ep.id) === (p.page_uuid || p.id),
            );
            return {
              ...p,
              nodes: p.nodes || existing?.nodes,
              edges: p.edges || existing?.edges,
              history: p.history || existing?.history,
              redoStack: p.redoStack || existing?.redoStack,
              viewport: p.viewport || existing?.viewport,
            };
          });
          const order =
            data?.version_meta?.page_order ||
            data?.version_meta?.meta_json?.page_order;
          return sortPagesByOrder(merged, order);
        });

        const savedViewport = data?.viewport;
        const isValidViewport =
          savedViewport &&
          typeof savedViewport.x === "number" &&
          typeof savedViewport.y === "number" &&
          typeof savedViewport.zoom === "number";

        if (isValidViewport && reactFlowInstance && !isReady) {
          reactFlowInstance.setViewport(savedViewport);
          setIsReady(true);
        } else if (!isReady) {
          setIsReady(true);
        }
      }

      setActiveTabId((prev) => {
        const pageExists = (id: string) =>
          incomingPages.some((p: any) => (p.page_uuid || p.id) === id);

        if (isVersionSwitch) {
          // Do not carry over the active tab from the previous version.
          // Fall back to localStorage for the target version, or the new version's entry page.
          const storageKey = `activePage_${data.flow_id}_${data.version_id}`;
          const savedPageId = localStorage.getItem(storageKey);
          if (savedPageId && pageExists(savedPageId)) return savedPageId;
          return incomingActiveTabId;
        }

        const storageKey = `activePage_${data.flow_id}_${data.version_id}`;
        const savedPageId = localStorage.getItem(storageKey);

        if (prev && pageExists(prev)) return prev;
        if (savedPageId && pageExists(savedPageId)) return savedPageId;

        return incomingActiveTabId;
      });
      const versionMeta = Object.keys(data?.version_meta || {})?.length
        ? data?.version_meta
        : defaultGlobalNode;
      setGlobals(frameMetaData(versionMeta));
    }
  }, [
    data,
    reactFlowInstance,
    getPageData,
    setNodes,
    setEdges,
    setHistory,
    setRedoStack,
    isReady,
  ]);

  useEffect(() => {
    if (activeTabId && data.flow_id && data.version_id) {
      const currentPageFromState = pagesRef.current.find(
        (p) => (p.page_uuid || p.id) === activeTabId,
      );

      if (currentPageFromState?.nodes !== undefined) {
        const currentNodes = nodesRef.current;
        if (
          currentNodes.length === 0 &&
          currentPageFromState.nodes.length > 0
        ) {
          React.startTransition(() => {
            const nodesWithHandlers = attachHandlersToNodes(
              currentPageFromState.nodes,
            );
            setNodes(nodesWithHandlers);
            setEdges(currentPageFromState.edges || []);

            setHistory(currentPageFromState.history || []);
            setRedoStack(currentPageFromState.redoStack || []);
          });
        }

        if (reactFlowInstance) {
          if (initialLoadRef.current) {
            initialLoadRef.current = false;
          } else if (currentPageFromState.viewport) {
            reactFlowInstance.setViewport(currentPageFromState.viewport);
          }
        }
        setIsReady(true);
        setTimeout(() => {
          setIsSwitchingPage(false);
        }, 150);
      } else if (currentPageFromState) {
        setIsSwitchingPage(true);
        refetchPageData();
      }
    }
  }, [
    activeTabId,
    data.flow_id,
    data.version_id,
    reactFlowInstance,
    refetchPageData,
    setNodes,
    setEdges,
    setHistory,
    setRedoStack,
    attachHandlersToNodes,
    isReady,
  ]);

  useEffect(() => {
    const triggerReplay = async () => {
      if (isReady && pendingReplayId) {
        await loadAllPages();
        handleReplay(pendingReplayId);
        setPendingReplayId(null);
      }
    };
    triggerReplay();
  }, [isReady, pendingReplayId, handleReplay, loadAllPages]);

  useEffect(() => {
    if (isReady && data?.flow_id) {
      loadAllPages().catch((e) =>
        console.error("Background page load failed:", e),
      );
    }
  }, [isReady, data?.flow_id, loadAllPages]);

  const clearHighlights = useCallback(() => {
    setPages((prev) =>
      prev.map((p) => {
        const mappedNodes = (p.nodes || []).map((n: any) => {
          const baseClass = (n.className || "")
            .replace(
              /rf-node-visited|rf-node-dimmed|ivr-traversed-node|ivr-muted-node/g,
              "",
            )
            .trim();
          return {
            ...n,
            className: baseClass,
            data: {
              ...n.data,
              executionStatus: "none",
            },
          };
        });

        const mappedEdges = (p.edges || []).map((e: any) => {
          const baseClass = (e.className || "")
            .replace(
              /rf-edge-active|rf-edge-dimmed|ivr-traversed-edge|ivr-muted-edge/g,
              "",
            )
            .trim();
          return {
            ...e,
            className: baseClass || "designer-workflow-edge",
            animated: false,
          };
        });
        return { ...p, nodes: mappedNodes, edges: mappedEdges };
      }),
    );
    setNodes((prevNodes) =>
      prevNodes.map((n: any) => {
        const baseClass = (n.className || "")
          .replace(
            /rf-node-visited|rf-node-dimmed|ivr-traversed-node|ivr-muted-node/g,
            "",
          )
          .trim();
        return {
          ...n,
          className: baseClass,
          data: {
            ...n.data,
            executionStatus: "none",
          },
        };
      }),
    );
    setEdges((eds) =>
      eds.map((e: any) => {
        const baseClass = (e.className || "")
          .replace(
            /rf-edge-active|rf-edge-dimmed|ivr-traversed-edge|ivr-muted-edge/g,
            "",
          )
          .trim();
        return {
          ...e,
          className: baseClass || "designer-workflow-edge",
          animated: false,
        };
      }),
    );
    setHasHighlights(false);
  }, [setNodes, setEdges]);

  const applyIVRHighlight = useCallback(
    async (nodeNames: string[]) => {
      // First clear existing highlights
      clearHighlights();

      const allPages = await loadAllPages();
      const normalizedTargetNames = nodeNames.map((name) => {
        const n = (name || "").toLowerCase();
        if (n === "start" || n === "appstart") return "appstart";
        if (n === "end" || n === "append") return "append";
        return n;
      });
      const globalNodesByLabel = new Map<string, string>();
      const labelToPageId = new Map<string, string>();
      const nodeIdToPageId = new Map<string, string>();

      allPages.forEach((p: any) => {
        const pageId = p.page_uuid || p.id;
        (p.nodes || []).forEach((n: any) => {
          const nodeId = n.id;
          nodeIdToPageId.set(nodeId, pageId);

          const type = (n.type || "").toLowerCase();
          const lbls = [
            (n.data?.label || "").toLowerCase(),
            (n.data?.nodeName || "").toLowerCase(),
            (n.data?.nodeLabel || "").toLowerCase(),
            (n.data?.selectedNodeName || "").toLowerCase(),
            (n.data?.selectedPage || "").toLowerCase(),
          ]
            .filter(Boolean)
            .map((l) => {
              if (l === "start" || l === "appstart") return "appstart";
              if (l === "end" || l === "append") return "append";
              return l;
            });

          lbls.forEach((lbl) => {
            if (!globalNodesByLabel.has(lbl)) {
              globalNodesByLabel.set(lbl, nodeId);
            }
            labelToPageId.set(lbl, pageId);
          });
          if (type === "start") {
            globalNodesByLabel.set("appstart", nodeId);
            labelToPageId.set("appstart", pageId);
          }
          if (type === "end") {
            globalNodesByLabel.set("append", nodeId);
            labelToPageId.set("append", pageId);
          }
        });
      });
      let targetPageId = activeTabId;
      const firstLogicalNode = normalizedTargetNames[0];
      if (firstLogicalNode) {
        const firstPageId = labelToPageId.get(firstLogicalNode);
        if (firstPageId) targetPageId = firstPageId;
      }
      if (targetPageId && targetPageId !== activeTabId) {
        await handleSwitchPage(targetPageId);
      }
      const traversedNodeIds = new Set<string>();
      const globalTraversedEdgePairsByLabel = new Set<string>();
      const globalTraversedEdgePairsById = new Set<string>();

      normalizedTargetNames.forEach((tn) => {
        const id = globalNodesByLabel.get(tn);
        if (id) traversedNodeIds.add(id);
      });

      for (let i = 0; i < normalizedTargetNames.length - 1; i++) {
        globalTraversedEdgePairsByLabel.add(
          `${normalizedTargetNames[i]}->${normalizedTargetNames[i + 1]}`,
        );
      }
      allPages.forEach((p: any) => {
        const currentPageId = p.page_uuid || p.id;
        (p.edges || []).forEach((e: any) => {
          const srcNode = (p.nodes || []).find((n: any) => n.id === e.source);
          const tgtNode = (p.nodes || []).find((n: any) => n.id === e.target);
          if (!srcNode || !tgtNode) return;

          const srcType = (srcNode.type || "").toLowerCase();
          const tgtType = (tgtNode.type || "").toLowerCase();

          const getLabels = (node: any, type: string) => {
            const l = [
              (node.data?.label || "").toLowerCase(),
              (node.data?.nodeName || "").toLowerCase(),
              (node.data?.selectedNodeName || "").toLowerCase(),
              (node.data?.selectedPage || "").toLowerCase(),
            ].map((val) => {
              if (val === "start") return "appstart";
              if (val === "end") return "append";
              return val;
            });
            if (type === "start") l.push("appstart");
            if (type === "end") l.push("append");
            return l.filter(Boolean);
          };

          const srcLabels = getLabels(srcNode, srcType);
          const tgtLabels = getLabels(tgtNode, tgtType);
          let isTraversed = false;
          for (const sL of srcLabels) {
            for (const tL of tgtLabels) {
              if (globalTraversedEdgePairsByLabel.has(`${sL}->${tL}`)) {
                isTraversed = true;
                break;
              }
            }
            if (isTraversed) break;
          }
          if (!isTraversed) {
            let srcIdx = -1;
            for (const sL of srcLabels) {
              const idx = normalizedTargetNames.indexOf(sL);
              if (idx !== -1) {
                srcIdx = idx;
                break;
              }
            }

            if (srcIdx !== -1 && srcIdx < normalizedTargetNames.length - 1) {
              const nextLogicalLabel = normalizedTargetNames[srcIdx + 1];
              const nextNodePageId = labelToPageId.get(nextLogicalLabel);
              if (tgtType === "pageconnector") {
                const targetEntryId = tgtNode.data?.targetPageEntryId;
                const targetEntryPageId = targetEntryId
                  ? nodeIdToPageId.get(targetEntryId)
                  : null;
                if (targetEntryPageId && targetEntryPageId === nextNodePageId) {
                  isTraversed = true;
                }
              }
              if (
                !isTraversed &&
                (tgtType === "symbolic" || tgtType === "symbolic-node")
              ) {
                const selectedName = (
                  tgtNode.data?.selectedNodeName || ""
                ).toLowerCase();
                if (selectedName === nextLogicalLabel) {
                  isTraversed = true;
                }
              }
            }
            if (!isTraversed) {
              let tgtIdx = -1;
              for (const tL of tgtLabels) {
                const idx = normalizedTargetNames.indexOf(tL);
                if (idx !== -1) {
                  tgtIdx = idx;
                  break;
                }
              }

              if (tgtIdx > 0 && srcType === "pageentry") {
                const prevLogicalLabel = normalizedTargetNames[tgtIdx - 1];
                const prevNodePageId = labelToPageId.get(prevLogicalLabel);
                if (prevNodePageId && prevNodePageId !== currentPageId) {
                  isTraversed = true;
                }
              }
            }
          }

          if (isTraversed) {
            globalTraversedEdgePairsById.add(`${e.source}->${e.target}`);
            traversedNodeIds.add(e.source);
            traversedNodeIds.add(e.target);
          }
        });
      });
      setPages((prev) =>
        prev.map((p) => {
          const mappedNodes = (p.nodes || []).map((n: any) => {
            const isTraversed = traversedNodeIds.has(n.id);
            const baseClass = (n.className || "")
              .replace(
                /rf-node-visited|rf-node-dimmed|ivr-traversed-node|ivr-muted-node/g,
                "",
              )
              .trim();
            return {
              ...n,
              className: isTraversed
                ? `${baseClass} rf-node-visited ivr-traversed-node`.trim()
                : `${baseClass} rf-node-dimmed ivr-muted-node`.trim(),
              data: {
                ...n.data,
                executionStatus: isTraversed ? "completed" : "none",
              },
            };
          });

          const mappedEdges = (p.edges || []).map((e: any) => {
            const isTraversedEdge = globalTraversedEdgePairsById.has(
              `${e.source}->${e.target}`,
            );
            const baseClass = (e.className || "")
              .replace(
                /rf-edge-active|rf-edge-dimmed|ivr-traversed-edge|ivr-muted-edge/g,
                "",
              )
              .trim();
            return {
              ...e,
              className: isTraversedEdge
                ? `${baseClass} rf-edge-active ivr-traversed-edge`.trim()
                : `${baseClass} rf-edge-dimmed ivr-muted-edge`.trim(),
              animated: true,
            };
          });
          return { ...p, nodes: mappedNodes, edges: mappedEdges };
        }),
      );
      setNodes((prevNodes) =>
        prevNodes.map((n: any) => {
          const isTraversed = traversedNodeIds.has(n.id);
          const baseClass = (n.className || "")
            .replace(
              /rf-node-visited|rf-node-dimmed|ivr-traversed-node|ivr-muted-node/g,
              "",
            )
            .trim();
          return {
            ...n,
            className: isTraversed
              ? `${baseClass} rf-node-visited ivr-traversed-node`.trim()
              : `${baseClass} rf-node-dimmed ivr-muted-node`.trim(),
            data: {
              ...n.data,
              executionStatus: isTraversed ? "completed" : "none",
            },
          };
        }),
      );

      setEdges((eds) =>
        eds.map((e: any) => {
          const isTraversedEdge = globalTraversedEdgePairsById.has(
            `${e.source}->${e.target}`,
          );
          const baseClass = (e.className || "")
            .replace(
              /rf-edge-active|rf-edge-dimmed|ivr-traversed-edge|ivr-muted-edge/g,
              "",
            )
            .trim();
          return {
            ...e,
            className: isTraversedEdge
              ? `${baseClass} rf-edge-active ivr-traversed-edge`.trim()
              : `${baseClass} rf-edge-dimmed ivr-muted-edge`.trim(),
            animated: true,
          };
        }),
      );

      setHasHighlights(true);
    },
    [
      loadAllPages,
      activeTabId,
      handleSwitchPage,
      setPages,
      setNodes,
      setEdges,
      clearHighlights,
    ],
  );
  useEffect(() => {
    if (isReady && !isSwitchingPage && pendingIVRHighlight) {
      const currentVersion = String(selectedVersionLabel);
      const targetVersion = String(pendingIVRHighlight.versionId);

      if (currentVersion === targetVersion) {
        // Small delay to ensure React Flow canvas is settled
        const timer = setTimeout(() => {
          applyIVRHighlight(pendingIVRHighlight.nodeNames);
          setPendingIVRHighlight(null);
        }, 100);
        return () => clearTimeout(timer);
      }
    }
  }, [
    isReady,
    isSwitchingPage,
    pendingIVRHighlight,
    applyIVRHighlight,
    selectedVersionLabel,
  ]);

  const keyboardActionsRef = useRef<any>({});
  useEffect(() => {
    keyboardActionsRef.current = {
      undo,
      redo,
      handleCopySelection,
      handlePasteNode,
      handleWorkflowSave,
      handleRemoveNode,
      setNodes,
      reactFlowInstance,
      isLockedVersion,
      selectedNode,
      clearHighlights,
      hasHighlights,
    };
  }, [
    undo,
    redo,
    handleCopySelection,
    handlePasteNode,
    handleWorkflowSave,
    handleRemoveNode,
    setNodes,
    reactFlowInstance,
    isLockedVersion,
    selectedNode,
    clearHighlights,
    hasHighlights,
  ]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      mousePosition.current = { x: e.clientX, y: e.clientY };
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (keyboardActionsRef.current?.selectedNode) {
        return;
      }
      if (["INPUT", "TEXTAREA"].includes((e.target as HTMLElement).tagName))
        return;

      // In read-only mode, block all mutating shortcuts (Cut, Paste, Delete, Save)
      // but allow Undo/Redo for viewport-only actions
      if (keyboardActionsRef.current?.isLockedVersion) {
        const isMacLock = navigator.platform.toUpperCase().indexOf("MAC") >= 0;
        const isCtrlLock = isMacLock ? e.metaKey : e.ctrlKey;
        const blockedKeys = ["x", "v", "s"];
        if (
          (isCtrlLock && blockedKeys.includes(e.key.toLowerCase())) ||
          e.key === "Delete"
        ) {
          e.preventDefault();
          return;
        }
        return;
      }

      const isMac = navigator.platform.toUpperCase().indexOf("MAC") >= 0;
      const isCtrl = isMac ? e.metaKey : e.ctrlKey;
      const actions = keyboardActionsRef.current;

      if (isCtrl && e.key.toLowerCase() === "c") {
        actions.handleCopySelection?.();
      }

      if (isCtrl && e.key.toLowerCase() === "x") {
        const allNodes = actions.reactFlowInstance?.getNodes() || [];
        const selectedNodes = allNodes.filter(
          (n: any) => n.selected && n.type !== "start",
        );

        if (selectedNodes && selectedNodes.length > 0) {
          // Identify children of selected sticky nodes to remove them as well
          const selectedStickyIds = new Set(
            selectedNodes
              .filter((n: any) => n.type === "sticky")
              .map((n: any) => n.id),
          );
          const childrenOfSelectedGroups = allNodes.filter(
            (n: any) => n.parentNode && selectedStickyIds.has(n.parentNode),
          );

          const nodesToRemove = [...selectedNodes, ...childrenOfSelectedGroups];
          const nodeIdsToRemove = new Set(nodesToRemove.map((n) => n.id));

          // 1. Copy selection to clipboard (handles including children internally)
          actions.handleCopySelection?.();

          // 2. Remove from database and state
          nodesToRemove.forEach((nodeToCut: any) => {
            actions.handleRemoveNode?.({ id: nodeToCut.id });
          });

          actions.setNodes?.((nds: any[]) =>
            nds.filter((n) => !nodeIdsToRemove.has(n.id)),
          );
        }
      }

      if (isCtrl && e.key.toLowerCase() === "z") {
        e.preventDefault();
        actions.undo?.();
      }

      if (isCtrl && e.key.toLowerCase() === "y") {
        e.preventDefault();
        actions.redo?.();
      }

      if (isCtrl && e.key.toLowerCase() === "v") {
        const position = actions.reactFlowInstance?.screenToFlowPosition({
          x: mousePosition.current.x,
          y: mousePosition.current.y,
        });
        actions.handlePasteNode?.(undefined, position);
      }

      if (isCtrl && e.key.toLowerCase() === "s") {
        e.preventDefault();
        actions.handleWorkflowSave?.("draft");
      }

      if (e.key === "Delete") {
        const selectedNodes = actions.reactFlowInstance
          ?.getNodes()
          .filter((n: any) => n.selected);
        const selectedEdges = actions.reactFlowInstance
          ?.getEdges()
          .filter((e: any) => e.selected);

        if (selectedNodes && selectedNodes.length > 0) {
          handleNodesChange(
            selectedNodes.map((n: any) => ({ type: "remove", id: n.id })),
          );
        }
        if (selectedEdges && selectedEdges.length > 0) {
          handleEdgesChange(
            selectedEdges.map((e: any) => ({ type: "remove", id: e.id })),
          );
        }
      }

      if (e.key === "Escape" && actions.hasHighlights) {
        actions.clearHighlights?.();
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [handleNodesChange, handleEdgesChange]);

  const handleNodeClickWrapper = useCallback(
    (e: any, node: any) => {
      const type = (node.type || "").toLowerCase();
      const isSpecialNode =
        ["pageconnector", "symbolic", "pageentry"].includes(type) ||
        node.type === "PageConnector" ||
        node.type === "Symbolic";

      if (!isSpecialNode) {
        handleNodeClick(e, node);
        return;
      }

      if (clickTimeoutRef.current) {
        clearTimeout(clickTimeoutRef.current);
        clickTimeoutRef.current = null;
      }

      clickTimeoutRef.current = setTimeout(() => {
        handleNodeClick(e, node);
        clickTimeoutRef.current = null;
      }, 300);
    },
    [handleNodeClick],
  );

  return (
    <div
      className={`flex h-full w-full overflow-hidden flex-col ${isTurboDark ? "bg-[#0f172a]" : "bg-[#f8f9fa]"}`}
    >
      <div className="flex flex-1 overflow-hidden relative">
        <Splitter
          onResize={(sizes) => {
            const newWidth = sizes[0];
            if (typeof newWidth === "number") {
              setToolkitWidth(newWidth);
            }
          }}
        >
          <Splitter.Panel
            size={toolkitWidth}
            min={80}
            max={400}
            resizable
            style={{ padding: 0, overflow: "hidden" }}
          >
            <Sidebar
              isLocked={isLockedVersion || !!selectedNode}
              isCollapsed={toolkitWidth < 90}
            />
          </Splitter.Panel>
          <Splitter.Panel
            style={{ padding: 0, overflow: "hidden" }}
            className="relative"
          >
            <div
              className={`h-full w-full relative designer-flow-wrapper ${isTurboDark ? "turbo-dark" : "turbo-light"} ${ctrlPressed ? "ctrl-pressed" : ""} ${selectedNode ? "sidebar-active" : ""}`}
              ref={reactFlowWrapper}
              onMouseDown={onPaneMouseDown}
              onMouseMove={onPaneMouseMove}
              onMouseUp={onPaneMouseUp}
              style={
                {
                  "--primary-theme-color": themeColor,
                } as React.CSSProperties
              }
            >
              {/* Header Action Bar */}
              <div
                className="absolute top-4 right-4 z-20 flex items-center gap-3"
                onMouseDown={(e) => e.stopPropagation()}
              >
                {isLockedVersion && (
                  <Tooltip title="Flow cannot be edited as it is the current version">
                    <div className="designer-view-only-badge">
                      <LockOutlined />
                      <span>View Only</span>
                    </div>
                  </Tooltip>
                )}
                <Tooltip title="Undo (Ctrl + Z)">
                  <Button
                    onMouseDown={(e) => {
                      if (selectedNode || isLockedVersion) return;
                      e.stopPropagation();
                      e.preventDefault();
                      undo();
                    }}
                    disabled={
                      history.length === 0 || !!selectedNode || isLockedVersion
                    }
                    className="bg-primary! text-white! hover:opacity-90! flex! items-center! justify-center! h-10 w-10 rounded-xl! border-none! shadow-lg! outline-none! disabled:opacity-40! disabled:cursor-not-allowed!"
                    style={{
                      backgroundColor: "var(--primary-color, #0e5c44)",
                      color: "#ffffff",
                    }}
                    icon={<UndoOutlined className="text-white" />}
                  />
                </Tooltip>

                <Tooltip title="Redo (Ctrl + Y)">
                  <Button
                    onMouseDown={(e) => {
                      if (selectedNode || isLockedVersion) return;
                      e.stopPropagation();
                      e.preventDefault();
                      redo();
                    }}
                    disabled={
                      redoStack.length === 0 ||
                      !!selectedNode ||
                      isLockedVersion
                    }
                    className="bg-primary! text-white! hover:opacity-90! flex! items-center! justify-center! h-10 w-10 rounded-xl! border-none! shadow-lg! outline-none! disabled:opacity-40! disabled:cursor-not-allowed!"
                    style={{
                      backgroundColor: "var(--primary-color, #0e5c44)",
                      color: "#ffffff",
                    }}
                    icon={<RedoOutlined className="text-white" />}
                  />
                </Tooltip>

                <Tooltip title="Align">
                  <Button
                    onClick={() => {
                      if (selectedNode || isLockedVersion) return;
                      onLayout();
                    }}
                    disabled={!!selectedNode || isLockedVersion}
                    className="bg-primary! text-white! hover:opacity-90! flex! items-center! justify-center! h-10 w-10 rounded-xl! border-none! shadow-lg! outline-none! disabled:opacity-40! disabled:cursor-not-allowed!"
                    style={{
                      backgroundColor: "var(--primary-color, #0e5c44)",
                      color: "#ffffff",
                    }}
                    icon={<FiLayout className="text-white" />}
                  />
                </Tooltip>

                <AutoComplete
                  options={searchOptions}
                  onSelect={(id) => {
                    if (selectedNode) return;
                    handleNodeSearch(id);
                    setSearchValue("");
                  }}
                  onSearch={(value) => {
                    if (selectedNode) return;
                    setSearchValue(value);
                  }}
                  value={searchValue}
                  filterOption={false}
                  popupMatchSelectWidth={false}
                  dropdownClassName="node-search-dropdown"
                  disabled={!!selectedNode}
                >
                  <Input
                    placeholder="Search Node"
                    prefix={<FiSearch className="text-gray-400" />}
                    onPressEnter={() => {
                      if (selectedNode) return;
                      if (searchOptions.length > 0) {
                        handleNodeSearch(searchOptions[0].value);
                        setSearchValue("");
                      }
                    }}
                    className="custom-node-search node-search-input"
                    disabled={!!selectedNode}
                  />
                </AutoComplete>

                {hasHighlights && (
                  <Tooltip title="Clear Highlights (Esc)">
                    <Button
                      onClick={() => {
                        clearHighlights();
                      }}
                      className="bg-primary! text-white! hover:opacity-90! flex! items-center! justify-center! h-10 w-10 rounded-xl! border-none! shadow-lg! outline-none!"
                      style={{
                        backgroundColor: "var(--primary-color, #0e5c44)",
                        color: "#ffffff",
                      }}
                      icon={<CloseOutlined className="text-white" />}
                    />
                  </Tooltip>
                )}

                <Dropdown
                  menu={{ items: versionItems }}
                  placement="bottomRight"
                  arrow
                  trigger={["click"]}
                  disabled={!!selectedNode}
                >
                  <Button
                    className="bg-primary! text-white! hover:opacity-90! flex! items-center! gap-2! h-auto! py-2! px-4! rounded-xl! border-none! shadow-lg! disabled:opacity-50! disabled:cursor-not-allowed!"
                    style={{
                      backgroundColor: "var(--primary-color, #0e5c44)",
                      color: "#ffffff",
                    }}
                    icon={<FiTag className="text-white" />}
                    disabled={!!selectedNode}
                  >
                    <span className="font-medium text-sm text-white">
                      Version : {selectedVersionLabel}
                    </span>
                    <FiChevronRight size={12} className="text-white" />
                  </Button>
                </Dropdown>

                <Dropdown
                  menu={{ items: moreMenuItems }}
                  placement="bottomRight"
                  arrow={{ pointAtCenter: true }}
                  trigger={["click"]}
                  disabled={!!selectedNode}
                >
                  <Button
                    className="bg-primary! text-white! hover:opacity-90! flex! items-center! gap-2! h-auto! py-2! px-4! rounded-xl! border-none! shadow-lg! disabled:opacity-50! disabled:cursor-not-allowed!"
                    style={{
                      backgroundColor: "var(--primary-color, #0e5c44)",
                      color: "#ffffff",
                    }}
                    icon={<FiSettings className="text-white" />}
                    disabled={!!selectedNode}
                  >
                    <span className="font-medium text-sm text-white">More</span>
                  </Button>
                </Dropdown>
              </div>

              {/* Floating Layout Toggle */}
              {hasEditAccess && (
                <div className="absolute top-4 left-4 z-20 flex flex-col gap-2">
                  <button
                    className={`p-3 bg-primary text-white rounded-full shadow-xl transition-transform hover:scale-105 ${selectedNode ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}`}
                    onClick={() => {
                      if (selectedNode) return;
                      if (globals)
                        handleNodeClick(null, {
                          ...globals,
                          id: "global-properties",
                          type: "properties",
                        });
                    }}
                    title="Global Settings"
                    disabled={!!selectedNode}
                  >
                    <FiGrid className="text-xl" />
                  </button>

                  {/* Group button — visible only when 2+ eligible nodes are selected */}
                  {selectedNonStickyIds.length >= 2 && (
                    <button
                      className={`nodrag designer-group-btn ${selectedNode ? "opacity-40 cursor-not-allowed" : ""}`}
                      onClick={() => {
                        if (selectedNode) return;
                        handleGroupSelected();
                      }}
                      title={`Group ${selectedNonStickyIds.length} selected nodes`}
                      disabled={!!selectedNode}
                    >
                      <FiFolder size={13} />
                      Group {selectedNonStickyIds.length}
                    </button>
                  )}
                </div>
              )}

              {!isReady && (
                <div
                  className={`designer-loading-overlay ${isTurboDark ? "turbo-dark" : ""}`}
                >
                  <div className="loading-spinner-wrapper">
                    <div className="spinner-bar" />
                  </div>
                  <h2>Preparing Designer...</h2>
                  <p>
                    Syncing your pages, nodes, and high-performance workflow
                    engine.
                  </p>
                </div>
              )}

              {/* Page Switch Loading Overlay */}
              {isSwitchingPage && isReady && (
                <div
                  className={`page-switch-overlay ${isTurboDark ? "turbo-dark" : ""}`}
                >
                  <div className="page-switch-loader-container">
                    <div className="page-switch-bar" />
                  </div>
                  <div className="page-switch-text">
                    <span
                      className={`${isTurboDark ? "text-white" : "text-primary"} font-bold`}
                    >
                      Loading Page
                    </span>
                    <span className="dots-animation">...</span>
                  </div>
                </div>
              )}

              <ReactFlow
                nodes={nodes}
                edges={edges}
                onNodesChange={handleNodesChange}
                onEdgesChange={handleEdgesChange}
                onConnect={onConnect}
                isValidConnection={isValidConnection}
                nodesDraggable={!isLockedVersion && !selectedNode}
                nodesConnectable={!isLockedVersion && !selectedNode}
                elementsSelectable={!isLockedVersion && !selectedNode}
                nodesFocusable={!selectedNode}
                edgesFocusable={!selectedNode}
                onNodesDelete={(deletedNodes) => {
                  if (selectedNode) return;
                  deletedNodes.forEach((n) =>
                    handleRemoveNode({ id: n.id } as any),
                  );
                }}
                onInit={setReactFlowInstance}
                onDrop={onDrop}
                onDragOver={onDragOver}
                onNodeClick={handleNodeClickWrapper}
                onNodeDoubleClick={handleNodeDoubleClick}
                onNodeDragStart={() => takeSnapshot()}
                nodeTypes={flowNodeTypes}
                edgeTypes={edgeTypes}
                fitViewOptions={{ padding: 0.2, maxZoom: 0.8 }}
                onMoveEnd={handleMoveEnd}
                defaultEdgeOptions={{
                  className: "designer-workflow-edge",
                  markerEnd: {
                    type: MarkerType.ArrowClosed,
                    color: "var(--primary-theme-color)",
                  },
                }}
                panOnDrag={ctrlPressed ? false : true}
                selectionKeyCode="Shift"
                deleteKeyCode={null}
                className={`designer-react-flow ${isReady ? "is-ready" : "loading"} ${isLockedVersion ? "designer-canvas-locked" : ""}`}
                multiSelectionKeyCode="Control"
                selectionMode={SelectionMode.Partial}
              >
                <Background
                  color="var(--rf-background-color)"
                  gap={20}
                  variant={"dots" as any}
                />

                <Panel
                  position="bottom-left"
                  className="designer-controls-panel"
                >
                  <Controls className="premium-controls" />
                </Panel>

                <TabSection
                  pages={pages}
                  activeTabId={activeTabId}
                  handleSwitchPage={handleSwitchPage}
                  handleRemovePage={handleRemovePage}
                  handleAddPage={handleAddPage}
                  handleUpdatePageName={handleUpdatePageName}
                  handleDragEnd={handleDragEnd}
                  sensors={sensors}
                  deletedPageNames={deletedPageNames}
                  isLocked={isLockedVersion || !!selectedNode}
                  isSidebarActive={!!selectedNode}
                />

                <Panel
                  position="bottom-right"
                  className="designer-minimap-panel"
                >
                  <MiniMap
                    zoomable
                    pannable
                    nodeClassName={(node) => {
                      if (node.type === "properties" || node.hidden) {
                        return "minimap-node-hidden";
                      }
                      return "";
                    }}
                    nodeStrokeColor={(node: any) => {
                      if (node.hidden) return "transparent";
                      switch (node.type?.toLowerCase()) {
                        case "start":
                          return "#059669";
                        case "end":
                          return "#dc2626";
                        case "menu":
                        case "collect":
                        case "promptcollect":
                          return "#2563eb";
                        case "validate":
                          return "#7c3aed";
                        case "api":
                          return "#d97706";
                        case "timewindow":
                          return "#0891b2";
                        case "eventhandler":
                          return "#ea580c";
                        case "setvariable":
                          return "#10b981";
                        case "transfer":
                          return "#f59e0b";
                        case "announcement":
                          return "#3b82f6";
                        case "queueto":
                          return "#6366f1";
                        case "sendmessage":
                          return "#8b5cf6";
                        case "formbuilder":
                          return "#ec4899";
                        case "sticky":
                        case "note":
                          return "#94a3b8";
                        case "properties":
                          return "transparent";
                        default:
                          return "#64748b";
                      }
                    }}
                    nodeColor={(node: any) => {
                      if (node.hidden) return "transparent";
                      switch (node.type?.toLowerCase()) {
                        case "start":
                          return "#d1fae5";
                        case "end":
                          return "#fee2e2";
                        case "menu":
                        case "collect":
                        case "promptcollect":
                          return "#dbeafe";
                        case "validate":
                          return "#ede9fe";
                        case "api":
                          return "#fed7aa";
                        case "timewindow":
                          return "#cffafe";
                        case "eventhandler":
                          return "#ffedd5";
                        case "setvariable":
                          return "#d1fae5";
                        case "transfer":
                          return "#fffbeb";
                        case "announcement":
                          return "#eff6ff";
                        case "queueto":
                          return "#eef2ff";
                        case "sendmessage":
                          return "#f5f3ff";
                        case "formbuilder":
                          return "#fdf2f8";
                        case "sticky":
                        case "note":
                          return node.data?.backgroundColor || "#f8fafc";
                        case "properties":
                          return "transparent";
                        default:
                          return isTurboDark ? "#1e293b" : "#f1f5f9";
                      }
                    }}
                    nodeStrokeWidth={2}
                    maskColor={
                      isTurboDark
                        ? "rgba(0, 0, 0, 0.4)"
                        : "rgba(255, 255, 255, 0.3)"
                    }
                    className="designer-minimap designer-minimap-style"
                  />
                </Panel>

                {/* Workflow Execution Controls */}
                {(() => {
                  const nodeData = globals?.data || {};
                  const isWhatsApp =
                    nodeData?.settingsType === "WhatsApp Settings" ||
                    Number(data?.workflow_type_id) === 2;

                  if (!isWhatsApp) return null;

                  return (
                    <div className="execution-controls-wrapper">
                      <Button
                        type="primary"
                        onClick={async () => {
                          if (!isPreviewOpen || isPreviewCompleted) {
                            await loadAllPages();
                          }
                          toggleExecution();
                        }}
                        size="large"
                        icon={
                          !isPreviewOpen || isPreviewCompleted ? (
                            <PlayCircleOutlined />
                          ) : isPaused ? (
                            <PlayCircleOutlined />
                          ) : (
                            <LoadingOutlined />
                          )
                        }
                        className="execution-play-btn btn-theme-bg"
                      >
                        {!isPreviewOpen || isPreviewCompleted
                          ? "Execute Workflow"
                          : isPaused
                            ? "Resume Workflow"
                            : "Pause Execution"}
                      </Button>

                      {replayExecutionId && (
                        <Button
                          type="primary"
                          onClick={stopExecution}
                          size="large"
                          icon={<CloseOutlined />}
                          className="execution-stop-btn btn-theme-color"
                          title="Stop Execution & Exit"
                        />
                      )}
                    </div>
                  );
                })()}
              </ReactFlow>

              {creationBox && (
                <div
                  className="designer-selection-marquee"
                  style={{
                    position: "absolute",
                    left: Math.min(creationBox.start.x, creationBox.end.x),
                    top: Math.min(creationBox.start.y, creationBox.end.y),
                    width: Math.abs(creationBox.start.x - creationBox.end.x),
                    height: Math.abs(creationBox.start.y - creationBox.end.y),
                    border: `2px solid ${themeColor}`,
                    backgroundColor: `${themeColor}22`,
                    zIndex: 99999,
                    pointerEvents: "none",
                    borderRadius: "4px",
                    boxShadow: `0 0 0 1px rgba(255,255,255,0.5), inset 0 0 10px ${themeColor}33`,
                  }}
                />
              )}

              <RightSidebar
                selectedNode={selectedNode}
                formData={formData}
                handleSave={handleSave}
                handleCancel={handleCancel}
                handleFormChange={handleFormChange}
                data={data}
                flow_id={data.flow_id}
                isTurboDark={isTurboDark}
                themeColor={themeColor}
                tabs={pages}
                globalSettings={globalSettings}
                isLocked={isLockedVersion}
                activeTabId={activeTabId}
              />

              <CommonModal
                width={700}
                title="Duplicate Workflow"
                isOpen={isDuplicateModalOpen}
                onClose={() => setIsDuplicateModalOpen(false)}
                view={
                  <WorkflowVersionForm
                    handleSubmit={async (formData) => {
                      const response = await handleDuplicateWorkflow(
                        formData?.version_name,
                      );
                      if (response) {
                        setIsDuplicateModalOpen(false);
                      }
                      return response;
                    }}
                    canEdit={true}
                  />
                }
                okText="Duplicate"
              />

              <CommonModal
                width={700}
                title="Copy Workflow"
                isOpen={isCopyModalOpen}
                onClose={() => setIsCopyModalOpen(false)}
                view={
                  <WorkflowFlowForm
                    handleSubmit={async (formData: any) => {
                      const response = await handleCopyWorkflow(
                        formData?.flow_name,
                      );
                      if (response) {
                        setIsCopyModalOpen(false);
                      }
                      return response;
                    }}
                  />
                }
                okText="Copy"
              />

              <ConversationPreviewModal
                open={isPreviewOpen}
                onClose={stopExecution}
                nodes={allNodes as any}
                edges={allEdges as any}
                tabs={pages}
                flowId={data?.flow_id}
                versionId={data?.version_id}
                onPathChange={handlePreviewPathChange}
                replayExecutionId={replayExecutionId}
                isPaused={isPaused}
                onExecutionComplete={() => setIsPreviewCompleted(true)}
                globalSettings={globalSettings}
                isSidebarOpen={
                  !!selectedNode &&
                  selectedNode.type !== "formbuilder" &&
                  selectedNode.type !== "sticky"
                }
              />

              <ExecutionHistoryDrawer
                open={isHistoryModalOpen}
                onClose={() => setIsHistoryModalOpen(false)}
                flowId={data?.flow_id}
                onReplay={async (execId: string, versionId?: string) => {
                  if (
                    versionId &&
                    String(versionId) !== String(data?.version_id)
                  ) {
                    setPendingReplayId(execId);
                    onVersionChange({ value: parseInt(versionId) });
                    setIsHistoryModalOpen(false);
                  } else {
                    await loadAllPages();
                    handleReplay(execId);
                    setIsHistoryModalOpen(false);
                  }
                }}
                isTurboDark={isTurboDark}
              />

              <IVRExecutionHistoryDrawer
                open={isIVRHistoryModalOpen}
                onClose={() => setIsIVRHistoryModalOpen(false)}
                flowId={data?.flow_id}
                flowVersion={selectedVersionLabel}
                isTurboDark={isTurboDark}
                themeColor={themeColor}
                onHighlightNodes={(nodeNames: string[], versionId?: string) => {
                  if (
                    versionId &&
                    String(versionId) !== String(selectedVersionLabel)
                  ) {
                    const targetVersion = versions?.find(
                      (v: any) => v.label === versionId,
                    );
                    if (targetVersion) {
                      setIsReady(false);
                      setPendingIVRHighlight({ nodeNames, versionId });
                      onVersionChange(targetVersion);
                      setIsIVRHistoryModalOpen(false);
                    } else {
                      toast.warning(`Version ${versionId} not found.`);
                      applyIVRHighlight(nodeNames);
                      setIsIVRHistoryModalOpen(false);
                    }
                  } else {
                    applyIVRHighlight(nodeNames);
                    setIsIVRHistoryModalOpen(false);
                  }
                }}
                onClearHighlights={clearHighlights}
              />

              <CommonModal
                width={1500}
                isOpen={isConditionModalOpen}
                centered={true}
                allowFullScreen={true}
                onClose={() => {
                  setIsConditionModalOpen(false);
                  setConditionNode(null);
                }}
                view={
                  <ConditionConfig
                    isTurboDark={isTurboDark}
                    formData={formData}
                    handleFormChange={handleFormChange}
                    globalSettings={globalSettings}
                    nodes={nodes}
                    pages={pages}
                    activeTabId={activeTabId}
                    onSaved={async (updatedData) => {
                      if (!conditionNode) return;

                      const updatedNodeData = {
                        ...conditionNode.data,
                        ...updatedData,
                        label: updatedData.nodeName || "Logic & Control",
                      };

                      setNodes((nds) =>
                        nds.map((n) =>
                          n.id === conditionNode.id
                            ? {
                                ...n,
                                data: updatedNodeData,
                              }
                            : n,
                        ),
                      );

                      const payload = {
                        node_uuid: conditionNode.id,
                        node_name: updatedData.nodeName || "Logic & Control",
                        node_json: {
                          type: conditionNode.type,
                          position: conditionNode.position,
                          data: updatedNodeData,
                        },
                        page_id: pages?.find(
                          (p: any) => (p.page_uuid || p.id) === activeTabId,
                        )?.page_id,
                        flow_id: data?.flow_id,
                        version_id: data?.version_id,
                      };

                      await saveDraftNode({ variables: payload }).catch(
                        (err: any) => console.error("Failed to save node", err),
                      );

                      setIsConditionModalOpen(false);
                      setConditionNode(null);
                    }}
                    onClose={() => {
                      setIsConditionModalOpen(false);
                      setConditionNode(null);
                    }}
                    isLocked={isLockedVersion}
                    validateNodeName={validateNodeName}
                  />
                }
                customFooter={null}
              />

              {/* Import JSON Input (Hidden) */}
              <input
                type="file"
                ref={fileInputRef}
                className="hidden-file-input"
                accept=".json,.zip"
                onChange={(e) => handleImport(e, fileInputRef)}
              />
            </div>
          </Splitter.Panel>
        </Splitter>

        {/* Splitter Icon Overlay for Toolkit Sidebar */}
        <div
          className="absolute top-1/2 -translate-x-1/2 pointer-events-none z-10 mt-2"
          style={{
            left: `${toolkitWidth}px`,
          }}
        >
          <div
            className={`py-0.5 px-0.5 rounded border flex items-center justify-center -mt-4 ${
              isTurboDark
                ? "bg-gray-800 border-gray-600"
                : "bg-white border-gray-300"
            }`}
          >
            <svg
              stroke="currentColor"
              fill="currentColor"
              strokeWidth="0"
              viewBox="0 0 16 16"
              className="text-sm dark:text-gray-500"
              height="1em"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path d="M7 2a1 1 0 1 1-2 0 1 1 0 0 1 2 0m3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0M7 5a1 1 0 1 1-2 0 1 1 0 0 1 2 0m3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0M7 8a1 1 0 1 1-2 0 1 1 0 0 1 2 0m3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0m-3 3a1 1 0 1 1-2 0 1 1 0 0 1 2 0m3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0m-3 3a1 1 0 1 1-2 0 1 1 0 0 1 2 0m3 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0"></path>
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
};

const App = (props: AppProps) => (
  <div className="designer-app-wrapper">
    <ReactFlowProvider>
      <FlowDesignerCore {...props} />
    </ReactFlowProvider>
  </div>
);

export default App;
