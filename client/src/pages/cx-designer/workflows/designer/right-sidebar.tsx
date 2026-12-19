import { useState, useEffect, useMemo } from "react";
import {
  Drawer,
  Modal,
  Button,
  List,
  Alert,
  Typography,
  Radio,
  Space,
  Card,
} from "antd";
import { LeftOutlined, RightOutlined } from "@ant-design/icons";
import { useNodes } from "reactflow";
import { useNodeValidation } from "../../Utils/name-validation";

import StartNode from "./nodes/start-config";
import MenuNode from "./nodes/menu-config";
import EndNode from "./nodes/end-config";
import ApiNode from "./nodes/api-node";
import TransferNode from "./nodes/transfer-config";
import AnnouncementNode from "./nodes/announcement-config";
import PromptCollectNode from "./nodes/prompt-collect-config";
import ValidateNode from "./nodes/validate-config";
import TimeWindowNode from "./nodes/time-window-config";
import PropertyConfig from "./nodes/property-config";
import SymbolicProperty from "./nodes/symbolic-property";
import EventHandlerConfig from "./nodes/event-handler-config";
import PageConnectorProperty from "./nodes/page-connector-config";
import SetVariableConfig from "./nodes/set-variable-config";
import QueueToConfig from "./nodes/queue-to-config";
import { DataSelector } from "./components/DataSelector";

import {
  PhoneCall,
  PhoneForwarded,
  Globe,
  Volume2,
  Keyboard,
  CheckCircle,
  Clock10,
  GitBranchPlus,
  GitFork,
  PhoneOff,
  Wrench,
  GitBranch,
  AlertTriangle,
  Link2,
  Variable,
  UserCog,
  MessageSquareCode,
  Bell,
} from "lucide-react";

export default function RightSidebar(props: any) {
  const {
    selectedNode,
    formData,
    handleSave,
    handleCancel,
    handleFormChange,
    wavFiles,
    tabs,
    isTurboDark,
    themeColor,
    data,
    flow_id,
    globalSettings,
    isLocked,
    activeTabId,
  } = props;

  const allNodes = useNodes();
  const { validateNodeName } = useNodeValidation(allNodes, tabs || []);

  const nodeTypes = [
    {
      type: "Start",
      label: "Start",
      icon: PhoneCall,
      description: "Begins IVR call",
      color: "#16a34a",
    },
    {
      type: "Menu",
      label: "Menu",
      icon: GitBranchPlus,
      description: "Presents menu options",
      color: "#2563eb",
    },
    {
      type: "Transfer",
      label: "Transfer",
      icon: PhoneForwarded,
      description: "Transfers the caller",
      color: "#f59e0b",
    },
    {
      type: "Api",
      label: "API",
      icon: Globe,
      description: "Calls external service",
      color: "#8b5cf6",
    },
    {
      type: "Announcement",
      label: "Announcement",
      icon: Volume2,
      description: "Plays a prompt",
      color: "#14b8a6",
    },
    {
      type: "Collect",
      label: "Prompt & Collect",
      icon: Keyboard,
      description: "Collects DTMF",
      color: "#f97316",
    },
    {
      type: "Validate",
      label: "Validate",
      icon: CheckCircle,
      description: "Validates user input",
      color: "#0ea5e9",
    },
    {
      type: "Condition",
      label: "Logic & Control",
      icon: GitFork,
      description: "Conditional logic, switch cases, and operations",
      color: "#ec4899",
    },
    {
      type: "TimeWindow",
      label: "TimeWindow",
      icon: Clock10,
      description: "TimeWindow Settings",
      color: "#e90ebdff",
    },
    {
      type: "Properties",
      label: "Properties",
      icon: Wrench,
      description: "Manage Global Properties",
      color: "#b4b9bbff",
    },
    {
      type: "Symbolic",
      label: "Symbolic",
      icon: GitBranch,
      description: "Connectors of first and lost node",
      color: "#e2e90eff",
    },
    {
      type: "EventHandler",
      label: "EventHandler",
      icon: AlertTriangle,
      description: "Exception Configuration",
      color: "#3fb1c5ff",
    },

    {
      type: "SetVariable",
      label: "Set Variable",
      icon: Variable,
      description: "Assign or modify session variables",
      color: "#3f8cff",
    },
    {
      type: "QueueTo",
      label: "QueueTo",
      icon: UserCog,
      description: "Set/update skillset",
      color: "#4ade80",
    },
    {
      type: "End",
      label: "End",
      icon: PhoneOff,
      description: "Ends the call flow",
      color: "#dc2626",
    },
  ];

  const collapsedWidth = 800;
  const expandedWidth = 600;

  const [width, setWidth] = useState(expandedWidth);
  const [expanded, setExpanded] = useState(true);
  const [nameError, setNameError] = useState("");

  // Conflict Resolution State
  interface Conflict {
    scope: string; // 'Global', 'Session', 'Event'
    field: string;
    items: any[];
  }
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [selections, setSelections] = useState<Record<string, number>>({}); // key: "scope-field", value: index of selected item
  const [isConflictModalOpen, setIsConflictModalOpen] = useState(false);

  // Simple Validation State (for duplicates with identical values)
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [isErrorModalOpen, setIsErrorModalOpen] = useState(false);

  // Data Selector State
  const [isDataSelectorOpen, setIsDataSelectorOpen] = useState(false);
  const [isDataSelectorExpanded, setIsDataSelectorExpanded] = useState(false);
  const [activeInputField, setActiveInputField] = useState<{
    field: string;
    value: any;
    onInsert?: (val: string) => void;
    selectionStart?: number;
    selectionEnd?: number;
  } | null>(null);

  const nodeInfo = nodeTypes.find((n) => n.type === formData?.type);
  const Icon = nodeInfo?.icon;

  // Don't show sidebar for FormBuilder nodes (they use a modal instead)
  const isVisible =
    !!selectedNode &&
    selectedNode.type !== "formbuilder" &&
    selectedNode.type !== "sticky" &&
    selectedNode.type?.toLowerCase() !== "condition";

  useEffect(() => {
    setNameError("");
    setIsDataSelectorOpen(false);
    setActiveInputField(null);
  }, [selectedNode?.id]);

  useEffect(() => {
    const type = String(formData?.type || "")?.toLowerCase();
    const isExcluded = [
      "properties",
      "pageconnector",
      "symbolic",
      "pageentry",
    ].includes(type);

    if (selectedNode && formData?.nodeName !== undefined && !isExcluded) {
      const error = validateNodeName(selectedNode.id, formData.nodeName);
      if (error === "Node name must be unique") {
        if (nameError !== error) {
          setNameError(error);
        }
      } else if (error === "Node name cannot be empty") {
        if (nameError === "Node name must be unique") {
          setNameError("");
        }
      } else {
        if (nameError !== "") {
          setNameError("");
        }
      }
    } else {
      if (nameError !== "") {
        setNameError("");
      }
    }
  }, [
    formData?.nodeName,
    formData?.type,
    selectedNode,
    validateNodeName,
    nameError,
  ]);

  const actionConfig: { [key: string]: string } = {
    Menu: "save-cancel",
    Api: "save-cancel",
    Transfer: "save-cancel",
    Announcement: "save-cancel",
    Collect: "save-cancel",
    Validate: "save-cancel",
    Start: "save-cancel",
    End: "save-cancel",
    TimeWindow: "save-cancel",
    Symbolic: "save-cancel",
    EventHandler: "save-cancel",
    Properties: "save-cancel",
    PageConnector: "save-cancel",
    SetVariable: "save-cancel",
    QueueTo: "save-cancel",
    SendMessage: "save-cancel",
    Notify: "save-cancel",
    Condition: "save-cancel",
  };

  const footerType = actionConfig[formData?.type] || null;

  const toggleWidth = () => {
    setExpanded(!expanded);
    setWidth(expanded ? collapsedWidth : expandedWidth);
  };

  const enhancedHandleSave = () => {
    if (!selectedNode) return;
    if (isLocked) return; // read-only — block save

    const finalError = validateNodeName(selectedNode.id, formData.nodeName);
    const type = String(formData?.type || "")?.toLowerCase();
    const isExcluded = [
      "properties",
      "pageconnector",
      "symbolic",
      "pageentry",
    ].includes(type);

    // If there's a basic node name validation error, stop here.
    // Skip this for 'properties' and other excluded types
    if (finalError && !isExcluded) {
      setNameError(finalError);
      return;
    }

    // Custom Validation for Properties and EventHandler - Conflict Detection
    const foundConflicts: Conflict[] = [];

    const detectConflicts = (fields: any[], scope: string) => {
      if (!fields) return;
      const groups = new Map<string, any[]>();
      fields.forEach((f) => {
        if (f.field) {
          const existing = groups.get(f.field) || [];
          existing.push(f);
          groups.set(f.field, existing);
        }
      });

      groups.forEach((items, field) => {
        if (items.length > 1) {
          foundConflicts.push({
            scope,
            field,
            items,
          });
        }
      });
    };

    if (formData?.type === "Properties") {
      detectConflicts(formData.dynamicFields, "Global");
      detectConflicts(formData.callVariables, "Session");
    }

    if (formData?.type === "EventHandler" || formData?.type === "QueueTo") {
      detectConflicts(formData.eventVariables, "Event");
    }

    if (foundConflicts.length > 0) {
      // Check if any conflict group has different values
      const realConflicts = foundConflicts.filter((c) => {
        const firstVal = JSON.stringify(c.items[0].value);
        return c.items.some((item) => JSON.stringify(item.value) !== firstVal);
      });

      if (realConflicts.length > 0) {
        setConflicts(realConflicts);
        // Default select the first one if not already selected
        const initialSelections: Record<string, number> = {};
        realConflicts.forEach((c) => {
          initialSelections[`${c.scope}-${c.field}`] = 0; // Default to first (index 0)
        });
        setSelections(initialSelections);
        setIsConflictModalOpen(true);
        return;
      } else {
        // All duplicates have identical values. Show simple Validation Error Modal.
        const errors = foundConflicts.map(
          (c) =>
            `${c.scope} Property "${c.field}" is duplicated ${c.items.length} times (Values are identical).`,
        );
        setValidationErrors(errors);
        setIsErrorModalOpen(true);
        return;
      }
    }

    setNameError("");
    handleSave();
  };

  const handleResolveAndSave = () => {
    const newData = { ...formData };

    // Helper to reconstruct array based on selections
    const resolveArray = (original: any[], scope: string) => {
      if (!original) return [];
      const result: any[] = [];
      const processedFields = new Set<string>();

      // We iterate original to start, but actually we want to build a clean list based on unique fields
      // But preserving order is tricky if we remove duplicates.
      // Let's just iterate original items, skip if we already added that field confirmed.
      // AND we need to use the SELECTED value for that field.

      original.forEach((item) => {
        if (!item.field) {
          result.push(item);
          return;
        }

        if (processedFields.has(item.field)) return; // Already processed this field

        // Check if this field had a conflict
        const key = `${scope}-${item.field}`;
        if (key in selections) {
          // It was a conflict, use the selected item from the conflict list
          const conflict = conflicts.find(
            (c) => c.scope === scope && c.field === item.field,
          );
          if (conflict) {
            const selectedIndex = selections[key];
            // Be careful: conflict.items[selectedIndex] is the object we want to keep
            result.push(conflict.items[selectedIndex]);
          } else {
            // Should not happen, fallback
            result.push(item);
          }
        } else {
          // No conflict (or not detected?), just keep it
          // Wait, if it wasn't in 'conflicts', it means count was 1.
          result.push(item);
        }
        processedFields.add(item.field);
      });
      return result;
    };

    if (newData.type === "Properties") {
      if (newData.dynamicFields) {
        newData.dynamicFields = resolveArray(newData.dynamicFields, "Global");
        handleFormChange("dynamicFields", newData.dynamicFields);
      }
      if (newData.callVariables) {
        newData.callVariables = resolveArray(newData.callVariables, "Session");
        handleFormChange("callVariables", newData.callVariables);
      }
    }

    if (newData.type === "EventHandler" || newData.type === "QueueTo") {
      if (newData.eventVariables) {
        newData.eventVariables = resolveArray(newData.eventVariables, "Event");
        handleFormChange("eventVariables", newData.eventVariables);
      }
    }

    setIsConflictModalOpen(false);
  };

  const handleAutoFix = () => {
    const newData = { ...formData };

    const deduplicate = (items: any[]) => {
      if (!items) return [];
      const unique = new Map();
      items.forEach((item) => {
        if (item.field && !unique.has(item.field)) {
          unique.set(item.field, item);
        }
      });
      return Array.from(unique.values());
    };

    if (newData.type === "Properties") {
      if (newData.dynamicFields) {
        newData.dynamicFields = deduplicate(newData.dynamicFields);
        handleFormChange("dynamicFields", newData.dynamicFields);
      }
      if (newData.callVariables) {
        newData.callVariables = deduplicate(newData.callVariables);
        handleFormChange("callVariables", newData.callVariables);
      }
    }

    if (newData.type === "EventHandler" || newData.type === "QueueTo") {
      if (newData.eventVariables) {
        newData.eventVariables = deduplicate(newData.eventVariables);
        handleFormChange("eventVariables", newData.eventVariables);
      }
    }

    setIsErrorModalOpen(false);
  };
  const enhancedHandleCancel = () => {
    setNameError("");
    handleCancel();
  };

  const getCommonNodeProps = () => ({
    formData,
    handleFormChange,
    wavFiles,
    nameError,
    apiTestResponse: formData?.apiTestResponse,
    setApiTestResponse: (val: any) => handleFormChange("apiTestResponse", val),
    flow_id: flow_id || data?.flow_id,
    workspace_id: data?.workspace_id,
    globalSettings,
    themeColor,
    workflowType: data?.workflow_type_id,
    onFieldFocus: (
      field: string,
      value: any,
      onInsert?: (val: string) => void,
      selectionStart?: number,
      selectionEnd?: number,
    ) => {
      setActiveInputField({
        field,
        value,
        onInsert,
        selectionStart,
        selectionEnd,
      });
      setIsDataSelectorOpen(true);
    },
    // Called on click/keyup/select inside a focused field to keep cursor position current
    onCursorMove: (selectionStart: number, selectionEnd: number) => {
      setActiveInputField((prev) =>
        prev ? { ...prev, selectionStart, selectionEnd } : prev,
      );
    },
  });

  const getNodeDescription = (type: string) => {
    switch (type) {
      case "Start":
        return "This node initiates the IVR call sequence.";
      case "Menu":
        return "Displays multiple choices for the caller to select using DTMF.";
      case "Transfer":
        return "Transfers the ongoing call to a specific agent or number.";
      case "Api":
        return "Makes an API request to fetch or send external data.";
      case "Announcement":
        return "Plays an audio message or announcement to the caller.";
      case "Collect":
        return " Collect the caller to enter digits and captures their input.";
      case "Validate":
        return "Checks and validates the caller's input or external data.";
      case "Condition":
        return "Performs powerful If-Elif-Else validations, Switch Case value checks, or For Loop collections iteration.";
      case "TimeWindow":
        return "Controls the call flow based on time or schedule conditions.";
      case "End":
        return "Marks the completion of the IVR call flow.";
      case "Properties":
        return "Global Properties";
      case "Symbolic":
        return "Connectors of first and lost node ";
      case "EventHandler":
        return "Event Configuration";
      case "PageConnector":
        return "Connects the pages";
      case "SetVariable":
        return "assign variables";
      case "SendMessage":
        return "Sends a message with optional buttons/media";
      case "Notify":
        return "Sends a notification";
      case "QueueTo":
      default:
        return "No specific description available for this node.";
    }
  };

  const handleInsertData = (val: string) => {
    if (activeInputField) {
      if (activeInputField.onInsert) {
        // Fields with a custom onInsert handler (table rows, headers, etc.)
        activeInputField.onInsert(val);
      } else {
        // Direct formData fields — insert at the saved cursor position
        const currentValue = String(formData[activeInputField.field] || "");
        const start = activeInputField.selectionStart ?? currentValue.length;
        const end = activeInputField.selectionEnd ?? start;
        const newValue =
          currentValue.slice(0, start) + val + currentValue.slice(end);
        const newCursorPos = start + val.length;
        handleFormChange(activeInputField.field, newValue);
        setActiveInputField({
          ...activeInputField,
          value: newValue,
          selectionStart: newCursorPos,
          selectionEnd: newCursorPos,
        });
      }
    }
  };

  const nodeVariables = useMemo(() => {
    const varsSet = new Set<string>();
    const extraVars: any[] = [];

    const processVarName = (name: string) => {
      if (!name || typeof name !== "string") return;
      const cleanName = name.replace(/^\{\{/, "").replace(/\}\}$/, "").trim();
      if (cleanName && !varsSet.has(cleanName)) {
        varsSet.add(cleanName);
        extraVars.push({ field: cleanName });
      }
    };

    const processVars = (variables: any[]) => {
      if (!Array.isArray(variables)) return;
      variables.forEach((v: any) => {
        if (typeof v === "string") processVarName(v);
        else if (v?.name) processVarName(v.name);
        else if (v?.field) processVarName(v.field);
      });
    };

    // 1. Active React Flow nodes
    allNodes.forEach((node) => {
      const type = (node.type || (node.data as any)?.type || "")
        .toLowerCase()
        .replace(/[\s\-_]/g, "");
      if (type === "setvariable") {
        processVars((node.data as any)?.variables);
      }
    });

    // 2. Other pages/tabs
    if (tabs && Array.isArray(tabs)) {
      tabs.forEach((tab: any) => {
        if (tab.page_uuid === activeTabId || tab.id === activeTabId) return;
        (tab.nodes || []).forEach((node: any) => {
          const type = (
            node.type ||
            node.node_json?.type ||
            node.data?.type ||
            ""
          )
            .toLowerCase()
            .replace(/[\s\-_]/g, "");
          const data = node.data || node.node_json?.data || {};
          if (type === "setvariable") {
            processVars(data.variables);
          }
        });
      });
    }

    // 3. Current formData edits (unsaved changes in open sidebar)
    const currentType = (formData?.type || "")
      .toLowerCase()
      .replace(/[\s\-_]/g, "");
    if (currentType === "setvariable") {
      processVars((formData as any)?.variables);
    }

    return extraVars;
  }, [allNodes, tabs, formData, activeTabId]);

  const formSessionVariables = useMemo(() => {
    const varsSet = new Set<string>();
    const extraVars: any[] = [];

    const processVarName = (name: string, formName?: string) => {
      if (!name || typeof name !== "string") return;
      const cleanName = name.replace(/^\{\{/, "").replace(/\}\}$/, "").trim();
      if (cleanName && !varsSet.has(cleanName)) {
        varsSet.add(cleanName);
        extraVars.push({ field: cleanName, formName: formName || "Form" });
      }
    };

    const processFormFields = (fields: any[], formName?: string) => {
      if (!Array.isArray(fields)) return;
      fields.forEach((f: any) => {
        if (f?.variable) processVarName(f.variable, formName);
      });
    };

    const extractFromFormContent = (data: any, formName?: string) => {
      if (!data) return;
      if (data.form_content?.fields)
        processFormFields(data.form_content.fields, formName);
      if (data.form_content?.pages) {
        data.form_content.pages.forEach((p: any) =>
          processFormFields(p.fields, formName),
        );
      }
      if (data.fields) processFormFields(data.fields, formName);
      if (data.pages) {
        data.pages.forEach((p: any) => processFormFields(p.fields, formName));
      }
    };

    // 1. Active React Flow nodes
    allNodes.forEach((node) => {
      const type = (node.type || (node.data as any)?.type || "")
        .toLowerCase()
        .replace(/[\s\-_]/g, "");
      if (type === "formbuilder" || type === "form") {
        const formName =
          (node.data as any)?.formName ||
          (node.data as any)?.nodeName ||
          (node.data as any)?.label ||
          "Form";
        extractFromFormContent(node.data, formName);
      }
    });

    // 2. Other pages/tabs
    if (tabs && Array.isArray(tabs)) {
      tabs.forEach((tab: any) => {
        if (tab.page_uuid === activeTabId || tab.id === activeTabId) return;
        (tab.nodes || []).forEach((node: any) => {
          const type = (
            node.type ||
            node.node_json?.type ||
            node.data?.type ||
            ""
          )
            .toLowerCase()
            .replace(/[\s\-_]/g, "");
          const data = node.data || node.node_json?.data || {};
          if (type === "formbuilder" || type === "form") {
            const formName =
              data.formName || data.nodeName || data.label || "Form";
            extractFromFormContent(data, formName);
          }
        });
      });
    }

    // 3. Current formData edits
    const currentType = (formData?.type || "")
      .toLowerCase()
      .replace(/[\s\-_]/g, "");
    if (currentType === "formbuilder" || currentType === "form") {
      const formName =
        formData?.formName || formData?.nodeName || formData?.label || "Form";
      extractFromFormContent(formData, formName);
    }

    return extraVars;
  }, [allNodes, tabs, formData, activeTabId]);

  const combinedSessionVariables = useMemo(() => {
    return globalSettings?.callVariables || [];
  }, [globalSettings?.callVariables]);

  return (
    <>
      {/* Data Selector Panel (Floating modal style on the left of the sidebar) */}
      <div
        className={`data-selector-popover ${isDataSelectorOpen && isVisible ? "open" : ""}`}
        style={{
          position: "fixed",
          right: width + 16,
          top: "3.5rem",
          bottom: "1.5rem",
          maxHeight: "calc(100vh - 5rem)",
          width: isDataSelectorExpanded
            ? "min(680px, 85vw)"
            : "min(420px, 80vw)",
          zIndex: 5000,
          backgroundColor: "transparent",
          display: "flex",
          flexDirection: "column",
          pointerEvents: isDataSelectorOpen && isVisible ? "all" : "none",
          opacity: isDataSelectorOpen && isVisible ? 1 : 0,
          transform:
            isDataSelectorOpen && isVisible
              ? "scale(1) translateY(0)"
              : "scale(0.96) translateY(8px)",
          transition:
            "opacity 0.25s ease, transform 0.25s ease, width 0.3s ease",
          transformOrigin: "bottom right",
        }}
      >
        <DataSelector
          currentNodeId={selectedNode?.id}
          onInsert={handleInsertData}
          onClose={() => setIsDataSelectorOpen(false)}
          isTurboDark={isTurboDark}
          currentResponse={formData?.apiTestResponse}
          currentNodeName={formData?.nodeName || selectedNode?.data?.nodeName}
          isExpanded={isDataSelectorExpanded}
          setIsExpanded={setIsDataSelectorExpanded}
          sessionVariables={combinedSessionVariables}
          globalVariables={globalSettings?.dynamicFields}
          nodeVariables={nodeVariables}
          formVariables={formSessionVariables}
          tabs={tabs}
          activeTabId={activeTabId}
        />
      </div>

      <Drawer
        placement="right"
        width={width}
        onClose={enhancedHandleCancel}
        open={isVisible}
        mask={false}
        maskClosable
        destroyOnClose
        closable={false}
        styles={{
          body: {
            padding: 0,
          },
        }}
      >
        <div className={`rs-drawer-container ${isTurboDark ? "dark" : ""}`}>
          {isVisible && (
            <div
              onClick={toggleWidth}
              className={`rs-toggle-btn ${isTurboDark ? "dark" : ""}`}
            >
              {expanded ? <RightOutlined /> : <LeftOutlined />}
            </div>
          )}

          <div className={`rs-header ${isTurboDark ? "dark" : ""}`}>
            {Icon && <Icon size={25} color={nodeInfo?.color} />}

            <div className="rs-header-info">
              <span className="rs-header-title">{formData?.type}</span>
              <span className={`rs-header-desc ${isTurboDark ? "dark" : ""}`}>
                {getNodeDescription(formData?.type)}
              </span>
            </div>
          </div>

          {isLocked && (
            <div className="rs-view-only-banner">
              <span className="rs-view-only-lock">🔒 View only</span>
              <span className="rs-view-only-text">
                — version is Published &amp; Current. Duplicate to edit.
              </span>
            </div>
          )}

          <div className={`rs-content ${isTurboDark ? "dark" : ""}`}>
            {formData?.type === "Start" && (
              <StartNode {...getCommonNodeProps()} turboDark={isTurboDark} />
            )}
            {formData?.type === "Menu" && (
              <MenuNode {...getCommonNodeProps()} isTurboDark={isTurboDark} />
            )}
            {formData?.type === "End" && (
              <EndNode {...getCommonNodeProps()} isTurboDark={isTurboDark} />
            )}
            {formData?.type === "Announcement" && (
              <AnnouncementNode
                {...getCommonNodeProps()}
                isTurboDark={isTurboDark}
              />
            )}
            {formData?.type === "Collect" && (
              <PromptCollectNode
                {...getCommonNodeProps()}
                turboDark={isTurboDark}
              />
            )}
            {formData?.type === "Validate" && (
              <ValidateNode
                {...getCommonNodeProps()}
                isTurboDark={isTurboDark}
              />
            )}
            {formData?.type === "Api" && (
              <ApiNode {...getCommonNodeProps()} isTurboDark={isTurboDark} />
            )}
            {formData?.type === "Transfer" && (
              <TransferNode
                {...getCommonNodeProps()}
                isTurboDark={isTurboDark}
              />
            )}
            {formData?.type === "TimeWindow" && (
              <TimeWindowNode
                {...getCommonNodeProps()}
                isTurboDark={isTurboDark}
              />
            )}
            {formData?.type === "Properties" && (
              <PropertyConfig
                key={formData?.id}
                {...getCommonNodeProps()}
                isTurboDark={isTurboDark}
              />
            )}

            {formData?.type === "Symbolic" && (
              <SymbolicProperty
                selectedNode={selectedNode}
                formData={formData}
                handleFormChange={handleFormChange}
                nameError={nameError}
                isTurboDark={isTurboDark}
              />
            )}
            {formData?.type === "EventHandler" && (
              <EventHandlerConfig
                {...getCommonNodeProps()}
                isTurboDark={isTurboDark}
              />
            )}

            {formData?.type === "PageConnector" && (
              <PageConnectorProperty
                selectedNode={selectedNode}
                formData={formData}
                tabs={tabs}
                handleFormChange={handleFormChange}
                nameError={nameError}
                isTurboDark={isTurboDark}
              />
            )}
            {formData.type === "QueueTo" && (
              <QueueToConfig
                {...getCommonNodeProps()}
                isTurboDark={isTurboDark}
              />
            )}

            {formData?.type === "SetVariable" && (
              <SetVariableConfig
                {...getCommonNodeProps()}
                turboDark={isTurboDark}
                sessionVariables={
                  formData.callVariables?.map((v: any) => v.field) || []
                }
              />
            )}
          </div>

          <div className={`rs-footer ${isTurboDark ? "dark" : ""}`}>
            {footerType === "save-cancel" && (
              <>
                <Button
                  onClick={enhancedHandleCancel}
                  className={`me-2 ${isTurboDark ? "dark-secondary-btn" : ""}`}
                >
                  {isLocked ? "Close" : "Cancel"}
                </Button>
                {!isLocked && (
                  <Button
                    type="primary"
                    onClick={enhancedHandleSave}
                    disabled={
                      !!nameError &&
                      ![
                        "properties",
                        "pageconnector",
                        "symbolic",
                        "pageentry",
                      ].includes(String(formData?.type || "")?.toLowerCase())
                    }
                    className="theme-btn-primary"
                    style={
                      themeColor
                        ? {
                            backgroundColor: themeColor,
                            borderColor: themeColor,
                          }
                        : undefined
                    }
                  >
                    Save
                  </Button>
                )}
              </>
            )}
            {/* <Button onClick={enhancedHandleCancel} className='me-2'>Close</Button> */}
          </div>
        </div>
      </Drawer>
      <Modal
        title={
          <div className="rs-modal-title">
            <AlertTriangle size={20} className="text-warning" />
            <span>Reference Conflict Detected</span>
          </div>
        }
        open={isConflictModalOpen}
        zIndex={2000}
        onOk={handleResolveAndSave}
        onCancel={() => setIsConflictModalOpen(false)}
        footer={[
          <Button
            key="cancel"
            onClick={() => setIsConflictModalOpen(false)}
            size="large"
            className={`hover:opacity-80 rs-modal-btn-cancel ${isTurboDark ? "dark" : ""}`}
          >
            Cancel
          </Button>,
          <Button
            key="resolve"
            type="primary"
            onClick={handleResolveAndSave}
            size="large"
          >
            Resolve & Save
          </Button>,
        ]}
        width={700}
      >
        <div className="py-2">
          <Alert
            message="Multiple properties share the same name."
            description="Please select which value you want to keep for each conflict. The unselected versions will be removed."
            type="warning"
            showIcon
            className="mb-4"
          />

          <div className="rs-conflict-list">
            {conflicts.map((conflict, index) => (
              <Card
                key={index}
                type="inner"
                title={`${conflict.scope} Property: ${conflict.field}`}
                className="mb-4"
                size="small"
              >
                <Radio.Group
                  onChange={(e) => {
                    setSelections((prev) => ({
                      ...prev,
                      [`${conflict.scope}-${conflict.field}`]: e.target.value,
                    }));
                  }}
                  value={selections[`${conflict.scope}-${conflict.field}`]}
                  className="rs-conflict-radio-group"
                >
                  <Space direction="vertical" className="rs-conflict-space">
                    {conflict.items.map((item, i) => (
                      <Radio
                        key={i}
                        value={i}
                        className="rs-conflict-radio-item"
                      >
                        <Space>
                          <span className="font-semibold text-gray-500">
                            Value:
                          </span>
                          <span className="font-medium">
                            {String(item.value)}
                          </span>
                          {item.type && (
                            <span className="text-gray-400 text-xs">
                              ({item.type})
                            </span>
                          )}
                        </Space>
                      </Radio>
                    ))}
                  </Space>
                </Radio.Group>
              </Card>
            ))}
          </div>
        </div>
      </Modal>

      {/* Validation Error Modal (for identical duplicates) */}
      <Modal
        title={
          <div className="rs-modal-title text-red-500">
            <AlertTriangle size={20} />
            <span>Validation Errors</span>
          </div>
        }
        open={isErrorModalOpen}
        zIndex={2000}
        onOk={() => setIsErrorModalOpen(false)}
        onCancel={() => setIsErrorModalOpen(false)}
        footer={[
          <Button
            key="cancel"
            onClick={() => setIsErrorModalOpen(false)}
            size="large"
            className={`hover:opacity-80 rs-modal-btn-cancel ${isTurboDark ? "dark" : ""}`}
          >
            Cancel
          </Button>,
          <Button
            key="autofix"
            type="primary"
            onClick={handleAutoFix}
            size="large"
            className="bg-warning border-warning" // Assuming warning color class availability or standard primary
          >
            Remove Duplicates & Save
          </Button>,
        ]}
        width={600}
      >
        <div className="py-4">
          <Alert
            message="Duplicate Properties Detected"
            description="The following property names appear multiple times. Since values are identical, you can automatically remove duplicates."
            type="error"
            showIcon
            className="mb-4"
          />

          <List
            size="small"
            header={
              <div className="font-semibold text-gray-700">
                Duplicate Entries:
              </div>
            }
            bordered
            dataSource={validationErrors}
            renderItem={(item: string) => (
              <List.Item>
                <Typography.Text type="danger">
                  <span className="validation-error-bullet">•</span> {item}
                </Typography.Text>
              </List.Item>
            )}
            className="validation-error-list"
          />
        </div>
      </Modal>
    </>
  );
}
