import React, { useState, useMemo, useCallback } from "react";
import {
  Input,
  Switch,
  Button,
  Typography,
  Table,
  Popconfirm,
  Form,
  Divider,
  Dropdown,
  Tabs,
  Tooltip,
} from "antd";
import { PlusOutlined, DownOutlined, EditOutlined } from "@ant-design/icons";
import { RiDeleteBin5Line } from "react-icons/ri";
import { useQuery } from "@apollo/client";
import { GET_NODE_PROPERTIES } from "../../../../../core/data/queries/workflow-module";
import NodePropertyModal from "../properties/node-property-modal";
import PlayTypeSection from "../prompts/play-type-station";
import NoInputSection from "../prompts/no-input-selection";
import NoMatchSection from "../prompts/no-match";
import MaxTriesSection from "../prompts/max-tries";
import CustomInput from "../../../../../common/input";
import CustomSelect from "../../../../../common/select";

const { Title, Text } = Typography;
const { TabPane } = Tabs;

interface EditableCellProps extends React.HTMLAttributes<HTMLElement> {
  editing: boolean;
  dataIndex: string;
  title: string;
  inputType: "text" | "number";
  record: any;
  isTurboDark?: boolean;
  index: number;
  children: React.ReactNode;
}

interface NodePropertyOption {
  label: string;
  value: string;
  [key: string]: any;
  isTurboDark?: boolean;
}

const EditableCell: React.FC<EditableCellProps> = ({
  editing,
  dataIndex,
  title,
  children,
  ...restProps
}) => {
  const domProps = { ...restProps };
  delete (domProps as any).inputType;
  delete (domProps as any).record;
  delete (domProps as any).index;

  return (
    <td {...domProps}>
      {editing ? (
        <Form.Item
          name={dataIndex}
          rules={[{ required: true, message: `Please enter ${title}` }]}
        >
          <Input />
        </Form.Item>
      ) : (
        children
      )}
    </td>
  );
};

interface GatherConfigProps {
  formData: any;
  handleFormChange: (field: string, value: any) => void;
  wavFiles?: any[];
  nameError?: string;
  flow_id?: string;
  globalSettings?: any;
  isTurboDark?: boolean;
  apiTestResponse?: any;
  setApiTestResponse?: any;
  themeColor?: string;
  workspace_id?: number;
}

export default function GatherConfig({
  formData,
  handleFormChange,
  wavFiles = [],
  nameError,
  flow_id,
  globalSettings,
  themeColor,
  workspace_id,
}: GatherConfigProps) {
  const fields = useMemo(
    () => formData?.menuFields || [],
    [formData?.menuFields],
  );

  interface EditingPropertyState {
    isEditing: boolean;
    index?: number;
    initialData: {
      field: string;
      value: any;
      type: string;
    };
  }

  const [expandedTags, setExpandedTags] = useState<Record<number, boolean>>({});
  const [expandedMenuNodeTags, setExpandedMenuNodeTags] = useState(false);
  const [form] = Form.useForm();
  const [editingKey, setEditingKey] = useState("");
  const [showPropertyModal, setShowPropertyModal] = useState(false);
  const [editingProperty, setEditingProperty] =
    useState<EditingPropertyState | null>(null);
  const [dropdownValue, setDropdownValue] = useState<string | undefined>(
    undefined,
  );

  const isEditing = useCallback(
    (record: any) => record.field === editingKey,
    [editingKey],
  );

  const cancel = useCallback(() => setEditingKey(""), []);

  const save = useCallback(
    async (key: string) => {
      try {
        const row = await form.validateFields();
        const newData = [...fields];
        const index = newData.findIndex((item) => key === item.field);
        if (index > -1) {
          const item = newData[index];
          newData.splice(index, 1, { ...item, ...row });
          handleFormChange("menuFields", newData);
          setEditingKey("");
        }
      } catch (err) {
        console.log("Validate Failed:", err);
      }
    },
    [fields, form, handleFormChange],
  );

  const handleRemoveField = useCallback(
    (fieldKey: string) => {
      handleFormChange(
        "menuFields",
        fields.filter((f: any) => f.field !== fieldKey),
      );
    },
    [fields, handleFormChange],
  );

  const toggleTagExpand = useCallback((i: string | number) => {
    setExpandedTags((prev: any) => ({ ...prev, [i]: !prev[i] }));
  }, []);

  const updateOption = useCallback(
    (i: number, key: string, value: any) => {
      const updated = JSON.parse(JSON.stringify(formData?.options || []));
      updated[i] = { ...updated[i], [key]: value };
      handleFormChange("options", updated);
    },
    [formData?.options, handleFormChange],
  );

  const usedKeys = useMemo<Set<string>>(() => {
    return new Set(fields.map((f: { field: any }) => String(f.field)));
  }, [fields]);

  const dtmfMenu = useMemo(
    () => [
      ...Array.from({ length: 10 }, (_, n) => ({
        key: String(n),
        label: String(n),
      })),
      { key: "*", label: "*" },
      { key: "#", label: "#" },
    ],
    [],
  );

  // API Call: getNodeProperties
  const { data: nodePropertiesData } = useQuery(GET_NODE_PROPERTIES, {
    fetchPolicy: "network-only",
  });

  const nodePropertiesOptions = useMemo<NodePropertyOption[]>(
    () =>
      (nodePropertiesData?.getNodeProperties?.nodeProperties || []).map(
        (opt: any) => ({
          ...opt,
          label: opt.property_label || opt.label || opt.property,
          value: opt.property || opt.value,
        }),
      ),
    [nodePropertiesData],
  );

  const BUILTIN_MAP = useMemo(
    () =>
      new Map(
        nodePropertiesOptions.map((f: { value: any; label: any }) => [
          f.value,
          f.label,
        ]),
      ),
    [nodePropertiesOptions],
  );

  const TableRowActions = React.memo(
    ({
      record,
      fields,
      setEditingProperty,
      setShowPropertyModal,
      handleRemoveField,
      isEditing,
      save,
      cancel,
    }: {
      record: any;
      fields: any[];
      setEditingProperty: (val: any) => void;
      setShowPropertyModal: (val: boolean) => void;
      handleRemoveField: (key: string) => void;
      isEditing: (record: any) => boolean;
      save: (key: string) => void;
      cancel: () => void;
    }) => {
      if (isEditing(record)) {
        return (
          <>
            <Typography.Link
              onClick={() => save(record.field)}
              className="mc-gap-8"
            >
              Save
            </Typography.Link>
            <Popconfirm title="Cancel edit?" onConfirm={cancel}>
              <Typography.Link>Cancel</Typography.Link>
            </Popconfirm>
          </>
        );
      }

      return (
        <>
          <Button
            type="text"
            icon={<EditOutlined className="mc-edit-icon" />}
            onClick={() => {
              const originalField = fields.find(
                (f) => f.field === record.field,
              );

              if (originalField) {
                setEditingProperty({
                  isEditing: true,
                  index: fields.findIndex((f) => f.field === record.field),
                  initialData: {
                    field: originalField.field,
                    value: originalField.value,
                    type: originalField.type || "string",
                  },
                });
              } else {
                setEditingProperty({
                  isEditing: true,
                  index: -1,
                  initialData: {
                    field: record.field,
                    value: record.value,
                    type: record.type || "string",
                  },
                });
              }
              setShowPropertyModal(true);
            }}
          />
          <Button
            type="text"
            icon={<RiDeleteBin5Line className="mc-delete-icon-red" />}
            onClick={() => handleRemoveField(record.field)}
          />
        </>
      );
    },
  );

  const columns = React.useMemo(
    () => [
      {
        title: "Parameter",
        dataIndex: "field",
        key: "field",
        editable: true,
        render: (text: unknown) => {
          const label = BUILTIN_MAP.get(text) || text;
          return <Typography.Text>{label}</Typography.Text>;
        },
      },
      {
        title: "Value",
        dataIndex: "value",
        key: "value",
        editable: true,
        align: "center",
        render: (value: string | boolean | any[], record: { type: string }) => {
          const truncateText = (text: string, maxLength = 30) => {
            if (text.length <= maxLength) return text;
            return text.substring(0, maxLength - 3) + "...";
          };

          const type =
            record?.type ||
            (typeof value === "boolean"
              ? "boolean"
              : Array.isArray(value)
                ? "array"
                : typeof value === "object"
                  ? "json"
                  : "string");

          let displayText = "";
          let fullText = "";

          switch (type) {
            case "boolean": {
              const boolValue = value === true || value === "true";
              return (
                <span className="mc-font-500">
                  {boolValue ? "True" : "False"}
                </span>
              );
            }

            case "array": {
              if (!Array.isArray(value) || value.length === 0) {
                return "[]";
              }
              fullText = `[${value.join(", ")}]`;
              displayText = truncateText(fullText, 40);
              break;
            }

            case "json": {
              try {
                fullText = JSON.stringify(value, null, 2);
                displayText = truncateText(JSON.stringify(value), 40);
              } catch {
                return "[Object]";
              }
              break;
            }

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
        align: "center",
        render: (_: any, record: unknown) => (
          <TableRowActions
            record={record}
            fields={fields}
            setEditingProperty={setEditingProperty}
            setShowPropertyModal={setShowPropertyModal}
            handleRemoveField={handleRemoveField}
            isEditing={isEditing}
            save={save}
            cancel={cancel}
          />
        ),
      },
    ],
    [
      BUILTIN_MAP,
      TableRowActions,
      fields,
      handleRemoveField,
      isEditing,
      save,
      cancel,
    ],
  );

  const mergedColumns = columns.map((col) => {
    if (!col.editable) return col;
    return {
      ...col,
      onCell: (record: any) => ({
        record,
        inputType: "text",
        dataIndex: col.dataIndex,
        title: col.title,
        editing: isEditing(record),
      }),
    };
  });

  return (
    <div className="mc-container">
      <Tabs defaultActiveKey="general" type="card">
        <TabPane tab="General" key="general">
          <Form layout="vertical" className="cc-form-container">
            <div className="flex flex-col gap-3">
              <CustomInput
                label="Name"
                placeholder="Enter name"
                value={formData.nodeName || ""}
                onChange={(e: any) =>
                  handleFormChange("nodeName", e.target.value)
                }
                error={nameError}
                isRequired={true}
              />

              <CustomInput
                label="Description"
                type="textarea"
                rows={3}
                placeholder="Enter Description"
                value={formData.nodeDescription || ""}
                onChange={(e: any) =>
                  handleFormChange("nodeDescription", e.target.value)
                }
              />

              <CustomSelect
                label="Prompt Type"
                placeholder="-- Select --"
                value={formData.playType || undefined}
                onChange={(val: any) => handleFormChange("playType", val)}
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
                  flow_id={flow_id || globalSettings?.flow_id}
                  workspace_id={workspace_id}
                />
              )}
            </div>
          </Form>
        </TabPane>

        <TabPane tab="Settings" key="settings">
          <div className="flex flex-col gap-3 mc-tab-content">
            <div>
              <Title level={5}>Menu Options</Title>
              {(formData?.options || []).map((opt: any, i: number) => (
                <React.Fragment key={opt.id || i}>
                  <div className="d-flex align-items-center gap-3 py-2 w-100">
                    <div className="shrink-0">
                      <Dropdown
                        menu={{
                          items: dtmfMenu,
                          onClick: ({ key }) => updateOption(i, "digit", key),
                        }}
                        trigger={["click"]}
                      >
                        <div
                          className={`mc-dtmf-button ${
                            opt.digit
                              ? "mc-dtmf-button-filled"
                              : "mc-dtmf-button-empty"
                          }`}
                        >
                          {opt.digit ? (
                            <span>{opt.digit}</span>
                          ) : (
                            <DownOutlined className="mc-dropdown-icon" />
                          )}
                        </div>
                      </Dropdown>
                    </div>

                    <div
                      className="grow flex flex-col gap-2"
                      style={{ minWidth: 0 }}
                    >
                      <Input
                        placeholder="Enter action"
                        value={opt.action || ""}
                        onChange={(e) =>
                          updateOption(i, "action", e.target.value)
                        }
                      />
                      <div className="flex flex-col">
                        <CustomSelect
                          mode="tags"
                          className="pc-full-width"
                          placeholder="Add custom tags"
                          value={opt.tags || []}
                          onChange={(values: any) =>
                            updateOption(i, "tags", values)
                          }
                          options={[]}
                          maxTagCount={expandedTags[i] ? undefined : 3}
                          maxTagPlaceholder={(omitted: any) => (
                            <Tooltip
                              title={omitted
                                .map(({ label, value }: any) => label || value)
                                .join(", ")}
                            >
                              <Button
                                type="link"
                                size="small"
                                className="pc-tag-more-btn"
                                onClick={() => toggleTagExpand(i)}
                              >
                                {`+${omitted.length} more`}
                              </Button>
                            </Tooltip>
                          )}
                        />
                        {expandedTags[i] && (
                          <Button
                            type="link"
                            size="small"
                            onClick={() => toggleTagExpand(i)}
                            style={{ color: themeColor }}
                          >
                            Collapse Tags
                          </Button>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0">
                      <Button
                        type="text"
                        icon={<RiDeleteBin5Line className="mc-delete-icon" />}
                        onClick={() => {
                          const updated = [...(formData.options || [])];
                          updated.splice(i, 1);
                          handleFormChange(
                            "options",
                            JSON.parse(JSON.stringify(updated)),
                          );
                        }}
                      />
                    </div>
                  </div>
                  {i < (formData?.options || []).length - 1 && (
                    <Divider className="mc-divider" />
                  )}
                </React.Fragment>
              ))}
              <Button
                type="dashed"
                block
                icon={<PlusOutlined />}
                onClick={() =>
                  handleFormChange("options", [
                    ...(formData.options || []),
                    { id: Date.now(), digit: "", action: "", tags: [] },
                  ])
                }
                className="mt-2"
                style={{ color: themeColor, borderColor: themeColor }}
              >
                Add Option
              </Button>
            </div>

            <div className="node-config-setting-box">
              <div>
                <Text>Node Setting</Text>
              </div>
              <div className="mc-flex-center" style={{ gap: "8px" }}>
                <Text>Enable Barge-in</Text>
                <Switch
                  size="small"
                  checked={formData?.bargin || false}
                  onChange={(checked) => handleFormChange("bargin", checked)}
                />
              </div>
            </div>

            <div className="mc-param-row">
              <CustomSelect
                label="Select Parameter"
                placeholder="Select Parameter"
                className="mc-param-select pc-full-width"
                value={dropdownValue}
                onChange={(value: any) => {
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
                      (opt) => opt.value === value,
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
                }}
                allowClear
                options={[
                  ...nodePropertiesOptions
                    .filter((opt) => !usedKeys.has(opt.label))
                    .map((opt) => ({
                      label: opt.label,
                      value: opt.value,
                    })),
                  {
                    label: (
                      <span style={{ color: themeColor }}>
                        ➕ Add Custom Property
                      </span>
                    ),
                    value: "_custom",
                  },
                ]}
              />
            </div>

            {fields.length > 0 && (
              <Form form={form} component={false} className="mc-mb-20">
                <Table
                  components={{ body: { cell: EditableCell } }}
                  bordered
                  dataSource={fields.map((f: any) => ({
                    key: f.field,
                    field: f.field,
                    value: f.value,
                    type: f.type,
                    ...f,
                  }))}
                  columns={mergedColumns as any}
                  pagination={false}
                  size="small"
                  rowKey="field"
                />
              </Form>
            )}

            <div className="flex flex-col">
              <CustomSelect
                label="Tags"
                mode="tags"
                className="pc-full-width"
                placeholder="Add custom tags"
                value={formData.menuNodeTags || []}
                onChange={(tags: any) => handleFormChange("menuNodeTags", tags)}
                options={[]}
                maxTagCount={expandedMenuNodeTags ? undefined : 5}
                maxTagPlaceholder={(omitted: any) => (
                  <Tooltip
                    title={omitted
                      .map(({ label, value }: any) => label || value)
                      .join(", ")}
                  >
                    <Button
                      type="link"
                      size="small"
                      className="pc-tag-more-btn"
                      onClick={() => setExpandedMenuNodeTags(true)}
                    >
                      {`+${omitted.length} more`}
                    </Button>
                  </Tooltip>
                )}
              />
              {expandedMenuNodeTags && (
                <Button
                  type="link"
                  size="small"
                  onClick={() => setExpandedMenuNodeTags(false)}
                  style={{ color: themeColor }}
                >
                  Collapse Tags
                </Button>
              )}
            </div>
          </div>
        </TabPane>

        <TabPane
          tab={
            <span>
              No input{" "}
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
                <Text strong>No Input</Text>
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
                className="pc-full-width"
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
                flow_id={flow_id || globalSettings?.flow_id}
                workspace_id={workspace_id}
              />
            )}
          </Form>
        </TabPane>

        <TabPane
          tab={
            <span>
              No match{" "}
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
                className="pc-full-width"
                options={[
                  { label: "Audio Library", value: "wav" },
                  { label: "Text-to-Speech", value: "tts" },
                ]}
              />
            </div>
            {formData.noMatchType && (
              <NoMatchSection
                key={`noMatch-${formData.noMatchType}`}
                formData={formData}
                handleFormChange={handleFormChange}
                wavFiles={wavFiles}
                globalSettings={globalSettings}
                flow_id={flow_id || globalSettings?.flow_id}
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
                className="pc-full-width"
                options={[
                  { label: "Audio Library", value: "wav" },
                  { label: "Text-to-Speech", value: "tts" },
                ]}
              />
            </div>
            {formData.maxTriesType && (
              <MaxTriesSection
                key={`maxTries-${formData.maxTriesType}`}
                formData={formData}
                handleFormChange={handleFormChange}
                wavFiles={wavFiles}
                globalSettings={globalSettings}
                flow_id={flow_id || globalSettings?.flow_id}
                workspace_id={workspace_id}
              />
            )}
          </Form>
        </TabPane>
      </Tabs>

      <NodePropertyModal
        visible={showPropertyModal}
        onCancel={() => {
          setShowPropertyModal(false);
          setEditingProperty(null);
          setDropdownValue(undefined);
        }}
        onSave={(propertyData: any) => {
          if (
            editingProperty?.isEditing &&
            typeof editingProperty.index === "number"
          ) {
            const { index } = editingProperty;
            const updated = [...fields];
            updated[index] = propertyData;
            handleFormChange("menuFields", updated);
          } else {
            handleFormChange("menuFields", [...fields, propertyData]);
          }
          setShowPropertyModal(false);
          setEditingProperty(null);
          setDropdownValue(undefined);
        }}
        isEditing={editingProperty?.isEditing || false}
        initialData={editingProperty?.initialData || {}}
        nodePropertiesOptions={nodePropertiesOptions}
        usedKeys={usedKeys}
        themeColor={themeColor}
      />
    </div>
  );
}
