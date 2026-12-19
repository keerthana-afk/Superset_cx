import React, {
  useMemo,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import { createPortal } from "react-dom";
import {
  Button,
  Input,
  Tag,
  Select,
  Radio,
  Checkbox,
  Space,
  DatePicker,
  TimePicker,
  Rate,
  Slider,
  Dropdown,
  Tooltip,
  Carousel,
  message,
  ConfigProvider,
} from "antd";
import type { ButtonProps } from "antd";
import {
  MessageCircle,
  ArrowRight,
  Settings,
  RotateCcw,
  Check,
  ThumbsUp,
  ThumbsDown,
  MousePointer,
  Monitor,
  Tablet,
  Smartphone,
  User,
  FileText,
  Palette,
  Sliders,
  X,
  Languages,
  Send,
  CheckCircle2,
  Copy,
  Undo2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";
import PreviewSettings from "./preview-settings";
import { locales } from "../shared/locales";
import { useQuery, useMutation } from "@apollo/client";
import {
  CREATE_EXECUTION,
  GET_EXECUTION,
  UPDATE_EXECUTION,
} from "../../../../../core/data/queries/cx-designer/workflows";
import { getVisitorId } from "../../../Utils/mocks";
import { v4 as uuidv4 } from "uuid";
import type { PreviewSettingsState } from "./preview-settings";
import { getCurrentNodeSnapshot } from "../../../Utils/mocks";
import { buildTimelineFromMessages } from "../../execution-utils";
import type { TimelineMessage } from "../../execution-utils";

dayjs.extend(customParseFormat);

type FormValue = string | number | boolean | Array<string | number> | null;

interface LanguageOption {
  code: string;
  name?: string;
  label?: string;
  [key: string]: unknown;
}

interface GlobalSettings extends Record<string, unknown> {
  settingsType?: string;
  languages?: LanguageOption[];
  digitalLanguages?: LanguageOption[];
  defaultLanguage?: LanguageOption | null;
  digitalDefaultLanguage?: LanguageOption | null;
}

interface OptionItem {
  id?: string | number;
  label?: string;
  value?: string | number;
  url?: string;
  action?: string;
  handleId?: string;
  [key: string]: unknown;
}

interface Attachment extends OptionItem {
  actionType?: string;
  actionUrl?: string;
  openInNewTab?: boolean;
  phoneToCopy?: string;
  codeToCopy?: string;
  buttonText?: string;
  buttonType?: string;
  buttonSize?: string;
}

interface FormPage {
  id: string;
  name: string;
  fields: FormField[];
  questions?: FormField[];
}

interface FormField {
  id: string;
  label?: string;
  type?: string;
  inputType?: string;
  placeholder?: string;
  required?: boolean;
  data?: { required?: boolean; [key: string]: unknown };
  messagesByLanguage?: Record<
    string,
    { label?: string; placeholder?: string; options?: string[] }
  >;
  translations?: Record<
    string,
    { label?: string; placeholder?: string; options?: string[] }
  >;
  options?: Array<string | OptionItem>;
  images?: Array<string | OptionItem>;
  dots?: boolean;
  autoplay?: boolean;
  autoplaySpeed?: number;
  buttonText?: string;
  buttonType?: ButtonProps["type"];
  buttonSize?: ButtonProps["size"];
  actionType?: string;
  actionUrl?: string;
  openInNewTab?: boolean;
  phoneToCopy?: string;
  codeToCopy?: string;
  min?: number;
  max?: number;
  step?: number;
  [key: string]: unknown;
}

interface NodeData extends Record<string, unknown> {
  type?: string;
  nodeName?: string;
  label?: string;
  nodeDescription?: string;
  message?: string;
  text?: string;
  translations?: Record<
    string,
    { message?: string; attachments?: Attachment[]; mediaUrl?: string }
  >;
  messagesByLanguage?: Record<string, string>;
  attachments?: Attachment[];
  attachmentType?: string;
  mediaUrl?: string;
  ttsByLanguage?: Record<string, { text?: string }>;
  options?: OptionItem[];
  formSchema?: { fields?: FormField[]; formFields?: FormField[] };
  formData?: { formFields?: FormField[]; pages?: FormPage[] };
  formBuilderData?: { formFields?: FormField[]; pages?: FormPage[] };
  formFields?: FormField[];
  pages?: FormPage[];
  data?: {
    formBuilderData?: { formFields?: FormField[]; pages?: FormPage[] };
    formFields?: FormField[];
    pages?: FormPage[];
    attachments?: Attachment[];
    attachmentType?: string;
    mediaUrl?: string;
  };
  selectedNodeId?: string;
  targetPageEntryId?: string;
  nextNodeIds?: string[];
  settingsType?: string;
  languages?: LanguageOption[];
  digitalLanguages?: LanguageOption[];
  defaultLanguage?: LanguageOption | null;
  digitalDefaultLanguage?: LanguageOption | null;
}

interface Node {
  id: string;
  type?: string;
  data?: NodeData;
  position?: { x: number; y: number };
  attachmentType?: string;
  attachments?: Attachment[];
  mediaUrl?: string;
  formData?: { formFields?: FormField[]; pages?: FormPage[] };
  label?: string;
  [key: string]: unknown;
}

interface Edge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
  [key: string]: unknown;
}

interface ConversationPreviewModalProps {
  open: boolean;
  onClose: () => void;
  nodes: Node[];
  edges: Edge[];
  flowId?: string;
  versionId?: string;
  selectedNode?: Node | null;
  getContainer?: () => HTMLElement;
  globalSettings?: GlobalSettings;
  onPathChange?: (visited: Visit[], isCompleted: boolean) => void;
  replayExecutionId?: string | null;
  isPaused?: boolean;
  onExecutionComplete?: () => void;
  isSidebarOpen?: boolean;
  tabs?: any[];
}

const BOT = "bot";
const USER = "user";

const isChoiceField = (fieldType?: string) =>
  !!fieldType && ["radio", "dropdown", "checkbox"].includes(fieldType);

const isInputField = (fieldType?: string) =>
  !!fieldType && ["text", "textarea", "number", "email"].includes(fieldType);

const normalizeOption = (
  opt: string | OptionItem,
  fallback: string | number,
) => {
  const rawLabel =
    typeof opt === "string"
      ? opt
      : (opt.label ?? opt.value ?? opt.id ?? fallback);
  const rawValue =
    typeof opt === "string"
      ? opt
      : (opt.value ?? opt.label ?? opt.id ?? fallback);
  const id = typeof opt === "string" ? opt : (opt.id ?? rawValue);
  return {
    id,
    label: String(rawLabel),
    value: rawValue,
  };
};

const formatWhatsAppTime = () => {
  const now = new Date();
  let hours = now.getHours();
  const minutes = now.getMinutes().toString().padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  hours = hours ? hours : 12;
  return `${hours}:${minutes} ${ampm}`;
};

const buildNodeMap = (nodes: Node[]) => new Map(nodes.map((n) => [n.id, n]));

const buildEdgeIndex = (edges: Edge[]) => {
  const index = new Map<string, Edge[]>();
  edges.forEach((e) => {
    const handle = e.sourceHandle ?? "__default__";
    const key = `${e.source}-${handle}`;
    if (!index.has(key)) {
      index.set(key, []);
    }
    index.get(key)?.push(e);
  });
  return index;
};

const getNextNodeByHandle = (
  nodeMap: Map<string, Node>,
  edgeIndex: Map<string, Edge[]>,
  sourceId: string | undefined,
  handleId: string | null | undefined,
): Node | null => {
  if (!sourceId) return null;
  const handleKey = handleId ?? "__default__";
  const edgesForHandle = edgeIndex.get(`${sourceId}-${handleKey}`);
  if (!edgesForHandle || edgesForHandle.length === 0) return null;

  const edge = edgesForHandle[0];
  const target = nodeMap.get(edge.target);

  // Jumps are no longer skipped to allow correct path tracking and page switching in the designer
  return target || null;

  return target || null;
};

const findNextNode = (
  nodeMap: Map<string, Node>,
  edgeIndex: Map<string, Edge[]>,
  sourceNode: Node,
  options: NextNodeOptions = {},
): Node | null => {
  if (!sourceNode) return null;
  const { handleId, index, label, attachment } = options;

  const possibleHandles: (string | null)[] = [];
  if (handleId) possibleHandles.push(handleId);
  if (index !== undefined) {
    possibleHandles.push(`button-${index}`);
    possibleHandles.push(`attachment-${index}`);
    possibleHandles.push(`option-${index}`);
  }
  if (label) {
    possibleHandles.push(`button-${label}`);
    possibleHandles.push(`attachment-${label}`);
    possibleHandles.push(`option-${label}`);
  }
  if (attachment?.id) {
    possibleHandles.push(`button-${attachment.id}`);
    possibleHandles.push(`attachment-${attachment.id}`);
    possibleHandles.push(`option-${attachment.id}`);
  }

  if (sourceNode.data) {
    const allOps = [
      ...(sourceNode.data.attachments || []),
      ...(sourceNode.data.options || []),
      ...((sourceNode.data.data?.attachments as Attachment[]) || []),
    ];

    let matched = handleId
      ? allOps.find((o) => String(o.value) === String(handleId))
      : null;

    if (!matched && label) {
      matched = allOps.find((o) => {
        const userInput = String(label).toLowerCase().trim();
        const optionLabel = String(o.label || "")
          .toLowerCase()
          .trim();
        const optionValue = String(o.value || "")
          .toLowerCase()
          .trim();

        if (optionLabel === userInput) return true;
        if (optionValue === userInput) return true;

        if (optionValue.includes(",")) {
          const aliases = optionValue.split(",").map((v) => v.trim());
          if (aliases.includes(userInput)) return true;
        }

        return false;
      });
    }

    if (matched && matched.id) {
      possibleHandles.push(`button-${matched.id}`);
      possibleHandles.push(`option-${matched.id}`);
    }
  }

  possibleHandles.push("next");
  possibleHandles.push("continue");
  possibleHandles.push("valid");
  possibleHandles.push("__default__");
  possibleHandles.push(null);

  for (const hId of possibleHandles) {
    const next = getNextNodeByHandle(nodeMap, edgeIndex, sourceNode.id, hId);
    if (next) return next;
  }
  return null;
};

const findStartNode = (nodes: Node[], tabs: any[] = []): Node | null => {
  if (tabs.length > 0) {
    const firstPage = tabs[0];
    const firstPageNodes = nodes.filter((n) => {
      return (firstPage.nodes || []).some((fn: any) => fn.id === n.id);
    });

    const pageStart = firstPageNodes.find(
      (n) =>
        n.data?.type?.toLowerCase() === "start" ||
        n.type?.toLowerCase() === "start",
    );
    if (pageStart) return pageStart;

    const pageEntry = firstPageNodes.find(
      (n) =>
        n.data?.type?.toLowerCase() === "pageentry" ||
        n.type?.toLowerCase() === "pageentry",
    );
    if (pageEntry) return pageEntry;
  }

  return (
    nodes.find(
      (n) =>
        n.data?.type?.toLowerCase() === "start" ||
        n.type?.toLowerCase() === "start",
    ) || null
  );
};

const getNodeType = (node: Node | null) => node?.data?.type || node?.type || "";

const getNodeLabel = (node: Node | null | undefined) =>
  node?.data?.nodeName || node?.data?.label || node?.label || node?.id;

const getFormMode = (node: Node | null): string => {
  if (!node) return "form";
  const d = node.data;
  if (!d) return "form";

  const dRaw = d as any;
  const nodeType = String(dRaw.type || node.type || "").toLowerCase();
  if (nodeType === "page" || nodeType === "pagebuilder") return "page";

  return (
    dRaw.mode ||
    dRaw.formSettings?.mode ||
    dRaw.formBuilderData?.formSettings?.mode ||
    dRaw.formBuilderData?.mode ||
    dRaw.data?.formSettings?.mode ||
    dRaw.data?.formBuilderData?.formSettings?.mode ||
    dRaw.data?.formBuilderData?.mode ||
    dRaw.data?.mode ||
    dRaw.formData?.formSettings?.mode ||
    dRaw.formData?.mode ||
    "form"
  );
};

const getFormPages = (node: Node | null): FormPage[] => {
  if (!node) return [];
  const d = node.data;
  if (!d) return [];

  if (d.pages?.length) return d.pages;
  if (d.formBuilderData?.pages?.length) return d.formBuilderData.pages;
  if (d.data?.pages?.length) return d.data.pages;
  if (d.data?.formBuilderData?.pages?.length)
    return d.data.formBuilderData.pages;
  if (d.formData?.pages?.length) return d.formData.pages;
  if (node.formData?.pages?.length) return node.formData.pages;

  const fields = getFormFields(node);
  if (fields.length) {
    return [{ id: "default", name: "Form", fields }];
  }

  return [];
};

const getFormFields = (node: Node | null): FormField[] => {
  if (!node) return [];
  const d = node.data;
  if (!d) return [];

  if (d.formFields?.length) return d.formFields;
  if (d.formBuilderData?.formFields?.length)
    return d.formBuilderData.formFields;
  if (d.formSchema?.fields?.length) return d.formSchema.fields;
  if (d.formData?.formFields?.length) return d.formData.formFields;
  if (d.data?.formFields?.length) return d.data.formFields;
  if (d.data?.formBuilderData?.formFields?.length)
    return d.data.formBuilderData.formFields;

  if (node.formData?.formFields?.length) return node.formData.formFields;

  if (d.formSchema?.formFields?.length) return d.formSchema.formFields;
  if (node.data?.formData?.formFields?.length)
    return node.data.formData.formFields;

  return [];
};

const formatVisitTimestamp = (ts: string) => {
  if (!ts) return formatWhatsAppTime();
  const d = dayjs(ts);
  return d.isValid() ? d.format("h:mm A") : ts;
};

interface Message {
  id: string;
  from: string;
  text?: string;
  type?: string;
  isHtml?: boolean;
  nodeId?: string;
  nodeLabel?: string;
  attachmentType?: string;
  attachments?: Attachment[];
  mediaUrl?: string | null;
  timestamp?: string;
  fields?: FormField[];
  pages?: FormPage[];
  currentPageIndex?: number;
  submitted?: boolean;
  submittedValues?: Record<string, FormValue>;
  fieldOptions?: OptionItem[];
  fieldType?: string;
  fieldId?: string;
  optionId?: string | number;
  isPage?: boolean;
  [key: string]: unknown;
}

interface FormSubmissionValue {
  id: string;
  label: string;
  value: string | number | boolean;
}

interface FormSubmission {
  id: string;
  nodeId: string;
  nodeLabel?: string;
  timestamp?: string;
  values: FormSubmissionValue[];
}

interface NextNodeOptions {
  handleId?: string | null;
  index?: number;
  label?: string;
  attachment?: Attachment | OptionItem | null;
}

interface ResizeStart {
  x: number;
  y: number;
  w: number;
  h: number;
  direction: string;
}

interface Visit {
  nodeId: string;
  nodeType: string;
  nodeName?: string;
  payload?: any;
  timestamp?: string;
}

const ConversationPreviewModal: React.FC<ConversationPreviewModalProps> = ({
  open,
  nodes,
  edges,
  flowId,
  versionId,
  getContainer,
  globalSettings: propGlobalSettings,
  onPathChange,
  replayExecutionId,
  isPaused,
  onExecutionComplete,
  isSidebarOpen,
  tabs = [],
}) => {
  const [createExecution] = useMutation(CREATE_EXECUTION);
  const [updateExecution] = useMutation(UPDATE_EXECUTION);
  const [executionId, setExecutionId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const executionIdRef = useRef<string | null>(null);
  const isStartingRef = useRef(false);

  useEffect(() => {
    executionIdRef.current = executionId;
  }, [executionId]);
  const nodeMap = useMemo(() => buildNodeMap(nodes || []), [nodes]);
  const edgeIndex = useMemo(() => buildEdgeIndex(edges || []), [edges]);
  const topAnchorRef = useRef<HTMLDivElement>(null);
  const bottomAnchorRef = useRef<HTMLDivElement>(null);
  const lastMessageRef = useRef<HTMLDivElement>(null);
  const portalContainer = useMemo(
    () => getContainer?.() ?? document.body,
    [getContainer],
  );

  const popoutTab = useCallback(
    (tab: { id: string; url: string; title: string }) => {
      const width = 1000;
      const height = 700;
      const left = (window.screen.width - width) / 2;
      const top = (window.screen.height - height) / 2;

      const win = window.open(
        tab.url,
        `popout-${tab.id}`,
        `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes,status=yes`,
      );

      if (win) {
        win.focus();
      }
    },
    [],
  );

  const [winPosition, setWinPosition] = useState({ x: 40, y: 50 });
  const [winSize, setWinSize] = useState({ width: 480, height: 550 });
  const [isMinimized, setIsMinimized] = useState(false);
  const isDragging = useRef(false);
  const dragOffset = useRef({ x: 0, y: 0 });
  const isResizing = useRef(false);
  const resizeStart = useRef<ResizeStart>({
    x: 0,
    y: 0,
    w: 0,
    h: 0,
    direction: "",
  });

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (isDragging.current) {
        setWinPosition({
          x: e.clientX - dragOffset.current.x,
          y: e.clientY - dragOffset.current.y,
        });
      } else if (isResizing.current) {
        const { x, y, w, h, direction } = resizeStart.current;
        const deltaX = e.clientX - x;
        const deltaY = e.clientY - y;

        let newWidth = w;
        let newHeight = h;
        let newX = winPosition.x;
        let newY = winPosition.y;

        if (direction.includes("e")) {
          newWidth = Math.max(300, w + deltaX);
        } else if (direction.includes("w")) {
          newWidth = Math.max(300, w - deltaX);
          newX = winPosition.x + (w - newWidth);
        }

        if (direction.includes("s")) {
          newHeight = Math.max(400, h + deltaY);
        } else if (direction.includes("n")) {
          newHeight = Math.max(400, h - deltaY);
          newY = winPosition.y + (h - newHeight);
        }

        setWinSize({ width: newWidth, height: newHeight });
        setWinPosition({ x: newX, y: newY });
      }
    },
    [winPosition],
  );

  const handleMouseUp = useCallback(() => {
    isDragging.current = false;
    isResizing.current = false;
    document.removeEventListener("mousemove", handleMouseMove);
    document.removeEventListener("mouseup", handleMouseUp);
  }, [handleMouseMove]);

  const startDrag = (e: React.MouseEvent) => {
    if (
      (e.target as HTMLElement).closest("button") ||
      (e.target as HTMLElement).closest(".cp-view-mode-container") ||
      (e.target as HTMLElement).closest(".cp-segmented-control")
    ) {
      return;
    }
    isDragging.current = true;
    dragOffset.current = {
      x: e.clientX - winPosition.x,
      y: e.clientY - winPosition.y,
    };
    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
  };

  const startResize = (e: React.MouseEvent, direction: string) => {
    e.stopPropagation();
    isResizing.current = true;
    resizeStart.current = {
      x: e.clientX,
      y: e.clientY,
      w: winSize.width,
      h: winSize.height,
      direction,
    };
    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
  };

  const globalSettings = useMemo<GlobalSettings>(() => {
    let data: GlobalSettings = {};
    if (propGlobalSettings && Object.keys(propGlobalSettings).length > 0) {
      data = propGlobalSettings;
    } else {
      const propsNode = nodes?.find(
        (n) => n.data?.type === "Properties" || n.type === "Properties",
      );
      data = propsNode?.data || {};
    }

    const isDigital = data.settingsType === "WhatsApp Settings";

    return {
      ...data,
      languages: isDigital
        ? data.digitalLanguages || data.languages || []
        : data.languages || [],
      defaultLanguage: isDigital
        ? data.digitalDefaultLanguage || data.defaultLanguage || null
        : data.defaultLanguage || null,
    };
  }, [nodes, propGlobalSettings]);

  const { availableLanguages, defaultLanguage } = useMemo(() => {
    return {
      availableLanguages: globalSettings.languages || [],
      defaultLanguage: globalSettings.defaultLanguage?.code || "en",
    };
  }, [globalSettings]);

  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedLanguage, setSelectedLanguage] = useState(defaultLanguage);
  const [currentNode, setCurrentNode] = useState<Node | null>(null);
  const [currentFieldIndex, setCurrentFieldIndex] = useState(0);
  const [inputValue, setInputValue] = useState("");
  const [isAwaitingInput, setIsAwaitingInput] = useState(false);
  const [visited, setVisited] = useState<Visit[]>([]);
  const [sidebarMode, setSidebarMode] = useState("none");
  const [viewMode, setViewMode] = useState("desktop");
  const [isViewModesOpen, setIsViewModesOpen] = useState(false);

  useEffect(() => {
    const sidebarWidth = sidebarMode !== "none" ? 300 : 0;
    let deviceWidth = 480;
    let deviceHeight = 550;

    if (viewMode === "mobile") {
      deviceWidth = 375;
    } else if (viewMode === "tablet") {
      deviceWidth = 400;
      deviceHeight = 600;
    }

    setWinSize({
      width: deviceWidth + sidebarWidth,
      height: deviceHeight,
    });

    if (isInitialLoad.current || viewMode !== "desktop") {
      setWinPosition((prev) => ({ ...prev, x: 40 }));
    }
  }, [viewMode, sidebarMode]);
  const [previewSettings, setPreviewSettings] = useState<PreviewSettingsState>(
    () => {
      const saved = localStorage.getItem("previewSettings");
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          return {
            fontSize: 14,
            fontFamily: "'Poppins', sans-serif",
            chatBackground: "#FAF7F5",
            backgroundImage: "",
            botBubbleBg: "#F3F0EE",
            botBubbleTextColor: "#2D2926",
            userBubbleBg: "#78350F",
            userBubbleTextColor: "#FFFFFF",
            accentColor: "#92400E",
            botAvatar: "https://cdn-icons-gif.flaticon.com/17576/17576937.gif",
            showTail: true,
            footerText: "Powered by AgnoShin Technologies",
            showUserAvatar: true,
            btnShape: "rounded",
            ...parsed,
          };
        } catch (e) {
          console.error("Failed to parse previewSettings from localStorage", e);
        }
      }
      return {
        fontSize: 14,
        fontFamily: "'Poppins', sans-serif",
        chatBackground: "#FAF7F5",
        backgroundImage: "",
        botBubbleBg: "#F3F0EE",
        botBubbleTextColor: "#2D2926",
        userBubbleBg: "#78350F",
        userBubbleTextColor: "#FFFFFF",
        accentColor: "#92400E",
        botAvatar: "https://cdn-icons-png.flaticon.com/512/4712/4712035.png",
        showTail: true,
        footerText: "Powered by AgnoShin Technologies",
        showUserAvatar: true,
        btnShape: "rounded",
      };
    },
  );

  useEffect(() => {
    localStorage.setItem("previewSettings", JSON.stringify(previewSettings));
  }, [previewSettings]);
  const [formValues, setFormValues] = useState<Record<string, FormValue>>({});
  const [formErrors, setFormErrors] = useState<Record<string, string | null>>(
    {},
  );
  const [flowSessionId, setFlowSessionId] = useState(0);
  const [formSubmissions, setFormSubmissions] = useState<FormSubmission[]>([]);
  const [isCompleted, setIsCompleted] = useState(false);
  const isInitialLoad = useRef(true);
  const externalSubmitTimerRef = useRef<number | null>(null);
  const [nextNodeToProcess, setNextNodeToProcess] = useState<Node | null>(null);

  const [sessionVariables, setSessionVariables] = useState<
    Record<string, unknown>
  >({});

  useEffect(() => {
    if (open) {
      const vars: Record<string, any> = {};

      const propsNode = nodes?.find(
        (n) => n.data?.type === "Properties" || n.type === "Properties",
      );
      if (propsNode?.data) {
        const dynamicFields = (propsNode.data.dynamicFields || []) as {
          field: string;
          value: any;
        }[];
        const callVariables = (propsNode.data.callVariables || []) as {
          field: string;
          value: any;
        }[];
        dynamicFields.forEach((f) => {
          if (f.field) vars[f.field] = f.value;
        });
        callVariables.forEach((f) => {
          if (f.field) vars[f.field] = f.value;
        });
      }

      const params = new URLSearchParams(window.location.search);
      params.forEach((val, key) => {
        vars[`query.${key}`] = val;
        if (Object.prototype.hasOwnProperty.call(vars, key)) {
          vars[key] = val;
        }
      });

      setSessionVariables(vars);
    }
  }, [open, nodes]);

  const resolveVariables = useCallback(
    (text: string) => {
      if (!text || typeof text !== "string") return text;
      return text.replace(/\{\{([^}]+)\}\}/g, (match, key) => {
        const trimmedKey = key.trim();
        return sessionVariables[trimmedKey] !== undefined
          ? String(sessionVariables[trimmedKey])
          : match;
      });
    },
    [sessionVariables],
  );

  const [historyItems, setHistoryItems] = useState<Message[]>([]);
  const [replayIndex, setReplayIndex] = useState(-1);
  const [replayedExecutionStatus, setReplayedExecutionStatus] = useState<
    string | null
  >(null);
  const [isReplaying, setIsReplaying] = useState(false);
  const [isReplayPaused, setIsReplayPaused] = useState(false);
  const replayInitializedRef = useRef<string | null>(null);
  const replayVersionRef = useRef<string | null>(null);

  const scheduleNext = useCallback((next: Node | null) => {
    if (next) {
      setNextNodeToProcess(next);
    }
  }, []);

  const displayLanguages = useMemo(() => {
    return availableLanguages.filter(
      (lang: LanguageOption) => lang.code !== "en",
    );
  }, [availableLanguages]);

  useEffect(() => {
    if (!isInitialLoad.current) {
      const filtered = messages.filter((msg) => !!msg);
      const lastMsg = filtered[filtered.length - 1];

      if (lastMsg?.type === "form" && lastMessageRef.current) {
        lastMessageRef.current.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      } else if (bottomAnchorRef.current) {
        bottomAnchorRef.current.scrollIntoView({
          behavior: "smooth",
          block: "end",
        });
      }
    }
    if (onPathChange) {
      onPathChange(visited, isCompleted);
    }
  }, [messages, visited, isCompleted, onPathChange]);

  const { data: replayData } = useQuery(GET_EXECUTION, {
    variables: { id: replayExecutionId },
    skip: !replayExecutionId || !open,
  });

  useEffect(() => {
    if (
      replayData?.getExecution &&
      replayExecutionId &&
      (replayInitializedRef.current !== replayExecutionId ||
        replayVersionRef.current !== versionId)
    ) {
      replayInitializedRef.current = replayExecutionId;
      replayVersionRef.current = versionId || null;
      const { path, responses, status, timeline } = replayData.getExecution;
      setReplayedExecutionStatus(status);

      let historyMessages: Message[] = [];

      const isNewFormat =
        path &&
        Array.isArray(path) &&
        path.length > 0 &&
        "messageId" in path[0];

      if (isNewFormat || (timeline && timeline.length > 0)) {
        const sourceData = isNewFormat ? path : timeline;

        historyMessages = (sourceData as TimelineMessage[]).map((tm) => {
          const isBot = tm.participant?.participantType === "SYSTEM";
          const from = isBot ? BOT : USER;
          const body = tm.body || {};
          const rich = body.richMediaPayload;

          const msg: Message = {
            id: tm.messageId,
            from,
            text: body.elementText?.text || "",
            type: body.elementType === "form" ? "form" : "text",
            isHtml: true,
            nodeId: tm.nodeId || "",
            nodeLabel: body.formData?.formName || "",
            attachmentType:
              rich?.attachmentType ||
              (rich?.actions?.length ? "button" : "none"),
            attachments: rich?.actions?.map((a: any, idx: number) => ({
              id: idx,
              label: a.text,
              value: a.payload,
              action: a.text,
            })),
            mediaUrl: rich?.mediaUrl || null,
            fields: body.formData?.formFields,
            pages: undefined,
            submitted: !!body.formData,
            submittedValues: body.formData
              ? Object.fromEntries(
                  (body.formData.formFields || []).map((f: any) => [
                    f.label || f.id,
                    f.value,
                  ]),
                )
              : undefined,
            timestamp: formatVisitTimestamp(tm.timestamp || ""),
          };
          return msg;
        });
      } else {
        historyMessages = (path || []).flatMap((visit: Visit, idx: number) => {
          let node = nodeMap.get(visit.nodeId);
          if (!node && visit.nodeName) {
            node = nodes?.find((n) => getNodeLabel(n) === visit.nodeName);
          }

          if (!node) {
            if (visit.payload) {
              const { text, attachments, mediaUrl, isHtml, attachmentType } =
                visit.payload;
              return [
                {
                  id: `replay-bot-${idx}-payload`,
                  from: BOT,
                  text: text || "",
                  type: "text",
                  isHtml: isHtml !== false,
                  nodeId: visit.nodeId,
                  nodeLabel: visit.nodeName,
                  attachmentType: attachmentType || "none",
                  attachments: attachments || [],
                  mediaUrl: mediaUrl || null,
                  timestamp: formatVisitTimestamp(visit.timestamp!),
                },
              ];
            }
            return [];
          }

          const type = getNodeType(node);
          const label = getNodeLabel(node);
          const msgs: Message[] = [];

          const resp =
            (label ? (responses || {})[label] : undefined) ||
            (responses || {})[node.id];

          if (type === "SendMessage") {
            const langData = node.data?.translations?.[selectedLanguage] || {};

            let text =
              langData.message ||
              node.data?.messagesByLanguage?.[selectedLanguage] ||
              node.data?.message ||
              "";
            text = resolveVariables(text);
            const attachmentType =
              node.data?.attachmentType ||
              node.attachmentType ||
              node.data?.data?.attachmentType ||
              "none";
            let attachments = langData.attachments;
            if (
              !attachments ||
              (Array.isArray(attachments) && attachments.length === 0)
            ) {
              attachments =
                node.data?.attachments ||
                node.attachments ||
                node.data?.data?.attachments ||
                [];
            }
            const mediaUrl =
              langData.mediaUrl ||
              node.data?.mediaUrl ||
              node.mediaUrl ||
              node.data?.data?.mediaUrl;

            msgs.push({
              id: `replay-bot-${idx}`,
              from: BOT,
              text,
              type: "text",
              isHtml: true,
              nodeId: node.id,
              attachmentType,
              attachments,
              mediaUrl,
              timestamp: formatVisitTimestamp(visit.timestamp!),
            });
          } else if (
            type === "Scripting" ||
            type === "Script" ||
            type === "FormBuilder" ||
            type.toLowerCase() === "formbuilder"
          ) {
            const fields = getFormFields(node);
            const pages = getFormPages(node);
            const isSubmitted = !!resp && typeof resp === "object";

            msgs.push({
              id: `replay-bot-${idx}-form`,
              from: BOT,
              type: "form",
              nodeId: node.id,
              nodeLabel: label,
              fields,
              pages,
              submitted: isSubmitted,
              submittedValues: isSubmitted ? resp : {},
              timestamp: formatVisitTimestamp(visit.timestamp!),
            });
          } else if (type === "Menu") {
            msgs.push({
              id: `replay-bot-${idx}`,
              from: BOT,
              text: node.data?.nodeDescription || node.data?.nodeName || "",
              nodeId: node.id,
              attachmentType: "button",
              attachments: (node.data?.options || []).map(
                (opt: OptionItem) => ({
                  id: opt.id,
                  label: opt.action || opt.label || "Option",
                  handleId: `option-${opt.id}`,
                }),
              ),
              timestamp: formatVisitTimestamp(visit.timestamp!),
            });
          } else if (type === "Announcement") {
            msgs.push({
              id: `replay-bot-${idx}`,
              from: BOT,
              text:
                node.data?.ttsByLanguage?.[selectedLanguage]?.text ||
                node.data?.nodeDescription ||
                node.data?.nodeName ||
                "",
              nodeId: node.id,
              timestamp: formatVisitTimestamp(visit.timestamp!),
            });
          } else if (type === "Collect") {
            msgs.push({
              id: `replay-bot-${idx}`,
              from: BOT,
              text: resolveVariables(
                node.data?.nodeDescription || node.data?.nodeName || "",
              ),
              nodeId: node.id,
              timestamp: formatVisitTimestamp(visit.timestamp!),
            });
          } else {
            const text =
              node.data?.message ||
              node.data?.text ||
              node.data?.nodeDescription ||
              label;
            if (text && typeof text === "string" && text.trim()) {
              msgs.push({
                id: `replay-bot-${idx}`,
                from: BOT,
                text: resolveVariables(text),
                nodeId: node.id,
                timestamp: formatVisitTimestamp(visit.timestamp!),
              });
            }
          }

          if (resp && typeof resp === "string") {
            msgs.push({
              id: `replay-user-${idx}`,
              from: USER,
              text: resp,
              nodeId: node.id,
              timestamp: formatVisitTimestamp(visit.timestamp!),
            });
          }

          return msgs;
        });
      }

      if (!isNewFormat) {
        const historySubmissions = (path || [])
          .map((visit: Visit) => {
            if (!visit.nodeId) return null;
            const node = nodeMap.get(visit.nodeId);
            if (
              !node ||
              (getNodeType(node) !== "Scripting" &&
                getNodeType(node) !== "Script" &&
                getNodeType(node) !== "FormBuilder")
            )
              return null;

            const nodeLabel = getNodeLabel(node);
            const resp =
              (nodeLabel ? (responses || {})[nodeLabel] : undefined) ||
              (responses || {})[node.id];
            if (!resp || typeof resp !== "object") return null;

            const fields = getFormFields(node);

            return {
              id: `replay-sub-${node.id}-${visit.timestamp}`,
              nodeId: node.id,
              nodeLabel: nodeLabel,
              timestamp: formatVisitTimestamp(visit.timestamp!),
              values: Object.entries(resp)
                .map(([fid, fval]) => {
                  const rawValue = Array.isArray(fval) ? fval.join(", ") : fval;
                  const value =
                    typeof rawValue === "string" ||
                    typeof rawValue === "number" ||
                    typeof rawValue === "boolean"
                      ? rawValue
                      : String(rawValue);
                  return {
                    id: fid,
                    label:
                      fields.find(
                        (f: FormField) => f.label === fid || f.id === fid,
                      )?.label || fid,
                    value,
                  };
                })
                .filter((item: FormSubmissionValue) => item.value !== ""),
            };
          })
          .filter((item: FormSubmission | null): item is FormSubmission =>
            Boolean(item),
          );
        setFormSubmissions(historySubmissions);
      } else {
        setFormSubmissions([]);
      }
      setHistoryItems(historyMessages);
      setMessages([]);
      setVisited([]);
      setIsCompleted(false);
      setReplayIndex(0);
      setIsReplaying(true);
      setIsReplayPaused(false);
      setIsAwaitingInput(false);
    }
  }, [
    replayData,
    nodeMap,
    nodes,
    selectedLanguage,
    replayExecutionId,
    versionId,
    resolveVariables,
  ]);

  useEffect(() => {
    if (!open || !replayExecutionId) {
      replayInitializedRef.current = null;
      replayVersionRef.current = null;
    }
  }, [open, replayExecutionId]);

  useEffect(() => {
    if (replayIndex >= 0 && replayIndex < historyItems.length) {
      if (!isReplayPaused) {
        const timer = setTimeout(() => {
          const nextMsg = historyItems[replayIndex];
          if (nextMsg) {
            setMessages((prev) => [...prev, nextMsg]);
            if (nextMsg.nodeId) {
              setVisited((v) => {
                if (v.some((item) => item.nodeId === nextMsg.nodeId)) return v;
                return [
                  ...v,
                  {
                    nodeId: nextMsg.nodeId as string,
                    nodeType: nextMsg.type || "text",
                    timestamp: nextMsg.timestamp,
                  },
                ];
              });
            }
          }
          setReplayIndex((prev) => prev + 1);
        }, 500);
        return () => clearTimeout(timer);
      }
    } else if (
      replayIndex === historyItems.length &&
      historyItems.length > 0 &&
      isReplaying
    ) {
      setIsReplaying(false);
      if (replayedExecutionStatus === "COMPLETED") {
        setIsCompleted(true);
      }
      if (replayedExecutionStatus !== "COMPLETED" && !executionId) {
        const targetId = replayExecutionId ?? null;
        setExecutionId(targetId);
        executionIdRef.current = targetId;
        const { path, responses } = replayData.getExecution;
        if (path && path.length > 0) {
          const lastVisit = path[path.length - 1];
          const lastNode = nodeMap.get(lastVisit.nodeId);
          if (lastNode) {
            setCurrentNode(lastNode);
            setCurrentFieldIndex(0);

            const type = getNodeType(lastNode);
            if (
              type === "Scripting" ||
              type === "Script" ||
              type === "FormBuilder"
            ) {
              const resp = (responses || {})[lastNode.id];
              if (!resp || typeof resp !== "object") {
                setIsAwaitingInput(true);
                const fields = getFormFields(lastNode);
                const initialValues: Record<string, FormValue> = {};
                fields.forEach((f: FormField) => {
                  initialValues[f.id] = f.type === "checkbox" ? [] : "";
                });
                setFormValues(initialValues);
              }
            } else if (
              type === "Menu" ||
              type === "Collect" ||
              type === "SendMessage"
            ) {
              setIsAwaitingInput(true);
            }
          }
        }
      }
    }
  }, [
    replayIndex,
    historyItems,
    isReplayPaused,
    executionId,
    replayExecutionId,
    replayData,
    nodeMap,
    replayedExecutionStatus,
    isReplaying,
  ]);

  useEffect(() => {
    if (
      executionId &&
      !isReplaying &&
      (visited.length > 0 || messages.length > 0)
    ) {
      const timer = setTimeout(() => {
        const lastVisit =
          visited.length > 0 ? visited[visited.length - 1] : null;
        const lastCanvasNode = lastVisit
          ? (nodeMap.get(lastVisit.nodeId) ?? null)
          : null;
        const currentNodeSnapshot = lastCanvasNode
          ? getCurrentNodeSnapshot(
              lastCanvasNode as any,
              nodes as any,
              edges as any,
            )
          : null;

        let currentPage = "1";
        if (lastVisit && tabs && tabs.length > 0) {
          const pageIdx = tabs.findIndex((tab) =>
            (tab.nodes || []).some((n: any) => n.id === lastVisit.nodeId),
          );
          if (pageIdx !== -1) {
            currentPage = String(pageIdx + 1);
          } else {
            const currentPageRaw =
              lastCanvasNode?.parentId || lastCanvasNode?.data?.pageId || "1";
            currentPage = String(currentPageRaw).replace(/^page-/, "");
          }
        } else {
          const currentPageRaw =
            lastCanvasNode?.parentId || lastCanvasNode?.data?.pageId || "1";
          currentPage = String(currentPageRaw).replace(/^page-/, "");
        }

        updateExecution({
          variables: {
            id: executionId,
            conversation_id: conversationId ?? undefined,
            path: buildTimelineFromMessages(
              messages,
              sessionId ?? "",
              conversationId ?? "",
              getVisitorId() ?? "",
            ),
            current_node: currentNodeSnapshot,
            current_page: currentPage,
            waiting_for_input: isCompleted ? false : isAwaitingInput,
            status: isCompleted ? "COMPLETED" : "ACTIVE",
          },
        }).catch((err) => console.error("Sync failed", err));
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [
    messages,
    executionId,
    sessionId,
    conversationId,
    updateExecution,
    isCompleted,
    isReplaying,
    isAwaitingInput,
    visited,
    nodeMap,
    nodes,
    edges,
    tabs,
  ]);

  useEffect(() => {
    if (visited.length > 0 && !isCompleted && !isReplaying) {
      const lastVisit = visited[visited.length - 1];
      const lastNode = nodeMap.get(lastVisit.nodeId);
      if (lastNode) {
        const nodeType = getNodeType(lastNode);
        if (
          nodeType === "End" ||
          nodeType === "end" ||
          nodeType.toLowerCase() === "end"
        ) {
          setIsCompleted(true);
          if (onExecutionComplete) {
            onExecutionComplete();
          }
        }
      }
    }
  }, [visited, nodeMap, isCompleted, isReplaying, onExecutionComplete]);

  useEffect(() => {
    if (!open && executionId && !replayExecutionId) {
      updateExecution({
        variables: {
          id: executionId,
          status: "COMPLETED",
          waiting_for_input: false,
        },
      });
      setExecutionId(null);
      executionIdRef.current = null;
    }
  }, [open, executionId, replayExecutionId, updateExecution]);

  const resetState = useCallback(() => {
    setMessages([]);
    setExecutionId(null);
    setSessionId(null);
    setConversationId(null);
    setCurrentNode(null);
    setCurrentFieldIndex(0);
    setInputValue("");
    setIsAwaitingInput(false);
    setVisited([]);
    setFormValues({});
    setFormErrors({});
    setFormSubmissions([]);
    setIsCompleted(false);
    setNextNodeToProcess(null);
    setHistoryItems([]);
    setReplayIndex(-1);
    setReplayedExecutionStatus(null);
    setIsReplaying(false);
    setSidebarMode("none");
    setViewMode("desktop");
    setIsViewModesOpen(false);
    isInitialLoad.current = true;
    if (topAnchorRef.current) {
      topAnchorRef.current.scrollIntoView({ block: "start" });
    }
  }, []);

  const prevOpenRef = useRef(false);

  const appendMessage = useCallback((msg: Partial<Message>) => {
    setMessages((prev) => [
      ...prev,
      { ...msg, timestamp: formatWhatsAppTime() } as Message,
    ]);
  }, []);

  const renderNode = useCallback(
    (initialNode: Node | null) => {
      const processNode = (node: Node | null) => {
        if (!node) return;
        const type = getNodeType(node);

        if (type === "End" || type.toLowerCase() === "end") {
          setIsCompleted(true);
          if (onExecutionComplete) {
            onExecutionComplete();
          }
          return;
        }

        if (!getNodeLabel(node)) {
          const next = getNextNodeByHandle(nodeMap, edgeIndex, node.id, null);
          if (next) {
            scheduleNext(next);
          }
          return;
        }

        // Add current node to visited path to ensure it and incoming edges are highlighted in designer
        setVisited((prev) => {
          if (!prev.some((v) => v.nodeId === node.id)) {
            return [...prev, { nodeId: node.id, nodeType: type }];
          }
          return prev;
        });

        if (
          type === "Script" ||
          type === "Scripting" ||
          type === "FormBuilder" ||
          type.toLowerCase() === "formbuilder" ||
          type.toLowerCase() === "page"
        ) {
          const pages = getFormPages(node);
          const fields = getFormFields(node);

          if (!fields.length && !pages.length) {
            appendMessage({
              id: `n-${node.id}`,
              from: BOT,
              text: "",
              nodeId: node.id,
              nodeLabel: getNodeLabel(node),
            });
            const next = findNextNode(nodeMap, edgeIndex, node);
            if (next) {
              setCurrentNode(next);
              setCurrentFieldIndex(0);
              scheduleNext(next);
            } else {
              setIsCompleted(true);
            }
            return;
          }

          const initialValues: Record<string, FormValue> = {};
          fields.forEach((f: FormField) => {
            initialValues[f.id] = f.type === "checkbox" ? [] : "";
          });
          setFormValues(initialValues);

          const resolvedFields = fields.map((f: FormField) => {
            const resolvedField = { ...f };
            if (f.label) resolvedField.label = resolveVariables(f.label);
            if (f.placeholder)
              resolvedField.placeholder = resolveVariables(f.placeholder);
            if (f.options) {
              resolvedField.options = f.options.map(
                (opt: string | OptionItem) => {
                  if (typeof opt === "string") return resolveVariables(opt);
                  const resolvedOpt = { ...opt };
                  if (opt.label)
                    resolvedOpt.label = resolveVariables(opt.label);
                  return resolvedOpt;
                },
              );
            }
            if (f.messagesByLanguage) {
              resolvedField.messagesByLanguage = Object.fromEntries(
                Object.entries(f.messagesByLanguage).map(([lang, data]) => [
                  lang,
                  {
                    ...data,
                    label: data.label
                      ? resolveVariables(data.label)
                      : data.label,
                    placeholder: data.placeholder
                      ? resolveVariables(data.placeholder)
                      : data.placeholder,
                    options: data.options
                      ? data.options.map((opt) => resolveVariables(opt))
                      : data.options,
                  },
                ]),
              );
            }
            return resolvedField;
          });

          const resolvedPages = pages.map((p) => ({
            ...p,
            fields: p.fields.map(
              (f) => resolvedFields.find((rf) => rf.id === f.id) || f,
            ),
          }));

          const formMode = getFormMode(node);
          if (formMode === "page") {
            const runtimeUrl = `/form-runtime/${executionIdRef.current || executionId}/${node.id}`;

            const ivr_json = JSON.stringify({ nodes, edges, tabs });
            localStorage.setItem(
              `preview_ivr_${executionIdRef.current || executionId}`,
              ivr_json,
            );

            popoutTab({
              id: node.id,
              url: runtimeUrl,
              title: getNodeLabel(node) || "Form",
            });

            appendMessage({
              id: `n-${node.id}-page-msg`,
              from: BOT,
              type: "form",
              isPage: true,
              text: resolveVariables(
                typeof node.data?.pageMessage === "string"
                  ? node.data.pageMessage
                  : "A form has been opened in a new tab. Please complete it to proceed.",
              ),
              nodeId: node.id,
              nodeLabel: getNodeLabel(node),
              attachmentType: "button",
              fields: resolvedFields,
              pages: resolvedPages,
              attachments: [
                {
                  id: "btn-open-form",
                  label: "Open Form",
                  action: runtimeUrl,
                  actionType: "EXTERNAL_URL",
                } as Attachment,
              ],
            });

            setIsAwaitingInput(true);
            setCurrentNode(node);
            return;
          }

          appendMessage({
            id: `n-${node.id}-form`,
            from: BOT,
            type: "form",
            nodeId: node.id,
            nodeLabel: getNodeLabel(node),
            fields: resolvedFields,
            pages: resolvedPages,
            currentPageIndex: 0,
          });

          setIsAwaitingInput(true);
          setCurrentNode(node);
          return;
        }

        if (type === "SendMessage" || type.toLowerCase() === "sendmessage") {
          const langData = node.data?.translations?.[selectedLanguage] || {};
          const translatedMessage =
            langData.message ||
            node.data?.messagesByLanguage?.[selectedLanguage] ||
            node.data?.message ||
            "";

          const attachmentType =
            node.data?.attachmentType ||
            node.attachmentType ||
            node.data?.data?.attachmentType;

          let attachments = langData.attachments;
          if (
            !attachments ||
            (Array.isArray(attachments) && attachments.length === 0)
          ) {
            attachments =
              node.data?.attachments ||
              node.attachments ||
              node.data?.data?.attachments ||
              [];
          }

          const mediaUrl =
            langData.mediaUrl ||
            node.data?.mediaUrl ||
            node.mediaUrl ||
            node.data?.data?.mediaUrl;

          appendMessage({
            id: `n-${node.id}`,
            from: BOT,
            text: resolveVariables(translatedMessage),
            nodeId: node.id,
            nodeLabel: getNodeLabel(node),
            isHtml: true,
            attachmentType: attachmentType || "none",
            attachments: attachments || [],
            mediaUrl: mediaUrl || null,
          });

          setIsAwaitingInput(true);
          setCurrentNode(node);
          setCurrentFieldIndex(0);

          if (
            attachmentType === "button" &&
            attachments &&
            attachments.length > 0
          ) {
            return;
          }

          const next = findNextNode(nodeMap, edgeIndex, node);

          if (next) {
            setIsAwaitingInput(false);
            setCurrentNode(next);
            setCurrentFieldIndex(0);
            scheduleNext(next);
          } else {
            setIsCompleted(true);
          }
          return;
        }

        if (type === "Announcement" || type.toLowerCase() === "announcement") {
          const translatedAnnouncement =
            node.data?.ttsByLanguage?.[selectedLanguage]?.text ||
            node.data?.nodeDescription ||
            "";

          appendMessage({
            id: `n-${node.id}`,
            from: BOT,
            text: resolveVariables(translatedAnnouncement),
            nodeId: node.id,
            nodeLabel: getNodeLabel(node),
          });

          const next = findNextNode(nodeMap, edgeIndex, node);
          if (next) {
            setCurrentNode(next);
            setCurrentFieldIndex(0);
            scheduleNext(next);
          } else {
            setIsCompleted(true);
          }
          return;
        }

        if (type === "Menu" || type.toLowerCase() === "menu") {
          const promptText = node.data?.nodeDescription || "";
          const options = node.data?.options || [];

          appendMessage({
            id: `n-${node.id}`,
            from: BOT,
            text: resolveVariables(promptText),
            nodeId: node.id,
            nodeLabel: getNodeLabel(node),
            attachmentType: "button",
            attachments: options.map((opt: OptionItem) => ({
              id: opt.id,
              label: opt.action || "Option",
              handleId: `option-${opt.id}`,
            })),
          });

          setIsAwaitingInput(true);
          setCurrentNode(node);
          setCurrentFieldIndex(0);
          return;
        }

        if (
          type === "Collect" ||
          type.toLowerCase() === "collect" ||
          type.toLowerCase() === "promptcollect"
        ) {
          const promptText =
            node.data?.nodeDescription || node.data?.nodeName || "";

          appendMessage({
            id: `n-${node.id}`,
            from: BOT,
            text: resolveVariables(promptText),
            nodeId: node.id,
            nodeLabel: getNodeLabel(node),
          });

          setIsAwaitingInput(true);
          setCurrentNode(node);
          setCurrentFieldIndex(0);
          return;
        }

        if (type === "SetVariable" || type.toLowerCase() === "setvariable") {
          const varsToSet = (node.data?.variables || []) as Array<{
            name: string;
            type: string;
            value: string;
            key?: string;
          }>;
          const newSessionVars: Record<string, any> = {};
          varsToSet.forEach((v) => {
            if (v.name) {
              const resolvedValue = resolveVariables(v.value);
              if (v.type === "Assign") {
                newSessionVars[v.name] = resolvedValue;
              } else if (v.type === "Get Key" && v.key) {
                try {
                  const source =
                    typeof resolvedValue === "string" &&
                    (resolvedValue.startsWith("{") ||
                      resolvedValue.startsWith("["))
                      ? JSON.parse(resolvedValue)
                      : resolvedValue;

                  if (source && typeof source === "object") {
                    const resolvedKey = resolveVariables(v.key);
                    newSessionVars[v.name] = source[resolvedKey];
                  }
                } catch (e) {
                  console.error("Failed to parse source for Get Key", e);
                }
              }
            }
          });

          if (Object.keys(newSessionVars).length > 0) {
            setSessionVariables((prev) => ({
              ...prev,
              ...newSessionVars,
            }));
          }

          const next = findNextNode(nodeMap, edgeIndex, node);
          if (next) {
            setCurrentNode(next);
            setCurrentFieldIndex(0);
            scheduleNext(next);
          } else {
            setIsCompleted(true);
          }
          return;
        }

        if (type === "Start" || type.toLowerCase() === "start") {
          const next = findNextNode(nodeMap, edgeIndex, node);
          if (next) {
            setCurrentNode(next);
            setCurrentFieldIndex(0);
            scheduleNext(next);
          } else {
            setIsCompleted(true);
          }
          return;
        }

        if (
          type === "PageConnector" ||
          type.toLowerCase() === "pageconnector"
        ) {
          const targetId = node.data?.targetPageEntryId as string | undefined;
          const targetNode = targetId ? nodeMap.get(targetId) : null;

          if (targetNode) {
            setCurrentNode(targetNode);
            setCurrentFieldIndex(0);
            scheduleNext(targetNode);
          } else {
            const next = findNextNode(nodeMap, edgeIndex, node!);
            if (next) scheduleNext(next);
          }
          return;
        }

        if (type === "PageEntry" || type.toLowerCase() === "pageentry") {
          const nextIdViaData = (
            node!.data?.nextNodeIds as string[] | undefined
          )?.[0];
          const nextViaData = nextIdViaData ? nodeMap.get(nextIdViaData) : null;
          const next = nextViaData || findNextNode(nodeMap, edgeIndex, node!);
          if (next) {
            setCurrentNode(next);
            setCurrentFieldIndex(0);
            scheduleNext(next);
          } else {
            setIsCompleted(true);
          }
          return;
        }

        appendMessage({
          id: `n-${node!.id}`,
          from: BOT,
          text: "",
          nodeId: node!.id,
          nodeLabel: getNodeLabel(node!),
        });
        const next = findNextNode(nodeMap, edgeIndex, node!);
        if (next) {
          setCurrentNode(next);
          setCurrentFieldIndex(0);
          scheduleNext(next);
        } else {
          setIsCompleted(true);
        }
      };

      processNode(initialNode);
    },
    [
      nodeMap,
      edgeIndex,
      appendMessage,
      setCurrentNode,
      setCurrentFieldIndex,
      selectedLanguage,
      scheduleNext,
      resolveVariables,
      onExecutionComplete,
      nodes,
      edges,
      tabs,
      popoutTab,
      executionId,
      setIsAwaitingInput,
      setFormValues,
      setIsCompleted,
    ],
  );

  const validateForm = useCallback(
    (fields: FormField[]) => {
      const errors: Record<string, string> = {};
      let isValid = true;

      fields.forEach((f: FormField) => {
        const val = formValues[f.id];
        const isRequired = f.required === true || f.data?.required === true;

        if (isRequired && (!val || (Array.isArray(val) && val.length === 0))) {
          errors[f.id] = "This field is required";
          isValid = false;
        }

        if (
          val &&
          typeof val === "string" &&
          (f.type === "email" || f.inputType === "email")
        ) {
          const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
          if (!emailRegex.test(val)) {
            errors[f.id] = "Please enter a valid email address";
            isValid = false;
          }
        }

        if (
          val !== undefined &&
          val !== null &&
          val !== "" &&
          (typeof val === "string" || typeof val === "number") &&
          (f.type === "phone" ||
            f.type === "number" ||
            f.inputType === "tel" ||
            f.inputType === "number")
        ) {
          const stripped = val.toString().replace(/[\s\-()+]/g, "");
          if (!/^\d+$/.test(stripped)) {
            errors[f.id] = "Please enter a valid number";
            isValid = false;
          }
        }
      });

      setFormErrors(errors);
      return isValid;
    },
    [formValues],
  );

  const handleFormSubmit = useCallback(
    (externalValues?: Record<string, any>) => {
      if (!currentNode || isPaused) return;

      const valuesToSubmit = externalValues || formValues;
      const fields = getFormFields(currentNode);

      if (!externalValues && !validateForm(fields)) {
        return;
      }

      const submission = {
        id: `form-sub-${currentNode.id}-${Date.now()}`,
        nodeId: currentNode.id,
        nodeLabel: getNodeLabel(currentNode),
        timestamp: formatWhatsAppTime(),
        values: Object.entries(valuesToSubmit)
          .map(([id, val]) => {
            const formMsg = messages.find(
              (m) => m.nodeId === currentNode.id && m.type === "form",
            );
            const field = formMsg?.fields?.find((f) => f.id === id);

            const value = Array.isArray(val) ? val.join(", ") : (val ?? "");
            return {
              id,
              label: field?.label || id,
              value,
            };
          })
          .filter((item: FormSubmissionValue) => item.value !== ""),
      };

      if (submission.values.length > 0) {
        setFormSubmissions((prev) => [...prev, submission]);
      }

      setMessages((prev) => {
        const updatedMsgs = prev.map((msg) =>
          msg.nodeId === currentNode.id && msg.type === "form" && !msg.submitted
            ? {
                ...msg,
                submitted: true,
                submittedValues: Object.fromEntries(
                  Object.entries(valuesToSubmit).map(([fid, fval]) => [
                    fid,
                    fval,
                  ]),
                ),
                fields: (msg.fields || []).map((f) => ({
                  ...f,
                  value: Array.isArray(valuesToSubmit[f.id])
                    ? (valuesToSubmit[f.id] as Array<string | number>).join(
                        ", ",
                      )
                    : String(valuesToSubmit[f.id] ?? ""),
                })),
              }
            : msg,
        );

        return [
          ...updatedMsgs,
          {
            id: `form-success-${currentNode!.id}-${Date.now()}`,
            from: BOT,
            text: "Your response has been received.",
            type: "form_success",
            nodeId: currentNode!.id,
            timestamp: formatWhatsAppTime(),
          },
        ];
      });

      setSessionVariables((prev) => ({
        ...prev,
        ...valuesToSubmit,
      }));

      setFormValues({});
      setFormErrors({});
      setIsAwaitingInput(false);

      const next = findNextNode(nodeMap, edgeIndex, currentNode);
      if (next) {
        setCurrentNode(next);
        setCurrentFieldIndex(0);
        renderNode(next);
      } else {
        setCurrentNode(null);
        setIsCompleted(true);
      }
    },
    [
      currentNode,
      isPaused,
      validateForm,
      formValues,
      messages,
      setFormSubmissions,
      setMessages,
      setSessionVariables,
      setFormValues,
      setFormErrors,
      setIsAwaitingInput,
      nodeMap,
      edgeIndex,
      setVisited,
      setCurrentNode,
      setCurrentFieldIndex,
      renderNode,
      setIsCompleted,
    ],
  );

  useEffect(() => {
    if (executionId && open) {
      const channel = new BroadcastChannel(`flow-execution-${executionId}`);
      channel.onmessage = (event) => {
        if (event.data.type === "FORM_SUBMITTED") {
          if (
            currentNode &&
            (currentNode.id === event.data.nodeId ||
              getNodeLabel(currentNode) === event.data.nodeId)
          ) {
            const values = event.data.values || {};
            const delay =
              typeof event.data.displayDuration === "number"
                ? event.data.displayDuration
                : 1500;
            if (externalSubmitTimerRef.current) {
              clearTimeout(externalSubmitTimerRef.current);
            }
            externalSubmitTimerRef.current = window.setTimeout(() => {
              handleFormSubmit(values);
              externalSubmitTimerRef.current = null;
            }, delay);
          }
        }
      };
      return () => {
        channel.close();
        if (externalSubmitTimerRef.current) {
          clearTimeout(externalSubmitTimerRef.current);
          externalSubmitTimerRef.current = null;
        }
      };
    }
  }, [executionId, open, currentNode, handleFormSubmit]);

  useEffect(() => {
    if (visited.length > 0 && !isCompleted && !isReplaying) {
      const lastVisit = visited[visited.length - 1];
      const lastNode = nodeMap.get(lastVisit.nodeId);
      if (lastNode) {
        const nodeType = getNodeType(lastNode);
        if (
          nodeType === "End" ||
          nodeType === "end" ||
          nodeType.toLowerCase() === "end"
        ) {
          setIsCompleted(true);
          if (onExecutionComplete) {
            onExecutionComplete();
          }
        }
      }
    }
  }, [visited, nodeMap, isCompleted, isReplaying, onExecutionComplete]);

  useEffect(() => {
    if (open && !prevOpenRef.current) {
      setIsMinimized(false);
      if (!replayExecutionId) {
        resetState();
        setExecutionId(null);
      }
    }
    prevOpenRef.current = open;
  }, [open, replayExecutionId, resetState]);

  const isInteractionNode = useCallback((node: Node | null) => {
    if (!node) return false;
    const type = getNodeType(node).toLowerCase();
    if (
      [
        "menu",
        "collect",
        "promptcollect",
        "script",
        "scripting",
        "formbuilder",
      ].includes(type)
    )
      return true;

    if (type === "sendmessage") {
      const data = node.data || {};
      const attachmentType =
        data.attachmentType ||
        node.attachmentType ||
        (data as any).data?.attachmentType;
      const attachments =
        data.attachments ||
        node.attachments ||
        (data as any).data?.attachments ||
        [];
      return attachmentType === "button" && attachments.length > 0;
    }

    return false;
  }, []);

  const handleBack = useCallback(() => {
    if (visited.length <= 1 || isPaused || isReplaying) return;

    const newVisited = [...visited];
    const removedNodeIds: string[] = [];

    const currentVisit = newVisited.pop();
    if (currentVisit) removedNodeIds.push(currentVisit.nodeId);

    while (newVisited.length > 1) {
      const last = newVisited[newVisited.length - 1];
      const node = nodeMap.get(last.nodeId);
      if (node && !isInteractionNode(node)) {
        newVisited.pop();
        removedNodeIds.push(last.nodeId);
      } else {
        break;
      }
    }

    const targetVisit = newVisited[newVisited.length - 1];
    const targetNode = nodeMap.get(targetVisit.nodeId);

    if (!targetNode) return;

    setMessages((prev) =>
      prev.filter(
        (m) =>
          m.nodeId &&
          !removedNodeIds.includes(m.nodeId) &&
          m.nodeId !== targetVisit.nodeId,
      ),
    );
    setFormSubmissions((prev) =>
      prev.filter(
        (s) =>
          !removedNodeIds.includes(s.nodeId) && s.nodeId !== targetVisit.nodeId,
      ),
    );

    setVisited(newVisited);
    setCurrentNode(targetNode);
    setCurrentFieldIndex(0);
    setInputValue("");
    setIsAwaitingInput(false);
    setIsCompleted(false);
    setNextNodeToProcess(null);

    renderNode(targetNode);
    message.info("Going back...");
  }, [visited, nodeMap, isPaused, isReplaying, renderNode, isInteractionNode]);

  useEffect(() => {
    if (!isPaused && nextNodeToProcess && open) {
      const delay = ["pageconnector", "pageentry", "symbolic"].includes(
        (getNodeType(nextNodeToProcess) || "").toLowerCase(),
      )
        ? 0
        : 800;
      const timer = setTimeout(() => {
        const node = nextNodeToProcess;
        setNextNodeToProcess(null);
        renderNode(node);
      }, delay);
      return () => clearTimeout(timer);
    }
  }, [isPaused, nextNodeToProcess, renderNode, open]);

  const startFlow = useCallback(async () => {
    const startNode = findStartNode(nodes || [], tabs);
    let firstRealNode: Node | null = null;

    if (startNode) {
      firstRealNode = getNextNodeByHandle(
        nodeMap,
        edgeIndex,
        startNode.id,
        null,
      );
    }

    if (!firstRealNode) {
      const outgoingTargets = new Set(edges.map((e) => e.target));
      const potentialStarts = nodes.filter(
        (n) =>
          !outgoingTargets.has(n.id) &&
          n.data?.type !== "Start" &&
          n.type !== "Start" &&
          n.data?.type !== "Properties" &&
          n.type !== "Properties" &&
          n.data?.nodeName,
      );

      if (potentialStarts.length > 0) {
        firstRealNode = potentialStarts[0] || null;
      } else {
        const found = nodes.find(
          (n) =>
            n.data?.nodeName &&
            n.data?.type !== "Start" &&
            n.type !== "Start" &&
            n.data?.type !== "Properties" &&
            n.type !== "Properties",
        );
        firstRealNode = found || null;
      }
    }

    if (isStartingRef.current || executionIdRef.current) return;
    if (!firstRealNode) return;

    if (!replayExecutionId && flowId) {
      isStartingRef.current = true;
      const visitorId = getVisitorId();
      const newSessionId = uuidv4();
      const newConversationId = uuidv4();
      setSessionId(newSessionId);
      setConversationId(newConversationId);
      try {
        const res = await createExecution({
          variables: {
            flow_id: flowId,
            session_id: newSessionId,
            conversation_id: newConversationId,
            visitor_id: visitorId,
            status: "STARTED",
          },
        });
        if (res.data?.createExecution?.id) {
          const newId = res.data.createExecution.id;
          setExecutionId(newId);
          executionIdRef.current = newId;
        }
      } catch (err) {
        console.error("Failed to create execution", err);
      } finally {
        isStartingRef.current = false;
      }
    }

    if (startNode) {
      setVisited([{ nodeId: startNode.id, nodeType: getNodeType(startNode) }]);
      setCurrentNode(startNode);
      setCurrentFieldIndex(0);
      setInputValue("");
      setIsAwaitingInput(false);
      scheduleNext(startNode);
    } else {
      setVisited([
        { nodeId: firstRealNode.id, nodeType: getNodeType(firstRealNode) },
      ]);
      setCurrentNode(firstRealNode);
      setCurrentFieldIndex(0);
      setInputValue("");
      setIsAwaitingInput(false);
      scheduleNext(firstRealNode);
    }
  }, [
    nodes,
    edges,
    nodeMap,
    edgeIndex,
    scheduleNext,
    flowId,
    versionId,
    replayExecutionId,
    createExecution,
    tabs,
  ]);

  useEffect(() => {
    if (open) {
      isInitialLoad.current = true;
      setIsMinimized(false);

      if (!replayExecutionId && (!prevOpenRef.current || flowSessionId > 0)) {
        resetState();
      }

      if (topAnchorRef.current) {
        topAnchorRef.current.scrollIntoView({ block: "start" });
      }

      const timeout = setTimeout(() => {
        isInitialLoad.current = false;
      }, 100);

      prevOpenRef.current = true;
      return () => clearTimeout(timeout);
    } else {
      prevOpenRef.current = false;
    }
  }, [open, flowSessionId, replayExecutionId, resetState]);

  useEffect(() => {
    if (
      open &&
      !isPaused &&
      !replayExecutionId &&
      visited.length === 0 &&
      !isCompleted
    ) {
      startFlow();
    }
  }, [
    open,
    isPaused,
    replayExecutionId,
    visited.length,
    isCompleted,
    startFlow,
  ]);

  const handleOptionClick = (field: FormField, option: OptionItem) => {
    if (!currentNode || isPaused) return;

    appendMessage({
      id: `u-${currentNode.id}-${field?.id || "btn"}-${option.id}`,
      from: USER,
      text: option.label,
      nodeId: currentNode.id,
      nodeLabel: getNodeLabel(currentNode),
      fieldId: field?.id,
      optionId: option.id,
    });
    const label = field?.label || getNodeLabel(currentNode);
    if (label) {
      setSessionVariables((prev) => ({
        ...prev,
        [label]: option.value || option.label,
      }));
    }

    setIsAwaitingInput(false);

    const handleId = option.handleId || `option-${option.id}`;
    const next = findNextNode(nodeMap, edgeIndex, currentNode, {
      handleId,
      label: option.label,
      attachment: option,
    });

    if (next) {
      setCurrentNode(next);
      setCurrentFieldIndex(0);
      renderNode(next);
    } else {
      setIsCompleted(true);
    }
  };

  const handleSendMessageButtonClick = (
    attachment: Attachment,
    index: number,
  ) => {
    if (!currentNode || isPaused) return;

    if (attachment.actionType === "EXTERNAL_URL" && attachment.action) {
      window.open(attachment.action as string, "_blank");
      return;
    }

    appendMessage({
      id: `u-${currentNode.id}-btn-${attachment.id || attachment.label}`,
      from: USER,
      text: attachment.label || "Button",
      nodeId: currentNode.id,
      nodeLabel: getNodeLabel(currentNode),
    });

    const label = getNodeLabel(currentNode);
    if (label) {
      setSessionVariables((prev) => ({
        ...prev,
        [label]: inputValue.trim(),
      }));
    }

    setIsAwaitingInput(false);

    const next = findNextNode(nodeMap, edgeIndex, currentNode, {
      attachment,
      index,
      label: attachment.label,
      handleId: attachment.handleId,
    });

    if (next) {
      setVisited((prev) => [
        ...prev,
        { nodeId: next.id, nodeType: getNodeType(next) },
      ]);
      setCurrentNode(next);
      setCurrentFieldIndex(0);
      renderNode(next);
    } else {
      setCurrentNode(null);
    }
  };

  const handleSendMessageContinue = () => {
    if (!currentNode || isPaused) return;

    if (inputValue.trim()) {
      appendMessage({
        id: `u-${currentNode.id}-input`,
        from: USER,
        text: inputValue.trim(),
        nodeId: currentNode.id,
        nodeLabel: getNodeLabel(currentNode),
      });
      setInputValue("");
    }

    const next = findNextNode(nodeMap, edgeIndex, currentNode, {
      label: inputValue.trim(),
    });

    if (next) {
      setIsAwaitingInput(false);
      setVisited((prev) => [
        ...prev,
        { nodeId: next.id, nodeType: getNodeType(next) },
      ]);
      setCurrentNode(next);
      setCurrentFieldIndex(0);
      renderNode(next);
    } else {
      setIsAwaitingInput(false);
      setCurrentNode(null);
      setIsCompleted(true);
    }
  };

  const currentField = (() => {
    if (!currentNode) return null;
    const type = getNodeType(currentNode);
    if (
      type !== "Script" &&
      type !== "Scripting" &&
      type !== "FormBuilder" &&
      type.toLowerCase() !== "formbuilder"
    )
      return null;

    const fields = getFormFields(currentNode);

    const field = fields[currentFieldIndex];
    return field || null;
  })();

  const isSendMessageWithButtons = (() => {
    if (
      !currentNode ||
      (getNodeType(currentNode) !== "SendMessage" &&
        getNodeType(currentNode).toLowerCase() !== "sendmessage")
    )
      return false;

    const attachmentType =
      currentNode.data?.attachmentType ||
      currentNode.attachmentType ||
      currentNode.data?.data?.attachmentType;

    const attachments =
      currentNode.data?.attachments ||
      currentNode.attachments ||
      currentNode.data?.data?.attachments ||
      [];

    return attachmentType === "button" && attachments.length > 0;
  })();

  const isSendMessageWithoutButtons = (() => {
    if (
      !currentNode ||
      (getNodeType(currentNode) !== "SendMessage" &&
        getNodeType(currentNode).toLowerCase() !== "sendmessage")
    )
      return false;
    if (isSendMessageWithButtons) return false;

    const next =
      getNextNodeByHandle(nodeMap, edgeIndex, currentNode.id, "next") ||
      getNextNodeByHandle(nodeMap, edgeIndex, currentNode.id, "__default__");
    return !!next;
  })();

  const isFormStep =
    currentNode &&
    (getNodeType(currentNode) === "Script" ||
      getNodeType(currentNode) === "Scripting" ||
      getNodeType(currentNode) === "FormBuilder" ||
      getNodeType(currentNode).toLowerCase() === "formbuilder");
  const isChoiceStep =
    !isFormStep && currentField && isChoiceField(currentField.type);
  const isInputStep =
    !isFormStep && currentField && isInputField(currentField.type);

  const summary = useMemo(
    () => ({
      visitedNodes: visited,
      messages,
    }),
    [visited, messages],
  );

  if (!open) return null;

  if (isMinimized) {
    return createPortal(
      <div
        className={`cp-minimized-btn ${isSidebarOpen ? "sidebar-open" : ""}`}
        onClick={() => setIsMinimized(false)}
        title="Open Conversation Preview"
      >
        <MessageCircle size={20} />
      </div>,
      portalContainer,
    );
  }

  return createPortal(
    <ConfigProvider
      theme={{
        token: {
          zIndexPopupBase: 3500,
        },
      }}
    >
      <div
        className={`conversation-preview-modal cp-draggable-window cp-modal-view-${viewMode} cp-shape-${previewSettings.btnShape || "rounded"}`}
        style={{
          left: winPosition.x,
          top: winPosition.y,
          width: winSize.width,
          height: winSize.height,
        }}
      >
        <div
          className={`cp-modal-title ${isViewModesOpen ? "cp-modes-open" : ""}`}
          onMouseDown={startDrag}
        >
          <div className="cp-title-left">
            <MessageCircle size={18} />
            <span className="cp-title-text">Conversation Preview</span>
            {isPaused && (
              <Tag color="#ff4d4f" className="cp-paused-tag">
                PAUSED
              </Tag>
            )}
          </div>

          <div className="cp-title-actions">
            <Space size={8}>
              <div
                className={`cp-view-mode-container ${isViewModesOpen ? "open" : ""}`}
              >
                <Button
                  type="text"
                  icon={<Sliders size={18} />}
                  onClick={() => setIsViewModesOpen(!isViewModesOpen)}
                  className={`cp-view-toggle-btn ${isViewModesOpen ? "active" : ""}`}
                  title="Toggle View Modes"
                />

                <div className="cp-view-slider">
                  <div className="cp-segmented-control">
                    <Tooltip title="Desktop View">
                      <button
                        className={`cp-seg-btn ${viewMode === "desktop" ? "active" : ""}`}
                        onClick={() => setViewMode("desktop")}
                      >
                        <Monitor size={14} />
                      </button>
                    </Tooltip>
                    <Tooltip title="Tablet View">
                      <button
                        className={`cp-seg-btn ${viewMode === "tablet" ? "active" : ""}`}
                        onClick={() => setViewMode("tablet")}
                      >
                        <Tablet size={14} />
                      </button>
                    </Tooltip>
                    <Tooltip title="Mobile View">
                      <button
                        className={`cp-seg-btn ${viewMode === "mobile" ? "active" : ""}`}
                        onClick={() => setViewMode("mobile")}
                      >
                        <Smartphone size={14} />
                      </button>
                    </Tooltip>
                  </div>
                </div>
              </div>

              <Tooltip title="Go Back">
                <Button
                  type="text"
                  icon={<Undo2 size={16} />}
                  onClick={handleBack}
                  disabled={visited.length <= 1 || isPaused || isReplaying}
                  className="cp-back-btn"
                />
              </Tooltip>

              <Button
                type="text"
                icon={<RotateCcw size={16} />}
                onClick={() => {
                  setFlowSessionId((prev) => prev + 1);
                }}
                className="cp-reset-btn"
                title="Reset Conversation"
              />

              <Dropdown
                menu={{
                  className: "cp-settings-menu",
                  selectedKeys: [selectedLanguage],
                  items: [
                    {
                      key: "language",
                      label: "Language",
                      icon: <Languages size={14} />,
                      popupClassName: "cp-language-submenu",
                      children: [
                        {
                          key: "en",
                          label: locales.en?.nativeName || "English",
                          onClick: () => {
                            setSelectedLanguage("en");
                            setFlowSessionId((prev) => prev + 1);
                          },
                        },
                        ...displayLanguages.map((lang: LanguageOption) => ({
                          key: lang.code,
                          label:
                            locales[lang.code as keyof typeof locales]
                              ?.nativeName || lang.name,
                          onClick: () => {
                            setSelectedLanguage(lang.code);
                            setFlowSessionId((prev) => prev + 1);
                          },
                        })),
                      ],
                    },
                    {
                      key: "theme",
                      icon: <Palette size={14} />,
                      label: "Theme Settings",
                      onClick: () =>
                        setSidebarMode(
                          sidebarMode === "theme" ? "none" : "theme",
                        ),
                    },
                    {
                      key: "summary",
                      icon: <FileText size={14} />,
                      label: "Summary",
                      onClick: () =>
                        setSidebarMode(
                          sidebarMode === "summary" ? "none" : "summary",
                        ),
                    },
                  ],
                }}
                trigger={["click"]}
                placement="bottomRight"
                overlayClassName="cp-settings-menu"
                getPopupContainer={() => document.body}
              >
                <Button
                  type="text"
                  icon={<Settings size={18} />}
                  title="Settings"
                  className={`cp-settings-btn ${sidebarMode !== "none" ? "active" : ""}`}
                />
              </Dropdown>

              <div className="cp-header-divider" />

              <Button
                type="text"
                icon={<X size={18} />}
                onClick={() => setIsMinimized(true)}
                title="Cancel"
                className="cp-modal-close-btn"
              />
            </Space>
          </div>
        </div>
        <div
          className={`cp-container cp-view-${viewMode} ${sidebarMode !== "none" ? "cp-sidebar-open" : ""}`}
          style={
            {
              "--cp-font-family": previewSettings.fontFamily,
              "--font-family": previewSettings.fontFamily,
              "--cp-font-size": `${previewSettings.fontSize}px`,
              "--cp-accent-color": previewSettings.accentColor,
              "--cp-chat-bg": previewSettings.chatBackground,
              "--cp-bg-image": previewSettings.backgroundImage
                ? `url(${previewSettings.backgroundImage})`
                : undefined,
              "--cp-bot-bubble-bg": previewSettings.botBubbleBg,
              "--cp-bot-bubble-text": previewSettings.botBubbleTextColor,
              "--cp-user-bubble-bg": previewSettings.userBubbleBg,
              "--cp-user-bubble-text": previewSettings.userBubbleTextColor,
            } as React.CSSProperties
          }
        >
          <div className="cp-chat-pane">
            <div className="cp-chat-window">
              <div ref={topAnchorRef} />
              {messages
                .filter((msg) => !!msg)
                .map((m, idx, filteredArr) => {
                  if (m.type === "form_success") {
                    return (
                      <div key={m.id} className="cp-system-message-row">
                        <div className="cp-system-msg-pill">
                          <CheckCircle2 size={14} />
                          <span>{m.text}</span>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={m.id}
                      ref={
                        idx === filteredArr.length - 1 ? lastMessageRef : null
                      }
                      className={`cp-message-row cp-${m.from} ${previewSettings.showTail ? "cp-with-tail" : ""}`}
                    >
                      {m.from === BOT && (
                        <div className="cp-bot-avatar">
                          <img src={previewSettings.botAvatar} alt="Bot" />
                        </div>
                      )}
                      <div className="cp-message-container">
                        <div
                          className={`cp-message-bubble ${
                            m.type === "form" ||
                            m.attachmentType === "image" ||
                            m.attachmentType === "video" ||
                            (m.fieldOptions && m.fieldOptions.length > 0)
                              ? "cp-form-bubble"
                              : ""
                          }`}
                        >
                          {/* Media attachments (image/video) */}
                          {(m.attachmentType === "image" || m.mediaUrl) &&
                            m.mediaUrl && (
                              <div className="cp-message-media">
                                <img
                                  src={m.mediaUrl}
                                  alt="Attachment"
                                  className={`cp-media-content ${m.text ? "has-text" : ""}`}
                                />
                              </div>
                            )}

                          {m.attachmentType === "video" && m.mediaUrl && (
                            <div className="cp-message-media">
                              <video
                                src={m.mediaUrl}
                                controls
                                className={`cp-media-content ${m.text ? "has-text" : ""}`}
                              />
                            </div>
                          )}

                          {/* Message text */}
                          {m.text &&
                            (m.isHtml ? (
                              <div
                                className="cp-message-text"
                                dangerouslySetInnerHTML={{ __html: m.text }}
                              />
                            ) : (
                              <div className="cp-message-text">{m.text}</div>
                            ))}

                          {m.type === "form" && !m.isPage && (
                            <div className="cp-message-form">
                              <div className="cp-form-body">
                                {(() => {
                                  const pages = m.pages || [];
                                  const pageIndex = m.currentPageIndex || 0;
                                  const fieldsToRender =
                                    pages.length > 0
                                      ? pages[pageIndex].fields
                                      : m.fields || [];

                                  return fieldsToRender.map((f: FormField) => {
                                    const translatedLabel =
                                      f.messagesByLanguage?.[selectedLanguage]
                                        ?.label ||
                                      f.translations?.[selectedLanguage]
                                        ?.label ||
                                      f.label;
                                    const translatedPlaceholder =
                                      f.messagesByLanguage?.[selectedLanguage]
                                        ?.placeholder ||
                                      f.translations?.[selectedLanguage]
                                        ?.placeholder ||
                                      f.placeholder;

                                    const isSubmitted = !!m.submitted;
                                    const submittedLabelValue = f.label
                                      ? m.submittedValues?.[f.label]
                                      : undefined;
                                    const displayValue = isSubmitted
                                      ? (submittedLabelValue ??
                                        m.submittedValues?.[f.id])
                                      : formValues[f.id];
                                    const inputDisplayValue =
                                      typeof displayValue === "string" ||
                                      typeof displayValue === "number"
                                        ? displayValue
                                        : "";
                                    const dateDisplayValue =
                                      typeof displayValue === "string" ||
                                      typeof displayValue === "number"
                                        ? displayValue &&
                                          (typeof displayValue === "string" ||
                                            typeof displayValue === "number")
                                          ? dayjs(displayValue, "DD/MM/YYYY")
                                          : null
                                        : null;
                                    const timeDisplayValue =
                                      typeof displayValue === "string" ||
                                      typeof displayValue === "number"
                                        ? displayValue &&
                                          (typeof displayValue === "string" ||
                                            typeof displayValue === "number")
                                          ? dayjs(displayValue, "HH:mm")
                                          : null
                                        : null;
                                    const selectValue = Array.isArray(
                                      displayValue,
                                    )
                                      ? displayValue
                                      : typeof displayValue === "string" ||
                                          typeof displayValue === "number"
                                        ? displayValue
                                        : undefined;
                                    const buttonType: ButtonProps["type"] =
                                      f.buttonType &&
                                      [
                                        "default",
                                        "primary",
                                        "dashed",
                                        "link",
                                        "text",
                                      ].includes(f.buttonType)
                                        ? f.buttonType
                                        : "default";
                                    const buttonSize: ButtonProps["size"] =
                                      f.buttonSize &&
                                      ["small", "middle", "large"].includes(
                                        f.buttonSize,
                                      )
                                        ? f.buttonSize
                                        : "middle";

                                    return (
                                      <div
                                        key={f.id}
                                        className={`cp-form-item ${
                                          formErrors[f.id] ? "has-error" : ""
                                        } ${isSubmitted ? "cp-form-submitted" : ""}`}
                                      >
                                        <label>
                                          {translatedLabel}
                                          {f.required && !isSubmitted && (
                                            <span className="required-star">
                                              *
                                            </span>
                                          )}
                                        </label>
                                        {/* ... (rest of field rendering remains same) */}
                                        {f.type === "dropdown" ? (
                                          <Select
                                            className="cp-full-width"
                                            status={
                                              formErrors[f.id] ? "error" : ""
                                            }
                                            placeholder={translatedPlaceholder}
                                            value={selectValue}
                                            disabled={isSubmitted}
                                            onChange={(val) => {
                                              setFormValues((prev) => ({
                                                ...prev,
                                                [f.id]: val,
                                              }));
                                              setFormErrors((prev) => ({
                                                ...prev,
                                                [f.id]: null,
                                              }));
                                            }}
                                            options={(f.options || []).map(
                                              (
                                                o: string | OptionItem,
                                                idx: number,
                                              ) => {
                                                const normalized =
                                                  normalizeOption(o, idx);
                                                const oLabel =
                                                  f.messagesByLanguage?.[
                                                    selectedLanguage
                                                  ]?.options?.[idx] ||
                                                  f.translations?.[
                                                    selectedLanguage
                                                  ]?.options?.[idx] ||
                                                  normalized.label;
                                                return {
                                                  label: oLabel,
                                                  value: normalized.value,
                                                };
                                              },
                                            )}
                                          />
                                        ) : f.type === "radio" ? (
                                          <Radio.Group
                                            value={
                                              Array.isArray(displayValue)
                                                ? displayValue[0]
                                                : displayValue
                                            }
                                            disabled={isSubmitted}
                                            onChange={(e) => {
                                              setFormValues((prev) => ({
                                                ...prev,
                                                [f.id]: e.target.value,
                                              }));
                                              setFormErrors((prev) => ({
                                                ...prev,
                                                [f.id]: null,
                                              }));
                                            }}
                                          >
                                            <Space direction="vertical">
                                              {(f.options || []).map(
                                                (
                                                  o: string | OptionItem,
                                                  idx: number,
                                                ) => {
                                                  const normalized =
                                                    normalizeOption(o, idx);
                                                  const oLabel =
                                                    f.messagesByLanguage?.[
                                                      selectedLanguage
                                                    ]?.options?.[idx] ||
                                                    f.translations?.[
                                                      selectedLanguage
                                                    ]?.options?.[idx] ||
                                                    normalized.label;
                                                  const oValue =
                                                    normalized.value;
                                                  return (
                                                    <Radio
                                                      key={oValue}
                                                      value={oValue}
                                                    >
                                                      {oLabel}
                                                    </Radio>
                                                  );
                                                },
                                              )}
                                            </Space>
                                          </Radio.Group>
                                        ) : f.type === "checkbox" ? (
                                          <Checkbox.Group
                                            value={
                                              Array.isArray(displayValue)
                                                ? displayValue
                                                : []
                                            }
                                            disabled={isSubmitted}
                                            onChange={(val) => {
                                              setFormValues((prev) => ({
                                                ...prev,
                                                [f.id]: val,
                                              }));
                                              setFormErrors((prev) => ({
                                                ...prev,
                                                [f.id]: null,
                                              }));
                                            }}
                                          >
                                            <Space direction="vertical">
                                              {(f.options || []).map(
                                                (
                                                  o: string | OptionItem,
                                                  idx: number,
                                                ) => {
                                                  const normalized =
                                                    normalizeOption(o, idx);
                                                  const oLabel =
                                                    f.messagesByLanguage?.[
                                                      selectedLanguage
                                                    ]?.options?.[idx] ||
                                                    f.translations?.[
                                                      selectedLanguage
                                                    ]?.options?.[idx] ||
                                                    normalized.label;
                                                  const oValue =
                                                    normalized.value;
                                                  return (
                                                    <Checkbox
                                                      key={oValue}
                                                      value={oValue}
                                                    >
                                                      {oLabel}
                                                    </Checkbox>
                                                  );
                                                },
                                              )}
                                            </Space>
                                          </Checkbox.Group>
                                        ) : f.type === "textarea" ? (
                                          <Input.TextArea
                                            className="cp-full-width"
                                            status={
                                              formErrors[f.id] ? "error" : ""
                                            }
                                            placeholder={translatedPlaceholder}
                                            value={inputDisplayValue}
                                            disabled={isSubmitted}
                                            onChange={(e) => {
                                              setFormValues((prev) => ({
                                                ...prev,
                                                [f.id]: e.target.value,
                                              }));
                                              setFormErrors((prev) => ({
                                                ...prev,
                                                [f.id]: null,
                                              }));
                                            }}
                                            autoSize={{
                                              minRows: 2,
                                              maxRows: 6,
                                            }}
                                          />
                                        ) : f.type === "date" ? (
                                          <DatePicker
                                            className="cp-full-width"
                                            status={
                                              formErrors[f.id] ? "error" : ""
                                            }
                                            placeholder={
                                              translatedPlaceholder ||
                                              "Select date"
                                            }
                                            value={
                                              dateDisplayValue &&
                                              dateDisplayValue.isValid()
                                                ? dateDisplayValue
                                                : null
                                            }
                                            disabled={isSubmitted}
                                            format="DD/MM/YYYY"
                                            onChange={(date, dateString) => {
                                              setFormValues((prev) => ({
                                                ...prev,
                                                [f.id]: dateString,
                                              }));
                                              setFormErrors((prev) => ({
                                                ...prev,
                                                [f.id]: null,
                                              }));
                                            }}
                                          />
                                        ) : f.type === "time" ? (
                                          <TimePicker
                                            className="cp-full-width"
                                            status={
                                              formErrors[f.id] ? "error" : ""
                                            }
                                            placeholder={
                                              translatedPlaceholder ||
                                              "Select time"
                                            }
                                            format="HH:mm"
                                            value={
                                              timeDisplayValue &&
                                              timeDisplayValue.isValid()
                                                ? timeDisplayValue
                                                : null
                                            }
                                            disabled={isSubmitted}
                                            onChange={(time, timeString) => {
                                              setFormValues((prev) => ({
                                                ...prev,
                                                [f.id]: timeString,
                                              }));
                                              setFormErrors((prev) => ({
                                                ...prev,
                                                [f.id]: null,
                                              }));
                                            }}
                                          />
                                        ) : f.type === "star" ||
                                          f.type === "starRating" ||
                                          f.type === "rate" ||
                                          f.type === "rating" ? (
                                          <Rate
                                            value={
                                              typeof displayValue === "number"
                                                ? displayValue
                                                : Number(displayValue) || 0
                                            }
                                            disabled={isSubmitted}
                                            onChange={(val) => {
                                              setFormValues((prev) => ({
                                                ...prev,
                                                [f.id]: val,
                                              }));
                                              setFormErrors((prev) => ({
                                                ...prev,
                                                [f.id]: null,
                                              }));
                                            }}
                                          />
                                        ) : f.type === "nps" ||
                                          f.type === "scale" ? (
                                          <Radio.Group
                                            value={
                                              Array.isArray(displayValue)
                                                ? displayValue[0]
                                                : displayValue
                                            }
                                            disabled={isSubmitted}
                                            onChange={(e) => {
                                              setFormValues((prev) => ({
                                                ...prev,
                                                [f.id]: e.target.value,
                                              }));
                                              setFormErrors((prev) => ({
                                                ...prev,
                                                [f.id]: null,
                                              }));
                                            }}
                                            buttonStyle="solid"
                                          >
                                            <Space wrap>
                                              {(f.type === "nps"
                                                ? [
                                                    0, 1, 2, 3, 4, 5, 6, 7, 8,
                                                    9, 10,
                                                  ]
                                                : [1, 2, 3, 4, 5]
                                              ).map((num) => (
                                                <Radio.Button
                                                  key={num}
                                                  value={num}
                                                  className="cp-nps-radio-button"
                                                >
                                                  {num}
                                                </Radio.Button>
                                              ))}
                                            </Space>
                                          </Radio.Group>
                                        ) : f.type === "yesno" ||
                                          f.type === "boolean" ? (
                                          <Radio.Group
                                            value={
                                              Array.isArray(displayValue)
                                                ? displayValue[0]
                                                : displayValue
                                            }
                                            disabled={isSubmitted}
                                            onChange={(e) => {
                                              setFormValues((prev) => ({
                                                ...prev,
                                                [f.id]: e.target.value,
                                              }));
                                              setFormErrors((prev) => ({
                                                ...prev,
                                                [f.id]: null,
                                              }));
                                            }}
                                            buttonStyle="solid"
                                          >
                                            <Radio.Button
                                              value="Yes"
                                              className="cp-yesno-radio-button-yes"
                                            >
                                              <Space>
                                                <ThumbsUp size={14} /> Yes
                                              </Space>
                                            </Radio.Button>
                                            <Radio.Button
                                              value="No"
                                              className="cp-yesno-radio-button-no"
                                            >
                                              <Space>
                                                <ThumbsDown size={14} /> No
                                              </Space>
                                            </Radio.Button>
                                          </Radio.Group>
                                        ) : f.type === "range" ||
                                          f.type === "rangeSlider" ||
                                          f.type === "slider" ? (
                                          <Slider
                                            min={f.min || 0}
                                            max={f.max || 100}
                                            value={
                                              typeof displayValue === "number"
                                                ? displayValue
                                                : Number(displayValue) || 0
                                            }
                                            disabled={isSubmitted}
                                            onChange={(val) => {
                                              setFormValues((prev) => ({
                                                ...prev,
                                                [f.id]: val,
                                              }));
                                              setFormErrors((prev) => ({
                                                ...prev,
                                                [f.id]: null,
                                              }));
                                            }}
                                            marks={{
                                              [f.min || 0]: (
                                                f.min || 0
                                              ).toString(),
                                              [f.max || 100]: (
                                                f.max || 100
                                              ).toString(),
                                            }}
                                          />
                                        ) : f.type === "priority" ||
                                          f.type === "priorityPicker" ||
                                          f.type === "segmented" ? (
                                          <Radio.Group
                                            value={
                                              Array.isArray(displayValue)
                                                ? displayValue[0]
                                                : displayValue
                                            }
                                            disabled={isSubmitted}
                                            onChange={(e) => {
                                              setFormValues((prev) => ({
                                                ...prev,
                                                [f.id]: e.target.value,
                                              }));
                                              setFormErrors((prev) => ({
                                                ...prev,
                                                [f.id]: null,
                                              }));
                                            }}
                                            buttonStyle="solid"
                                          >
                                            <Radio.Button
                                              value="Low"
                                              className="cp-priority-radio-button-low"
                                            >
                                              Low
                                            </Radio.Button>
                                            <Radio.Button
                                              value="Medium"
                                              className="cp-priority-radio-button-medium"
                                            >
                                              Med
                                            </Radio.Button>
                                            <Radio.Button
                                              value="High"
                                              className="cp-priority-radio-button-high"
                                            >
                                              High
                                            </Radio.Button>
                                          </Radio.Group>
                                        ) : f.type === "carousel" ? (
                                          <div
                                            className={`cp-carousel-container cp-carousel-container-base ${isSubmitted ? "cp-carousel-container-submitted" : ""}`}
                                          >
                                            {(() => {
                                              const imgs = (
                                                f.images ||
                                                f.options ||
                                                []
                                              ).filter(
                                                (i): i is string | OptionItem =>
                                                  Boolean(i),
                                              );
                                              if (imgs.length === 0) {
                                                return (
                                                  <div className="cp-carousel-empty">
                                                    No images found in {f.label}
                                                  </div>
                                                );
                                              }
                                              return (
                                                <Carousel
                                                  dots={f.dots !== false}
                                                  autoplay={
                                                    f.autoplay !== false
                                                  }
                                                  autoplaySpeed={
                                                    f.autoplaySpeed || 3000
                                                  }
                                                >
                                                  {imgs.map(
                                                    (
                                                      opt: string | OptionItem,
                                                      idx: number,
                                                    ) => {
                                                      const normalized =
                                                        normalizeOption(
                                                          opt,
                                                          idx,
                                                        );
                                                      const url =
                                                        typeof opt === "string"
                                                          ? opt
                                                          : opt.url ||
                                                            (typeof normalized.value ===
                                                            "string"
                                                              ? normalized.value
                                                              : normalized.label);
                                                      const isSelected =
                                                        displayValue === url;
                                                      return (
                                                        <div
                                                          key={idx}
                                                          onClick={() => {
                                                            if (!isSubmitted) {
                                                              setFormValues(
                                                                (prev) => ({
                                                                  ...prev,
                                                                  [f.id]: url,
                                                                }),
                                                              );
                                                              setFormErrors(
                                                                (prev) => ({
                                                                  ...prev,
                                                                  [f.id]: null,
                                                                }),
                                                              );
                                                            }
                                                          }}
                                                          className="cp-carousel-item-wrapper"
                                                        >
                                                          <div
                                                            className={`carousel-image-wrapper cp-carousel-image-wrapper-base cp-carousel-image-selection ${isSelected ? "is-selected" : ""}`}
                                                          >
                                                            <img
                                                              src={url}
                                                              alt={`Slide ${idx}`}
                                                              className="cp-carousel-img"
                                                              onError={(e) => {
                                                                (
                                                                  e.target as HTMLImageElement
                                                                ).src =
                                                                  "https://via.placeholder.com/300x150?text=Image+Error";
                                                              }}
                                                            />
                                                            {isSelected && (
                                                              <div className="cp-carousel-overlay">
                                                                <CheckCircle2
                                                                  color="#fff"
                                                                  size={32}
                                                                />
                                                              </div>
                                                            )}
                                                          </div>
                                                          {typeof opt !==
                                                            "string" &&
                                                            opt.label && (
                                                              <div className="cp-carousel-label">
                                                                {opt.label}
                                                              </div>
                                                            )}
                                                        </div>
                                                      );
                                                    },
                                                  )}
                                                </Carousel>
                                              );
                                            })()}
                                          </div>
                                        ) : f.type === "button" ||
                                          f.type === "action_button" ? (
                                          <Button
                                            type={buttonType}
                                            size={buttonSize}
                                            icon={
                                              f.actionType?.startsWith(
                                                "copy",
                                              ) ? (
                                                <Copy size={14} />
                                              ) : f.actionType === "url" ? (
                                                <ArrowRight size={14} />
                                              ) : (
                                                <MousePointer size={14} />
                                              )
                                            }
                                            block
                                            disabled={isSubmitted}
                                            onClick={() => {
                                              if (
                                                f.actionType === "url" &&
                                                f.actionUrl
                                              ) {
                                                window.open(
                                                  f.actionUrl,
                                                  f.openInNewTab
                                                    ? "_blank"
                                                    : "_self",
                                                );
                                              } else if (
                                                f.actionType === "copy_phone" &&
                                                f.phoneToCopy
                                              ) {
                                                navigator.clipboard.writeText(
                                                  f.phoneToCopy,
                                                );
                                                message.success(
                                                  "Phone number copied to clipboard!",
                                                );
                                              } else if (
                                                f.actionType === "copy_code" &&
                                                f.codeToCopy
                                              ) {
                                                navigator.clipboard.writeText(
                                                  f.codeToCopy,
                                                );
                                                message.success(
                                                  "Code copied to clipboard!",
                                                );
                                              }

                                              setFormValues((prev) => ({
                                                ...prev,
                                                [f.id]: "Clicked",
                                              }));
                                              setFormErrors((prev) => ({
                                                ...prev,
                                                [f.id]: null,
                                              }));
                                            }}
                                          >
                                            {f.buttonText ||
                                              f.label ||
                                              "Action"}
                                          </Button>
                                        ) : (
                                          <Input
                                            className="cp-full-width"
                                            status={
                                              formErrors[f.id] ? "error" : ""
                                            }
                                            type={
                                              f.type === "email"
                                                ? "email"
                                                : f.type === "phone" ||
                                                    f.type === "number"
                                                  ? "tel"
                                                  : "text"
                                            }
                                            placeholder={translatedPlaceholder}
                                            value={inputDisplayValue}
                                            disabled={isSubmitted}
                                            onChange={(e) => {
                                              let val = e.target.value;
                                              if (
                                                f.type === "phone" ||
                                                f.type === "number"
                                              ) {
                                                val = val.replace(
                                                  /[^\d+\-()\s]/g,
                                                  "",
                                                );
                                              }
                                              setFormValues((prev) => ({
                                                ...prev,
                                                [f.id]: val,
                                              }));
                                              setFormErrors((prev) => ({
                                                ...prev,
                                                [f.id]: null,
                                              }));
                                            }}
                                          />
                                        )}
                                        {formErrors[f.id] && (
                                          <div className="cp-form-error-msg">
                                            {formErrors[f.id]}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  });
                                })()}
                              </div>
                              {!m.submitted && (
                                <div className="cp-form-buttons-container">
                                  {(m.pages || []).length > 1 && (
                                    <>
                                      <Button
                                        className="cp-flex-1"
                                        icon={<ChevronLeft size={16} />}
                                        disabled={
                                          (m.currentPageIndex || 0) === 0
                                        }
                                        onClick={() => {
                                          setMessages((prev) =>
                                            prev.map((msg) =>
                                              msg.id === m.id
                                                ? {
                                                    ...msg,
                                                    currentPageIndex:
                                                      (msg.currentPageIndex ||
                                                        0) - 1,
                                                  }
                                                : msg,
                                            ),
                                          );
                                        }}
                                      >
                                        Back
                                      </Button>
                                      {(m.currentPageIndex || 0) <
                                      (m.pages?.length || 0) - 1 ? (
                                        <Button
                                          type="primary"
                                          className="cp-flex-1"
                                          onClick={() => {
                                            const currentPageFields =
                                              m.pages?.[m.currentPageIndex || 0]
                                                .fields || [];
                                            if (
                                              validateForm(currentPageFields)
                                            ) {
                                              setMessages((prev) =>
                                                prev.map((msg) =>
                                                  msg.id === m.id
                                                    ? {
                                                        ...msg,
                                                        currentPageIndex:
                                                          (msg.currentPageIndex ||
                                                            0) + 1,
                                                      }
                                                    : msg,
                                                ),
                                              );
                                            }
                                          }}
                                        >
                                          Next <ChevronRight size={16} />
                                        </Button>
                                      ) : (
                                        <Button
                                          type="primary"
                                          className="cp-flex-1"
                                          onClick={() => handleFormSubmit()}
                                          icon={<Check size={16} />}
                                        >
                                          Submit
                                        </Button>
                                      )}
                                    </>
                                  )}
                                  {(m.pages || []).length <= 1 && (
                                    <Button
                                      type="primary"
                                      className="cp-form-submit-btn cp-accent-bg"
                                      block
                                      onClick={() => handleFormSubmit()}
                                      icon={<Check size={16} />}
                                    >
                                      Submit
                                    </Button>
                                  )}
                                </div>
                              )}
                            </div>
                          )}

                          <div className="cp-message-meta">
                            {(m.pages || []).length > 1 && !m.submitted && (
                              <div className="cp-form-page-indicator">
                                Page {(m.currentPageIndex || 0) + 1} of{" "}
                                {(m.pages || []).length}
                              </div>
                            )}
                            <div className="cp-message-time">
                              {m.timestamp || dayjs().format("h:mm A")}
                            </div>
                          </div>
                        </div>

                        {(m.attachmentType === "button" ||
                          (m.attachments && m.attachments.length > 0)) &&
                          m.attachments &&
                          m.attachments.length > 0 && (
                            <div className="cp-message-buttons">
                              {m.attachments?.map(
                                (att: Attachment, idx: number) => {
                                  const isCurrentNode =
                                    currentNode && currentNode.id === m.nodeId;
                                  return (
                                    <Button
                                      key={att.id || att.label || idx}
                                      className={`cp-message-button cp-message-button-base cp-message-button-dynamic ${m.from === USER ? "user-mode" : ""}`}
                                      onClick={() => {
                                        if (isCurrentNode && isAwaitingInput) {
                                          handleSendMessageButtonClick(
                                            att,
                                            idx,
                                          );
                                        }
                                      }}
                                      disabled={
                                        !isCurrentNode || !isAwaitingInput
                                      }
                                    >
                                      {att.label || "Button"}
                                    </Button>
                                  );
                                },
                              )}
                            </div>
                          )}

                        {m.fieldType &&
                          isChoiceField(m.fieldType) &&
                          m.fieldOptions &&
                          m.fieldOptions.length > 0 && (
                            <div className="cp-message-buttons">
                              {m.fieldOptions.map(
                                (opt: OptionItem, idx: number) => {
                                  const isCurrentField =
                                    currentNode &&
                                    currentNode.id === m.nodeId &&
                                    currentField &&
                                    currentField.id === m.fieldId;
                                  return (
                                    <Button
                                      key={opt.id || opt.label || idx}
                                      className="cp-message-button cp-message-button-base cp-accent-border-color"
                                      onClick={() => {
                                        if (
                                          isCurrentField &&
                                          isAwaitingInput &&
                                          currentField
                                        ) {
                                          handleOptionClick(currentField, opt);
                                        }
                                      }}
                                      disabled={
                                        !isCurrentField || !isAwaitingInput
                                      }
                                    >
                                      {opt.label || "Option"}
                                    </Button>
                                  );
                                },
                              )}
                            </div>
                          )}
                      </div>

                      {m.from === USER && previewSettings.showUserAvatar && (
                        <div
                          className="cp-bot-avatar cp-user-avatar-preview"
                          style={{ marginLeft: "8px", marginRight: 0 }}
                        >
                          <div
                            className="w-full h-full flex items-center justify-center rounded-full shadow-sm"
                            style={{
                              backgroundColor: "var(--cp-accent-color)",
                              color: "#ffffff",
                            }}
                          >
                            <User size={14} fill="currentColor" />
                          </div>
                        </div>
                      )}
                      {/* Spacer removed to allow full right alignment */}
                    </div>
                  );
                })}
              <div ref={bottomAnchorRef} />
            </div>

            {/* Always show input area - like a real chat interface - NEVER disabled or hidden */}
            <div className="cp-input-bar cp-input-bar-base">
              {isChoiceStep && currentField && (
                <div className="cp-options-wrapper cp-options-wrapper-base">
                  {(currentField.options || []).map(
                    (opt: string | OptionItem, idx: number) => {
                      const normalized = normalizeOption(opt, idx);
                      return (
                        <Button
                          key={normalized.id || idx}
                          onClick={() =>
                            handleOptionClick(
                              currentField,
                              typeof opt === "string"
                                ? {
                                    id: normalized.id,
                                    label: normalized.label,
                                    value: normalized.value,
                                  }
                                : opt,
                            )
                          }
                          size="small"
                          className="cp-option-button cp-accent-border-color"
                        >
                          {normalized.label}
                        </Button>
                      );
                    },
                  )}
                </div>
              )}

              {/* Always show input field - ALWAYS enabled, never hidden */}
              <Input
                placeholder={
                  isFormStep
                    ? "Please fill out the form above..."
                    : isInputStep
                      ? currentField?.placeholder || "Type your reply..."
                      : isChoiceStep
                        ? "Select an option above..."
                        : "Type your reply..."
                }
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onPressEnter={() => {
                  if (
                    isAwaitingInput &&
                    (inputValue.trim() || isSendMessageWithoutButtons)
                  ) {
                    handleSendMessageContinue();
                  }
                }}
                disabled={false}
                className="cp-flex-1"
                suffix={
                  <Button
                    type="text"
                    icon={
                      <Send
                        size={18}
                        className={`cp-send-icon ${inputValue.trim() && isAwaitingInput ? "active" : "inactive"}`}
                      />
                    }
                    onClick={() => {
                      if (inputValue.trim() && isAwaitingInput) {
                        handleSendMessageContinue();
                      }
                    }}
                    disabled={!inputValue.trim() || !isAwaitingInput}
                    className="cp-send-btn"
                  />
                }
              />

              {/* Show Continue button when appropriate */}
              {isSendMessageWithoutButtons && (
                <Button
                  type="primary"
                  icon={<ArrowRight size={14} />}
                  onClick={handleSendMessageContinue}
                  disabled={!isAwaitingInput}
                  className="cp-accent-bg"
                >
                  Continue
                </Button>
              )}
            </div>
            {previewSettings.footerText && (
              <div className="cp-chat-footer-text">
                {previewSettings.footerText}
              </div>
            )}
          </div>

          {/* Sidebar Pane */}
          <div className={`cp-sidebar-pane ${sidebarMode}`}>
            {sidebarMode !== "none" && (
              <div className="cp-sidebar-container">
                {sidebarMode === "theme" ? (
                  <PreviewSettings
                    open={true}
                    onClose={() => setSidebarMode("none")}
                    settings={previewSettings}
                    onSettingsChange={setPreviewSettings}
                    isInline={true}
                  />
                ) : (
                  <div className="cp-summary-content">
                    <div className="cp-sidebar-header">
                      <h3>Summary</h3>
                      <Button
                        type="text"
                        icon={<X size={18} />}
                        onClick={() => setSidebarMode("none")}
                      />
                    </div>
                    <div className="cp-summary-body">
                      <div className="cp-summary-section">
                        <div className="cp-summary-label">Nodes visited</div>
                        <div className="cp-summary-tags">
                          {summary.visitedNodes.map(
                            (v: Visit, index: number) => {
                              const node = nodeMap.get(v.nodeId);
                              return (
                                <Tag
                                  key={`${v.nodeId}-${index}`}
                                  className="cp-summary-tag"
                                >
                                  {getNodeLabel(node)} ({v.nodeType})
                                </Tag>
                              );
                            },
                          )}
                        </div>
                      </div>

                      <div className="cp-summary-section">
                        <div className="cp-summary-label">Form Submissions</div>
                        <div className="cp-summary-forms">
                          {formSubmissions.length === 0 ? (
                            <div className="cp-summary-empty">
                              No forms submitted yet
                            </div>
                          ) : (
                            formSubmissions.map((sub: FormSubmission) => (
                              <div
                                key={sub.id}
                                className="cp-summary-form-card"
                              >
                                <div className="cp-summary-form-title">
                                  {sub.nodeLabel}
                                </div>
                                <div className="cp-summary-form-fields">
                                  {sub.values.map(
                                    (v: FormSubmissionValue, idx: number) => (
                                      <div
                                        key={idx}
                                        className="cp-summary-form-item"
                                      >
                                        <span className="cp-summary-form-label">
                                          {v.label}:
                                        </span>
                                        <span className="cp-summary-form-value">
                                          {v.value}
                                        </span>
                                      </div>
                                    ),
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      <div className="cp-summary-section">
                        <div className="cp-summary-label">Conversation log</div>
                        <div className="cp-summary-log">
                          {summary.messages
                            .filter((msg) => !!msg)
                            .map((m) => {
                              if (m.type === "form") return null;
                              return (
                                <div key={m.id} className="cp-summary-log-row">
                                  <span className="cp-summary-log-from">
                                    {m.from === BOT ? "Bot" : "You"}:
                                  </span>
                                  {/* <span className="cp-summary-log-text">{stripHtml(m.text) || "[Media/Form]"}</span> */}
                                  <span
                                    className="cp-summary-log-text"
                                    dangerouslySetInnerHTML={{
                                      __html: m.text || "",
                                    }}
                                  />
                                </div>
                              );
                            })}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        <div
          className="cp-resize-handle cp-resize-handle-se"
          onMouseDown={(e) => startResize(e, "se")}
        />
        <div
          className="cp-resize-handle cp-resize-handle-sw"
          onMouseDown={(e) => startResize(e, "sw")}
        />
        <div
          className="cp-resize-handle cp-resize-handle-ne"
          onMouseDown={(e) => startResize(e, "ne")}
        />
        <div
          className="cp-resize-handle cp-resize-handle-nw"
          onMouseDown={(e) => startResize(e, "nw")}
        />
        <div
          className="cp-resize-handle cp-resize-handle-e"
          onMouseDown={(e) => startResize(e, "e")}
        />
        <div
          className="cp-resize-handle cp-resize-handle-w"
          onMouseDown={(e) => startResize(e, "w")}
        />
        <div
          className="cp-resize-handle cp-resize-handle-s"
          onMouseDown={(e) => startResize(e, "s")}
        />
        <div
          className="cp-resize-handle cp-resize-handle-n"
          onMouseDown={(e) => startResize(e, "n")}
        />
      </div>
    </ConfigProvider>,
    portalContainer,
  );
};

export default ConversationPreviewModal;
