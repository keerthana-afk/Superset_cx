import React from "react";
import { Form } from "antd";
import { type Node } from "reactflow";
import CustomSelect from "../../../../../common/select";

interface PageConnectorPropertyProps {
  selectedNode: Node;
  formData: any;
  handleFormChange: (key: string, value: any) => void;
  tabs?: any[];
  nameError?: string;
  isTurboDark?: boolean;
}

export default function PageConnectorProperty({
  selectedNode,
  formData,
  handleFormChange,
  tabs = [],
  nameError,
}: PageConnectorPropertyProps) {
  if (!selectedNode) return null;

  const pageEntryNodes = (tabs || [])
    .flatMap((tab: any, tabIndex: number) => {
      const nodes = tab.nodes || [];
      const entries = nodes.filter((n: any) => n.type === "pageentry");

      if (entries.length > 0) {
        return entries.map((entry: any) => ({
          ...entry,
          tabName: tab.page_name || tab.name || `Page ${tabIndex + 1}`,
        }));
      } else {
        // For pages that haven't been visited yet or have no entry nodes,
        // we predict the entry node ID.
        const tabId = tab.page_uuid || tab.id;
        // The first page always has node_1 as its 'start' node by default.
        // We skip predicting a 'start' node as an entry point.
        if (tabIndex === 0) return [];

        const predictableId = `node_entry_${tabId}`;
        const predictableType = "pageentry";

        return [
          {
            id: predictableId,
            type: predictableType,
            data: { label: "Page Entry" },
            tabName: tab.page_name || tab.name || `Page ${tabIndex + 1}`,
          },
        ];
      }
    })
    .filter((n: any) => n.type !== "start");

  return (
    <div className="p-2 pageconnector-node-container">
      <Form layout="vertical" className="pc-full-width">
        <div className="flex flex-col gap-3">
          <CustomSelect
            label="Select Page Entry"
            className="pc-full-width"
            placeholder="Choose Page Entry"
            value={formData.targetPageEntryId || undefined}
            onChange={(value: any) => {
              handleFormChange("targetPageEntryId", value);
              const selectedEntry = pageEntryNodes.find((n) => n.id === value);
              if (selectedEntry) {
                const label = `${
                  selectedEntry.data?.nodeName ||
                  selectedEntry.data?.label ||
                  "Page Entry"
                } (${selectedEntry.tabName})`;
                handleFormChange("selectedPage", label);
              }
            }}
            showSearch
            optionFilterProp="label"
            filterOption={(input: any, option: any) =>
              (option?.label ?? "").toLowerCase().includes(input.toLowerCase())
            }
            options={[
              ...pageEntryNodes.map((entryNode) => ({
                label: `${
                  entryNode.data?.nodeName ||
                  entryNode.data?.label ||
                  "Page Entry"
                } (${entryNode.tabName})`,
                value: entryNode.id,
              })),
              ...(formData.targetPageEntryId &&
              formData.selectedPage &&
              !pageEntryNodes.find((n) => n.id === formData.targetPageEntryId)
                ? [
                    {
                      label: formData.selectedPage,
                      value: formData.targetPageEntryId,
                    },
                  ]
                : []),
            ]}
          />
        </div>
      </Form>
    </div>
  );
}
