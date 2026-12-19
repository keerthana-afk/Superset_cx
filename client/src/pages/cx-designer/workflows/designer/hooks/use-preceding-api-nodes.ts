import { useMemo } from "react";
import { useNodes } from "reactflow";

const normalizeBody = (raw: any): any => {
  if (typeof raw === "string") {
    const trimmed = raw.trimStart();
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        return JSON.parse(raw);
      } catch {
        // Not valid JSON — leave as string
      }
    }
  }
  return raw;
};

export const usePrecedingApiNodes = () => {
  const nodes = useNodes();

  const availableNodes = useMemo(() => {
    return nodes
      .filter((node) => {
        const type = (node.type || "").toLowerCase();
        const nodeData = node.data as any;
        return (
          ["api", "collect", "start", "setvariable"].includes(type) &&
          nodeData?.apiTestResponse
        );
      })
      .map((node) => {
        const nodeData = node.data as any;
        const responseData = nodeData?.apiTestResponse;
        const response = {
          status: responseData.status || 200,
          headers: responseData.headers || {},
          body: normalizeBody(
            responseData.body || responseData.data || responseData,
          ),
        };

        return {
          id: node.id,
          name: nodeData?.nodeName || nodeData?.label || node.type,
          type: node.type,
          data: nodeData,
          response: response,
        };
      });
  }, [nodes]);

  return availableNodes;
};
