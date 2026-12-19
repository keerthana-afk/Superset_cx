import React, { memo, useState, useEffect, useMemo, useRef } from "react";
import { debounce } from "lodash";
import {
  Handle,
  Position,
  useReactFlow,
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  NodeResizer,
  useUpdateNodeInternals,
} from "reactflow";
import {
  GitBranchPlus,
  GitBranch,
  Globe,
  Keyboard,
  CheckCircle,
  Clock10,
  Link2,
  Workflow,
  Repeat,
  Check,
  Edit,
  Trash2,
  ChevronDown,
  Copy,
  FileText,
  X,
  ChevronUp,
  StickyNote,
  Bold,
  Italic,
  Underline,
  MoreVertical,
  Settings,
} from "lucide-react";
import { Dropdown, type MenuProps } from "antd";
import { formatFileName } from "../../Utils/mocks";

export const NodeHeader = ({
  label,
  icon: Icon,
  color,
  executionStatus,
  className,
  title,
}: {
  label: string;
  icon: any;
  color?: string;
  executionStatus?: string;
  className?: string;
  title?: string;
}) => {
  const isHex = color && color.startsWith("#");
  const isExecuting = executionStatus === "executing";
  const iconColor = isExecuting ? "#f97316" : isHex ? color : undefined;
  const iconClass = `w-4 h-4 ${
    isExecuting
      ? "text-orange-500"
      : isHex
        ? ""
        : color ||
          (!executionStatus ? "node-header-icon-primary" : "var-primary-theme")
  }`;
  return (
    <div className={`premium-header ${className || ""}`}>
      <div
        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${isExecuting ? "bg-orange-50" : isHex ? "" : "node-header-icon-container"}`}
        style={!isExecuting && isHex ? { backgroundColor: `${color}1a` } : {}}
      >
        <Icon
          className={iconClass}
          style={iconColor && !isExecuting ? { color: iconColor } : {}}
        />
      </div>
      <span className="truncate max-w-[170px]" title={title || label}>
        {label}
      </span>
    </div>
  );
};

export const CompletedTick = ({ status }: { status?: string }) => {
  if (status !== "completed") return null;
  return (
    <div
      className="absolute bottom-1.5 right-3 z-100 flex items-center justify-center"
      title="Executed"
    >
      <Check className="w-4 h-4 stroke-[3px] text-[#0f6f39]" />
    </div>
  );
};

export const NodeHandle = ({
  type,
  position,
  id,
  style,
  className,
  isConnectable,
}: any) => {
  const customStyle = { ...style };
  let finalClassName = className || "";
  if (finalClassName.includes("node-handle-right")) {
    finalClassName = finalClassName.replace("node-handle-right", "").trim();
    customStyle.right = "-29px";
    delete customStyle.transform;
  }
  return (
    <Handle
      type={type}
      position={position}
      id={id}
      className={`handle-dot ${finalClassName}`}
      style={customStyle}
      isConnectable={isConnectable}
    />
  );
};

export const CustomEdge = ({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  label,
  className,
  animated,
}: any) => {
  const { deleteElements } = useReactFlow();
  const [isHovered, setIsHovered] = useState(false);
  const [edgePath] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const onEdgeClick = (evt: React.MouseEvent) => {
    evt.stopPropagation();
    deleteElements({ edges: [{ id }] });
  };

  const buttonX =
    sourceX +
    (sourcePosition === Position.Right
      ? 20
      : sourcePosition === Position.Left
        ? -20
        : 0);
  const buttonY =
    sourceY +
    (sourcePosition === Position.Bottom
      ? 20
      : sourcePosition === Position.Top
        ? -20
        : 0);

  return (
    <g
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="react-flow__edge-container"
    >
      {(BaseEdge as any) && (
        <BaseEdge
          {...({
            path: edgePath,
            markerEnd: markerEnd,
            interactionWidth: 25,
            className:
              `${className || ""} ${animated ? "react-flow__edge-path--animated" : ""}`.trim(),
          } as any)}
        />
      )}
      <EdgeLabelRenderer>
        <div
          className={`edge-delete-container nodrag nopan ${isHovered ? "opacity-100" : "opacity-0"}`}
          style={{
            transform: `translate(-50%, -50%) translate(${buttonX}px,${buttonY}px)`,
          }}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          <div className="relative flex flex-col items-center gap-1">
            {label && <div className="edge-label-badge">{label}</div>}
            <button
              className="edge-delete-button"
              onClick={onEdgeClick}
              title="Delete Edge"
            >
              <X size={12} strokeWidth={3} />
            </button>
          </div>
        </div>
      </EdgeLabelRenderer>
    </g>
  );
};

export const NodeContextMenu = ({
  data,
  className,
  isStart,
}: {
  data: any;
  className?: string;
  isStart?: boolean;
}) => {
  const items: MenuProps["items"] = [
    {
      key: "edit",
      label: "Edit",
      icon: <Edit size={14} />,
      onClick: (e: any) => {
        e.domEvent.stopPropagation();
        if (data.onEdit) data.onEdit();
      },
    },
    {
      key: "notes",
      label: data.notes ? "Edit Note" : "Add Note",
      icon: <FileText size={14} />,
      onClick: (e: any) => {
        e.domEvent?.stopPropagation();
        if (data.onAddNote) {
          data.onAddNote();
        } else {
          console.error("onAddNote handler missing for node", data);
        }
      },
    },
    ...(!isStart
      ? [
          {
            key: "copy",
            label: "Copy",
            icon: <Copy size={14} />,
            onClick: (e: any) => {
              e.domEvent.stopPropagation();
              if (data.onCopy) data.onCopy();
            },
          },
          {
            type: "divider" as const,
          },
          {
            key: "delete",
            label: "Delete",
            icon: <Trash2 size={14} className="text-red-500" />,
            danger: true,
            onClick: (e: any) => {
              e.domEvent.stopPropagation();
              if (data.onDelete) data.onDelete();
            },
          },
        ]
      : []),
  ];

  return (
    <Dropdown menu={{ items }} trigger={["click"]} placement="bottomRight">
      <div
        className={`absolute top-2 right-2 p-1 hover:bg-gray-100 rounded cursor-pointer nodrag z-50 node-context-menu-trigger ${className || ""}`}
        onClick={(e) => e.stopPropagation()}
      >
        <MoreVertical className="w-4 h-4 text-gray-500" />
      </div>
    </Dropdown>
  );
};

export const NodeNotes = ({ id, data }: { id: string; data: any }) => {
  const { setNodes } = useReactFlow();
  const [localNotes, setLocalNotes] = useState(data.notes || "");

  useEffect(() => {
    setLocalNotes(data.notes || "");
  }, [data.notes]);

  const updateNodeData = (updates: any) => {
    setNodes((nds) =>
      nds.map((node) => {
        if (node.id === id) {
          const newData = { ...node.data, ...updates };
          if (
            data.onNotesChange &&
            (updates.notes !== undefined || updates.showNotes !== undefined)
          ) {
            data.onNotesChange(id, newData);
          }
          return { ...node, data: newData };
        }
        return node;
      }),
    );
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setLocalNotes(val);
  };

  const handleBlur = () => {
    updateNodeData({ notes: localNotes });
  };

  const toggleOpen = (show: boolean) => {
    updateNodeData({ showNotes: show, notesMinimized: !show && !!localNotes });
  };

  const handleMinimize = (e: React.MouseEvent) => {
    e.stopPropagation();
    updateNodeData({ showNotes: false, notesMinimized: true });
  };

  const handleClose = (e: React.MouseEvent) => {
    e.stopPropagation();
    updateNodeData({ showNotes: false, notesMinimized: false, notes: "" });
  };

  if (data.showNotes) {
    return (
      <div className="nodrag cursor-default absolute top-[calc(100%+8px)] left-0 z-1000 w-[280px] bg-[#fffcf0] border border-yellow-200/60 shadow-2xl rounded-xl overflow-hidden flex flex-col animate-in fade-in zoom-in duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-3 py-2 bg-[#fdf6d0] border-b border-yellow-200/50">
          <div className="flex items-center gap-2">
            <StickyNote size={14} className="text-yellow-700" />
            <span className="text-[11px] font-bold text-yellow-900 uppercase tracking-wider">
              Notes
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={handleMinimize}
              className="p-1 hover:bg-yellow-200/50 rounded-md transition-colors group"
              title="Minimize"
            >
              <ChevronUp
                size={14}
                className="text-yellow-700 group-hover:scale-110 transition-transform"
              />
            </button>
            <button
              onClick={handleClose}
              className="p-1 hover:bg-yellow-200/50 rounded-md transition-colors group"
              title="Close"
            >
              <X
                size={14}
                className="text-yellow-700 group-hover:scale-110 transition-transform"
              />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-0 relative">
          <textarea
            autoFocus
            className="w-full min-h-40 max-h-[300px] p-4 bg-transparent border-none outline-none text-[13px] leading-relaxed text-gray-800 placeholder:text-yellow-800/30 resize-y scrollbar-hide font-medium"
            placeholder="Write a note..."
            value={localNotes}
            onChange={handleTextChange}
            onBlur={handleBlur}
            maxLength={500}
          />
          <div className="absolute bottom-2 right-3 px-1.5 py-0.5 bg-yellow-100/50 rounded-md text-[9px] font-bold text-yellow-700/70 border border-yellow-200/30">
            {localNotes.length}/500
          </div>
        </div>
      </div>
    );
  }

  if (data.notesMinimized || (data.notes && data.notes.length > 0)) {
    return (
      <div
        className="absolute -bottom-7 left-2 cursor-pointer transition-all duration-300 hover:scale-110 active:scale-95 group z-40 nodrag"
        onClick={(e) => {
          e.stopPropagation();
          toggleOpen(true);
        }}
        title="Click to view notes"
      >
        <div className="relative">
          <div className="absolute inset-0 bg-yellow-400 rounded blur-[2px] opacity-0 group-hover:opacity-40 transition-opacity" />
          <FileText className="w-6 h-6 text-yellow-600 bg-white dark:bg-gray-800 rounded-md shadow-md border border-yellow-100 dark:border-yellow-900/30 p-1.5 relative z-10" />
          <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white dark:border-gray-800 animate-pulse" />
        </div>
      </div>
    );
  }

  return null;
};

export const CollectNode = memo(
  ({
    id,
    data,
    type,
    style,
  }: {
    id: string;
    data: any;
    type: string;
    style?: any;
  }) => {
    const updateNodeInternals = useUpdateNodeInternals();
    const { getEdges } = useReactFlow();
    const edges = getEdges();
    const [isExpanded, setIsExpanded] = useState(false);
    const isMenu = type === "menu";
    const items = useMemo(
      () =>
        isMenu
          ? [...(data.options || []), "No input", "No match", "Max Tries"]
          : data.results || ["Valid", "No input", "No match", "Max Tries"],
      [isMenu, data.options, data.results],
    );
    const icon = isMenu ? GitBranchPlus : Keyboard;
    const iconColor = isMenu ? "#2563eb" : "#f97316";
    const iconBg = isMenu ? "#2563eb1a" : "#f973161a";
    const defaultLabel = isMenu ? "Menu" : "Collect";
    const label = data.label || defaultLabel;

    const executionClass =
      data.executionStatus === "executing"
        ? "executing-node"
        : data.executionStatus === "completed"
          ? "completed-node"
          : "";

    useEffect(() => {
      // Immediate update
      updateNodeInternals(id);
    }, [
      id,
      isExpanded,
      updateNodeInternals,
      data.loopNoInput,
      data.loopNoMatch,
      items,
    ]);

    return (
      <div
        className={`premium-node relative min-w-[200px] p-4 ${
          isMenu ? "shadow-md collect-node-menu-border" : ""
        } ${executionClass}`}
        style={style}
      >
        <CompletedTick status={data.executionStatus} />
        <NodeContextMenu data={data} />
        <NodeNotes id={id} data={data} />
        <NodeHandle type="target" position={Position.Left} />
        <div className="premium-header">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
            style={{
              backgroundColor:
                data.executionStatus === "executing" ? "" : iconBg,
            }}
          >
            {React.createElement(icon, {
              className: `w-4 h-4 ${data.executionStatus === "executing" ? "text-orange-500" : ""}`,
              style:
                data.executionStatus === "executing"
                  ? {}
                  : { color: iconColor },
            })}
          </div>
          <span className="truncate max-w-[170px]" title={label}>
            {label}
          </span>
        </div>
        <div className="mt-2">
          <div>
            {items.slice(0, 3).map((item: any, index: number) => {
              let displayLabel =
                typeof item === "string" ? formatFileName(item) : item;
              let handleId =
                typeof item === "string"
                  ? item.toLowerCase().replace(/\s+/g, "_")
                  : "";

              if (typeof item === "object" && item !== null) {
                displayLabel = item.action || "Option";
                handleId = item.digit
                  ? item.digit.toString().toLowerCase()
                  : `option_${index}`;
              }

              const isNoMatchLoop = item === "No match" && data.loopNoMatch;
              const isNoInputLoop = item === "No input" && data.loopNoInput;
              const hasLoop = isNoMatchLoop || isNoInputLoop;

              return (
                <div
                  key={
                    typeof item === "object"
                      ? item.id || index
                      : `${item}-${index}`
                  }
                  className="premium-item relative"
                >
                  <div className="truncate " title={displayLabel}>
                    {displayLabel}
                  </div>
                  {hasLoop && (
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 z-10 bg-white p-px rounded-full">
                      <Repeat className="w-3 h-3 text-black" />
                    </div>
                  )}
                  {!hasLoop && (
                    <NodeHandle
                      type="source"
                      position={Position.Right}
                      id={handleId}
                      className="node-handle-right"
                      isConnectable={true}
                    />
                  )}
                </div>
              );
            })}

            {/* When collapsed, render hidden handles as invisible DOM nodes
                INSIDE the last visible row so they share its Y position.
                ReactFlow will read them at the correct coordinates and
                draw connected edges accurately. */}

            {/* Expanded view: show all hidden rows with handles in their natural positions */}
            {items.length > 3 && (
              <div
                className={
                  isExpanded ? "node-handle-expanded" : "node-handle-hidden"
                }
              >
                {items.slice(3).map((item: any, index: number) => {
                  const actualIndex = index + 3;
                  let displayLabel =
                    typeof item === "string" ? formatFileName(item) : item;
                  let handleId =
                    typeof item === "string"
                      ? item.toLowerCase().replace(/\s+/g, "_")
                      : "";

                  if (typeof item === "object" && item !== null) {
                    displayLabel = item.action || "Option";
                    handleId = item.digit
                      ? item.digit.toString().toLowerCase()
                      : `option_${actualIndex}`;
                  }

                  const isNoMatchLoop = item === "No match" && data.loopNoMatch;
                  const isNoInputLoop = item === "No input" && data.loopNoInput;
                  const hasLoop = isNoMatchLoop || isNoInputLoop;

                  return (
                    <div
                      key={
                        typeof item === "object"
                          ? item.id || actualIndex
                          : `${item}-${actualIndex}`
                      }
                      className="premium-item relative"
                    >
                      <div className="truncate " title={displayLabel}>
                        {displayLabel}
                      </div>
                      {hasLoop && (
                        <div className="absolute right-2 top-1/2 -translate-y-1/2 z-10 bg-white p-px rounded-full">
                          <Repeat className="w-3 h-3 text-black" />
                        </div>
                      )}
                      {!hasLoop && isExpanded && (
                        <NodeHandle
                          type="source"
                          position={Position.Right}
                          id={handleId}
                          className="node-handle-right"
                          isConnectable={true}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          {items.length > 3 && (
            <div className="relative">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsExpanded(!isExpanded);
                }}
                className="nodrag w-full mt-2 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-gray-50 hover:bg-gray-100 border border-gray-100 transition-all text-[11px] font-bold text-gray-500 hover:text-gray-700"
              >
                {isExpanded ? (
                  <>
                    <ChevronUp size={12} />
                    Show Less
                  </>
                ) : (
                  <>
                    <ChevronDown size={12} />
                    {items.length - 3} more
                  </>
                )}
              </button>
              {!isExpanded &&
                (() => {
                  const hiddenHandleIds = items
                    .slice(3)
                    .map((item: any, index: number) => {
                      const actualIndex = index + 3;
                      let handleId =
                        typeof item === "string"
                          ? item.toLowerCase().replace(/\s+/g, "_")
                          : "";
                      if (typeof item === "object" && item !== null) {
                        handleId = item.digit
                          ? item.digit.toString().toLowerCase()
                          : `option_${actualIndex}`;
                      }
                      return handleId;
                    })
                    .filter(Boolean);

                  const hasHiddenConnections = edges.some(
                    (edge) =>
                      edge.source === id &&
                      hiddenHandleIds.includes(edge.sourceHandle),
                  );

                  return (
                    <div
                      className={`absolute -right-[23px] top-1/2 -translate-y-1/2 flex items-center justify-center ${hasHiddenConnections ? "" : "pointer-events-none"}`}
                      style={{ zIndex: 100, width: 10, height: 10 }}
                    >
                      <div
                        className={`summary-handle-dot ${hasHiddenConnections ? "" : "disabled"}`}
                      />
                      {/* Hidden Handles converge exactly here */}
                      <div
                        className={`absolute inset-0 opacity-0 ${hasHiddenConnections ? "" : "pointer-events-none"}`}
                      >
                        {items.slice(3).map((item: any, index: number) => {
                          const actualIndex = index + 3;
                          let handleId =
                            typeof item === "string"
                              ? item.toLowerCase().replace(/\s+/g, "_")
                              : "";
                          if (typeof item === "object" && item !== null) {
                            handleId = item.digit
                              ? item.digit.toString().toLowerCase()
                              : `option_${actualIndex}`;
                          }
                          const isNoMatchLoop =
                            item === "No match" && data.loopNoMatch;
                          const isNoInputLoop =
                            item === "No input" && data.loopNoInput;
                          if (isNoMatchLoop || isNoInputLoop) return null;
                          return (
                            <NodeHandle
                              key={`summary-${handleId}`}
                              type="source"
                              position={Position.Right}
                              id={handleId}
                              isConnectable={hasHiddenConnections}
                              style={{
                                top: "50%",
                                right: "50%",
                                transform: "translate(50%, -50%)",
                                margin: 0,
                              }}
                            />
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
            </div>
          )}
        </div>
      </div>
    );
  },
);

export const ApiNode = memo(
  ({ id, data, style }: { id: string; data: any; style?: any }) => {
    const updateNodeInternals = useUpdateNodeInternals();
    const items = useMemo(
      () => data.results || ["Success", "Failure", "Exception"],
      [data.results],
    );
    const label = data.label || "API";
    const executionClass =
      data.executionStatus === "executing"
        ? "executing-node"
        : data.executionStatus === "completed"
          ? "completed-node"
          : "";

    useEffect(() => {
      updateNodeInternals(id);
    }, [id, items, updateNodeInternals]);

    return (
      <div
        className={`premium-node relative min-w-[200px] p-4 ${executionClass}`}
        style={style}
      >
        <CompletedTick status={data.executionStatus} />
        <NodeContextMenu data={data} />
        <NodeNotes id={id} data={data} />
        <NodeHandle type="target" position={Position.Left} />
        <NodeHeader
          label={label}
          icon={Globe}
          color="#8b5cf6"
          executionStatus={data.executionStatus}
        />
        <div className="mt-2">
          {items.map((item: any, index: number) => (
            <div key={`${item}-${index}`} className="premium-item">
              <div className="truncate " title={item}>
                {item}
              </div>
              <NodeHandle
                type="source"
                position={Position.Right}
                id={item.toLowerCase()}
                className="node-handle-right"
              />
            </div>
          ))}
        </div>
      </div>
    );
  },
);

export const ValidateNode = memo(
  ({ id, data, style }: { id: string; data: any; style?: any }) => {
    const updateNodeInternals = useUpdateNodeInternals();
    const items = useMemo(() => {
      const results = data.results || [];
      return results.length > 0 ? results : ["Success", "Failure"];
    }, [data.results]);
    const label = data.label || "Validate";
    const executionClass =
      data.executionStatus === "executing"
        ? "executing-node"
        : data.executionStatus === "completed"
          ? "completed-node"
          : "";

    useEffect(() => {
      updateNodeInternals(id);
    }, [id, items, updateNodeInternals]);

    return (
      <div
        className={`flex flex-col items-center relative validate-node-wrapper ${executionClass}`}
        style={style}
      >
        {/* Diamond Container */}
        <div className="absolute inset-0 flex items-center justify-center">
          <NodeContextMenu
            data={data}
            className="top-1/2! -translate-y-1/2! right-5!"
          />
          <NodeNotes id={id} data={data} />
          <div
            className={`validate-node-diamond-shape ${data.isTurboDark ? "dark" : ""} ${data.executionStatus === "executing" ? "executing" : ""}`}
          >
            {/* Inner Content (Counter-rotated) */}
            <div className="validate-node-inner-rotated">
              {items.map((item: any, index: number) => {
                return (
                  <div key={`${item}-${index}`} className="validate-node-item">
                    {item}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <NodeHandle
          type="target"
          position={Position.Left}
          className="validate-node-target-handle-pos"
        />
        {items.map((item: any, index: number) => {
          const topOffset =
            items.length === 1
              ? "50%"
              : `${(index / (items.length - 1)) * 50 + 25}%`;
          const leftOffset =
            items.length === 1 ? "calc(50% + 78px)" : "calc(50% + 44px)";

          return (
            <NodeHandle
              key={`handle-${item}`}
              type="source"
              position={Position.Right}
              id={item.toLowerCase()}
              className="node-handle-right validate-node-source-handle-static"
              style={{
                left: leftOffset,
                top: topOffset,
              }}
            />
          );
        })}

        {/* <NodeContextMenu data={data} /> */}
        <div className="absolute -bottom-8 flex items-center gap-2">
          <CompletedTick status={data.executionStatus} />
          <CheckCircle
            className="w-4 h-4"
            style={{
              color:
                data.executionStatus === "executing" ? "#f97316" : "#0ea5e9",
            }}
          />
          <span
            className="font-bold text-sm truncate  validate-node-label-themed"
            title={label}
          >
            {label}
          </span>
        </div>
      </div>
    );
  },
);
export const SymbolicNode = memo(
  ({ id, data, style }: { id: string; data: any; style?: any }) => {
    const executionClass =
      data.executionStatus === "executing"
        ? "executing-node"
        : data.executionStatus === "completed"
          ? "completed-node"
          : "";
    return (
      <div
        className={`flex flex-col items-center ${executionClass}`}
        style={style}
      >
        <div
          className={`circle-node relative ${
            data.executionStatus === "executing" ? "border-orange-500" : ""
          }`}
        >
          <CompletedTick status={data.executionStatus} />
          <NodeContextMenu data={data} className="node-context-menu-outside" />
          <NodeNotes id={id} data={data} />
          <NodeHandle type="target" position={Position.Left} />
          <GitBranch
            className="w-6 h-6"
            style={{
              color:
                data.executionStatus === "executing" ? "#f97316" : "#ca8a04",
            }}
          />
        </div>
        <span
          className="mt-2 text-[11px] font-semibold text-gray-500 truncate "
          title={data.selectedNodeName || data.label || "Symbolic"}
        >
          {data.selectedNodeName || data.label || "Symbolic"}
        </span>
      </div>
    );
  },
);

export const StandardNode = memo(
  ({
    id,
    data,
    style,
    icon: Icon,
    color,
    defaultLabel = "Standard",
  }: {
    id: string;
    data: any;
    style?: any;
    icon: any;
    color?: string;
    defaultLabel?: string;
  }) => {
    const executionClass =
      data.executionStatus === "executing"
        ? "executing-node"
        : data.executionStatus === "completed"
          ? "completed-node"
          : "";

    return (
      <div
        className={`premium-node relative min-w-40 py-3 pl-3 pr-10 flex items-center gap-3 ${executionClass} ${style?.className || ""}`}
        style={style}
      >
        <CompletedTick status={data.executionStatus} />
        <NodeContextMenu
          data={data}
          className="top-1/2! -translate-y-1/2! right-3!"
        />
        <NodeNotes id={id} data={data} />
        <NodeHandle type="target" position={Position.Left} />
        <div
          className={`p-2 rounded-lg ${
            data.executionStatus === "executing"
              ? "bg-orange-50"
              : color && color.startsWith("#")
                ? ""
                : "standard-node-icon-container"
          }`}
          style={
            data.executionStatus === "executing"
              ? {}
              : color && color.startsWith("#")
                ? { backgroundColor: `${color}1a` }
                : {}
          }
        >
          <Icon
            className={`w-4 h-4 ${
              data.executionStatus === "executing"
                ? "text-orange-500"
                : color && color.startsWith("#")
                  ? ""
                  : color || "standard-node-icon-color"
            }`}
            style={
              data.executionStatus !== "executing" &&
              color &&
              color.startsWith("#")
                ? { color }
                : {}
            }
          />
        </div>
        <span
          className="text-sm font-semibold text-gray-700 truncate "
          title={data.label || defaultLabel}
        >
          {data.label || defaultLabel}
        </span>
        <NodeHandle type="source" position={Position.Right} />
      </div>
    );
  },
);

export const QueueToNode = memo(
  ({
    id,
    data,
    style,
    icon: Icon,
    color,
    defaultLabel = "QueueTo",
  }: {
    id: string;
    data: any;
    style?: any;
    icon: any;
    color?: string;
    defaultLabel?: string;
  }) => {
    const updateNodeInternals = useUpdateNodeInternals();
    const [isExpanded, setIsExpanded] = useState(false);
    const executionClass =
      data.executionStatus === "executing"
        ? "executing-node"
        : data.executionStatus === "completed"
          ? "completed-node"
          : "";

    const displayItems = useMemo(() => {
      const evs = data.events || [];
      const evVars = data.eventVariables || [];
      return evs && evs.length > 0
        ? evs.map((ev: any) => ({
            label: ev.eventLabel || ev.eventType,
            id: ev.eventType,
          }))
        : evVars && evVars.length > 0
          ? evVars.map((ev: any) => ({
              label: ev.field,
              id: ev.field,
            }))
          : [];
    }, [data.events, data.eventVariables]);

    const hasEvents = displayItems.length > 0;

    useEffect(() => {
      updateNodeInternals(id);

      // Delayed update to account for CSS transitions
      const timeout = setTimeout(() => {
        updateNodeInternals(id);
      }, 400);

      return () => clearTimeout(timeout);
    }, [id, isExpanded, displayItems, updateNodeInternals]);

    return (
      <div
        className={`premium-node relative min-w-[200px] p-4 ${
          !hasEvents ? "pr-10" : ""
        } flex flex-col items-center justify-center gap-2 ${executionClass}`}
        style={style}
      >
        <CompletedTick status={data.executionStatus} />
        <NodeContextMenu data={data} />
        <NodeNotes id={id} data={data} />
        <NodeHandle type="target" position={Position.Left} />

        <div className="flex items-center gap-2">
          <div
            className="p-2 rounded-lg"
            style={{
              backgroundColor:
                data.executionStatus === "executing"
                  ? "#fff7ed"
                  : color && color.startsWith("#")
                    ? `${color}1a`
                    : "#16a34a1a",
            }}
          >
            <Icon
              className="w-5 h-5"
              style={{
                color:
                  data.executionStatus === "executing"
                    ? "#f97316"
                    : color && color.startsWith("#")
                      ? color
                      : "#16a34a",
              }}
            />
          </div>
          <span
            className="text-sm font-semibold text-gray-700 truncate "
            title={data.label || defaultLabel}
          >
            {data.label || defaultLabel}
          </span>
        </div>

        {data.skillName && (
          <div className="text-xs font-medium text-gray-600">
            skill: {data.skillName}
          </div>
        )}

        {hasEvents ? (
          <div className="mt-3 w-full">
            <div>
              {displayItems.slice(0, 3).map((item: any, index: number) => {
                return (
                  <div
                    key={`${item.id}-${index}`}
                    className="premium-item relative"
                  >
                    <div className="truncate " title={item.label}>
                      {item.label}
                    </div>
                    <NodeHandle
                      type="source"
                      position={Position.Right}
                      id={item.id}
                      className="node-handle-right"
                    />
                  </div>
                );
              })}
            </div>

            {displayItems.length > 3 && (
              <div
                className={
                  isExpanded ? "node-handle-expanded" : "node-handle-hidden"
                }
              >
                {displayItems.slice(3).map((item: any, index: number) => {
                  const actualIndex = index + 3;
                  return (
                    <div
                      key={`${item.id}-${actualIndex}`}
                      className="premium-item relative"
                    >
                      <div className="truncate " title={item.label}>
                        {item.label}
                      </div>
                      {isExpanded && (
                        <NodeHandle
                          type="source"
                          position={Position.Right}
                          id={item.id}
                          className="node-handle-right"
                          style={{ transition: "all 0.3s ease", top: "50%" }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            {displayItems.length > 3 && (
              <div className="relative">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsExpanded(!isExpanded);
                  }}
                  className="nodrag w-full mt-2 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-gray-50 hover:bg-gray-100 border border-gray-100 transition-all text-[11px] font-bold text-gray-500 hover:text-gray-700"
                >
                  {isExpanded ? (
                    <>
                      <ChevronUp size={12} />
                      Show Less
                    </>
                  ) : (
                    <>
                      <ChevronDown size={12} />
                      {displayItems.length - 3} more items
                    </>
                  )}
                </button>
                {!isExpanded && (
                  <div
                    className="absolute -right-[23px] top-1/2 -translate-y-1/2 flex items-center justify-center pointer-events-none"
                    style={{ zIndex: 100, width: 10, height: 10 }}
                  >
                    <div className="summary-handle-dot" />
                    {/* Hidden Handles converge exactly here */}
                    <div className="absolute inset-0 opacity-0 pointer-events-none">
                      {displayItems.slice(3).map((item: any) => (
                        <NodeHandle
                          key={`summary-${item.id}`}
                          type="source"
                          position={Position.Right}
                          id={item.id}
                          style={{
                            top: "50%",
                            right: "50%",
                            transform: "translate(50%, -50%)",
                            margin: 0,
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <NodeHandle type="source" position={Position.Right} />
        )}
      </div>
    );
  },
);

export const TerminalNode = memo(
  ({
    id,
    data,
    icon: Icon,
    color,
    isStart,
    defaultLabel,
    style,
  }: {
    id: string;
    data: any;
    icon: any;
    color?: string;
    isStart?: boolean;
    defaultLabel?: string;
    style?: any;
  }) => {
    const finalDefaultLabel = defaultLabel || (isStart ? "Start" : "End");
    const executionClass =
      data.executionStatus === "executing"
        ? "executing-node"
        : data.executionStatus === "completed"
          ? "completed-node"
          : "";

    return (
      <div
        className={`premium-node relative min-w-40 py-3 pl-3 pr-10 flex items-center gap-3 border-blue-200 bg-blue-50/10 ${executionClass} ${style?.className || ""}`}
        style={style}
      >
        <CompletedTick status={data.executionStatus} />
        <NodeContextMenu
          data={data}
          isStart={isStart}
          className="top-1/2! -translate-y-1/2! right-3!"
        />
        <NodeNotes id={id} data={data} />
        {!isStart && <NodeHandle type="target" position={Position.Left} />}
        <div
          className="p-2 rounded-lg"
          style={{
            backgroundColor:
              data.executionStatus === "executing"
                ? "#fff7ed"
                : isStart
                  ? "#16a34a1a"
                  : "#dc26261a",
          }}
        >
          <Icon
            className="w-4 h-4"
            style={{
              color:
                data.executionStatus === "executing"
                  ? "#f97316"
                  : color || (isStart ? "#16a34a" : "#dc2626"),
            }}
          />
        </div>
        <span
          className="text-sm font-semibold text-gray-700 truncate "
          title={data.label || finalDefaultLabel}
        >
          {data.label || finalDefaultLabel}
        </span>
        {isStart && <NodeHandle type="source" position={Position.Right} />}
      </div>
    );
  },
);

export const StickyNoteNode = memo(({ id, data, selected }: any) => {
  const { setNodes, getNodes } = useReactFlow();
  const [isHovered, setIsHovered] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const childCount = getNodes().filter((n) => n.parentNode === id).length;

  const COLOR_PRESETS = [
    { label: "Amber", bg: "rgba(255, 252, 240, 0.45)", accent: "#f59e0b" },
    { label: "Blue", bg: "rgba(239, 246, 255, 0.55)", accent: "#3b82f6" },
    { label: "Green", bg: "rgba(240, 253, 244, 0.55)", accent: "#22c55e" },
    { label: "Purple", bg: "rgba(250, 245, 255, 0.55)", accent: "#a855f7" },
    { label: "Rose", bg: "rgba(255, 241, 242, 0.55)", accent: "#f43f5e" },
    { label: "Slate", bg: "rgba(248, 250, 252, 0.55)", accent: "#64748b" },
  ];

  const activeAccent =
    COLOR_PRESETS.find(
      (p) => p.bg === (data.backgroundColor || COLOR_PRESETS[0].bg),
    )?.accent || "#f59e0b";

  const [localLabel, setLocalLabel] = useState(data.label || "");

  // Sync local state when external data.label changes (e.g. on paste, undo/redo, or remote update)
  useEffect(() => {
    setLocalLabel(data.label || "");
  }, [data.label]);

  const onLabelChangeRef = useRef(data.onLabelChange);
  useEffect(() => {
    onLabelChangeRef.current = data.onLabelChange;
  }, [data.onLabelChange]);

  // Debounced sync to global state
  const debouncedSync = useMemo(
    () =>
      debounce((id: string, val: string) => {
        if (onLabelChangeRef.current) {
          onLabelChangeRef.current(id, val);
        } else {
          setNodes((nds) =>
            nds.map((node) => {
              if (node.id === id) {
                return { ...node, data: { ...node.data, label: val } };
              }
              return node;
            }),
          );
        }
      }, 150),
    [setNodes],
  );

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    let val = e.target.value;
    if (val.length > 1000) {
      val = val.substring(0, 1000);
    }
    setLocalLabel(val);
    debouncedSync(id, val);
  };

  const handleColorChange = (bg: string) => {
    if (data.onBackgroundColorChange) {
      data.onBackgroundColorChange(id, bg);
    } else {
      setNodes((nds) =>
        nds.map((node) => {
          if (node.id === id) {
            return { ...node, data: { ...node.data, backgroundColor: bg } };
          }
          return node;
        }),
      );
    }
    setShowColorPicker(false);
  };

  const handleFormatChange = (key: string, value: any) => {
    if (data.onFormatChange) {
      data.onFormatChange(id, key, value);
    } else {
      setNodes((nds) =>
        nds.map((node) => {
          if (node.id === id) {
            return { ...node, data: { ...node.data, [key]: value } };
          }
          return node;
        }),
      );
    }
  };

  const FONT_SIZES = [12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 64];

  const handleUngroup = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (data.onUngroup) {
      data.onUngroup(id);
    } else {
      setNodes((nds) => {
        const stickyNode = nds.find((n) => n.id === id);
        if (!stickyNode) return nds;
        return nds
          .map((n) => {
            if (n.parentNode === id) {
              return {
                ...n,
                parentNode: undefined,
                extent: undefined,
                selected: false,
                position: {
                  x: stickyNode.position.x + n.position.x,
                  y: stickyNode.position.y + n.position.y,
                },
              };
            }
            return n;
          })
          .filter((n) => n.id !== id);
      });
    }
  };

  return (
    <div
      className="sticky-note-node group"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
      }}
      style={{
        background: data.backgroundColor || "rgba(255, 252, 240, 0.45)",
        border: `2px ${selected ? `solid ${activeAccent}` : `dashed ${activeAccent}55`}`,
        color: data.color || "#451a03",
        padding: "12px 16px 16px",
        borderRadius: "16px",
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        boxShadow: selected
          ? `0 0 0 2px ${activeAccent}55, 0 20px 25px -5px rgb(0 0 0 / 0.1)`
          : "0 4px 6px -1px rgb(0 0 0 / 0.03)",
        transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
        position: "relative",
      }}
    >
      <NodeResizer
        minWidth={100}
        minHeight={100}
        isVisible={selected || isHovered}
        lineStyle={{ border: `2px solid ${activeAccent}` }}
        handleStyle={{
          width: 12,
          height: 12,
          background: activeAccent,
          borderRadius: "3px",
          border: "2px solid white",
        }}
      />

      {/* Header Container - positioned above the node */}
      <div
        className="flex items-center justify-between select-none px-2"
        style={{
          position: "absolute",
          bottom: "calc(100% + 8px)",
          left: 0,
          right: 0,
          cursor: "grab",
        }}
      >
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <StickyNote size={14} style={{ color: activeAccent }} />
            <span
              className="text-[11px] font-bold uppercase tracking-widest"
              style={{ color: activeAccent }}
            >
              Group
            </span>
          </div>
        </div>

        {/* Right-side controls (Formatting Panel, Gear & Ungroup) */}
        <div className="nodrag flex items-center gap-2 relative">
          {/* Collapsible Formatting Panel */}
          <div
            className={`flex items-center bg-white/95 dark:bg-gray-800/95 backdrop-blur-md rounded-xl border border-gray-200/60 shadow-lg transition-all duration-300 ease-in-out overflow-hidden ${
              showSettings
                ? "max-w-[400px] opacity-100 px-2.5 py-1.5"
                : "max-w-0 opacity-0 px-0 py-1.5 border-none"
            }`}
          >
            <div className="flex items-center gap-1.5 px-1 whitespace-nowrap">
              {/* Font Size Selector */}
              <select
                className="bg-transparent border-none outline-none text-[12px] font-bold cursor-pointer hover:text-gray-900 transition-colors"
                style={{ color: activeAccent }}
                value={data.fontSize || 14}
                onChange={(e) =>
                  handleFormatChange("fontSize", parseInt(e.target.value))
                }
              >
                {FONT_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>

              <div className="w-px h-4 bg-gray-200 dark:bg-gray-700 mx-1" />

              <button
                onClick={() => handleFormatChange("isBold", !data.isBold)}
                className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                title="Bold"
                style={{ color: data.isBold ? activeAccent : "#64748b" }}
              >
                <Bold size={14} strokeWidth={data.isBold ? 3 : 2} />
              </button>

              <button
                onClick={() => handleFormatChange("isItalic", !data.isItalic)}
                className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                title="Italic"
                style={{ color: data.isItalic ? activeAccent : "#64748b" }}
              >
                <Italic size={14} strokeWidth={data.isItalic ? 3 : 2} />
              </button>

              <button
                onClick={() =>
                  handleFormatChange("isUnderline", !data.isUnderline)
                }
                className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                title="Underline"
                style={{ color: data.isUnderline ? activeAccent : "#64748b" }}
              >
                <Underline size={14} strokeWidth={data.isUnderline ? 3 : 2} />
              </button>

              <div className="w-px h-4 bg-gray-200 dark:bg-gray-700 mx-1" />

              {/* Color picker trigger */}
              <button
                className="nodrag ml-1"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowColorPicker((v) => !v);
                }}
                title="Change colour"
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: "50%",
                  background: activeAccent,
                  border: "2px solid white",
                  cursor: "pointer",
                  boxShadow: "0 2px 5px rgba(0,0,0,0.2)",
                  flexShrink: 0,
                }}
              />
            </div>
          </div>

          {/* Settings Toggle Button (Gear) */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              setShowSettings(!showSettings);
            }}
            className={`p-1.5 rounded-lg transition-all duration-200 ${
              showSettings
                ? "bg-gray-100 dark:bg-gray-700 ring-2 ring-gray-200"
                : "hover:bg-gray-100 dark:hover:bg-gray-700"
            }`}
            title="Settings"
          >
            <Settings
              size={14}
              className={`transition-transform duration-300 ${
                showSettings ? "rotate-90 text-gray-900" : "text-gray-400"
              }`}
            />
          </button>

          {showColorPicker && (
            <div
              className="nodrag nowheel absolute top-[calc(100%+8px)] right-0 z-10000 bg-white dark:bg-gray-800 rounded-xl p-2.5 shadow-2xl border border-gray-200 dark:border-gray-700 flex gap-2 animate-in fade-in zoom-in duration-150"
              onClick={(e) => e.stopPropagation()}
            >
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  onClick={() => handleColorChange(preset.bg)}
                  title={preset.label}
                  className="w-7 h-7 rounded-full border-2 transition-transform hover:scale-125"
                  style={{
                    background: preset.accent,
                    borderColor:
                      data.backgroundColor === preset.bg ? "#1e293b" : "white",
                    boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
                  }}
                />
              ))}
            </div>
          )}

          {/* Ungroup button - Now stable (always visible if nodes exist) */}
          {childCount > 0 && (
            <button
              className="nodrag"
              onClick={handleUngroup}
              title="Ungroup all child nodes"
              style={{
                background: "#fee2e2",
                border: "1px solid #fecaca",
                borderRadius: "8px",
                fontSize: "10px",
                fontWeight: 800,
                padding: "4px 12px",
                cursor: "pointer",
                color: "#dc2626",
                textTransform: "uppercase",
                letterSpacing: "0.02em",
                transition: "all 0.2s",
              }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.background = "#fecaca")
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.background = "#fee2e2")
              }
            >
              Ungroup
            </button>
          )}
        </div>
      </div>

      <textarea
        className="nodrag nowheel flex-1 custom-sticky-textarea"
        style={{
          border: "none",
          background: "transparent",
          outline: "none",
          resize: "none",
          width: "100%",
          height: "100%",
          fontSize: `${data.fontSize || 14}px`,
          fontWeight: data.isBold ? "bold" : 500,
          fontStyle: data.isItalic ? "italic" : "normal",
          textDecoration: data.isUnderline ? "underline" : "none",
          color: "inherit",
          padding: "4px 4px 24px 4px",
          lineHeight: "1.6",
          fontFamily: "inherit",
          opacity: 0.8,
        }}
        placeholder="Label this group..."
        value={localLabel}
        onChange={handleTextChange}
        maxLength={1000}
      />

      {/* Character Counter */}
      <div
        className="absolute bottom-2 right-4 select-none pointer-events-none"
        style={{
          fontSize: "10px",
          fontWeight: 700,
          color: activeAccent,
          opacity: 0.7,
          letterSpacing: "0.02em",
        }}
      >
        {localLabel.length} / 1000
      </div>
    </div>
  );
});

export const PageEntryNode = memo(
  ({
    id,
    data,
    style,
    defaultLabel = "Page Entry",
    icon: IconProp,
    isLocked = false,
  }: any) => {
    const EntryIcon = IconProp || Workflow;
    const [isEditing, setIsEditing] = useState(false);
    const [tempLabel, setTempLabel] = useState(data.label || defaultLabel);
    const { setNodes } = useReactFlow();

    useEffect(() => {
      setTempLabel(data.label || defaultLabel);
    }, [data.label, defaultLabel]);

    const handleKeyDown = (e: React.KeyboardEvent) => {
      if (e.key === "Enter") {
        saveLabel();
      }
    };

    const saveLabel = () => {
      setIsEditing(false);
      if (data.onLabelChange) {
        data.onLabelChange(id, tempLabel);
      } else {
        setNodes((nds) =>
          nds.map((node) => {
            if (node.id === id) {
              return { ...node, data: { ...node.data, label: tempLabel } };
            }
            return node;
          }),
        );
      }
    };

    const executionClass =
      data.executionStatus === "executing"
        ? "executing-node"
        : data.executionStatus === "completed"
          ? "completed-node"
          : "";

    return (
      <div
        className={`premium-node relative min-w-40 py-3 pl-3 pr-10 flex items-center gap-3 border-blue-200 bg-blue-50/10 ${isLocked ? "cursor-default" : "cursor-pointer"} ${executionClass}`}
        style={style}
        onClick={() => {
          if (!isLocked) {
            setIsEditing(true);
          }
        }}
      >
        <CompletedTick status={data.executionStatus} />
        <NodeContextMenu
          data={data}
          className="top-1/2! -translate-y-1/2! right-3!"
        />
        <NodeNotes id={id} data={data} />
        <div
          className="p-2 rounded-lg"
          style={{
            backgroundColor:
              data.executionStatus === "executing" ? "#fff7ed" : "#10b9811a",
          }}
        >
          <EntryIcon
            className="w-4 h-4"
            style={{
              color:
                data.executionStatus === "executing" ? "#f97316" : "#10b981",
            }}
          />
        </div>
        {isEditing ? (
          <input
            autoFocus
            className="nodrag border-none bg-transparent outline-none text-sm font-semibold text-gray-700 w-full"
            value={tempLabel}
            onChange={(e) => setTempLabel(e.target.value)}
            onBlur={saveLabel}
            onKeyDown={handleKeyDown}
          />
        ) : (
          <span
            className="text-sm font-semibold text-gray-700 truncate "
            title={data.label || defaultLabel}
          >
            {data.label || defaultLabel}
          </span>
        )}
        <NodeHandle type="source" position={Position.Right} />
      </div>
    );
  },
);

export const TimeWindowNode = memo(
  ({ id, data, style }: { id: string; data: any; style?: any }) => {
    const items = ["In", "Out"];
    const label = data.label || "TimeWindow";
    const executionClass =
      data.executionStatus === "executing"
        ? "executing-node"
        : data.executionStatus === "completed"
          ? "completed-node"
          : "";
    return (
      <div
        className={`premium-node relative min-w-[200px] p-4 ${executionClass}`}
        style={style}
      >
        <CompletedTick status={data.executionStatus} />
        <NodeContextMenu data={data} />
        <NodeNotes id={id} data={data} />
        <NodeHandle type="target" position={Position.Left} />
        <NodeHeader
          label={label}
          icon={Clock10}
          color="#e90ebd"
          executionStatus={data.executionStatus}
        />
        <div className="mt-2">
          {items.map((item: any, index: number) => (
            <div key={`${item}-${index}`} className="premium-item">
              <div className="truncate " title={item}>
                {item}
              </div>
              <NodeHandle
                type="source"
                position={Position.Right}
                id={item.toLowerCase()}
                className="node-handle-right"
              />
            </div>
          ))}
        </div>
      </div>
    );
  },
);

export const PageConnectorNode = memo(
  ({
    id,
    data,
    defaultLabel = "PageConnector",
    style,
  }: {
    id: string;
    data: any;
    defaultLabel?: string;
    style?: any;
  }) => {
    const executionClass =
      data.executionStatus === "executing"
        ? "executing-node"
        : data.executionStatus === "completed"
          ? "completed-node"
          : "";

    return (
      <div
        className={`flex flex-col items-center group ${data.isTurboDark ? "dark" : ""} ${executionClass}`}
        style={style}
      >
        <div className="relative flex items-center justify-center">
          <NodeContextMenu data={data} className="node-context-menu-outside" />
          <NodeNotes id={id} data={data} />
          <CompletedTick status={data.executionStatus} />
          <NodeHandle
            type="target"
            position={Position.Left}
            className={`page-connector-target-handle-style ${data.isTurboDark ? "dark" : ""} ${data.executionStatus === "executing" ? "executing" : ""}`}
          />
          {/* Octagon Shape */}
          <div className="relative w-14 h-14 flex items-center justify-center">
            <svg
              viewBox="0 0 100 100"
              className="w-full h-full overflow-visible drop-shadow-sm"
            >
              <path
                d="M30 3 L70 3 L97 30 L97 70 L70 97 L30 97 L3 70 L3 30 Z"
                className="page-connector-octagon"
                stroke="none"
              />
            </svg>
            <Link2
              className="absolute w-6 h-6"
              style={{
                color:
                  data.executionStatus === "executing" ? "#f97316" : "#c136e0",
              }}
              strokeWidth={2}
            />
          </div>

          {/* Overlays - placed after the shape to ensure they are on top */}
        </div>

        <div className="mt-2 flex flex-col items-center">
          {data.selectedPage ? (
            <span className="font-medium text-sm whitespace-nowrap  truncate page-connector-label">
              {data.selectedPage}
            </span>
          ) : (
            <span className="font-medium text-sm whitespace-nowrap page-connector-label">
              {data.label || defaultLabel}
            </span>
          )}
        </div>
      </div>
    );
  },
);
