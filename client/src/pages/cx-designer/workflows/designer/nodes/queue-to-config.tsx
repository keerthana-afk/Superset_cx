import React, {
  useState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from "react";
import {
  Form,
  Select,
  Button,
  Typography,
  Table,
  Space,
  Alert,
  Divider,
  Tooltip,
} from "antd";
import { EditOutlined, PlusOutlined } from "@ant-design/icons";
import { RiDeleteBin5Line } from "react-icons/ri";
import { useQuery } from "@apollo/client";
import { GET_SKILLS } from "../../../../../core/data/queries/cx-designer/skills-callbacks";
import { GET_NODE_PROPERTIES } from "../../../../../core/data/queries/workflow-module";
import TemplateForm from "../../../templates/form";
import {
  GET_NODE_DICTIONARIES,
  UPSERT_NODE_DICTIONARY,
} from "../../../../../core/data/queries/cx-designer/skills-callbacks";
import { useMutation } from "@apollo/client";
import CommonModal from "../../../../../common/modal";
import PropertyModal from "../properties/property-modal";
import CustomInput from "../../../../../common/input";
import CustomSelect from "../../../../../common/select";

const { Text } = Typography;
const { Option } = Select;

interface QueueToConfigProps {
  formData: {
    nodeName?: string;
    nodeDescription?: string;
    skill?: string;
    priority?: number;
    action?: string;
    nodeTags?: string[];
    eventVariables?: Field[];
    templateId?: string | number;
    [key: string]: any;
    turboDark?: boolean;
  };
  handleFormChange: (key: string, value: any) => void;
  nameError?: string;
  isTurboDark?: boolean;
  wavFiles?: any;
  apiTestResponse?: any;
  setApiTestResponse?: any;
  flow_id?: any;
  workspace_id?: any;
  globalSettings?: any;
  themeColor?: any;
  workflowType?: number;
}

interface EventOption {
  value: string;
  label?: string;
  property_type: string;
  property?: string;
}

interface EditingProperty {
  index: number;
}

interface NodePropertyOption {
  label: string;
  value: string;
  property_type: string;
  property_value?: string;
  property?: string;
  property_description?: string;
  [key: string]: any;
}

interface Field {
  field: string;
  value: any;
  type: string;
  source?: string;
}

export default function QueueToConfig({
  formData,
  handleFormChange,
  nameError,
  workspace_id,
  globalSettings,
  themeColor,
  workflowType,
  isTurboDark,
}: QueueToConfigProps) {
  const [expandedTags, setExpandedTags] = useState(false);
  const [eventFields, setEventFields] = useState<Field[]>(
    formData?.eventVariables || [],
  );

  const [eventProperty, setEventProperty] = useState({
    selectedField: "",
    value: "",
    customFieldName: "",
    isCustomMode: false,
  });

  const [upsertNodeDictionary] = useMutation(UPSERT_NODE_DICTIONARY);

  const [showCustomModal, setShowCustomModal] = useState(false);
  const [editingProperty, setEditingProperty] =
    useState<EditingProperty | null>(null);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState(
    formData?.templateId ? String(formData.templateId) : null,
  );
  const [editingTemplate, setEditingTemplate] = useState<any>(null);
  const { data: skillsData } = useQuery(GET_SKILLS, {
    variables: {
      limit: 1000,
      offset: 0,
    },
  });

  const { data: nodePropertiesData, error: propertiesError } = useQuery(
    GET_NODE_PROPERTIES,
    {
      variables: {
        limit: 1000,
      },
      fetchPolicy: "network-only",
    },
  );

  const { data: templateData, refetch: refetchTemplates } = useQuery(
    GET_NODE_DICTIONARIES,
    {
      variables: {
        searchText: "agnocon.event",
        limit: 100,
        offset: 0,
      },
      fetchPolicy: "network-only",
      onError: (error) => {
        console.error("Error fetching templates:", error);
      },
    },
  );
  const eventOptions = useMemo<EventOption[]>(() => {
    if (!nodePropertiesData) return [];
    return (nodePropertiesData?.getNodeProperties?.nodeProperties || []).filter(
      (prop: any) =>
        prop.property_type === "agnocon.event" &&
        prop.value &&
        prop.value.trim() !== "",
    );
  }, [nodePropertiesData]);

  const nodePropertiesOptions = useMemo<NodePropertyOption[]>(() => {
    const allProperties = (
      nodePropertiesData?.getNodeProperties?.nodeProperties || []
    ).map((opt: any) => ({
      ...opt,
      label: opt.property_label || opt.label || opt.property,
      value: opt.property || opt.value,
    }));
    return allProperties.filter(
      (prop: any) => prop.property_type === "agnocon.event",
    );
  }, [nodePropertiesData]);

  const templates = useMemo(() => {
    return (
      templateData?.nodeDictionaries?.nodeDictionaries ??
      templateData?.nodeDictionaries?.list ??
      []
    );
  }, [templateData]);

  const { BUILTIN_KEYS, BUILTIN_MAP, KEY_TO_DESC_MAP } = useMemo(() => {
    const keys = new Set();
    const map = new Map();
    const descMap = new Map();
    nodePropertiesOptions.forEach((f: any) => {
      keys.add(f.label);
      map.set(f.label, f.property || f.label);
      if (f.property_description) {
        descMap.set(f.label, f.property_description);
      }
    });
    return {
      BUILTIN_KEYS: keys,
      BUILTIN_MAP: map,
      VALUE_TO_LABEL_MAP: map,
      KEY_TO_DESC_MAP: descMap,
    };
  }, [nodePropertiesOptions]);

  const skillOptions = React.useMemo(() => {
    if (skillsData?.skills?.list) {
      return skillsData.skills.list.map((skill: { name: any; id: any }) => ({
        label: skill.name,
        value: String(skill.id),
      }));
    }
    return [];
  }, [skillsData]);
  const normalizeValue = (value: string | boolean, type: string) => {
    if (type === "boolean") return value === true || value === "true";
    if (type === "array") {
      if (Array.isArray(value)) return value;
      if (typeof value === "string") {
        try {
          return JSON.parse(value);
        } catch {
          return [];
        }
      }
      return value || [];
    }
    if (type === "json") {
      if (typeof value === "object" && value !== null) return value;
      if (typeof value === "string") {
        try {
          return JSON.parse(value);
        } catch {
          return {};
        }
      }
      return value || {};
    }
    return value ?? "";
  };

  const mergeTemplateFields = (existing: any[], templateFields: any[]) => {
    return [...existing, ...templateFields];
  };

  const applyTemplate = useCallback(
    (templateId: any, sourceTemplates?: any[]) => {
      const templatesToUse = sourceTemplates || templates;
      const template = templatesToUse.find(
        (t: any) => String(t.id) === String(templateId),
      );
      if (!template || !template.content) return;

      const templateEvents: any[] = [];
      const allProperties =
        nodePropertiesData?.getNodeProperties?.nodeProperties || [];

      let content = template.content;
      if (typeof content === "string") {
        try {
          content = JSON.parse(content);
        } catch (e) {
          console.error("Failed to parse template content", e);
          content = [];
        }
      }

      if (!Array.isArray(content)) content = [];

      content.forEach(
        (item: {
          label: any;
          property?: any;
          property_value: any;
          data_type: any;
          property_type: string;
        }) => {
          const itemLabel = item.label || item.property;
          const defaultProp = allProperties.find(
            (p: any) => p.label === itemLabel,
          );
          const defaultValue = defaultProp?.property_value || "";

          const rawValue = item.property_value || defaultValue;

          const fieldObj = {
            field: itemLabel,
            value: normalizeValue(rawValue, item.data_type),
            type: item.data_type || "string",
            source: "template",
          };

          if (item.property_type === "agnocon.event") {
            templateEvents.push(fieldObj);
          }
        },
      );

      const manualOnly = eventFields.filter((f) => f.source !== "template");
      const proposedEvents = mergeTemplateFields(manualOnly, templateEvents);

      setEventFields(proposedEvents);

      setSelectedTemplateId(String(templateId));
      handleFormChange("templateId", String(templateId));
    },
    [templates, nodePropertiesData, eventFields, handleFormChange],
  );

  const lastAppliedContentRef = useRef<string | null>(null);

  useEffect(() => {
    const templateId = formData?.templateId;
    if (templateId && templates.length > 0) {
      const template = templates.find(
        (t: any) => String(t.id) === String(templateId),
      );
      if (template && template.content !== lastAppliedContentRef.current) {
        applyTemplate(templateId, templates);
        lastAppliedContentRef.current = template.content;
      }
    } else if (!templateId) {
      lastAppliedContentRef.current = null;
    }
  }, [templates, formData?.templateId, applyTemplate]);

  const handleDelete = useCallback(
    (index: number) => {
      const updated = [...eventFields];
      updated.splice(index, 1);
      setEventFields(updated);
      handleFormChange("eventVariables", updated);
    },
    [eventFields, handleFormChange],
  );

  const columns = useMemo(
    () => [
      {
        title: "Property Value",
        dataIndex: "field",
        key: "field",
        render: (_: any, record: { field: any }) => {
          const label = BUILTIN_MAP.get(record.field) || record.field;
          const desc = KEY_TO_DESC_MAP.get(record.field);
          if (desc) {
            return (
              <Tooltip title={desc}>
                <Text>{label}</Text>
              </Tooltip>
            );
          }
          return <Text>{label}</Text>;
        },
      },
      {
        title: "Value",
        dataIndex: "value",
        key: "value",
        render: (_: any, record: { value: any; field: any; type: string }) => {
          let displayValue = record.value;

          if (String(displayValue || "").toLowerCase() === "n/a") {
            displayValue = BUILTIN_MAP.get(record.field) || record.field;
          }

          let stringValue = "";
          if (typeof displayValue === "object" && displayValue !== null) {
            stringValue = JSON.stringify(displayValue);
          } else {
            stringValue = String(displayValue ?? "");
          }

          const shouldTruncate = stringValue.length > 25;
          const displayStr = shouldTruncate
            ? stringValue.substring(0, 22) + "..."
            : stringValue;

          return shouldTruncate ? (
            <Tooltip title={stringValue}>
              <Text style={{ maxWidth: 200 }}>{displayStr}</Text>
            </Tooltip>
          ) : (
            <Text style={{ maxWidth: 200 }}>{displayStr}</Text>
          );
        },
      },
      {
        title: "Action",
        key: "action",
        width: 120,
        align: "center" as const,
        render: (_: any, __: { field: string }, index: any) => {
          return (
            <Space>
              <Button
                icon={<EditOutlined />}
                type="text"
                onClick={() => {
                  setEditingProperty({ index });
                  setShowCustomModal(true);
                }}
              />
              <Button
                icon={<RiDeleteBin5Line className="pc-delete-icon" />}
                type="text"
                onClick={() => handleDelete(index)}
              />
            </Space>
          );
        },
      },
    ],
    [BUILTIN_MAP, handleDelete, KEY_TO_DESC_MAP],
  );
  useEffect(() => {
    if (formData?.templateId && templates.length) {
      setSelectedTemplateId(String(formData.templateId));
    }
  }, [formData?.templateId, templates]);

  useEffect(() => {
    handleFormChange("eventVariables", eventFields);
  }, [eventFields, handleFormChange]);

  useEffect(() => {
    if (!showCustomModal) {
      if (eventProperty.selectedField === "custom") {
        setEventProperty((prev) => ({
          ...prev,
          selectedField: "",
          isCustomMode: false,
        }));
      }
    }
  }, [eventProperty.selectedField, showCustomModal]);

  const handleSkillChange = (value: any) => {
    handleFormChange("skill", value || null);
    const selectedSkill = skillsData?.skills?.list?.find(
      (skill: { id: any }) => String(skill.id) === String(value),
    );

    if (selectedSkill) {
      handleFormChange("skillName", selectedSkill.name);
      handleFormChange("skill_id", String(selectedSkill.number || ""));
    } else {
      handleFormChange("skillName", "");
      handleFormChange("skill_id", "");
    }
  };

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
  const addItemDirectly = (
    fieldValue: string,
    isCustom = false,
    customName = "",
  ) => {
    const label = BUILTIN_MAP.get(fieldValue) || fieldValue;

    const opt = nodePropertiesOptions.find((o) => o.label === fieldValue);
    const defaultVal = opt ? opt.property_value : "";

    const newField: Field = {
      field: isCustom ? customName : label,
      value: defaultVal || "",
      type: "agnocon.event",
      source: "manual",
    };

    setEventFields((prev) => [newField, ...prev]);

    setEventProperty({
      selectedField: "",
      value: "",
      customFieldName: "",
      isCustomMode: false,
    });
  };
  const renderAddSection = () => {
    const currentOptions = nodePropertiesOptions;

    const handleInputChange = (key: string, value: any) => {
      setEventProperty((prev) => ({ ...prev, [key]: value }));
    };

    return (
      <div className="node-config-add-section">
        <Space className="node-config-add-row">
          <Select
            className="node-config-select-variable"
            placeholder="Select event"
            value={eventProperty.selectedField || null}
            onChange={(val) => {
              if (val === "custom") {
                handleInputChange("selectedField", val);
                handleInputChange("isCustomMode", true);
                handleInputChange("customFieldName", "");
                setShowCustomModal(true);
              } else {
                addItemDirectly(val);
              }
            }}
            showSearch
            optionFilterProp="children"
          >
            <Option value="custom">
              <Space>
                <PlusOutlined />
                Add Custom Variable
              </Space>
            </Option>
            {currentOptions.map((opt) => (
              <Option key={opt.value} value={opt.label}>
                {opt.property || opt.label}
              </Option>
            ))}
          </Select>

          <div className="node-config-select-template-wrapper">
            <Select
              className="node-config-select-template"
              placeholder="Select Template"
              value={selectedTemplateId}
              optionLabelProp="label"
              onChange={(val) => {
                if (val) {
                  applyTemplate(val);
                }
              }}
              allowClear
              showSearch
              filterOption={(input: any, option: any) => {
                return (option?.label || "")
                  .toLowerCase()
                  .includes(input.toLowerCase());
              }}
              dropdownRender={(menu) => (
                <>
                  <Button
                    type="text"
                    icon={<PlusOutlined />}
                    onClick={() => {
                      setEditingTemplate(null);
                      setShowTemplateModal(true);
                    }}
                    className="node-config-template-create-btn"
                  >
                    Create New Template
                  </Button>
                  <Divider className="node-config-divider" />
                  {menu}
                </>
              )}
            >
              {templates
                .filter((t: any) => {
                  const currentChannel =
                    Number(workflowType) === 2 ? "digital" : "voice";
                  const matchesChannel =
                    t.channel?.toLowerCase() === currentChannel;
                  const matchesType = t.type?.toLowerCase() === "agnocon.event";
                  return matchesChannel && matchesType;
                })
                .map((t: any) => (
                  <Option key={t.id} value={String(t.id)} label={t.name}>
                    <div
                      className="flex justify-between items-center w-full"
                      style={{ gap: "8px" }}
                    >
                      <Text
                        ellipsis={{ tooltip: t.name }}
                        style={{ flex: 1, marginBottom: 0 }}
                      >
                        {t.name}
                      </Text>
                    </div>
                  </Option>
                ))}
            </Select>
          </div>
        </Space>
      </div>
    );
  };

  if (propertiesError) {
    return (
      <Alert
        message="Error loading properties"
        description={propertiesError.message}
        type="error"
        showIcon
      />
    );
  }

  return (
    <div className="p-2 event-handler-node-container">
      <Form layout="vertical" className="pc-full-width">
        <div className="flex flex-col gap-3">
          <CustomInput
            label="Name"
            value={safeRender(formData?.nodeName, "")}
            onChange={(e: any) => handleFormChange("nodeName", e.target.value)}
            placeholder="Enter name"
            error={nameError}
            isRequired={true}
          />

          <CustomInput
            label="Description"
            type="textarea"
            rows={3}
            value={safeRender(formData?.nodeDescription, "")}
            onChange={(e: any) =>
              handleFormChange("nodeDescription", e.target.value)
            }
            placeholder="Enter Description"
          />

          <CustomSelect
            label="Skill"
            className="pc-full-width"
            value={formData.skill || undefined}
            placeholder="Select the required skill group for routing"
            onChange={(value: any) => {
              if (value) {
                handleSkillChange(value);
              } else {
                handleFormChange("skill", null);
                handleFormChange("skillName", "");
              }
            }}
            options={skillOptions}
            showSearch
            allowClear
          />

          <CustomSelect
            label="Priority"
            className="pc-full-width"
            value={formData.priority ?? undefined}
            placeholder="Set the task priority from 0 (lowest) to 9 (highest)"
            onChange={(value: any) => handleFormChange("priority", value)}
            options={[...Array(10).keys()].map((num) => ({
              label: String(num),
              value: num,
            }))}
          />

          <CustomSelect
            label="Action"
            className="pc-full-width"
            value={formData.action || undefined}
            placeholder="Select the action to perform on the queue"
            onChange={(value: any) => handleFormChange("action", value)}
            options={[
              { label: "Set", value: "Set" },
              { label: "Update", value: "Update" },
            ]}
          />
        </div>

        <Divider />
        <Text strong style={{ display: "block", marginBottom: 16 }}>
          Events & Configuration
        </Text>

        {renderAddSection()}

        <Table
          dataSource={eventFields}
          columns={columns}
          pagination={{ pageSize: 5 }}
          rowKey={(_, index) => String(index)}
          size="small"
        />

        <Divider />

        <CustomSelect
          label="Tags"
          className="pc-full-width"
          mode="tags"
          open={false}
          showSearch={false}
          suffixIcon={null}
          placeholder="Add custom tags"
          value={formData?.nodeTags || []}
          onChange={(tags: any) => handleFormChange("nodeTags", tags)}
          options={[]}
          maxTagCount={expandedTags ? undefined : 5}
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
                onClick={() => setExpandedTags(true)}
              >
                {`+${omitted.length} more`}
              </Button>
            </Tooltip>
          )}
        />
        {expandedTags && (
          <Button
            type="link"
            size="small"
            onClick={() => setExpandedTags(false)}
          >
            Collapse Tags
          </Button>
        )}
      </Form>

      <CommonModal
        title={editingTemplate ? "Edit Template" : "Create Template"}
        isOpen={showTemplateModal}
        onClose={() => {
          setShowTemplateModal(false);
          setEditingTemplate(null);
        }}
        customFooter={null}
        width={1400}
        view={
          <TemplateForm
            id={editingTemplate?.id}
            name={editingTemplate?.name}
            type={editingTemplate?.type || "agnocon.event"}
            channel={
              editingTemplate?.channel ||
              (Number(workflowType) === 2 ? "digital" : "voice")
            }
            disableType={true}
            disableChannel={true}
            content={
              typeof editingTemplate?.content === "string"
                ? JSON.parse(editingTemplate?.content || "[]")
                : editingTemplate?.content || []
            }
            handleSubmit={async (formDataToSubmit: any) => {
              const response = await upsertNodeDictionary({
                variables: {
                  type: "agnocon.event",
                  name: formDataToSubmit.name || "unknown",
                  content:
                    typeof formDataToSubmit.content === "string"
                      ? JSON.parse(formDataToSubmit.content)
                      : formDataToSubmit.content || [],
                  channel: "voice",
                },
              });

              const success = !!response?.data?.upsertNodeDictionary?.success;

              if (success) {
                const editedId =
                  editingTemplate?.id ||
                  response?.data?.upsertNodeDictionary?.id;
                setShowTemplateModal(false);
                setEditingTemplate(null);
                const { data: refreshedData } = await refetchTemplates();
                const updatedTemplates =
                  refreshedData?.nodeDictionaries?.list ?? [];

                const templateIdToApply =
                  editedId ||
                  updatedTemplates.find(
                    (t: any) => t.name === formDataToSubmit.name,
                  )?.id;

                if (templateIdToApply) {
                  applyTemplate(templateIdToApply, updatedTemplates);
                }
              }

              return success;
            }}
            canEdit={true}
            handleClose={() => {
              setShowTemplateModal(false);
              setEditingTemplate(null);
            }}
          />
        }
      />

      <PropertyModal
        visible={showCustomModal}
        existingKeys={eventFields.map((f) => f.field)}
        nodePropertiesOptions={nodePropertiesOptions}
        onCancel={() => {
          setShowCustomModal(false);
          setEditingProperty(null);
        }}
        isEditing={editingProperty !== null}
        propertyType="Event"
        isCustom={
          editingProperty !== null
            ? !BUILTIN_KEYS.has(eventFields[editingProperty.index].field)
            : eventProperty.isCustomMode
        }
        initialData={
          editingProperty !== null
            ? eventFields[editingProperty.index]
            : {
                field:
                  eventProperty.selectedField === "custom"
                    ? ""
                    : eventProperty.selectedField,
                value: eventProperty.value,
                type: "string",
                label: BUILTIN_MAP.get(eventProperty.selectedField),
              }
        }
        onSave={(updated) => {
          if (editingProperty !== null) {
            const { index } = editingProperty;
            const list = [...eventFields];
            list[index] = { ...list[index], ...updated };
            setEventFields(list);
            setEditingProperty(null);
          } else {
            setEventProperty({ ...eventProperty, value: updated.value });
            setEventFields([
              {
                field: updated.field,
                value: updated.value,
                type: updated.type,
                source: "manual",
              },
              ...eventFields,
            ]);
          }
          setShowCustomModal(false);
        }}
      />
    </div>
  );
}
