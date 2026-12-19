import React, { useState, useMemo } from "react";
import {
  Input,
  Collapse,
  Button,
  Typography,
  Space,
  Empty,
  Tooltip,
} from "antd";
import {
  SearchOutlined,
  GlobalOutlined,
  ThunderboltOutlined,
  FullscreenOutlined,
  FullscreenExitOutlined,
  MinusOutlined,
  FileTextOutlined,
} from "@ant-design/icons";
import { usePrecedingApiNodes } from "../hooks/use-preceding-api-nodes";

const { Text, Title } = Typography;
const { Panel } = Collapse;

interface DataSelectorProps {
  currentNodeId: string;
  onInsert: (value: string) => void;
  onClose: () => void;
  isTurboDark?: boolean;
  currentResponse?: any;
  currentNodeName?: string;
  isExpanded: boolean;
  setIsExpanded: (expanded: boolean) => void;
  sessionVariables?: any[];
  globalVariables?: any[];
  nodeVariables?: any[];
  formVariables?: any[];
  tabs?: any[];
  activeTabId?: string;
  isFormBuilder?: boolean;
  hideAddCustom?: boolean;
}

export const DataSelector: React.FC<DataSelectorProps> = ({
  currentNodeId,
  onInsert,
  onClose,
  isTurboDark,
  currentResponse,
  currentNodeName,
  isExpanded,
  setIsExpanded,
  sessionVariables,
  globalVariables,
  nodeVariables,
  formVariables,
  tabs,
  activeTabId,
  isFormBuilder = false,
}) => {
  const precedingNodes = usePrecedingApiNodes();
  const [searchValue, setSearchValue] = useState("");
  const [activeTab, setActiveTab] = useState<"variables" | "response">(
    "variables",
  );
  const normalizeBody = (raw: any): any => {
    if (typeof raw === "string") {
      const trimmed = raw.trimStart();
      if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
        try {
          return JSON.parse(raw);
        } catch {
          // Not valid JSON — fall through and return as-is
        }
      }
    }
    return raw;
  };

  // ── renderDataTree (recursive) ──────────────────────────────────────────
  const renderDataTree = (data: any, path: string): React.ReactNode => {
    if (data === null || data === undefined)
      return <div className="pl-6 text-gray-400 italic text-sm">No data</div>;

    if (Array.isArray(data)) {
      if (data.length === 0)
        return (
          <div className="pl-6 text-gray-400 italic text-sm">Empty array</div>
        );

      const label = path.split(".").pop();

      if (data.length > 10) {
        const chunks: { start: number; end: number; items: any[] }[] = [];
        for (let i = 0; i < data.length; i += 10) {
          chunks.push({
            start: i + 1,
            end: Math.min(i + 10, data.length),
            items: data.slice(i, i + 10),
          });
        }
        return (
          <Collapse ghost className="nested-collapse">
            {chunks.map((chunk, idx) => (
              <Panel
                header={
                  <Text className="font-medium text-gray-700">
                    {label} [{chunk.start}-{chunk.end}]
                  </Text>
                }
                key={`${path}-chunk-${idx}`}
              >
                <Collapse ghost className="nested-collapse">
                  {chunk.items.map((item: any, itemIdx: number) => {
                    const actualIdx = chunk.start + itemIdx;
                    const itemPath = `${path}[${actualIdx - 1}]`;
                    return (
                      <Panel
                        showArrow={
                          typeof item === "object" &&
                          item !== null &&
                          Object.keys(item).length > 0
                        }
                        header={
                          <div className="flex items-center justify-between w-full pr-4">
                            <Text className="font-medium text-gray-700">
                              {label} [{actualIdx}]
                            </Text>
                            <Button
                              size="small"
                              type="link"
                              className="data-selector-insert-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                onInsert(`{{${itemPath}}}`);
                              }}
                            >
                              Insert
                            </Button>
                          </div>
                        }
                        key={itemPath}
                      >
                        {renderDataTree(item, itemPath)}
                      </Panel>
                    );
                  })}
                </Collapse>
              </Panel>
            ))}
          </Collapse>
        );
      }

      return (
        <Collapse ghost className="nested-collapse">
          {data.map((item: any, idx: number) => {
            const itemPath = `${path}[${idx}]`;
            return (
              <Panel
                showArrow={
                  typeof item === "object" &&
                  item !== null &&
                  Object.keys(item).length > 0
                }
                header={
                  <div className="flex items-center justify-between w-full pr-4">
                    <Text className="font-medium text-gray-700">
                      {label} [{idx + 1}]
                    </Text>
                    <Button
                      size="small"
                      type="link"
                      className="data-selector-insert-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onInsert(`{{${itemPath}}}`);
                      }}
                    >
                      Insert
                    </Button>
                  </div>
                }
                key={itemPath}
              >
                {renderDataTree(item, itemPath)}
              </Panel>
            );
          })}
        </Collapse>
      );
    }

    if (typeof data === "object") {
      return (
        <div className="space-y-1">
          {Object.entries(data).map(([key, value]) => {
            const fieldPath = `${path}.${key}`;
            const isLeaf = typeof value !== "object" || value === null;

            if (isLeaf) {
              return (
                <div
                  key={fieldPath}
                  className="flex items-center justify-between group px-4 py-1.5 hover:bg-gray-50 transition-colors rounded cursor-pointer gap-2"
                  onClick={() => onInsert(`{{${fieldPath}}}`)}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1 pr-2">
                    <Text className="text-gray-500 text-sm shrink-0 whitespace-nowrap font-medium">
                      {key}:
                    </Text>
                    <Text className="text-gray-700 font-medium text-sm truncate min-w-0 flex-1">
                      {String(value)}
                    </Text>
                  </div>
                  <Button
                    size="small"
                    type="link"
                    className="data-selector-insert-btn opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      onInsert(`{{${fieldPath}}}`);
                    }}
                  >
                    Insert
                  </Button>
                </div>
              );
            }

            return (
              <Collapse ghost key={fieldPath} className="nested-collapse">
                <Panel
                  header={
                    <div className="flex items-center justify-between w-full pr-4">
                      <Text className="font-medium text-gray-700">{key}</Text>
                      <Button
                        size="small"
                        type="link"
                        className="data-selector-insert-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          onInsert(`{{${fieldPath}}}`);
                        }}
                      >
                        Insert
                      </Button>
                    </div>
                  }
                  key={fieldPath}
                >
                  {renderDataTree(value, fieldPath)}
                </Panel>
              </Collapse>
            );
          })}
        </div>
      );
    }

    return (
      <div
        className="flex items-center justify-between group px-4 py-1.5 hover:bg-gray-50 transition-colors rounded cursor-pointer gap-2"
        onClick={() => onInsert(`{{${path}}}`)}
      >
        <Text className="text-gray-700 font-medium text-sm truncate min-w-0 flex-1 pr-2">
          {String(data)}
        </Text>
        <Button
          size="small"
          type="link"
          className="data-selector-insert-btn opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
          onClick={(e) => {
            e.stopPropagation();
            onInsert(`{{${path}}}`);
          }}
        >
          Insert
        </Button>
      </div>
    );
  };

  // ── Derived state ────────────────────────────────────────────────────────
  const allNodes = React.useMemo(() => {
    const collected: any[] = [];
    const seenIds = new Set<string>();

    // 1. Preceding nodes on active page (excluding current node to prevent duplication)
    precedingNodes.forEach((node: any) => {
      if (node.id !== currentNodeId) {
        collected.push(node);
        seenIds.add(node.id);
      }
    });

    // 2. Nodes with apiTestResponse on all other pages/tabs
    if (tabs && Array.isArray(tabs)) {
      tabs.forEach((tab: any) => {
        // Skip active page/tab because we already processed active React Flow nodes in step 1!
        if (tab.page_uuid === activeTabId || tab.id === activeTabId) return;

        (tab.nodes || []).forEach((node: any) => {
          if (node.id === currentNodeId || seenIds.has(node.id)) return;

          const type = (
            node.type ||
            node.node_json?.type ||
            node.data?.type ||
            ""
          ).toLowerCase();
          const nodeData = node.data || node.node_json?.data || {};
          const responseData = nodeData?.apiTestResponse;

          if (
            ["api", "collect", "start", "setvariable"].includes(type) &&
            responseData
          ) {
            const response = {
              status: responseData.status || 200,
              headers: responseData.headers || {},
              body: normalizeBody(
                responseData.body || responseData.data || responseData,
              ),
            };

            collected.push({
              id: node.id,
              name: nodeData?.nodeName || nodeData?.label || node.type || type,
              type: node.type || type,
              data: nodeData,
              response: response,
            });
            seenIds.add(node.id);
          }
        });
      });
    }

    // 3. Current active node response (unshift to the top)
    if (currentResponse) {
      collected.unshift({
        id: "current",
        name: currentNodeName || "Current Node",
        type: "api",
        response: currentResponse,
      } as any);
    }

    return collected;
  }, [
    precedingNodes,
    tabs,
    currentNodeId,
    currentResponse,
    currentNodeName,
    activeTabId,
  ]);

  const filteredNodes = allNodes.filter((node) =>
    node.name.toLowerCase().includes(searchValue.toLowerCase()),
  );

  const filteredSessionVariables = useMemo(() => {
    const raw = [...(sessionVariables || [])];
    const seen = new Set<string>();
    const res: any[] = [];
    raw.forEach((v: any) => {
      const cleanField = (typeof v === "string" ? v : v?.field || v?.name || "")
        .replace(/^\{\{/, "")
        .replace(/\}\}$/, "")
        .trim();
      if (cleanField && !seen.has(cleanField.toLowerCase())) {
        seen.add(cleanField.toLowerCase());
        if (cleanField.toLowerCase().includes(searchValue.toLowerCase())) {
          res.push({ ...v, cleanField });
        }
      }
    });
    return res;
  }, [sessionVariables, searchValue]);

  const filteredGlobalVariables = (globalVariables || [])
    .map((v: any) => ({
      ...v,
      cleanField: (v.field || "").replace(/^\{\{/, "").replace(/\}\}$/, ""),
    }))
    .filter((v: any) =>
      v.cleanField.toLowerCase().includes(searchValue.toLowerCase()),
    );

  const filteredNodeVariables = (nodeVariables || [])
    .map((v: any) => ({
      ...v,
      cleanField: (v.field || "").replace(/^\{\{/, "").replace(/\}\}$/, ""),
    }))
    .filter((v: any) =>
      v.cleanField.toLowerCase().includes(searchValue.toLowerCase()),
    );

  const filteredFormVariables = useMemo(() => {
    const raw = [
      ...(isFormBuilder ? nodeVariables || [] : formVariables || []),
    ];
    const seen = new Set<string>();
    const res: any[] = [];
    raw.forEach((v: any) => {
      const cleanField = (typeof v === "string" ? v : v?.field || v?.name || "")
        .replace(/^\{\{/, "")
        .replace(/\}\}$/, "")
        .trim();
      if (cleanField && !seen.has(cleanField.toLowerCase())) {
        seen.add(cleanField.toLowerCase());
        if (cleanField.toLowerCase().includes(searchValue.toLowerCase())) {
          res.push({
            ...v,
            cleanField,
            formName:
              v?.formName || (isFormBuilder ? currentNodeName : undefined),
          });
        }
      }
    });
    return res;
  }, [
    isFormBuilder,
    nodeVariables,
    formVariables,
    searchValue,
    currentNodeName,
  ]);

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <div
      className={`data-selector-container flex flex-col bg-white rounded-xl shadow-2xl border border-gray-200 overflow-hidden h-full max-h-full ${isTurboDark ? "dark-mode" : ""}`}
      onMouseDown={(e) => e.preventDefault()}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 sm:px-4 sm:py-2 border-b border-gray-100 bg-white shrink-0 gap-2">
        <Title
          level={5}
          className="data-selector-title !text-xs sm:!text-sm font-bold !m-0 whitespace-nowrap"
        >
          Value Picker
        </Title>
        <Space size="small">
          {/* Tab Pills */}
          <div className="data-selector-tabs">
            <button
              onClick={() => setActiveTab("variables")}
              className={`data-selector-tab-btn ${activeTab === "variables" ? "active" : ""}`}
            >
              <span>(x)</span> Var
            </button>
            <button
              onClick={() => setActiveTab("response")}
              className={`data-selector-tab-btn ${activeTab === "response" ? "active" : ""}`}
            >
              <span>&lt;/&gt;</span> API
            </button>
          </div>

          <Tooltip title={isExpanded ? "Collapse" : "Expand"}>
            {isExpanded ? (
              <FullscreenExitOutlined
                className="cursor-pointer text-gray-500 hover:text-gray-800 text-base"
                onClick={() => setIsExpanded(false)}
              />
            ) : (
              <FullscreenOutlined
                className="cursor-pointer text-gray-400 hover:text-gray-600 text-base"
                onClick={() => setIsExpanded(true)}
              />
            )}
          </Tooltip>
          <Tooltip title="Minimize">
            <MinusOutlined
              className="cursor-pointer text-gray-400 hover:text-gray-600 text-base"
              onClick={onClose}
            />
          </Tooltip>
        </Space>
      </div>

      {/* Search */}
      <div className="px-4 py-2 shrink-0">
        <Input
          placeholder="Search"
          prefix={<SearchOutlined className="text-gray-400 mr-1.5" />}
          className="rounded-lg bg-gray-50 border-none h-8 sm:h-9 text-xs sm:text-sm"
          value={searchValue}
          onChange={(e) => setSearchValue(e.target.value)}
          allowClear
        />
      </div>

      {/* Content */}
      <div className="grow overflow-y-auto px-2 py-1 custom-scrollbar">
        {/* ── VARIABLES TAB ── */}
        {activeTab === "variables" && (
          <>
            {filteredSessionVariables.length === 0 &&
              filteredFormVariables.length === 0 &&
              filteredNodeVariables.length === 0 &&
              filteredGlobalVariables.length === 0 && (
                <Empty
                  description="No variables found"
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  className="data-selector-empty"
                />
              )}

            {filteredFormVariables.length > 0 && (
              <Collapse
                ghost
                expandIconPosition="end"
                className="data-selector-collapse mb-2"
                defaultActiveKey={["form-vars"]}
              >
                <Panel
                  header={
                    <Space size="small" className="py-0.5">
                      <div className="flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-purple-50 text-purple-600 text-xs sm:text-sm">
                        <FileTextOutlined />
                      </div>
                      <Text className="text-xs sm:text-sm font-semibold">
                        {`Form (${(filteredFormVariables[0] as any)?.formName || currentNodeName || "Form"})`}
                      </Text>
                    </Space>
                  }
                  key="form-vars"
                  className="border-b border-gray-50"
                >
                  <div className="pb-2 space-y-0.5">
                    {filteredFormVariables.map((v: any, idx: number) => (
                      <div
                        key={`form-var-${idx}`}
                        className="flex items-center justify-between group px-3 py-1 sm:px-4 sm:py-1.5 hover:bg-purple-50 transition-colors rounded cursor-pointer gap-2"
                        onClick={() => onInsert(`{{${v.cleanField}}}`)}
                      >
                        <Text className="text-xs sm:text-sm text-gray-700 font-medium break-all select-all">
                          {v.cleanField
                            .split("}}{{")
                            .join(" ")
                            .replace(/[{}]/g, "")}
                        </Text>
                        <Button
                          size="small"
                          type="link"
                          className="text-purple-600 font-bold text-xs px-2 h-6 data-selector-insert-btn opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                          onClick={(e) => {
                            e.stopPropagation();
                            onInsert(`{{${v.cleanField}}}`);
                          }}
                        >
                          Insert
                        </Button>
                      </div>
                    ))}
                  </div>
                </Panel>
              </Collapse>
            )}

            {filteredSessionVariables.length > 0 && (
              <Collapse
                ghost
                expandIconPosition="end"
                className="data-selector-collapse mb-2"
                defaultActiveKey={["session-vars"]}
              >
                <Panel
                  header={
                    <Space size="small" className="py-0.5">
                      <div className="flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-green-50 text-green-600 text-xs sm:text-sm">
                        <ThunderboltOutlined />
                      </div>
                      <Text className="text-xs sm:text-sm font-semibold">
                        Session Variables
                      </Text>
                    </Space>
                  }
                  key="session-vars"
                  className="border-b border-gray-50"
                >
                  <div className="pb-2 space-y-0.5">
                    {filteredSessionVariables.map((v: any, idx: number) => (
                      <div
                        key={`session-var-${idx}`}
                        className="flex items-center justify-between group px-3 py-1 sm:px-4 sm:py-1.5 hover:bg-gray-50 transition-colors rounded cursor-pointer gap-2"
                        onClick={() => onInsert(`{{${v.cleanField}}}`)}
                      >
                        <Text className="text-xs sm:text-sm text-gray-700 font-medium break-all select-all">
                          {v.cleanField
                            .split("}}{{")
                            .join(" ")
                            .replace(/[{}]/g, "")}
                        </Text>
                        <Button
                          size="small"
                          type="link"
                          className="text-purple-600 font-bold text-xs px-2 h-6 data-selector-insert-btn opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                          onClick={(e) => {
                            e.stopPropagation();
                            onInsert(`{{${v.cleanField}}}`);
                          }}
                        >
                          Insert
                        </Button>
                      </div>
                    ))}
                  </div>
                </Panel>
              </Collapse>
            )}

            {!isFormBuilder && filteredNodeVariables.length > 0 && (
              <Collapse
                ghost
                expandIconPosition="end"
                className="data-selector-collapse mb-2"
                defaultActiveKey={["node-vars"]}
              >
                <Panel
                  header={
                    <Space size="small" className="py-0.5">
                      <div className="flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-orange-50 text-orange-500 text-xs sm:text-sm">
                        <ThunderboltOutlined />
                      </div>
                      <Text className="text-xs sm:text-sm font-semibold">
                        Set Variables
                      </Text>
                    </Space>
                  }
                  key="node-vars"
                  className="border-b border-gray-50"
                >
                  <div className="pb-2 space-y-0.5">
                    {filteredNodeVariables.map((v: any, idx: number) => (
                      <div
                        key={`node-var-${idx}`}
                        className="flex items-center justify-between group px-3 py-1 sm:px-4 sm:py-1.5 hover:bg-orange-50 transition-colors rounded cursor-pointer gap-2"
                        onClick={() => onInsert(`{{${v.cleanField}}}`)}
                      >
                        <Text className="text-xs sm:text-sm text-gray-700 font-medium break-all select-all">
                          {v.cleanField
                            .split("}}{{")
                            .join(" ")
                            .replace(/[{}]/g, "")}
                        </Text>
                        <Button
                          size="small"
                          type="link"
                          className="text-orange-500 font-bold text-xs px-2 h-6 data-selector-insert-btn opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                          onClick={(e) => {
                            e.stopPropagation();
                            onInsert(`{{${v.cleanField}}}`);
                          }}
                        >
                          Insert
                        </Button>
                      </div>
                    ))}
                  </div>
                </Panel>
              </Collapse>
            )}

            {filteredGlobalVariables.length > 0 && (
              <Collapse
                ghost
                expandIconPosition="end"
                className="data-selector-collapse mb-2"
                defaultActiveKey={["global-vars"]}
              >
                <Panel
                  header={
                    <Space size="small" className="py-0.5">
                      <div className="flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-indigo-50 text-indigo-600 text-xs sm:text-sm">
                        <GlobalOutlined />
                      </div>
                      <Text className="text-xs sm:text-sm font-semibold">
                        Global Variables
                      </Text>
                    </Space>
                  }
                  key="global-vars"
                  className="border-b border-gray-50"
                >
                  <div className="pb-2 space-y-0.5">
                    {filteredGlobalVariables.map((v: any, idx: number) => (
                      <div
                        key={`global-var-${idx}`}
                        className="flex items-center justify-between group px-3 py-1 sm:px-4 sm:py-1.5 hover:bg-gray-50 transition-colors rounded cursor-pointer gap-2"
                        onClick={() => onInsert(`{{${v.cleanField}}}`)}
                      >
                        <Text className="text-xs sm:text-sm text-gray-700 font-medium break-all select-all">
                          {v.cleanField
                            .split("}}{{")
                            .join(" ")
                            .replace(/[{}]/g, "")}
                        </Text>
                        <Button
                          size="small"
                          type="link"
                          className="text-purple-600 font-bold text-xs px-2 h-6 data-selector-insert-btn opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                          onClick={(e) => {
                            e.stopPropagation();
                            onInsert(`{{${v.cleanField}}}`);
                          }}
                        >
                          Insert
                        </Button>
                      </div>
                    ))}
                  </div>
                </Panel>
              </Collapse>
            )}
          </>
        )}

        {/* ── API RESPONSE TAB ── */}
        {activeTab === "response" && (
          <>
            {filteredNodes.length === 0 && (
              <Empty
                description="No API response data available"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                className="data-selector-empty"
              />
            )}

            {filteredNodes.length > 0 && (
              <Collapse
                ghost
                expandIconPosition="end"
                className="data-selector-collapse"
                defaultActiveKey={["current"]}
              >
                {filteredNodes.map((node) => {
                  const type = (node.type || "").toLowerCase();
                  let icon = <GlobalOutlined className="text-blue-500" />;
                  if (type === "start")
                    icon = <ThunderboltOutlined className="text-orange-500" />;

                  const nodePath = node.name.replace(/\s+/g, "_").toLowerCase();
                  const response: any = node.response || {};
                  const bodyData = normalizeBody(
                    response.body || response.data,
                  );

                  return (
                    <Panel
                      header={
                        <Space size="middle" className="py-2">
                          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-blue-50 text-blue-600">
                            {icon}
                          </div>
                          <Text className="text-base font-semibold">
                            {node.name}
                          </Text>
                        </Space>
                      }
                      key={node.id === "current" ? "current" : node.id}
                      className="mb-2 border-b border-gray-50"
                    >
                      <div className="pb-4">
                        {response && (
                          <div className="space-y-1">
                            {response.status && (
                              <div
                                className="flex items-center justify-between group px-4 py-1.5 hover:bg-gray-50 transition-colors rounded cursor-pointer gap-2"
                                onClick={() =>
                                  onInsert(`{{${nodePath}.status}}`)
                                }
                              >
                                <div className="flex items-center gap-2 min-w-0 flex-1 pr-2">
                                  <Text className="text-gray-700 font-medium text-sm shrink-0 whitespace-nowrap">
                                    status :
                                  </Text>
                                  <Text className="text-purple-500 font-bold text-sm truncate min-w-0 flex-1">
                                    {response.status}
                                  </Text>
                                </div>
                                <Button
                                  size="small"
                                  type="link"
                                  className="data-selector-insert-btn shrink-0"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onInsert(`{{${nodePath}.status}}`);
                                  }}
                                >
                                  Insert
                                </Button>
                              </div>
                            )}

                            <Collapse
                              ghost
                              size="small"
                              expandIconPosition="end"
                              className="nested-collapse"
                            >
                              {response.headers && (
                                <Panel
                                  showArrow={
                                    typeof response.headers === "object" &&
                                    response.headers !== null &&
                                    Object.keys(response.headers).length > 0
                                  }
                                  header={
                                    <div className="flex items-center justify-between w-full pr-4">
                                      <Text className="font-medium text-gray-700 px-2">
                                        headers
                                      </Text>
                                      <Button
                                        size="small"
                                        type="link"
                                        className="data-selector-insert-btn"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onInsert(`{{${nodePath}.headers}}`);
                                        }}
                                      >
                                        Insert
                                      </Button>
                                    </div>
                                  }
                                  key="headers"
                                >
                                  {renderDataTree(
                                    response.headers,
                                    `${nodePath}.headers`,
                                  )}
                                </Panel>
                              )}

                              {bodyData && (
                                <Panel
                                  showArrow={
                                    typeof response.body === "object" &&
                                    response.body !== null &&
                                    Object.keys(response.body).length > 0
                                  }
                                  header={
                                    <div className="flex items-center justify-between w-full pr-4">
                                      <Text className="font-medium text-gray-700 px-2">
                                        body
                                      </Text>
                                      <Button
                                        size="small"
                                        type="link"
                                        className="data-selector-insert-btn"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onInsert(`{{${nodePath}.body}}`);
                                        }}
                                      >
                                        Insert
                                      </Button>
                                    </div>
                                  }
                                  key="body"
                                >
                                  {renderDataTree(bodyData, `${nodePath}.body`)}
                                </Panel>
                              )}
                            </Collapse>
                          </div>
                        )}
                      </div>
                    </Panel>
                  );
                })}
              </Collapse>
            )}
          </>
        )}
      </div>

      {/* Footer */}
      <div className="px-3 py-1.5 sm:px-4 sm:py-2 bg-gray-50/50 border-t border-gray-100 shrink-0">
        <Text type="secondary" className="!text-[11px] sm:!text-xs">
          Click "Insert" to map variables to your input fields.
        </Text>
      </div>
    </div>
  );
};
