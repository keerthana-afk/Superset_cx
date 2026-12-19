import { useNodes, type Node } from "reactflow";
import CustomSelect from "../../../../../common/select";

interface SymbolicPropertyProps {
  selectedNode: Node;
  formData: any;
  handleFormChange: (key: string, value: any) => void;
  nameError: string;
  isTurboDark?: boolean;
}

interface NodeData {
  nodeName?: string;
  type?: string;
  [key: string]: any;
}

export default function SymbolicProperty({
  selectedNode,
  formData,
  handleFormChange,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  nameError,
}: SymbolicPropertyProps) {
  const allNodes = useNodes();

  // Process node properties
  const filteredNodes = allNodes
    .filter(
      (n) =>
        selectedNode &&
        n.id !== selectedNode.id &&
        n.type !== "Properties" &&
        ((n.data as NodeData)?.nodeName || (n.data as NodeData)?.label) &&
        (n.data as NodeData)?.type !== "Symbolic" &&
        n.type?.toLowerCase() !== "pageconnector" &&
        n.type?.toLowerCase() !== "pageentry",
    )
    .sort((a, b) => a.position.y - b.position.y);

  const uniqueList = Array.from(
    new Map<string, Node>(
      filteredNodes.map((n: Node) => [
        ((n.data as NodeData).nodeName || (n.data as NodeData).label) as string,
        n,
      ]),
    ).values(),
  );

  return (
    <div className="flex flex-col gap-3">
      <CustomSelect
        label="Select Target Node"
        className="pc-full-width"
        placeholder="Select a node from canvas"
        value={formData.selectedNodeId || undefined}
        onChange={(value: any) => {
          handleFormChange("selectedNodeId", value);
          const selected = uniqueList.find((n) => n.id === value);
          if (selected) {
            handleFormChange(
              "selectedNodeName",
              selected.data.nodeName || selected.data.label,
            );
          }
        }}
        options={uniqueList.map((n) => ({
          label: (n.data as NodeData).nodeName || (n.data as NodeData).label,
          value: n.id,
        }))}
      />
    </div>
  );
}
