import { useState, useCallback, useEffect } from "react";
import type { CSSProperties } from "react";
import type { EdgeMarker, MarkerType } from "reactflow";

interface PreviewPathItem {
  nodeId: string;
}

interface NodeLike {
  id: string;
  type?: string;
  data: { label: string; [key: string]: unknown };
  style?: CSSProperties;
  position: { x: number; y: number };
  [key: string]: unknown;
}

interface EdgeLike {
  id: string;
  source: string;
  target: string;
  markerEnd?: string | EdgeMarker;
  [key: string]: unknown;
}

interface TabLike {
  nodes?: NodeLike[];
  edges?: EdgeLike[];
  [key: string]: unknown;
}

interface UseWorkflowExecutionProps {
  nodes?: NodeLike[];
  setNodes: React.Dispatch<React.SetStateAction<NodeLike[]>>;
  edges: EdgeLike[];
  setEdges: React.Dispatch<React.SetStateAction<EdgeLike[]>>;
  tabs?: TabLike[];
  setTabs?: React.Dispatch<React.SetStateAction<TabLike[]>>;
  getNodeStyle?: (type: string) => Record<string, unknown>;
  activeTabId?: string;
  themeColor: string;
  isTurboDark: boolean;
}

export const useWorkflowExecution = ({
  setNodes,
  edges,
  setEdges,
  setTabs,
  getNodeStyle,
  themeColor,
  isTurboDark,
}: UseWorkflowExecutionProps) => {
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isPaused, setIsPaused] = useState(true);
  const [replayExecutionId, setReplayExecutionId] = useState<string | null>(
    null,
  );
  const [previewPath, setPreviewPath] = useState<PreviewPathItem[]>([]);
  const [isPreviewCompleted, setIsPreviewCompleted] = useState(false);
  const [startPreviewLoading, setStartPreviewLoading] = useState(false);

  const handlePreviewPathChange = useCallback(
    (path: PreviewPathItem[], isCompleted: boolean) => {
      setPreviewPath(path);
      setIsPreviewCompleted(!!isCompleted);

      if (path && path.length > 0) {
        const lastNodeInfo = path[path.length - 1];
        const hasOutgoingEdges = edges.some(
          (edge) => edge.source === lastNodeInfo.nodeId,
        );

        if (!hasOutgoingEdges) {
          setStartPreviewLoading(false);
        } else {
          setStartPreviewLoading(true);
        }
      }
    },
    [edges],
  );

  const handleReplay = useCallback((executionId: string) => {
    setReplayExecutionId(executionId);
    setIsPreviewOpen(true);
    setIsPaused(false);
    setIsPreviewCompleted(false);
    setPreviewPath([]);
  }, []);

  const stopExecution = useCallback(() => {
    setIsPreviewOpen(false);
    setReplayExecutionId(null);
    setIsPaused(true);
    setPreviewPath([]);
    setIsPreviewCompleted(false);
    setStartPreviewLoading(false);
  }, []);

  const toggleExecution = useCallback(() => {
    if (!isPreviewOpen || isPreviewCompleted) {
      if (isPreviewOpen) {
        setIsPreviewOpen(false);
        setReplayExecutionId(null);
        setIsPreviewCompleted(false);
        setIsPaused(true);
        setPreviewPath([]);

        setTimeout(() => {
          setIsPreviewOpen(true);
          setIsPaused(false);
          setStartPreviewLoading(true);
        }, 100);
      } else {
        setIsPreviewOpen(true);
        setIsPaused(false);
        setStartPreviewLoading(true);
        setIsPreviewCompleted(false);
        setPreviewPath([]);
      }
    } else {
      setIsPaused((prev) => !prev);
    }
  }, [isPreviewOpen, isPreviewCompleted]);

  useEffect(() => {
    // Derive which CSS class to apply to a node based on execution state
    const getNodeClassName = (id: string): string => {
      if (isPreviewCompleted) return "";
      if (!isPreviewOpen || (!previewPath.length && isPaused)) return "";

      const visitedIds = new Set(previewPath.map((p) => p.nodeId));
      return visitedIds.has(id) ? "rf-node-visited" : "rf-node-dimmed";
    };

    const updateStyle = (node: NodeLike) => {
      // Sticky nodes are intended purely as non-executable reference/group notes
      const isSticky = node.type === "sticky";

      const baseInfo = getNodeStyle
        ? getNodeStyle(node.type || (node.data?.type as string))
        : {};
      const baseClassName = (baseInfo as any)?.className || "";

      // When flow is completed, reset all node execution statuses to 'none'
      let executionStatus = "none";
      if (
        !isSticky && // Sticky nodes never execute
        !isPreviewCompleted &&
        isPreviewOpen &&
        (previewPath.length > 0 || !isPaused)
      ) {
        const visitedIds = new Set(previewPath.map((p) => p.nodeId));
        if (visitedIds.has(node.id)) {
          const isCurrent =
            previewPath[previewPath.length - 1]?.nodeId === node.id;
          executionStatus = isCurrent ? "executing" : "completed";
        }
      }

      return {
        ...node,
        // Preserve existing style (like width/height)
        style: { ...node.style },
        className: `${
          isSticky ? "sticky-node-execution-stable" : getNodeClassName(node.id)
        } ${baseClassName}`.trim(),
        data: {
          ...node.data,
          isTurboDark,
          themeColor,
          executionStatus,
        },
      };
    };

    const updateEdgeStyle = (edge: EdgeLike) => {
      const activeColor = "var(--node-active-color, #0f6f39)";
      const inactiveColor = "var(--node-inactive-color, #b0b0b0)";

      // When flow is completed, reset all edges to default
      if (isPreviewCompleted) {
        return {
          ...edge,
          // rf-edge-reset provides: opacity:1, transition
          className: "rf-edge-reset",
          animated: false,
          // Only dynamic SVG property kept inline
          style: { stroke: themeColor, strokeWidth: 2 },
          markerEnd:
            typeof edge.markerEnd === "string"
              ? { type: edge.markerEnd as MarkerType, color: themeColor }
              : edge.markerEnd
                ? ({
                    ...(edge.markerEnd as EdgeMarker),
                    color: themeColor,
                  } as EdgeMarker)
                : undefined,
        };
      }

      const visitedIds = new Set(previewPath.map((p) => p.nodeId));

      let isActive = false;
      if (isPreviewOpen && (previewPath.length > 0 || !isPaused)) {
        if (visitedIds.has(edge.source) && visitedIds.has(edge.target)) {
          isActive = true;
        }
      }

      const isDimmed = isPreviewOpen && !isActive;
      const strokeColor = isActive
        ? activeColor
        : isDimmed
          ? inactiveColor
          : themeColor;
      const markerColor = strokeColor;

      return {
        ...edge,
        // rf-edge-active / rf-edge-dimmed provide: opacity, transition
        className: isActive
          ? "active-edge rf-edge-active"
          : isDimmed
            ? "rf-edge-dimmed"
            : "",
        animated: isActive,
        // Only dynamic SVG properties kept inline (stroke, strokeWidth)
        style: { stroke: strokeColor, strokeWidth: isActive ? 3 : 2 },
        markerEnd:
          typeof edge.markerEnd === "string"
            ? { type: edge.markerEnd as MarkerType, color: markerColor }
            : edge.markerEnd
              ? ({
                  ...(edge.markerEnd as EdgeMarker),
                  color: markerColor,
                } as EdgeMarker)
              : undefined,
      };
    };

    setNodes((nds) => nds.map(updateStyle));
    setEdges((eds) => eds.map(updateEdgeStyle));

    if (setTabs) {
      setTabs((prev) =>
        prev.map((tab) => ({
          ...tab,
          nodes: (tab.nodes || []).map(updateStyle),
          edges: (tab.edges || []).map(updateEdgeStyle),
        })),
      );
    }
  }, [
    themeColor,
    isTurboDark,
    isPreviewOpen,
    previewPath,
    isPreviewCompleted,
    isPaused,
    getNodeStyle,
    setNodes,
    setEdges,
    setTabs,
  ]);

  return {
    isPreviewOpen,
    setIsPreviewOpen,
    isPaused,
    setIsPaused,
    replayExecutionId,
    setReplayExecutionId,
    previewPath,
    setPreviewPath,
    isPreviewCompleted,
    setIsPreviewCompleted,
    handlePreviewPathChange,
    handleReplay,
    stopExecution,
    toggleExecution,
    startPreviewLoading,
    setStartPreviewLoading,
  };
};
