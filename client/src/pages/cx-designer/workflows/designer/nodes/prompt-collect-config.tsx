import React, { useState, useMemo, useCallback } from "react";
import {
  Form,
  Switch,
  Button,
  Table,
  Typography,
  Tabs,
  Tooltip,
  type TableColumnsType,
} from "antd";
import { EditOutlined } from "@ant-design/icons";
import { RiDeleteBin5Line } from "react-icons/ri";
import { useQuery } from "@apollo/client";
import {
  GET_NODE_PROPERTIES,
  GET_SYSTEM_AUDIO_TYPES,
} from "../../../../../core/data/queries/workflow-module";
import NodePropertyModal from "../properties/node-property-modal";
import PlayTypeSection from "../prompts/play-type-station";
import NoInputSection from "../prompts/no-input-selection";
import NoMatchSection from "../prompts/no-match";
import MaxTriesSection from "../prompts/max-tries";
import CustomInput from "../../../../../common/input";
import CustomSelect from "../../../../../common/select";

const { Text } = Typography;
const { TabPane } = Tabs;

interface EditingProperty {
  isEditing: boolean;
  index?: number;
  initialData: any;
}

interface FieldData {
  key: string;
  field: string;
  value: string | boolean | any[];
  type?: string;
}

interface PromptCollectNodeProps {
  formData: any;
  handleFormChange: (key: string, value: any) => void;
  nameError?: string;
  wavFiles?: string[];
  turboDark?: boolean;
  globalSettings?: {
    dynamicFields?: { field: string }[];
    audioGroup?: { id: string | null; label: string | null };
    languages?: { code: string; name: string }[];
    flow_id?: string | null;
  };
  themeColor?: string;
  workspace_id?: number;
}

export default function PromptCollectNode({
  formData,
  handleFormChange,
  nameError,
  wavFiles = [],
  globalSettings,
  themeColor,
  workspace_id,
}: PromptCollectNodeProps) {
  const fields = useMemo(
    () => formData?.collectDynamicFields || [],
    [formData?.collectDynamicFields],
  );

  const savedSessionVariables = useMemo(() => {
    return (
      globalSettings?.dynamicFields?.map((f: any) => ({
        label: f.field,
        value: f.field,
      })) || []
    );
  }, [globalSettings]);
  const [expandedCollectNodeTags, setExpandedCollectNodeTags] = useState(false);

  const [showPropertyModal, setShowPropertyModal] = useState(false);
  const [editingProperty, setEditingProperty] =
    useState<EditingProperty | null>(null);
  const [dropdownValue, setDropdownValue] = useState<string | undefined>(
    undefined,
  );

  const [overrideLang, setOverrideLang] = useState<any>(null);

  const handleEditRow = useCallback(
    (record: { field: any }) => {
      const originalField = fields.find(
        (f: { field: any }) => f.field === record.field,
      );
      if (originalField) {
        setEditingProperty({
          isEditing: true,
          index: fields.findIndex(
            (f: { field: any }) => f.field === record.field,
          ),
          initialData: originalField,
        });
      }
      setShowPropertyModal(true);
    },
    [fields],
  );

  const handleModalSave = useCallback(
    (propertyData: any) => {
      if (editingProperty?.isEditing) {
        const { index } = editingProperty;
        if (typeof index === "number") {
          const updated = [...fields];
          updated[index] = propertyData;
          handleFormChange("collectDynamicFields", updated);
        }
      } else {
        handleFormChange("collectDynamicFields", [...fields, propertyData]);
      }
      setShowPropertyModal(false);
      setEditingProperty(null);
      setDropdownValue(undefined);
    },
    [editingProperty, fields, handleFormChange],
  );

  const handleModalCancel = useCallback(() => {
    setShowPropertyModal(false);
    setEditingProperty(null);
    setDropdownValue(undefined);
  }, []);

  const safeRender = useCallback(
    (value: string | null | undefined, fallback = "") => {
      if (value === null || value === undefined) return fallback;
      if (typeof value === "string") return value;
      if (typeof value === "number" || typeof value === "boolean")
        return String(value);
      if (typeof value === "object") return JSON.stringify(value);
      return String(value);
    },
    [],
  );

  const { data: nodePropertiesData } = useQuery(GET_NODE_PROPERTIES, {
    fetchPolicy: "network-only",
  });

  const { data: systemAudioTypeData } = useQuery(GET_SYSTEM_AUDIO_TYPES, {
    fetchPolicy: "network-only",
  });

  const systemAudioTypes = React.useMemo(() => {
    const raw =
      systemAudioTypeData?.systemAudioTypes ||
      systemAudioTypeData?.getSystemAudioTypes ||
      [];
    const map: Record<string, any> = {};

    raw.forEach((item: any) => {
      if (!item) return;
      const labelKey = item.label || item.format;
      if (!labelKey) return;

      if (!map[labelKey]) {
        map[labelKey] = {
          ...item,
          label: labelKey,
          configs: [],
        };
      }

      let itemConfigs = item.configs;
      if (typeof itemConfigs === "string") {
        try {
          itemConfigs = JSON.parse(itemConfigs);
        } catch {
          itemConfigs = [];
        }
      }

      if (Array.isArray(itemConfigs)) {
        itemConfigs.forEach((cfg: any) => {
          if (!map[labelKey].configs.some((c: any) => c.type === cfg.type)) {
            map[labelKey].configs.push(cfg);
          }
        });
      }
    });

    return map;
  }, [systemAudioTypeData]);

  const nodePropertiesOptions = React.useMemo(() => {
    return (nodePropertiesData?.getNodeProperties?.nodeProperties || []).map(
      (opt: any) => ({
        ...opt,
        label: opt.property_label || opt.label || opt.property,
        value: opt.property || opt.value,
      }),
    );
  }, [nodePropertiesData]);

  const handlePropertySelect = useCallback(
    (value: any) => {
      setDropdownValue(value);
      if (value === "_custom") {
        setEditingProperty({
          isEditing: false,
          initialData: {
            field: "",
            value: "",
            type: "string",
          },
        });
      } else {
        const selectedOption = nodePropertiesOptions.find(
          (opt: { value: any }) => opt.value === value,
        );
        setEditingProperty({
          isEditing: false,
          initialData: {
            field: selectedOption ? selectedOption.label : value,
            value: "",
            type: "string",
          },
        });
      }
      setShowPropertyModal(true);
    },
    [nodePropertiesOptions],
  );

  const handleRemoveField = useCallback(
    (fieldKey: any) =>
      handleFormChange(
        "collectDynamicFields",
        fields.filter((f: { field: any }) => f.field !== fieldKey),
      ),
    [fields, handleFormChange],
  );

  const BUILTIN_MAP = React.useMemo(() => {
    return new Map(
      nodePropertiesOptions.map((f: { value: any; label: any }) => [
        f.value,
        f.label,
      ]),
    );
  }, [nodePropertiesOptions]);

  const usedKeys = useMemo<Set<string>>(() => {
    return new Set(fields.map((f: { field: string }) => f.field));
  }, [fields]);

  const parameterOptions = useMemo(() => {
    const baseOptions = nodePropertiesOptions
      .filter((opt: { label: string }) => !usedKeys.has(opt.label))
      .map((opt: { value: any; label: React.ReactNode }) => ({
        label: opt.label,
        value: opt.value,
      }));

    return [
      ...baseOptions,
      {
        label: (
          <span style={{ color: themeColor }}>➕ Add Custom Property</span>
        ),
        value: "_custom",
      },
    ];
  }, [nodePropertiesOptions, usedKeys, themeColor]);

  const columns: TableColumnsType<FieldData> = useMemo(
    () => [
      {
        title: "Parameter",
        dataIndex: "field",
        key: "field",
        render: (text: string) => {
          const label = BUILTIN_MAP.get(text) || text;
          return <Typography.Text>{String(label)}</Typography.Text>;
        },
      },
      {
        title: "Value",
        dataIndex: "value",
        key: "value",
        align: "center" as const,
        render: (value: string | boolean | any[], record: FieldData) => {
          const truncateText = (text: string, maxLength = 30) => {
            if (text.length <= maxLength) return text;
            return text.substring(0, maxLength - 3) + "...";
          };

          const type = record?.type || "string";

          let displayText = "";
          let fullText = "";

          switch (type) {
            case "boolean":
              return (
                <span className="mc-font-500">
                  {value === true || value === "true" ? "True" : "False"}
                </span>
              );

            case "array":
              if (!Array.isArray(value) || value.length === 0) {
                return "[]";
              }
              fullText = `[${value.join(", ")}]`;
              displayText = truncateText(fullText, 40);
              break;

            case "json":
              try {
                fullText = JSON.stringify(value, null, 2);
                displayText = truncateText(JSON.stringify(value), 40);
              } catch {
                return "[Object]";
              }
              break;

            default:
              fullText = String(value || "");
              displayText = truncateText(fullText, 40);
          }

          if (fullText.length > displayText.length) {
            return (
              <Tooltip title={fullText}>
                <span className="mc-truncate-cell">{displayText}</span>
              </Tooltip>
            );
          }

          return displayText;
        },
      },
      {
        title: "Action",
        key: "action",
        align: "center" as const,
        render: (_: any, record: FieldData) => (
          <>
            <Button
              type="text"
              icon={<EditOutlined className="mc-edit-icon" />}
              onClick={() => handleEditRow(record)}
            />
            <Button
              type="text"
              icon={<RiDeleteBin5Line className="mc-delete-icon-red" />}
              onClick={() => handleRemoveField(record.field)}
            />
          </>
        ),
      },
    ],
    [BUILTIN_MAP, handleRemoveField, handleEditRow],
  );

  return (
    <>
      <Tabs defaultActiveKey="general" type="card">
        <TabPane tab="General" key="general">
          <Form layout="vertical" className="cc-form-container">
            <div className="flex flex-col gap-3">
              <CustomInput
                label="Name"
                value={safeRender(formData.nodeName, "")}
                placeholder="Enter name"
                onChange={(e: any) =>
                  handleFormChange("nodeName", e.target.value)
                }
                error={nameError}
                isRequired={true}
              />

              <CustomInput
                label="Description"
                type="textarea"
                value={safeRender(formData.nodeDescription, "")}
                placeholder="Enter Description"
                rows={3}
                onChange={(e: any) =>
                  handleFormChange("nodeDescription", e.target.value)
                }
              />

              <CustomSelect
                label="Prompt Type"
                placeholder="-- Select --"
                value={formData.playType || undefined}
                onChange={(val: any) => {
                  console.log("Prompt Type Changed:", val);
                  handleFormChange("playType", val);
                }}
                className="pc-full-width"
                options={[
                  { label: "Audio Library", value: "wav" },
                  { label: "Text to Speech (TTS)", value: "tts" },
                ]}
              />

              {formData.playType && (
                <PlayTypeSection
                  key={`playType-${formData.playType}`}
                  formData={formData}
                  handleFormChange={handleFormChange}
                  globalSettings={globalSettings}
                  wavFiles={wavFiles}
                  flow_id={globalSettings?.flow_id || undefined}
                  workspace_id={workspace_id}
                  overrideLang={overrideLang}
                  setOverrideLang={setOverrideLang}
                />
              )}
            </div>
          </Form>
        </TabPane>

        <TabPane tab="Settings" key="settings">
          <Form
            layout="vertical"
            className="mc-form-vertical mc-form-horizontal-padded"
          >
            <div className="flex flex-col gap-3">
              <div className="mc-flex-between">
                <Text>Add Settings</Text>
                <div className="mc-flex-center">
                  <Text>Enable Barge-in</Text>
                  <Switch
                    checked={formData?.bargin || false}
                    onChange={(checked) => handleFormChange("bargin", checked)}
                  />
                </div>
              </div>

              <CustomSelect
                label="Select Parameter"
                placeholder="Select Parameter"
                className="pc-full-width"
                value={dropdownValue}
                onChange={handlePropertySelect}
                allowClear
                onClear={() => setDropdownValue(undefined)}
                options={parameterOptions}
              />

              {fields.length > 0 && (
                <Table<FieldData>
                  bordered
                  dataSource={fields.map((f: any): FieldData => ({
                    key: f.field,
                    field: f.field,
                    value: f.value,
                    type: f.type,
                  }))}
                  columns={columns}
                  pagination={false}
                  size="small"
                  rowKey="field"
                />
              )}

              <CustomSelect
                label="Input Type"
                placeholder="-- Select --"
                value={formData.collectInput || undefined}
                onChange={(val: any) => {
                  handleFormChange("collectInput", val);
                  handleFormChange("collectInputFormat", undefined);
                }}
                className="pc-full-width"
                options={[
                  { label: "DTMF", value: "dtmf" },
                  { label: "Speech", value: "speech" },
                  { label: "Date", value: "Date" },
                  { label: "Time", value: "Time" },
                  { label: "Date & Time", value: "Date & Time" },
                  { label: "Boolean", value: "boolean" },
                  { label: "Currency", value: "currency" },
                ]}
              />

              {formData.collectInput === "dtmf" && (
                <Form.Item label={<Text>Min & Max Digit</Text>}>
                  <div className="flex gap-2">
                    <CustomInput
                      placeholder="Min"
                      type="number"
                      value={formData?.minDigits || ""}
                      onChange={(val: any) =>
                        handleFormChange("minDigits", val)
                      }
                      className="w-full"
                    />
                    <CustomInput
                      placeholder="Max"
                      type="number"
                      value={formData?.maxDigits || ""}
                      onChange={(val: any) =>
                        handleFormChange("maxDigits", val)
                      }
                      className="w-full"
                    />
                  </div>
                </Form.Item>
              )}

              {(formData.collectInput === "Date" ||
                formData.collectInput === "Time" ||
                formData.collectInput === "Date & Time") && (
                <CustomSelect
                  label={`${formData.collectInput} Format`}
                  placeholder="-- Select Format --"
                  value={formData.collectInputFormat || undefined}
                  onChange={(val: any) =>
                    handleFormChange("collectInputFormat", val)
                  }
                  className="pc-full-width"
                  options={(() => {
                    const mapping: Record<string, string> = {
                      Date: "Collect_date",
                      Time: "Collect_time",
                      "Date & Time": "Collect_date_and_time",
                    };
                    const key =
                      mapping[formData.collectInput as string] ||
                      formData.collectInput;
                    return (
                      systemAudioTypes[key]?.configs?.map((cfg: any) => ({
                        label: (
                          <Tooltip title={cfg.result} placement="right">
                            <div style={{ width: "100%" }}>{cfg.type}</div>
                          </Tooltip>
                        ),
                        value: cfg.type,
                      })) || []
                    );
                  })()}
                />
              )}

              <div>
                <CustomSelect
                  label="Tags"
                  mode="tags"
                  open={false}
                  showSearch={false}
                  className="pc-full-width"
                  placeholder="Add custom tags"
                  value={formData?.collectNodeTags || []}
                  onChange={(tags: any) =>
                    handleFormChange("collectNodeTags", tags)
                  }
                  suffixIcon={null}
                  options={savedSessionVariables}
                  maxTagCount={expandedCollectNodeTags ? undefined : 5}
                  maxTagPlaceholder={(omitted: any) => (
                    <Tooltip
                      title={omitted
                        .map(({ label, value }: any) => label || value)
                        .join(", ")}
                    >
                      <Button
                        type="link"
                        size="small"
                        onClick={() => setExpandedCollectNodeTags(true)}
                      >
                        {`+${omitted.length} more`}
                      </Button>
                    </Tooltip>
                  )}
                />
                {expandedCollectNodeTags && (
                  <Button
                    type="link"
                    size="small"
                    onClick={() => setExpandedCollectNodeTags(false)}
                  >
                    Collapse Tags
                  </Button>
                )}
              </div>
            </div>
          </Form>
        </TabPane>

        <TabPane
          tab={
            <span>
              No Input{" "}
              {formData.loopNoInput && (
                <span style={{ marginLeft: "4px" }}>↺</span>
              )}
            </span>
          }
          key="noInput"
        >
          <Form layout="vertical" className="cc-tab-pane-form">
            <div className="flex flex-col gap-3">
              <div className="mc-flex-between">
                <Text>No Input</Text>

                <div className="mc-flex-center">
                  <Text>Enable Loop on No Input</Text>
                  <Switch
                    checked={formData.loopNoInput || false}
                    onChange={(checked) =>
                      handleFormChange("loopNoInput", checked)
                    }
                  />
                </div>
              </div>
              <CustomSelect
                label="Prompt Type"
                placeholder="-- Select --"
                value={formData.noInputType || undefined}
                onChange={(val: any) => handleFormChange("noInputType", val)}
                className="cc-full-width-select"
                options={[
                  { label: "Audio Library", value: "wav" },
                  { label: "Text-to-Speech", value: "tts" },
                ]}
              />
            </div>
            {formData.noInputType && (
              <NoInputSection
                key={`noInput-${formData.noInputType}`}
                formData={formData}
                handleFormChange={handleFormChange}
                wavFiles={wavFiles}
                globalSettings={globalSettings}
                flow_id={globalSettings?.flow_id || undefined}
                workspace_id={workspace_id}
              />
            )}
          </Form>
        </TabPane>

        <TabPane
          tab={
            <span>
              No Match{" "}
              {formData.loopNoMatch && (
                <span style={{ marginLeft: "4px" }}>↺</span>
              )}
            </span>
          }
          key="noMatch"
        >
          <Form layout="vertical" className="cc-tab-pane-form">
            <div className="flex flex-col gap-3">
              <div className="mc-flex-between">
                <Text>No Match</Text>

                <div className="mc-flex-center">
                  <Text>Enable Loop on No Match</Text>
                  <Switch
                    checked={formData.loopNoMatch || false}
                    onChange={(checked) =>
                      handleFormChange("loopNoMatch", checked)
                    }
                  />
                </div>
              </div>
              <CustomSelect
                label="Prompt Type"
                placeholder="-- Select --"
                value={formData.noMatchType || undefined}
                onChange={(val: any) => handleFormChange("noMatchType", val)}
                className="cc-full-width-select"
                options={[
                  { label: "Audio Library", value: "wav" },
                  { label: "Text-to-Speech", value: "tts" },
                ]}
                labelClassName="font-normal"
              />
            </div>
            {formData.noMatchType && (
              <NoMatchSection
                key={`noMatch-${formData.noMatchType}`}
                formData={formData}
                handleFormChange={handleFormChange}
                wavFiles={wavFiles}
                globalSettings={globalSettings}
                flow_id={globalSettings?.flow_id || undefined}
                workspace_id={workspace_id}
              />
            )}
          </Form>
        </TabPane>
        <TabPane tab="Max Tries" key="maxTries">
          <Form layout="vertical" className="cc-tab-pane-form">
            <div className="flex flex-col gap-3">
              <CustomSelect
                label="Max tries"
                placeholder="-- Select --"
                value={formData.maxTriesType || undefined}
                onChange={(val: any) => handleFormChange("maxTriesType", val)}
                options={[
                  { label: "Audio Library", value: "wav" },
                  { label: "Text-to-Speech", value: "tts" },
                ]}
              />
            </div>
            {formData.maxTriesType && (
              <MaxTriesSection
                formData={formData}
                handleFormChange={handleFormChange}
                wavFiles={wavFiles}
                globalSettings={globalSettings}
                flow_id={globalSettings?.flow_id || undefined}
                workspace_id={workspace_id}
              />
            )}
          </Form>
        </TabPane>
      </Tabs>
      <NodePropertyModal
        visible={showPropertyModal}
        onCancel={handleModalCancel}
        onSave={handleModalSave}
        isEditing={editingProperty?.isEditing || false}
        initialData={editingProperty?.initialData || {}}
        nodePropertiesOptions={nodePropertiesOptions}
        usedKeys={usedKeys}
      />
    </>
  );
}
