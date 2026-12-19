// d:\Agnocon-digital\Agnocon-Admin\client\src\pages\cx-designer\workflows\designer\groupStateRehydrationManager.ts

export class GroupStateRehydrationManager {
  /**
   * Enriches node data immediately before sending it to the backend.
   * Extracts structural mappings (like childNodeIds or parentGroupId)
   * so that the group is treated as a first-class entity.
   */
  static enrichNodeDataForSerialization(node: any, allNodes: any[]): any {
    const enriched = { ...node, data: { ...(node.data || {}) } };

    if (enriched.type === "sticky") {
      // Group container: store precise IDs of children it contains
      const children = allNodes.filter((n) => n.parentNode === enriched.id);
      enriched.data.childNodeIds = children.map((c) => c.id);
      // Optionally store absolute location logic if needed
    } else if (enriched.parentNode) {
      // Child logic: preserve its relation relative to the group
      enriched.data.parentGroupId = enriched.parentNode;
      enriched.data.relativePosition = { ...enriched.position };
    } else {
      // Orphan / Root node, strip outdated bindings
      delete enriched.data.parentGroupId;
      delete enriched.data.relativePosition;
    }

    return enriched;
  }

  /**
   * Rehydrates a flat array of raw nodes into a correct structural hierarchy suitable
   * for React Flow. Maps parent-child explicitly via `childNodeIds` fallback and `parentGroupId`.
   */
  static rehydrateNodes(rawNodes: any[]): any[] {
    // Separate groups so we can process them first and build lookup tables
    const groups = rawNodes.filter((n) => n.type === "sticky");
    const others = rawNodes.filter((n) => n.type !== "sticky");

    const rehydratedNodes: any[] = [];
    const explicitChildToParentMap: Record<string, string> = {};

    // 1. Process Groups
    groups.forEach((group) => {
      const childIds = group.data?.childNodeIds || [];
      if (Array.isArray(childIds)) {
        childIds.forEach((id) => {
          explicitChildToParentMap[id] = group.id;
        });
      }
      rehydratedNodes.push(group);
    });

    // 2. Process Children using the mapped relations or their own data
    others.forEach((node) => {
      const rehydratedNode = { ...node };

      // Resolution strategy:
      // 1. Explicit child mapping strictly defined by the group's "childNodeIds"
      // 2. The node's own stored "parentGroupId"
      // 3. ReactFlow's standard "parentNode" (from legacy saves)
      const resolvedParentId =
        explicitChildToParentMap[node.id] ||
        node.data?.parentGroupId ||
        node.parentNode;

      // Only attempt grouping if the parent container actually exists in our load
      const parentExists = groups.some((g) => g.id === resolvedParentId);

      if (resolvedParentId && parentExists) {
        rehydratedNode.parentNode = resolvedParentId;
        rehydratedNode.extent = "parent";

        // Absolute structural positions override if present and valid
        if (node.data?.relativePosition) {
          rehydratedNode.position = { ...node.data.relativePosition };
        }
      } else {
        // Safeguard against orphaned references
        delete rehydratedNode.parentNode;
        delete rehydratedNode.extent;
      }

      rehydratedNodes.push(rehydratedNode);
    });

    // Ensure rendering order is mathematically safe for React Flow (parents BEFORE children)
    return rehydratedNodes.sort((a, b) => {
      if (!a.parentNode && b.parentNode) return -1;
      if (a.parentNode && !b.parentNode) return 1;
      return 0;
    });
  }

  /**
   * Computes necessary structural changes for ungrouping nodes, ensuring they detach
   * perfectly without inheriting broken ReactFlow mapping.
   */
  static computeUngroupedNodes(
    groupNodeId: string,
    currentNodes: any[],
  ): any[] {
    const sticky = currentNodes.find((n) => n.id === groupNodeId);
    if (!sticky) return currentNodes; // Fallback to raw copy

    return currentNodes
      .map((n) => {
        if (n.parentNode === groupNodeId) {
          return {
            ...n,
            parentNode: undefined,
            extent: undefined,
            draggable: true,
            selected: false,
            position: {
              x: (sticky.position.x ?? 0) + n.position.x,
              y: (sticky.position.y ?? 0) + n.position.y,
            },
            data: {
              ...n.data,
              parentGroupId: null, // Wipe structured persistence
              relativePosition: null,
            },
          };
        }
        return n;
      })
      .filter((n) => n.id !== groupNodeId); // Exclude the group node container itself
  }
}
