export const useNodeValidation = (nodes: any[], tabs: any[]) => {
  const validateNodeName = (nodeId: string, nodeName: string) => {
    if (!nodeName || nodeName.trim() === "") {
      return "Node name cannot be empty";
    }

    // Check if any other node has the same name
    const isDuplicate = nodes.some(
      (node) =>
        node.id !== nodeId &&
        node.data?.nodeName?.toLowerCase() === nodeName.toLowerCase(),
    );

    if (isDuplicate) {
      return "Node name must be unique";
    }

    return "";
  };

  return { validateNodeName };
};
