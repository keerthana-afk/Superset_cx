import React, { useState, useEffect, useMemo } from "react";
import { Position, useUpdateNodeInternals, useReactFlow } from "reactflow";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  GitFork,
  Shuffle,
  Code,
} from "lucide-react";
import {
  NodeHandle,
  CompletedTick,
  NodeContextMenu,
  NodeNotes,
} from "./node-helper";

export const EventHandlerNode = ({ id, data }: any) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const updateNodeInternals = useUpdateNodeInternals();
  const { getEdges } = useReactFlow();
  const edges = getEdges();

  const { events, eventVariables, label, executionStatus, style } = data;

  const displayItems = useMemo(() => {
    const rawEvents = events && events.length > 0 ? events : [];
    const rawVars =
      eventVariables && eventVariables.length > 0 ? eventVariables : [];

    if (rawEvents.length > 0) return rawEvents;

    return rawVars.map((ev: any) => ({
      eventType: ev.field || ev.eventType,
      eventLabel: ev.field || ev.eventLabel || ev.eventType,
    }));
  }, [events, eventVariables]);

  useEffect(() => {
    // Immediate update
    updateNodeInternals(id);

    // Delayed update to account for CSS transitions (max-height animation)
    const timeout = setTimeout(() => {
      updateNodeInternals(id);
    }, 400);

    return () => clearTimeout(timeout);
  }, [id, isExpanded, displayItems, updateNodeInternals]);

  const nodeLabel = label || "Event Handler";

  const executionClass =
    executionStatus === "executing"
      ? "executing-node"
      : executionStatus === "completed"
        ? "completed-node"
        : "";

  return (
    <div
      className={`premium-node relative min-w-[220px] p-4 flex flex-col items-stretch ${executionClass}`}
      style={style}
    >
      <CompletedTick status={executionStatus} />
      <NodeContextMenu data={data} />
      <NodeNotes id={id} data={data} />

      <div className="flex flex-col items-center mb-1">
        <div className="premium-header">
          <div
            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 event-handler-icon-container${executionStatus === "executing" ? " executing" : ""}`}
          >
            <AlertTriangle
              className={`w-4 h-4 event-handler-icon-color${executionStatus === "executing" ? " executing" : ""}`}
            />
          </div>
          <span className="truncate min-w-0 flex-1">{nodeLabel}</span>
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-1 items-stretch">
        {displayItems.length > 0 ? (
          <>
            <div className="flex flex-col gap-1 items-stretch">
              {displayItems.slice(0, 3).map((ev: any, index: number) => {
                return (
                  <div
                    key={`${ev.eventType}-${index}`}
                    className="premium-item relative"
                  >
                    <div
                      className="truncate min-w-0 flex-1"
                      title={ev.eventLabel || ev.eventType}
                    >
                      {ev.eventLabel || ev.eventType}
                    </div>

                    <NodeHandle
                      type="source"
                      position={Position.Right}
                      id={ev.eventType}
                      className="node-handle-right"
                    />
                  </div>
                );
              })}
            </div>

            {/* Hidden events wrapper */}
            {displayItems.length > 3 && (
              <div
                className={`flex flex-col gap-1 ${isExpanded ? "node-handle-expanded" : "node-handle-hidden"}`}
              >
                {displayItems.slice(3).map((ev: any, index: number) => {
                  const actualIndex = index + 3;
                  return (
                    <div
                      key={`${ev.eventType}-${actualIndex}`}
                      className="premium-item relative"
                    >
                      <div
                        className="truncate min-w-0 flex-1"
                        title={ev.eventLabel || ev.eventType}
                      >
                        {ev.eventLabel || ev.eventType}
                      </div>
                      {isExpanded && (
                        <NodeHandle
                          type="source"
                          position={Position.Right}
                          id={ev.eventType}
                          className="node-handle-right"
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
                  className="nodrag w-full mt-1.5 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-gray-50 hover:bg-gray-100 border border-gray-100 transition-all text-[11px] font-bold text-gray-500 hover:text-gray-700"
                >
                  {isExpanded ? (
                    <>
                      <ChevronUp size={12} />
                      Show Less
                    </>
                  ) : (
                    <>
                      <ChevronDown size={12} />
                      {displayItems.length - 3} more events
                    </>
                  )}
                </button>
                {!isExpanded &&
                  (() => {
                    const hiddenHandleIds = displayItems
                      .slice(3)
                      .map((ev: any) => ev.eventType);
                    const hasHiddenConnections = edges.some(
                      (edge) =>
                        edge.source === id &&
                        hiddenHandleIds.includes(edge.sourceHandle),
                    );

                    return (
                      <div
                        className={`summary-handle-overlay${hasHiddenConnections ? "" : " pointer-events-none"}`}
                      >
                        <div
                          className={`summary-handle-dot ${hasHiddenConnections ? "" : "disabled"}`}
                        />
                        {/* Hidden Handles converge exactly here */}
                        <div
                          className={`absolute inset-0 opacity-0 ${hasHiddenConnections ? "" : "pointer-events-none"}`}
                        >
                          {displayItems.slice(3).map((ev: any) => (
                            <NodeHandle
                              key={`summary-${ev.eventType}`}
                              type="source"
                              position={Position.Right}
                              id={ev.eventType}
                              isConnectable={hasHiddenConnections}
                              className="summary-handle-stacked"
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })()}
              </div>
            )}
          </>
        ) : (
          <span className="text-[11px] font-medium text-gray-400 text-center block py-2">
            No events added
          </span>
        )}
      </div>
    </div>
  );
};

const getNotepadOutputLegs = (lines: any[]): any[] => {
  let legs: any[] = [];
  (lines || []).forEach((line) => {
    if (line.data?.createOutputLeg) {
      legs.push(line);
    }
    if (line.children && line.children.length > 0) {
      legs = legs.concat(getNotepadOutputLegs(line.children));
    }
  });
  return legs;
};

export const ConditionNode = ({ id, data }: any) => {
  const updateNodeInternals = useUpdateNodeInternals();
  const mode = useMemo(() => {
    if (data.mode) return data.mode;
    if (data.notepadLines && data.notepadLines.length > 0) return "notepad";
    if (data.branches && data.branches.length > 0) return "if_else";
    if (data.cases && data.cases.length > 0) return "switch";
    return "if_else"; // Default fallback
  }, [data.mode, data.notepadLines, data.branches, data.cases]);

  const label = data.label || "Logic & Condition";
  const executionStatus = data.executionStatus;
  const style = data.style;

  // Sync handles with React Flow when dynamic data structures change
  useEffect(() => {
    updateNodeInternals(id);
  }, [
    id,
    mode,
    data.branches,
    data.cases,
    data.notepadLines,
    updateNodeInternals,
  ]);

  const getIcon = () => {
    switch (mode) {
      case "switch":
        return Shuffle;
      case "function":
        return Code;
      case "if_else":
      default:
        return GitFork;
    }
  };

  const getModeLabel = () => {
    switch (mode) {
      case "switch":
        return "Switch Case";
      case "function":
        return "Function";
      case "actions_only":
        return "Actions Only";
      case "notepad":
        return "Logic Notepad";
      case "if_else":
      default:
        return "If-Elif-Else";
    }
  };

  const notepadOutputLegs = useMemo(() => {
    if (mode !== "notepad") return [];
    return getNotepadOutputLegs(data.notepadLines || []);
  }, [mode, data.notepadLines]);

  const getSubtext = () => {
    if (mode === "switch") {
      return data.switchVariable
        ? `Switch: ${data.switchVariable}`
        : "Switch: Not Configured";
    }
    return "";
  };

  const formatExpression = (branch: any) => {
    const conds = branch.conditions || [];
    if (conds.length === 0) {
      return branch.type === "else" ? "Else Fallback" : "Empty Condition";
    }

    return conds
      .map((c: any) => {
        const field = c.field || "var";
        const op = c.condition || "==";
        const val = c.value !== undefined && c.value !== "" ? c.value : '""';
        return `${field} ${op} ${val}`;
      })
      .join(` ${branch.logicGroup || "AND"} `);
  };

  const Icon = getIcon();
  const executionClass =
    executionStatus === "executing"
      ? "executing-node"
      : executionStatus === "completed"
        ? "completed-node"
        : "";

  const hasOutputs = useMemo(() => {
    if (mode === "switch") return true;
    if (mode === "if_else") {
      return (data.branches || []).length > 0;
    }
    if (mode === "notepad") {
      return notepadOutputLegs.length > 0;
    }
    return false;
  }, [mode, data.branches, notepadOutputLegs]);

  if (!hasOutputs) {
    return (
      <div
        className={`premium-node relative min-w-[180px] py-3 pl-3 pr-10 flex items-center gap-3 border border-pink-100 hover:border-pink-300 dark:border-pink-900/35 dark:hover:border-pink-800 ${executionClass}`}
        style={style}
      >
        <CompletedTick status={executionStatus} />
        <NodeContextMenu
          data={data}
          className="top-1/2! -translate-y-1/2! right-3!"
        />
        <NodeNotes id={id} data={data} />
        <NodeHandle type="target" position={Position.Left} />
        <NodeHandle type="source" position={Position.Right} />

        <div
          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 condition-node-icon-container${executionStatus === "executing" ? " executing" : ""}`}
        >
          <Icon
            className={`w-4 h-4 condition-node-icon-color${executionStatus === "executing" ? " executing" : ""}`}
          />
        </div>
        <div className="flex flex-col min-w-0 pr-6">
          <span
            className="truncate min-w-0 flex-1 font-bold dark:text-slate-100 leading-tight"
            style={{ color: "#1e293b" }}
          >
            {data.nodeName || label}
          </span>
          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mt-0.5 leading-none">
            {getModeLabel()}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`premium-node relative min-w-[220px] p-4 flex flex-col items-stretch border border-pink-100 hover:border-pink-300 dark:border-pink-900/35 dark:hover:border-pink-800 ${executionClass}`}
      style={style}
    >
      <CompletedTick status={executionStatus} />
      <NodeContextMenu data={data} />
      <NodeNotes id={id} data={data} />
      <NodeHandle type="target" position={Position.Left} />

      {/* Header Area */}
      <div className="flex flex-col items-center mb-1">
        <div className="premium-header pr-6">
          <div
            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 condition-node-icon-container${executionStatus === "executing" ? " executing" : ""}`}
          >
            <Icon
              className={`w-4 h-4 condition-node-icon-color${executionStatus === "executing" ? " executing" : ""}`}
            />
          </div>
          <div className="flex flex-col min-w-0">
            <span
              className="truncate min-w-0 flex-1 font-bold dark:text-slate-100 leading-tight"
              style={{ color: "#1e293b" }}
            >
              {data.nodeName || label}
            </span>
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mt-0.5 leading-none">
              {getModeLabel()}
            </span>
          </div>
        </div>
      </div>

      {/* Optional Mode Config Subtext */}
      {getSubtext() && (
        <div className="text-[10px] font-bold text-slate-400 bg-slate-50/50 dark:bg-slate-800/40 px-2 py-1 border border-slate-100/50 dark:border-slate-800/60 rounded-md my-1 truncate text-center">
          {getSubtext()}
        </div>
      )}

      {/* Dynamic Branch/Leg Output Handles */}
      <div className="mt-3 flex flex-col gap-1 items-stretch">
        {/* NOTEPAD LEGS */}
        {mode === "notepad" &&
          notepadOutputLegs.map((leg: any, idx: number) => (
            <div
              key={leg.id || idx}
              className="premium-item relative flex items-center justify-between p-2 w-full"
            >
              <div className="font-bold text-[11px] text-slate-700 dark:text-slate-200 leading-tight truncate min-w-0 flex-1">
                {leg.label || `${leg.type} Path`}
              </div>
              <NodeHandle
                type="source"
                position={Position.Right}
                id={leg.id}
                className="node-handle-right"
              />
            </div>
          ))}

        {/* IF-ELIF-ELSE BRANCHES */}
        {mode === "if_else" &&
          (data.branches || []).map((branch: any, idx: number) => {
            const exprText = formatExpression(branch);
            return (
              <div
                key={branch.id || idx}
                className="premium-item relative flex flex-col items-start p-2 gap-0.5 w-full"
              >
                <div className="font-bold text-[11px] text-slate-700 dark:text-slate-200 leading-tight truncate min-w-0 flex-1">
                  {branch.label ||
                    (branch.type === "else" ? "Else" : "If Path")}
                </div>
                {(branch.type !== "else" ||
                  (branch.conditions && branch.conditions.length > 0)) && (
                  <div
                    className="text-[9px] font-medium text-slate-400 truncate max-w-[170px]"
                    title={exprText}
                  >
                    {exprText}
                  </div>
                )}
                <NodeHandle
                  type="source"
                  position={Position.Right}
                  id={branch.id}
                  className="node-handle-right"
                />
              </div>
            );
          })}

        {/* SWITCH-CASE LEGS */}
        {mode === "switch" && (
          <>
            {(data.cases || []).map((cCase: any, idx: number) => (
              <div
                key={cCase.id || idx}
                className="premium-item relative flex items-center justify-between p-2 w-full"
              >
                <div className="font-bold text-[11px] text-slate-700 dark:text-slate-200 leading-tight truncate min-w-0 flex-1">
                  {cCase.value ? `Case: ${cCase.value}` : `Case ${idx + 1}`}
                </div>
                <NodeHandle
                  type="source"
                  position={Position.Right}
                  id={cCase.id}
                  className="node-handle-right"
                />
              </div>
            ))}
            <div className="premium-item relative flex items-center justify-between p-2 bg-slate-50/50 dark:bg-slate-800/20">
              <div className="font-bold text-[11px] text-slate-600 dark:text-slate-400 leading-tight italic">
                Default Fallback
              </div>
              <NodeHandle
                type="source"
                position={Position.Right}
                id="switch_default"
                className="node-handle-right"
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
};
