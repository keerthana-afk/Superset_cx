/* eslint-disable @typescript-eslint/no-unused-vars */
import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Form,
  Button,
  Typography,
  Table,
  Space,
  Switch,
  Tabs,
  message,
  Divider,
  Tooltip,
} from "antd";
import { EditOutlined, PlusOutlined } from "@ant-design/icons";
import { useRef } from "react";
import { RiDeleteBin5Line } from "react-icons/ri";
import { GET_LANGUAGES } from "../../../../../core/data/queries/uploads";
import { useQuery } from "@apollo/client";
import { GET_NODE_PROPERTIES } from "../../../../../core/data/queries/workflow-module";
import { GET_AUDIO_GROUPS_OPTIONS } from "../../../../../core/data/queries/audio-groups";
import { GET_NODE_DICTIONARIES } from "../../../../../core/data/queries/node-dictionaries";
import PropertyModal from "../properties/property-modal";
import { getPropertyPlaceholderVal } from "../properties/placeholder-utils";
import TemplateForm from "../../../templates/form";
import { UPSERT_NODE_DICTIONARY } from "../../../../../core/data/queries/node-dictionaries";
import { useMutation } from "@apollo/client";
import CommonModal from "../../../../../common/modal";
import CustomSelect from "../../../../../common/select";

const { Text } = Typography;
const { TabPane } = Tabs;

interface PropertyConfigProps {
  formData: any;
  handleFormChange: (field: string | Record<string, any>, value?: any) => void;
  wavFiles?: any[];
  nameError?: string;
  flow_id?: string;
  globalSettings?: any;
  isTurboDark?: boolean;
  themeColor?: string;
  workflowType?: number;
  workspace_id?: any;
}

interface Language {
  id: string;
  name: string;
  language_code: string;
}

interface EditingProperty {
  index: number;
  isCall: boolean;
}

interface NodePropertyOption {
  label: string;
  value: string;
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

export default function PropertyConfig({
  formData = {},
  handleFormChange = () => {},
  globalSettings,
  isTurboDark,
  themeColor,
  workflowType,
  workspace_id,
  flow_id,
}: PropertyConfigProps) {
  const [isCallVariable, setIsCallVariable] = useState(false);

  const globalFields = useMemo(() => formData?.dynamicFields || [], [formData]);
  const sessionFields = useMemo(
    () => formData?.callVariables || [],
    [formData],
  );

  const [upsertNodeDictionary] = useMutation(UPSERT_NODE_DICTIONARY);

  const [globalProperty, setGlobalProperty] = useState({
    selectedField: "",
    value: "",
    customFieldName: "",
    isCustomMode: false,
  });

  const [sessionProperty, setSessionProperty] = useState({
    selectedField: "",
    value: "",
    customFieldName: "",
    isCustomMode: false,
  });

  const [searchText, setSearchText] = useState("");

  const [languages, setLanguages] = useState<Language[]>([]);
  const [expandedLanguages, setExpandedLanguages] = useState(false);
  const [settingsType, setSettingsType] = useState(
    () => formData?.settingsType || "",
  );
  const [activeTab, setActiveTab] = useState("Global");
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [editingProperty, setEditingProperty] =
    useState<EditingProperty | null>(null);
  const [editingTemplate, setEditingTemplate] = useState<any>(null);
  const [modalIsCallVariable, setModalIsCallVariable] = useState(false);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [diffModalVisible, setDiffModalVisible] = useState(false);
  const [pendingTemplate, setPendingTemplate] = useState<{
    id: any;
    name: string;
    global: any[];
    session: any[];
  } | null>(null);
  const { data: templateData, refetch: refetchTemplates } = useQuery(
    GET_NODE_DICTIONARIES,
    {
      variables: {
        limit: 100,
        offset: 0,
        searchText: null,
        type: null,
        channel: "voice",
        orderBy: "created_at",
        orderDirection: "DESC",
      },
      fetchPolicy: "network-only",
      onError: (error) => {
        console.error("Error fetching templates:", error);
      },
    },
  );
  const templates = useMemo(() => {
    return templateData?.nodeDictionaries?.nodeDictionaries ?? [];
  }, [templateData]);

  const mergeTemplateFields = (existing: any[], templateFields: any[]) => {
    const existingFields = new Set(existing.map((f) => f.field));
    const uniqueTemplateFields = templateFields.filter(
      (f) => !existingFields.has(f.field),
    );
    return [...existing, ...uniqueTemplateFields];
  };

  const normalizeValue = (value: string | boolean, type: string) => {
    if (type === "boolean") {
      return value === true || value === "true";
    }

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

  useQuery(GET_LANGUAGES, {
    variables: { limit: null, offset: 0 },
    fetchPolicy: "network-only",
    onCompleted: (data) => {
      setLanguages(data.languages?.languages || []);
    },
  });

  const { data } = useQuery(GET_AUDIO_GROUPS_OPTIONS, {
    fetchPolicy: "network-only",
  });

  const audioGroupOptions = useMemo(() => {
    return data?.audioGroups?.audioGroups || [];
  }, [data]);

  const { data: nodePropertiesData } = useQuery(GET_NODE_PROPERTIES, {
    variables: {
      propertyType: null,
      // Do NOT pass channel here: the server filters by exact match (channel = 'voice'),
      // but default node_property rows have channel = null and would be excluded.
      // Channel filtering is applied on the frontend when building the dropdown options.
    },
    fetchPolicy: "network-only",
  });

  const nodePropertiesOptions = useMemo<NodePropertyOption[]>(() => {
    const allProperties =
      nodePropertiesData?.getNodeProperties?.nodeProperties || [];

    if (activeTab === "Global") {
      return allProperties.filter(
        (prop: { property_type: string }) =>
          prop.property_type?.toLowerCase() === "global" ||
          prop.property_type?.toLowerCase() === "both",
      );
    } else {
      return allProperties.filter(
        (prop: { property_type: string }) =>
          prop.property_type?.toLowerCase() === "session" ||
          prop.property_type?.toLowerCase() === "both",
      );
    }
  }, [nodePropertiesData, activeTab]);

  const {
    BUILTIN_KEYS,
    BUILTIN_MAP,
    VALUE_TO_LABEL_MAP,
    KEY_TO_LABEL_MAP,
    KEY_TO_DESC_MAP,
  } = useMemo(() => {
    const keys = new Set();
    const map = new Map();
    const keyToLabelMap = new Map();
    const keyToDescMap = new Map();

    nodePropertiesOptions.forEach((f: any) => {
      const key = f.property;
      const label = f.property_label || f.property;
      keys.add(key);
      map.set(key, label);
      keyToLabelMap.set(label, f.property || label);
      if (f.property_description) {
        keyToDescMap.set(label, f.property_description);
      }
    });

    return {
      BUILTIN_KEYS: keys,
      BUILTIN_MAP: map,
      VALUE_TO_LABEL_MAP: map,
      KEY_TO_LABEL_MAP: keyToLabelMap,
      KEY_TO_DESC_MAP: keyToDescMap,
    };
  }, [nodePropertiesOptions]);

  const TOGGLE_KEYS = useMemo(
    () => new Set(["retryCumulative", "bargeIn"]),
    [],
  );

  const usedKeys = useMemo(() => {
    const globalKeys = globalFields.map((f: { field: any }) => f.field);
    const sessionKeys = sessionFields.map((f: { field: any }) => f.field);
    return new Set([...globalKeys, ...sessionKeys]);
  }, [globalFields, sessionFields]);

  const applyTemplate = useCallback(
    (templateId: any, isSession: boolean, sourceTemplates?: any[]) => {
      const templatesToUse = sourceTemplates || templates;
      const template = templatesToUse.find(
        (t: any) => String(t.id) === String(templateId),
      );
      if (!template || !template.content) return;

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

      const templateGlobals: any[] = [];
      const templateSessions: any[] = [];

      const allProperties =
        nodePropertiesData?.getNodeProperties?.nodeProperties || [];

      content.forEach((item: any) => {
        const itemLabel = item.label || item.property || item.field;
        const defaultProp = allProperties.find(
          (p: any) => (p.property_label || p.property) === itemLabel,
        );
        const defaultValue = defaultProp?.property_value || "";
        const rawValue = item.property_value ?? item.value ?? defaultValue;

        const fieldObj = {
          field: itemLabel,
          value: normalizeValue(
            rawValue,
            item.data_type || item.type || "string",
          ),
          type: item.data_type || item.type || "string",
          source: "template",
        };

        // Use template.type to determine where this item goes (template-level type)
        const itemType = (
          item.property_type ||
          template.type ||
          ""
        ).toLowerCase();
        if (itemType === "global" || itemType === "both") {
          templateGlobals.push(fieldObj);
        }
        if (itemType === "session" || itemType === "both") {
          templateSessions.push(fieldObj);
        }
      });

      if (isSession) {
        const manualSessions = sessionFields.filter(
          (f: { source: string }) => f.source !== "template",
        );
        const proposedSessions = mergeTemplateFields(
          manualSessions,
          templateSessions,
        );
        handleFormChange("callVariables", proposedSessions);
        handleFormChange("sessionTemplateId", String(templateId));
      } else {
        const manualGlobals = globalFields.filter(
          (f: { source: string }) => f.source !== "template",
        );
        const proposedGlobals = mergeTemplateFields(
          manualGlobals,
          templateGlobals,
        );
        handleFormChange("dynamicFields", proposedGlobals);
        handleFormChange("globalTemplateId", String(templateId));
      }
    },
    [
      templates,
      nodePropertiesData,
      sessionFields,
      globalFields,
      handleFormChange,
    ],
  );

  // Removed auto-application of templates on mount/load to keep already-saved flows untouched when templates are edited.

  useEffect(() => {
    if (workflowType) {
      let derivedType = "";
      if (Number(workflowType) === 1) {
        derivedType = "IVR Flow Settings";
      }

      if (derivedType && settingsType !== derivedType) {
        setSettingsType(derivedType);
        handleFormChange("settingsType", derivedType);
      }
    }
  }, [workflowType, settingsType, handleFormChange]);

  useEffect(() => {
    const currentLanguages = formData?.languages || [];
    const currentLanguageCodes = currentLanguages.map((l: any) => l.code);
    const currentDefaultCode = formData?.defaultLanguage?.code;

    if (
      currentDefaultCode &&
      !currentLanguageCodes.includes(currentDefaultCode)
    ) {
      handleFormChange("defaultLanguage", null);
    }
  }, [formData?.languages, formData?.defaultLanguage, handleFormChange]);

  // Digital (WhatsApp) channel is not used in COJ — only IVR/Voice is supported

  useEffect(() => {
    if (!showCustomModal) {
      if (globalProperty.selectedField === "custom") {
        setGlobalProperty((prev) => ({
          ...prev,
          selectedField: "",
          isCustomMode: false,
        }));
      }

      if (sessionProperty.selectedField === "custom") {
        setSessionProperty((prev) => ({
          ...prev,
          selectedField: "",
          isCustomMode: false,
        }));
      }
    }
  }, [
    globalProperty.selectedField,
    sessionProperty.selectedField,
    showCustomModal,
  ]);

  // Scrub mismatching/imported template IDs from formData
  useEffect(() => {
    if (templates && templates.length > 0) {
      if (
        formData?.globalTemplateId &&
        isNaN(Number(formData.globalTemplateId))
      ) {
        handleFormChange("globalTemplateId", null);
      } else if (formData?.globalTemplateId) {
        const exists = templates.some(
          (t: any) => String(t.id) === String(formData.globalTemplateId),
        );
        if (!exists) handleFormChange("globalTemplateId", null);
      }

      if (
        formData?.sessionTemplateId &&
        isNaN(Number(formData.sessionTemplateId))
      ) {
        handleFormChange("sessionTemplateId", null);
      } else if (formData?.sessionTemplateId) {
        const exists = templates.some(
          (t: any) => String(t.id) === String(formData.sessionTemplateId),
        );
        if (!exists) handleFormChange("sessionTemplateId", null);
      }
    }
  }, [
    templates,
    formData?.globalTemplateId,
    formData?.sessionTemplateId,
    handleFormChange,
  ]);

  const handleAdd = () => {
    if (isCallVariable) {
      if (!sessionProperty.isCustomMode && !sessionProperty.selectedField)
        return;
      if (sessionProperty.isCustomMode && !sessionProperty.customFieldName)
        return;

      const isToggle = TOGGLE_KEYS.has(sessionProperty.selectedField);
      const newField = sessionProperty.isCustomMode
        ? {
            field: sessionProperty.customFieldName,
            value: sessionProperty.value,
            type: "string",
          }
        : {
            field:
              VALUE_TO_LABEL_MAP.get(sessionProperty.selectedField) ||
              sessionProperty.selectedField,
            value: isToggle ? false : sessionProperty.value,
            type: isToggle ? "boolean" : "string",
          };

      handleFormChange("callVariables", [newField, ...sessionFields]);

      setSessionProperty({
        selectedField: "",
        value: "",
        customFieldName: "",
        isCustomMode: false,
      });
    } else {
      if (!globalProperty.isCustomMode && !globalProperty.selectedField) return;
      if (globalProperty.isCustomMode && !globalProperty.customFieldName)
        return;

      const isToggle = TOGGLE_KEYS.has(globalProperty.selectedField);
      const isBuiltIn = BUILTIN_KEYS.has(globalProperty.selectedField);

      if (!globalProperty.isCustomMode && isBuiltIn && !isToggle) {
        if (!globalProperty.value || globalProperty.value.trim() === "") {
          message.error("Global built-in properties require a non-empty value");
          return;
        }
      }

      const newField = globalProperty.isCustomMode
        ? {
            field: globalProperty.customFieldName,
            value: globalProperty.value,
            type: "string",
            source: "manual",
          }
        : {
            field:
              VALUE_TO_LABEL_MAP.get(globalProperty.selectedField) ||
              globalProperty.selectedField,
            value: isToggle ? false : globalProperty.value,
            type: isToggle ? "boolean" : "string",
          };

      handleFormChange("dynamicFields", [newField, ...globalFields]);

      setGlobalProperty({
        selectedField: "",
        value: "",
        customFieldName: "",
        isCustomMode: false,
      });
    }
  };

  const handleDelete = useCallback(
    (index: number, isCall: any) => {
      const updated = isCall ? [...sessionFields] : [...globalFields];
      updated.splice(index, 1);

      if (isCall) {
        handleFormChange("callVariables", updated);
      } else {
        handleFormChange("dynamicFields", updated);
      }
    },
    [sessionFields, globalFields, handleFormChange],
  );

  const makeColumns = useCallback(
    (isCall: boolean) => [
      {
        title: "Property Value",
        dataIndex: "field",
        key: "field",
        render: (_: any, record: { field: any }) => {
          const label = KEY_TO_LABEL_MAP.get(record.field) || record.field;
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
        render: (
          value: any,
          record: { field: string; type: string; subtype?: string },
        ) => {
          const isToggle = TOGGLE_KEYS.has(record.field);
          const isCustomSessionProperty = isCall && record.type === "boolean";

          if (isToggle) return <Switch checked={value} disabled />;
          if (isCustomSessionProperty)
            return <Text>{value ? "true" : "false"}</Text>;

          // Placeholder when empty
          const isEmpty =
            value === undefined ||
            value === null ||
            value === "" ||
            (Array.isArray(value) && value.length === 0);

          if (isEmpty) {
            let fieldType = record.type;
            const fieldSubtype = record.subtype;
            if (
              record.field === "AudioLibrarySource" ||
              record.field === "StandardAudioLibrarySource"
            ) {
              fieldType = "array";
            }

            const placeholder = getPropertyPlaceholderVal(
              record.field,
              fieldType,
              fieldSubtype,
              nodePropertiesOptions,
            );

            const shouldTruncatePlaceholder = placeholder.length > 20;
            const displayPlaceholder = shouldTruncatePlaceholder
              ? placeholder.substring(0, 17) + "..."
              : placeholder;

            const content = (
              <Text type="secondary" className="italic opacity-60 pc-truncate">
                eg: {displayPlaceholder}
              </Text>
            );

            return shouldTruncatePlaceholder ? (
              <Tooltip title={placeholder}>{content}</Tooltip>
            ) : (
              content
            );
          }

          let stringValue = "";
          if (typeof value === "object" && value !== null) {
            stringValue = JSON.stringify(value);
          } else {
            stringValue = String(value ?? "");
          }

          const shouldTruncate = stringValue.length > 25;
          const displayStr = shouldTruncate
            ? stringValue.substring(0, 22) + "..."
            : stringValue;

          return shouldTruncate ? (
            <Tooltip title={stringValue}>
              <Text className="pc-truncate">{displayStr}</Text>
            </Tooltip>
          ) : (
            <Text>{displayStr}</Text>
          );
        },
      },
      {
        title: "Action",
        key: "action",
        width: 120,
        align: "center" as const,
        render: (_: any, __: { field: string }, index: any) => {
          const isToggle = TOGGLE_KEYS.has(__.field);
          const isCustom = !BUILTIN_KEYS.has(__.field);

          if (isToggle && !isCustom) {
            return (
              <Space>
                <Button icon={<EditOutlined />} type="text" disabled />
                <Button
                  icon={<RiDeleteBin5Line />}
                  type="text"
                  danger
                  onClick={() => handleDelete(index, isCall)}
                />
              </Space>
            );
          }

          return (
            <Space>
              <Button
                icon={<EditOutlined />}
                type="text"
                onClick={() => {
                  setEditingProperty({ index, isCall });
                  setModalIsCallVariable(isCall);
                  setShowCustomModal(true);
                }}
              />
              <Button
                icon={<RiDeleteBin5Line />}
                type="text"
                danger
                onClick={() => handleDelete(index, isCall)}
              />
            </Space>
          );
        },
      },
    ],
    [
      BUILTIN_KEYS,
      TOGGLE_KEYS,
      handleDelete,
      KEY_TO_LABEL_MAP,
      KEY_TO_DESC_MAP,
      nodePropertiesOptions,
    ],
  );

  const addItemDirectly = (fieldValue: string, isSession: boolean) => {
    const label = VALUE_TO_LABEL_MAP.get(fieldValue) || fieldValue;
    const opt = nodePropertiesOptions.find(
      (o: any) => o.property === fieldValue,
    );
    const defaultVal = opt ? opt.property_value : "";
    const isToggle = TOGGLE_KEYS.has(fieldValue);

    let fieldType = isToggle ? "boolean" : "string";
    const fieldSubtype = undefined;

    if (opt && opt.property_data_type) {
      const dbType = opt.property_data_type.toLowerCase();
      if (["string", "boolean", "array", "json"].includes(dbType)) {
        fieldType = dbType;
      }
    }

    if (
      label === "AudioLibrarySource" ||
      label === "StandardAudioLibrarySource"
    ) {
      fieldType = "array";
    }

    const newField = {
      field: label,
      value:
        label === "AudioLibrarySource" || label === "StandardAudioLibrarySource"
          ? ["path"]
          : isToggle
            ? false
            : defaultVal || "",
      type: fieldType,
      ...(fieldSubtype ? { subtype: fieldSubtype } : {}),
      source: "manual",
    };

    if (isSession) {
      handleFormChange("callVariables", [newField, ...sessionFields]);
      setSessionProperty({
        selectedField: "",
        value: "",
        customFieldName: "",
        isCustomMode: false,
      });
    } else {
      handleFormChange("dynamicFields", [newField, ...globalFields]);
      setGlobalProperty({
        selectedField: "",
        value: "",
        customFieldName: "",
        isCustomMode: false,
      });
    }
  };

  const renderAddSection = (isSession: boolean) => {
    const propertyState = isSession ? sessionProperty : globalProperty;
    const setPropertyState = isSession ? setSessionProperty : setGlobalProperty;

    const currentOptions = nodePropertiesOptions.filter((opt) => {
      if (isSession)
        return (
          opt.property_type?.toLowerCase() === "session" ||
          opt.property_type?.toLowerCase() === "both"
        );
      return (
        opt.property_type?.toLowerCase() === "global" ||
        opt.property_type?.toLowerCase() === "both"
      );
    });

    const handleInputChange = (key: string, value: any) => {
      setPropertyState((prev) => ({ ...prev, [key]: value }));
    };

    return (
      <div className="node-config-add-section">
        <Space className="node-config-add-row">
          <CustomSelect
            className="node-config-select-variable"
            placeholder="Select property"
            value={propertyState.selectedField || undefined}
            onChange={(val: any) => {
              if (val === "custom") {
                handleInputChange("selectedField", val);
                handleInputChange("isCustomMode", true);
                handleInputChange("customFieldName", "");
                setModalIsCallVariable(isSession);
                setShowCustomModal(true);
              } else {
                addItemDirectly(val, isSession);
              }
            }}
            showSearch
            onSearch={setSearchText}
            optionFilterProp="label"
            options={[
              {
                label: "+ Add Custom Property",
                value: "custom",
              },
              ...(searchText &&
              !currentOptions.some(
                (o) =>
                  (o.property_label || o.property).toLowerCase() ===
                  searchText.toLowerCase(),
              )
                ? [
                    {
                      label: `Add "${searchText}"`,
                      value: searchText,
                    },
                  ]
                : []),
              ...currentOptions.map((opt) => ({
                label: opt.property_label || opt.property,
                value: opt.property,
              })),
            ]}
          />

          <div className="node-config-select-template-wrapper">
            {(() => {
              const currentChannel = "voice";
              const filteredTemplates = templates.filter((t: any) => {
                const matchesChannel =
                  !t.channel || t.channel?.toLowerCase() === currentChannel;
                const matchesType = isSession
                  ? t.type?.toLowerCase() === "session"
                  : t.type?.toLowerCase() === "global";
                return matchesChannel && matchesType;
              });

              const id = isSession
                ? formData?.sessionTemplateId
                : formData?.globalTemplateId;
              const hasValidId =
                id != null &&
                filteredTemplates.some((t: any) => String(t.id) === String(id));

              return (
                <CustomSelect
                  className="node-config-select-template"
                  placeholder="Select Template"
                  value={hasValidId ? String(id) : null}
                  onChange={(val: any) => {
                    if (val) {
                      applyTemplate(val, isSession);
                    } else {
                      if (isSession) {
                        const manualSessions = sessionFields.filter(
                          (f: any) => f.source !== "template",
                        );
                        handleFormChange("sessionTemplateId", null);
                        handleFormChange("callVariables", manualSessions);
                      } else {
                        const manualGlobals = globalFields.filter(
                          (f: any) => f.source !== "template",
                        );
                        handleFormChange("globalTemplateId", null);
                        handleFormChange("dynamicFields", manualGlobals);
                      }
                    }
                  }}
                  allowClear
                  showSearch
                  filterOption={(input: any, option: any) => {
                    const label = option?.label ?? "";
                    return String(label)
                      .toLowerCase()
                      .includes(input.toLowerCase());
                  }}
                  dropdownRender={(menu) => (
                    <>
                      <Button
                        type="link"
                        icon={<PlusOutlined />}
                        onClick={() => setShowTemplateModal(true)}
                        className="node-config-template-create-btn"
                        style={{ color: themeColor }}
                      >
                        Create New Template
                      </Button>
                      <Divider className="node-config-divider" />
                      {menu}
                    </>
                  )}
                  options={filteredTemplates.map((t: any) => ({
                    label: t.name,
                    value: String(t.id),
                  }))}
                />
              );
            })()}
          </div>
        </Space>
      </div>
    );
  };

  return (
    <>
      <Form layout="vertical" className="pc-form flex flex-col gap-3">
        <CustomSelect
          label="Channel Type"
          placeholder="Select property type"
          value={settingsType || undefined}
          onChange={(val: any) => {
            setSettingsType(val);
            handleFormChange("settingsType", val);
          }}
          disabled={!!workflowType}
          options={[{ label: "Voice", value: "IVR Flow Settings" }]}
        />

        {settingsType === "IVR Flow Settings" && (
          <>
            <CustomSelect
              label="Languages"
              className="pc-full-width"
              mode="multiple"
              showSearch
              allowClear
              placeholder="Select languages"
              value={(formData?.languages || []).map(
                (l: { code: any }) => l.code,
              )}
              maxTagCount={expandedLanguages ? undefined : 4}
              maxTagPlaceholder={(omitted: any) => (
                <Tooltip
                  title={omitted
                    .map(({ label, value }: any) => label || value)
                    .join(", ")}
                >
                  <Button
                    type="link"
                    size="small"
                    onClick={() => setExpandedLanguages(true)}
                    className="pc-language-more-btn"
                  >
                    {`+${omitted.length} more`}
                  </Button>
                </Tooltip>
              )}
              onChange={(vals: any) => {
                const selected = (vals as string[]).map((code: any) => {
                  const langObj = languages.find(
                    (l) => l.language_code === code,
                  );
                  return {
                    name: langObj?.name || "",
                    code: langObj?.language_code || code,
                  };
                });
                handleFormChange("languages", selected);
              }}
              options={languages.map((lang) => ({
                label: lang.name,
                value: lang.language_code,
              }))}
            />
            {expandedLanguages && (
              <Button
                type="link"
                size="small"
                onClick={() => setExpandedLanguages(false)}
              >
                Collapse
              </Button>
            )}

            <CustomSelect
              label="Default Language"
              placeholder="Select default language"
              allowClear
              value={formData?.defaultLanguage?.code || undefined}
              onChange={(val: any) => {
                if (val) {
                  const langObj = languages.find(
                    (l) => l.language_code === val,
                  );
                  const defaultLang = {
                    name: langObj?.name || "",
                    code: langObj?.language_code || "",
                  };
                  handleFormChange("defaultLanguage", defaultLang);
                } else {
                  handleFormChange("defaultLanguage", null);
                }
              }}
              options={(formData?.languages || []).map(
                (lang: { code: string; name: string }) => ({
                  label: lang.name,
                  value: lang.code,
                }),
              )}
            />

            <CustomSelect
              label="Audio Group"
              className="pc-full-width"
              placeholder="Select audio group"
              value={
                formData?.audioGroupId
                  ? String(formData.audioGroupId)
                  : undefined
              }
              onChange={(val: any) => {
                if (!val) {
                  handleFormChange("audioGroupId", null);
                  handleFormChange("audioGroupLabel", null);
                } else {
                  const selectedVal = String(val);
                  handleFormChange("audioGroupId", selectedVal);
                  const selectedOption = audioGroupOptions.find(
                    (group: any) =>
                      String(group.id ?? group.value) === selectedVal,
                  );
                  handleFormChange(
                    "audioGroupLabel",
                    selectedOption?.name || selectedOption?.label || "",
                  );
                }
              }}
              allowClear
              showSearch
              filterOption={(input: any, option: any) =>
                String(option?.label ?? "")
                  .toLowerCase()
                  .includes(input.toLowerCase())
              }
              options={audioGroupOptions.map((group: any) => ({
                label: group.name || group.label || `Group ${group.id}`,
                value: String(group.id ?? group.value),
              }))}
            />

            <Tabs
              className="pc-tabs"
              activeKey={activeTab}
              onChange={(key) => {
                setActiveTab(key);
                setIsCallVariable(key === "Session");
              }}
              destroyInactiveTabPane={false}
            >
              <TabPane tab="Global Variables" key="Global">
                {renderAddSection(false)}
                <Table
                  className="pc-table"
                  size="small"
                  pagination={false}
                  dataSource={globalFields.map((f: Field, i: number) => ({
                    ...f,
                    key: i,
                  }))}
                  columns={makeColumns(false)}
                />
              </TabPane>
              <TabPane tab="Session Variables" key="Session">
                {renderAddSection(true)}
                <Table
                  className="pc-table"
                  size="small"
                  pagination={false}
                  dataSource={sessionFields.map((f: Field, i: number) => ({
                    ...f,
                    key: i,
                  }))}
                  columns={makeColumns(true)}
                />
              </TabPane>
            </Tabs>
          </>
        )}

        <PropertyModal
          visible={showCustomModal}
          nodePropertiesOptions={nodePropertiesOptions}
          onCancel={() => {
            setShowCustomModal(false);
            setEditingProperty(null);

            if (modalIsCallVariable) {
              setSessionProperty({
                selectedField: "",
                value: "",
                customFieldName: "",
                isCustomMode: false,
              });
            } else {
              setGlobalProperty({
                selectedField: "",
                value: "",
                customFieldName: "",
                isCustomMode: false,
              });
            }
          }}
          onSave={(propertyData: {
            field: any;
            value: any;
            type: any;
            subtype?: string;
          }) => {
            if (editingProperty) {
              const { index, isCall } = editingProperty;
              const updated = isCall ? [...sessionFields] : [...globalFields];
              updated[index] = {
                ...propertyData,
                source: "manual",
              };

              if (isCall) {
                handleFormChange("callVariables", updated);
              } else {
                handleFormChange("dynamicFields", updated);
              }
              setEditingProperty(null);
            } else {
              const newField = {
                field: propertyData.field,
                value: propertyData.value,
                type: propertyData.type,
                ...(propertyData.subtype
                  ? { subtype: propertyData.subtype }
                  : {}),
                source: "manual",
              };

              if (modalIsCallVariable) {
                handleFormChange("callVariables", [...sessionFields, newField]);
              } else {
                handleFormChange("dynamicFields", [...globalFields, newField]);
              }

              if (modalIsCallVariable) {
                setSessionProperty({
                  selectedField: "",
                  value: "",
                  customFieldName: "",
                  isCustomMode: false,
                });
              } else {
                setGlobalProperty({
                  selectedField: "",
                  value: "",
                  customFieldName: "",
                  isCustomMode: false,
                });
              }
            }
            setShowCustomModal(false);
          }}
          isEditing={!!editingProperty}
          propertyType={modalIsCallVariable ? "Session" : "Global"}
          isCustom={
            editingProperty
              ? editingProperty.isCall
                ? !BUILTIN_KEYS.has(
                    sessionFields[editingProperty.index]?.field || "",
                  ) &&
                  !Array.from(VALUE_TO_LABEL_MAP.values()).includes(
                    sessionFields[editingProperty.index]?.field || "",
                  )
                : !BUILTIN_KEYS.has(
                    globalFields[editingProperty.index]?.field || "",
                  ) &&
                  !Array.from(VALUE_TO_LABEL_MAP.values()).includes(
                    globalFields[editingProperty.index]?.field || "",
                  )
              : modalIsCallVariable
                ? sessionProperty.selectedField === "custom" ||
                  !BUILTIN_KEYS.has(sessionProperty.selectedField)
                : globalProperty.selectedField === "custom" ||
                  !BUILTIN_KEYS.has(globalProperty.selectedField)
          }
          initialData={
            editingProperty
              ? modalIsCallVariable
                ? sessionFields[editingProperty.index]
                : globalFields[editingProperty.index]
              : {
                  field: modalIsCallVariable
                    ? sessionProperty.selectedField === "custom"
                      ? ""
                      : VALUE_TO_LABEL_MAP.get(sessionProperty.selectedField) ||
                        sessionProperty.selectedField
                    : globalProperty.selectedField === "custom"
                      ? ""
                      : VALUE_TO_LABEL_MAP.get(globalProperty.selectedField) ||
                        globalProperty.selectedField,
                  type: "",
                  value: modalIsCallVariable
                    ? sessionProperty.value
                    : globalProperty.value,
                }
          }
          themeColor={themeColor}
        />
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
            type={
              editingTemplate?.type ||
              (activeTab === "Global" ? "global" : "session")
            }
            channel={
              editingTemplate?.channel ||
              (settingsType === "WhatsApp Settings" ? "digital" : "voice")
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
                  ...formDataToSubmit,
                  // No workspace_id in COJ schema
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
                  refreshedData?.nodeDictionaries?.nodeDictionaries ?? [];

                const templateIdToApply =
                  editedId ||
                  updatedTemplates.find(
                    (t: any) => t.name === formDataToSubmit.name,
                  )?.id;

                if (templateIdToApply) {
                  const isSession =
                    (formDataToSubmit.type || "").toLowerCase() === "session";
                  applyTemplate(templateIdToApply, isSession, updatedTemplates);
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
    </>
  );
}
