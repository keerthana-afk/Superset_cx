import React, { useState, useMemo, useEffect } from "react";
import {
  GitBranchPlus,
  Variable,
  PhoneForwarded,
  Globe,
  Volume2,
  Keyboard,
  CheckCircle,
  Clock10,
  AlertTriangle,
  GitBranch,
  GitFork,
  Link2,
  PhoneOff,
  Workflow,
  Users,
  Search,
  ChevronDown,
  Package,
  Phone,
} from "lucide-react";

import { usePermission } from "../../../../hooks/use-permissions";
import { permissionSchema } from "../../../../core/data/constants";
import { Tooltip } from "antd";

const CATEGORIES = [
  {
    id: "general",
    title: "General",
    icon: Package,
    nodeTypes: [
      "start",
      "timewindow",
      "validate",
      "condition",
      "setvariable",
      "eventhandler",
      "symbolic",
      "pageconnector",
      "pageentry",
      "sticky",
    ],
  },
  {
    id: "voice",
    title: "Voice",
    icon: Phone,
    nodeTypes: ["menu", "announcement", "collect"],
  },
  {
    id: "integrate",
    title: "Integrate",
    icon: Globe,
    nodeTypes: ["api"],
  },
  {
    id: "terminate",
    title: "Terminate",
    icon: PhoneOff,
    nodeTypes: ["transfer", "QueueTo", "end"],
  },
];

const NODE_DEFINITIONS = [
  {
    type: "menu",
    label: "Menu",
    icon: GitBranchPlus,
    description: "Presents menu options",
    color: "#2563eb",
  },
  {
    type: "setvariable",
    label: "Set Variable",
    icon: Variable,
    description: "Assign or modify session variables",
    color: "#3f8cff",
  },
  {
    type: "transfer",
    label: "Transfer",
    icon: PhoneForwarded,
    description: "Transfers the caller",
    color: "#f59e0b",
  },
  {
    type: "api",
    label: "API",
    icon: Globe,
    description: "Calls external service",
    color: "#8b5cf6",
  },
  {
    type: "QueueTo",
    label: "QueueTo",
    icon: Users,
    description: "set/update skillset",
    color: "#16a34a",
  },
  {
    type: "announcement",
    label: "Announcement",
    icon: Volume2,
    description: "Plays a prompt",
    color: "#14b8a6",
  },
  {
    type: "collect",
    label: "Collect",
    icon: Keyboard,
    description: "Collects DTMF",
    color: "#f97316",
  },
  {
    type: "validate",
    label: "Validate",
    icon: CheckCircle,
    description: "Validates user input",
    color: "#0ea5e9",
  },
  {
    type: "condition",
    label: "Logic & Control",
    icon: GitFork,
    description: "Conditional logic, switch cases, and operations",
    color: "#ec4899",
  },
  {
    type: "timewindow",
    label: "TimeWindow",
    icon: Clock10,
    description: "TimeWindow Settings",
    color: "#e90ebd",
  },
  {
    type: "eventhandler",
    label: "EventHandler",
    icon: AlertTriangle,
    description: "EventHandler Settings",
    color: "#3fb1c5",
  },
  {
    type: "symbolic",
    label: "Symbolic",
    icon: GitBranch,
    description: "Connectors of first and lost node",
    color: "#ca8a04",
  },
  {
    type: "pageconnector",
    label: "PageConnector",
    icon: Link2,
    description: "Connectors the pages",
    color: "#c136e0",
  },
  {
    type: "pageentry",
    label: "Page Entry",
    icon: Workflow,
    description: "Default entry node for each page",
    color: "#10b981",
  },
  {
    type: "end",
    label: "End",
    icon: PhoneOff,
    description: "Ends the call flow",
    color: "#dc2626",
  },
];

const PRIMARY_COLOR = "var(--primary-color, #1e3a8a)";

const Sidebar = ({
  isLocked = false,
  isCollapsed = false,
}: {
  isLocked?: boolean;
  isCollapsed?: boolean;
}) => {
  const { checkPermission } = usePermission();
  const canCreate = checkPermission(permissionSchema.CREATE_WORKFLOW);
  const canUpdate = checkPermission(permissionSchema.UPDATE_WORKFLOW);
  const hasAccess = canCreate || canUpdate;
  const canDrag = hasAccess && !isLocked;

  const [searchQuery, setSearchQuery] = useState("");
  const [expandedCategories, setExpandedCategories] = useState<string[]>(
    CATEGORIES.map((c) => c.id),
  );

  const onDragStart = (event: React.DragEvent, nodeType: string) => {
    if (!canDrag) return;
    event.dataTransfer.setData("application/reactflow", nodeType);
    event.dataTransfer.effectAllowed = "move";
  };

  const toggleCategory = (categoryId: string) => {
    setExpandedCategories((prev) =>
      prev.includes(categoryId)
        ? prev.filter((id) => id !== categoryId)
        : [...prev, categoryId],
    );
  };

  const filteredCategories = useMemo(() => {
    if (!searchQuery)
      return CATEGORIES.map((cat) => ({
        ...cat,
        nodes: NODE_DEFINITIONS.filter((node) =>
          cat.nodeTypes.includes(node.type),
        ),
      }));

    const query = searchQuery.toLowerCase();
    return CATEGORIES.map((cat) => {
      const nodes = NODE_DEFINITIONS.filter(
        (node) =>
          cat.nodeTypes.includes(node.type) &&
          node.label.toLowerCase().includes(query),
      );
      return { ...cat, nodes };
    }).filter((cat) => cat.nodes.length > 0);
  }, [searchQuery]);

  useEffect(() => {
    if (searchQuery) {
      setExpandedCategories(filteredCategories.map((cat) => cat.id));
    }
  }, [searchQuery, filteredCategories]);

  if (isCollapsed) {
    return (
      <aside
        style={{
          width: "100%",
          backgroundColor: "#fff",
          borderRight: "1px solid #e5e7eb",
          display: "flex",
          flexDirection: "column",
          height: "100%",
          boxShadow: "0 1px 3px 0 rgba(0,0,0,0.1)",
          overflow: "hidden",
          alignItems: "center",
          paddingTop: "16px",
          paddingBottom: "16px",
          gap: "16px",
          overflowY: "auto",
        }}
        className="coj-node-sidebar-collapsed"
      >
        {NODE_DEFINITIONS.map((node) => {
          const Icon = node.icon;
          return (
            <Tooltip
              key={node.type}
              title={
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    padding: "2px",
                    maxWidth: "150px",
                  }}
                >
                  <span
                    style={{
                      fontWeight: 700,
                      fontSize: "11px",
                      lineHeight: 1.3,
                    }}
                  >
                    {node.label}
                  </span>
                  <span
                    style={{
                      fontSize: "10px",
                      color: "#d1d5db",
                      lineHeight: 1.3,
                      marginTop: "2px",
                    }}
                  >
                    {node.description}
                  </span>
                </div>
              }
              placement="right"
              mouseEnterDelay={0.1}
            >
              <div
                style={{
                  width: "40px",
                  height: "40px",
                  borderRadius: "12px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  transition: "all 0.3s ease",
                  boxShadow: "0 1px 2px 0 rgba(0,0,0,0.05)",
                  cursor: canDrag ? "grab" : "not-allowed",
                  opacity: canDrag ? 1 : 0.5,
                  backgroundColor: `${node.color}20`,
                }}
                onDragStart={(event) =>
                  canDrag && onDragStart(event, node.type)
                }
                draggable={canDrag}
              >
                <Icon size={15} color={node.color} strokeWidth={2} />
              </div>
            </Tooltip>
          );
        })}
        <style
          dangerouslySetInnerHTML={{
            __html: `
              .coj-node-sidebar-collapsed::-webkit-scrollbar { width: 4px; }
              .coj-node-sidebar-collapsed::-webkit-scrollbar-track { background: transparent; }
              .coj-node-sidebar-collapsed::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 10px; }
            `,
          }}
        />
      </aside>
    );
  }

  return (
    <aside
      style={{
        width: "100%",
        backgroundColor: "#fff",
        borderRight: "1px solid #e5e7eb",
        display: "flex",
        flexDirection: "column",
        height: "100%",
        overflow: "hidden",
        fontFamily: "inherit",
        padding: 0,
        margin: 0,
        boxSizing: "border-box",
      }}
      className="coj-node-sidebar"
    >
      {/* Sticky Search Bar */}
      <div
        style={{
          padding: "16px",
          borderBottom: "1px solid #f3f4f6",
          position: "sticky",
          top: 0,
          backgroundColor: "#fff",
          zIndex: 10,
        }}
      >
        <div style={{ position: "relative" }}>
          <Search
            style={{
              position: "absolute",
              left: "12px",
              top: "50%",
              transform: "translateY(-50%)",
              width: "16px",
              height: "16px",
              color: "#9ca3af",
              pointerEvents: "none",
            }}
          />
          <input
            type="text"
            placeholder="Search toolkit..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: "100%",
              paddingLeft: "36px",
              paddingRight: "16px",
              paddingTop: "8px",
              paddingBottom: "8px",
              backgroundColor: "#f9fafb",
              border: "1px solid #e5e7eb",
              borderRadius: "8px",
              fontSize: "13px",
              outline: "none",
              boxSizing: "border-box",
              color: "#1f2937",
              transition: "all 0.2s ease",
              fontFamily: "inherit",
            }}
            onFocus={(e) => {
              e.target.style.borderColor = PRIMARY_COLOR;
              e.target.style.boxShadow = `0 0 0 2px ${PRIMARY_COLOR}33`;
            }}
            onBlur={(e) => {
              e.target.style.borderColor = "#e5e7eb";
              e.target.style.boxShadow = "none";
            }}
          />
        </div>
      </div>

      {/* Categorized Node List */}
      <div
        style={{ flex: 1, overflowY: "auto" }}
        className="coj-node-sidebar-scroll"
      >
        {filteredCategories.map((category) => {
          const isExpanded = expandedCategories.includes(category.id);
          const CategoryIcon = category.icon;
          return (
            <div
              key={category.id}
              style={{ borderBottom: "1px solid #f3f4f6" }}
            >
              <button
                onClick={() => toggleCategory(category.id)}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  padding: "14px 16px",
                  transition: "all 0.3s ease",
                  cursor: "pointer",
                  border: "none",
                  outline: "none",
                  backgroundColor: isExpanded ? "#f0f5ff" : "transparent",
                  color: isExpanded ? PRIMARY_COLOR : "#374151",
                  fontFamily: "inherit",
                }}
                onMouseEnter={(e) => {
                  if (!isExpanded) {
                    e.currentTarget.style.backgroundColor = "#f9fafb";
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isExpanded) {
                    e.currentTarget.style.backgroundColor = "transparent";
                  }
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: "6px",
                    borderRadius: "8px",
                    transition: "colors 0.2s",
                    backgroundColor: isExpanded ? PRIMARY_COLOR : "#f3f4f6",
                    color: isExpanded ? "#fff" : "#6b7280",
                    flexShrink: 0,
                  }}
                >
                  <CategoryIcon size={18} strokeWidth={2.5} />
                </div>
                <span
                  style={{
                    fontSize: "15px",
                    fontWeight: 700,
                    flex: 1,
                    textAlign: "left",
                    color: isExpanded ? PRIMARY_COLOR : "#374151",
                  }}
                >
                  {category.title}
                </span>
                <ChevronDown
                  style={{
                    width: "16px",
                    height: "16px",
                    transition: "transform 0.4s ease",
                    transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)",
                    color: isExpanded ? PRIMARY_COLOR : "#9ca3af",
                    flexShrink: 0,
                  }}
                />
              </button>

              <div
                style={{
                  display: "grid",
                  gridTemplateRows: isExpanded ? "1fr" : "0fr",
                  transition:
                    "grid-template-rows 400ms cubic-bezier(0.645, 0.045, 0.355, 1)",
                }}
              >
                <div style={{ overflow: "hidden" }}>
                  <div
                    style={{
                      padding: "4px 12px 16px 12px",
                      display: "grid",
                      gap: "4px",
                    }}
                  >
                    {category.nodes.map((node) => {
                      const Icon = node.icon;
                      return (
                        <div
                          key={node.type}
                          style={{
                            display: "flex",
                            alignItems: "flex-start",
                            gap: "14px",
                            padding: "10px",
                            borderRadius: "8px",
                            transition: "all 0.2s ease",
                            cursor: canDrag ? "grab" : "not-allowed",
                            opacity: canDrag ? 1 : 0.5,
                            border: "1px solid transparent",
                          }}
                          onMouseEnter={(e) => {
                            if (canDrag) {
                              e.currentTarget.style.backgroundColor = "#f9fafb";
                              e.currentTarget.style.borderColor = "#f3f4f6";
                            }
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor =
                              "transparent";
                            e.currentTarget.style.borderColor = "transparent";
                          }}
                          onDragStart={(event) =>
                            canDrag && onDragStart(event, node.type)
                          }
                          draggable={canDrag}
                        >
                          <div
                            style={{
                              width: "36px",
                              height: "36px",
                              borderRadius: "12px",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0,
                              transition: "transform 0.3s ease",
                              boxShadow: "0 1px 2px 0 rgba(0,0,0,0.05)",
                              backgroundColor: `${node.color}20`,
                            }}
                            onMouseEnter={(e) => {
                              if (canDrag)
                                e.currentTarget.style.transform = "scale(1.1)";
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.transform = "scale(1)";
                            }}
                          >
                            <Icon
                              size={20}
                              color={node.color}
                              strokeWidth={2.5}
                            />
                          </div>
                          <div
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              minWidth: 0,
                              paddingTop: "2px",
                            }}
                          >
                            <span
                              style={{
                                fontSize: "14px",
                                fontWeight: 700,
                                color: "#1f2937",
                                lineHeight: 1.3,
                                display: "block",
                              }}
                            >
                              {node.label}
                            </span>
                            <span
                              style={{
                                fontSize: "11px",
                                color: "#6b7280",
                                fontWeight: 500,
                                lineHeight: 1.4,
                                marginTop: "2px",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                display: "-webkit-box",
                                WebkitLineClamp: 1,
                                WebkitBoxOrient: "vertical",
                              }}
                            >
                              {node.description}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <style
        dangerouslySetInnerHTML={{
          __html: `
            .coj-node-sidebar-scroll::-webkit-scrollbar { width: 6px; }
            .coj-node-sidebar-scroll::-webkit-scrollbar-track { background: transparent; }
            .coj-node-sidebar-scroll::-webkit-scrollbar-thumb { background: #64748b; border-radius: 3px; }
            .coj-node-sidebar-scroll::-webkit-scrollbar-thumb:hover { background: #475569; }
          `,
        }}
      />
    </aside>
  );
};

export default Sidebar;
