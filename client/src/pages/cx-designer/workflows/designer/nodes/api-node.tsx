import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  Form,
  Input,
  Select,
  Button,
  Typography,
  Card,
  Space,
  Switch,
  Table,
  Tooltip,
} from "antd";
import { useQuery, useMutation } from "@apollo/client";
import { GET_LANGUAGES } from "../../../../../core/data/queries/uploads";
import { GET_SYSTEM_AUDIO_TYPES } from "../../../../../core/data/queries/workflow-module";
import { TEST_API_NODE } from "../../../../../core/data/queries/cx-designer/workflows";
import { RiDeleteBin5Line } from "react-icons/ri";
import { EditOutlined, CheckOutlined, CloseOutlined } from "@ant-design/icons";
import CustomInput from "../../../../../common/input";
import CustomSelect from "../../../../../common/select";

const { Text } = Typography;
const { Option } = Select;

const isInvalidJson = (value: string | null | undefined) => {
  if (!value || !value.trim()) return false;
  try {
    JSON.parse(value);
    return false;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
  } catch (e: any) {
    return true;
  }
};

interface ApiNodeProps {
  formData: any;
  handleFormChange: (field: string, value: any) => void;
  apiTestResponse: any;
  setApiTestResponse: (response: any) => void;
  nameError?: string;
  isTurboDark?: boolean;
  flow_id?: string | number;
  globalSettings?: any;
  wavFiles?: any[];
  themeColor?: string;
  onFieldFocus?: (
    field: string,
    value: any,
    onInsert?: (val: string) => void,
    selectionStart?: number,
    selectionEnd?: number,
  ) => void;
  onCursorMove?: (selectionStart: number, selectionEnd: number) => void;
}

export default function ApiNode({
  formData,
  handleFormChange,
  apiTestResponse,
  setApiTestResponse,
  nameError,
  themeColor,
  onFieldFocus,
  onCursorMove,
}: ApiNodeProps) {
  const [testApi, { loading: testingApi }] = useMutation(TEST_API_NODE);
  const headersRef = useRef<any>([]);
  const editingRowRef = useRef<any>(null);
  // Tracks cursor position for onInsert-based fields
  const fieldCursorRef = useRef<{ start: number; end: number }>({
    start: 0,
    end: 0,
  });

  const headers = Array.isArray(formData?.headers) ? formData.headers : [];
  headersRef.current = headers;

  const bodyFields = Array.isArray(formData?.bodyFields)
    ? formData.bodyFields
    : [];
  const bodyFieldsRef = useRef<any>([]);
  bodyFieldsRef.current = bodyFields;

  const handleBodyFieldChange = (
    index: number,
    field: string,
    value: string,
  ) => {
    const updated = bodyFields.map((bf: any, i: number) =>
      i === index ? { ...bf, [field]: value } : bf,
    );
    handleFormChange("bodyFields", updated);
  };

  const addBodyField = () => {
    const updated = [...bodyFields, { key: "", value: "" }];
    handleFormChange("bodyFields", updated);
  };

  const removeBodyField = (index: number) => {
    const updated = bodyFields.filter((_: any, i: number) => i !== index);
    handleFormChange("bodyFields", updated);
  };

  const fieldOptions = useMemo(() => {
    const baseOptions = [{ key: "apiTimeout", label: "API Timeout" }];
    return baseOptions;
  }, []);

  const { data: languagesData } = useQuery(GET_LANGUAGES, {
    variables: { limit: 1000, offset: 0 },
    fetchPolicy: "network-only",
  });

  const { data: systemAudioData } = useQuery(GET_SYSTEM_AUDIO_TYPES, {
    fetchPolicy: "network-only",
  });

  const languages = languagesData?.languages?.languages || [];
  const rawAudioTypes =
    systemAudioData?.systemAudioTypes ||
    systemAudioData?.getSystemAudioTypes ||
    [];
  const systemAudioTypes = rawAudioTypes
    .map((item: any) => ({ ...item, label: item?.label || item?.format }))
    .filter(
      (item: any) =>
        !["collect_date", "collect_time", "collect_date_and_time"].includes(
          item?.label?.toLowerCase(),
        ),
    );
  const [customHeader, setCustomHeader] = useState({ key: "", value: "" });
  const [showCustomHeaderInputs, setShowCustomHeaderInputs] = useState(false);

  const [expandedApiNodeTags, setExpandedApiNodeTags] = useState(false);

  const [selectedField, setSelectedField] = useState("");
  const [fieldValue, setFieldValue] = useState<any>("");
  const fields = formData?.apiFields || [];

  const [editingKey, setEditingKey] = useState<number | null>(null);
  const [editingRow, setEditingRow] = useState<any>(null);
  editingRowRef.current = editingRow;

  const [showResponseMapping, setShowResponseMapping] = useState(
    !!(formData?.responseMapping && formData.responseMapping.trim() !== ""),
  );

  const handleHeaderChange = (index: number, field: string, value: string) => {
    const updated = headers.map((h: any, i: number) =>
      i === index ? { ...h, [field]: value } : h,
    );

    handleFormChange("headers", updated);
  };
  const addHeader = () => {
    const updated = [...headers, { key: "", value: "" }];
    handleFormChange("headers", updated);
  };
  const removeHeader = (index: number) => {
    const updated = headers.filter((_: any, i: number) => i !== index);
    handleFormChange("headers", updated);
  };
  const handleAddCustomHeader = () => {
    if (!customHeader.key || !customHeader.value) return;
    const updated = [
      ...headers,
      { key: customHeader.key, value: customHeader.value },
    ];
    handleFormChange("headers", updated);
    setCustomHeader({ key: "", value: "" });
    setShowCustomHeaderInputs(false);
  };

  const handleTestApi = async () => {
    if (!formData.url) return;
    try {
      const headersList = headers.map((h: any) => ({
        key: h.key,
        value: h.value,
      }));

      const bodyFieldsList = bodyFields.map((f: any) => ({
        key: f.key,
        value: f.value,
      }));

      const response = await testApi({
        variables: {
          input: {
            url: formData.url,
            method: formData.method || "GET",
            headers: headersList,
            bodyType: formData.bodyType || "json",
            body:
              typeof formData.body === "object"
                ? JSON.stringify(formData.body)
                : formData.body,
            bodyFields: bodyFieldsList,
          },
        },
      });

      const result = response.data?.testApiNode;
      if (result) {
        setApiTestResponse({
          status: result.status,
          data: result.data,
          headers: result.headers,
        });
        onFieldFocus?.("testResponse", result.data);
      }
    } catch (err: any) {
      setApiTestResponse({ status: "Error", data: err.message, headers: {} });
      onFieldFocus?.("testResponse", err.message);
    }
  };

  const handleEdit = (index: number) => {
    setEditingKey(index);
    setEditingRow({ ...fields[index] });
  };

  const handleCancelEdit = () => {
    setEditingKey(null);
    setEditingRow(null);
  };

  const handleSaveEdit = () => {
    const updated = [...fields];
    if (editingKey !== null) {
      updated[editingKey] = editingRow;
      handleFormChange("apiFields", updated);
    }
    setEditingKey(null);
    setEditingRow(null);
  };

  const handleFieldChange = (key: string, value: any) => {
    setEditingRow((prev: any) => ({ ...prev, [key]: value }));
  };

  const handleAddField = () => {
    if (!selectedField || !fieldValue) return;

    const isCustom = selectedField === "_custom";
    const newField = isCustom
      ? { field: fieldValue.name, value: fieldValue.value, isCustom: true }
      : { field: selectedField, value: fieldValue, isCustom: false };

    handleFormChange("apiFields", [...fields, newField]);
    setSelectedField("");
    setFieldValue(isCustom ? { name: "", value: "" } : "");
  };

  const handleRemoveField = (index: number) => {
    const updated = [...fields];
    updated.splice(index, 1);
    handleFormChange("apiFields", updated);
  };

  useEffect(() => {
    setShowResponseMapping(
      !!(formData?.responseMapping && formData.responseMapping.trim() !== ""),
    );
  }, [formData?.responseMapping]);

  const columns = [
    {
      title: "Parameter",
      dataIndex: "field",
      key: "field",
      render: (text: string, record: any, index: number) => {
        if (editingKey === index && record.isCustom) {
          return (
            <Input
              value={editingRow.field}
              onChange={(e) => handleFieldChange("field", e.target.value)}
              onFocus={(e) => {
                const sel =
                  e.target.selectionStart ?? (editingRow.field || "").length;
                fieldCursorRef.current = {
                  start: sel,
                  end: e.target.selectionEnd ?? sel,
                };
                onFieldFocus?.(
                  "apiFields_field",
                  editingRow.field,
                  (val: string) => {
                    const cur = fieldCursorRef.current;
                    const base = editingRowRef.current?.field || "";
                    const newVal =
                      base.slice(0, cur.start) + val + base.slice(cur.end);
                    fieldCursorRef.current = {
                      start: cur.start + val.length,
                      end: cur.start + val.length,
                    };
                    handleFieldChange("field", newVal);
                  },
                );
              }}
              onSelect={(e: any) => {
                fieldCursorRef.current = {
                  start: e.target.selectionStart ?? 0,
                  end: e.target.selectionEnd ?? 0,
                };
              }}
              onKeyUp={(e: any) => {
                fieldCursorRef.current = {
                  start: e.target.selectionStart ?? 0,
                  end: e.target.selectionEnd ?? 0,
                };
              }}
              onClick={(e: any) => {
                fieldCursorRef.current = {
                  start: e.target.selectionStart ?? 0,
                  end: e.target.selectionEnd ?? 0,
                };
              }}
            />
          );
        }
        return <Text>{text}</Text>;
      },
    },
    {
      title: "Value",
      dataIndex: "value",
      key: "value",
      render: (text: string, record: any, index: number) => {
        if (editingKey === index) {
          return (
            <Input
              value={editingRow.value}
              onChange={(e) => handleFieldChange("value", e.target.value)}
              onFocus={(e) => {
                const sel =
                  e.target.selectionStart ?? (editingRow.value || "").length;
                fieldCursorRef.current = {
                  start: sel,
                  end: e.target.selectionEnd ?? sel,
                };
                onFieldFocus?.(
                  "apiFields_value",
                  editingRow.value,
                  (val: string) => {
                    const cur = fieldCursorRef.current;
                    const base = editingRowRef.current?.value || "";
                    const newVal =
                      base.slice(0, cur.start) + val + base.slice(cur.end);
                    fieldCursorRef.current = {
                      start: cur.start + val.length,
                      end: cur.start + val.length,
                    };
                    handleFieldChange("value", newVal);
                  },
                );
              }}
              onSelect={(e: any) => {
                fieldCursorRef.current = {
                  start: e.target.selectionStart ?? 0,
                  end: e.target.selectionEnd ?? 0,
                };
              }}
              onKeyUp={(e: any) => {
                fieldCursorRef.current = {
                  start: e.target.selectionStart ?? 0,
                  end: e.target.selectionEnd ?? 0,
                };
              }}
              onClick={(e: any) => {
                fieldCursorRef.current = {
                  start: e.target.selectionStart ?? 0,
                  end: e.target.selectionEnd ?? 0,
                };
              }}
            />
          );
        }
        return <Text>{text}</Text>;
      },
    },
    {
      title: "Action",
      key: "action",
      align: "center" as const,
      render: (_: any, record: any, index: number) => {
        if (editingKey === index) {
          return (
            <Space>
              <Button
                icon={<CheckOutlined />}
                type="text"
                onClick={handleSaveEdit}
              />
              <Button
                icon={<CloseOutlined />}
                type="text"
                onClick={handleCancelEdit}
              />
            </Space>
          );
        }
        return (
          <Space>
            <Button
              icon={<EditOutlined />}
              type="text"
              onClick={() => handleEdit(index)}
              disabled={editingKey !== null}
            />
            <Button
              icon={<RiDeleteBin5Line className="pc-delete-icon" />}
              type="text"
              onClick={() => handleRemoveField(index)}
            />
          </Space>
        );
      },
    },
  ];

  return (
    <Form layout="vertical">
      <div className="flex flex-col gap-3">
        <CustomInput
          label="Name"
          value={formData?.nodeName || ""}
          placeholder="Enter name"
          onChange={(e: any) => handleFormChange("nodeName", e.target.value)}
          onFocus={(e: any) => {
            const el = e?.target;
            const sel = el?.selectionStart ?? (formData?.nodeName || "").length;
            onFieldFocus?.(
              "nodeName",
              formData?.nodeName,
              undefined,
              sel,
              el?.selectionEnd ?? sel,
            );
          }}
          onSelect={(e: any) => {
            onCursorMove?.(
              e.target.selectionStart ?? 0,
              e.target.selectionEnd ?? 0,
            );
          }}
          onKeyUp={(e: any) => {
            onCursorMove?.(
              e.target.selectionStart ?? 0,
              e.target.selectionEnd ?? 0,
            );
          }}
          onClick={(e: any) => {
            onCursorMove?.(
              e.target.selectionStart ?? 0,
              e.target.selectionEnd ?? 0,
            );
          }}
          error={nameError}
          isRequired={true}
        />

        <CustomInput
          label="Description"
          type="textarea"
          rows={3}
          className="node-description"
          value={formData?.nodeDescription || ""}
          placeholder="Enter Description"
          onChange={(e: any) =>
            handleFormChange("nodeDescription", e.target.value)
          }
          onFocus={(e: any) => {
            const el = e?.target;
            const sel =
              el?.selectionStart ?? (formData?.nodeDescription || "").length;
            onFieldFocus?.(
              "nodeDescription",
              formData?.nodeDescription,
              undefined,
              sel,
              el?.selectionEnd ?? sel,
            );
          }}
          onSelect={(e: any) => {
            onCursorMove?.(
              e.target.selectionStart ?? 0,
              e.target.selectionEnd ?? 0,
            );
          }}
          onKeyUp={(e: any) => {
            onCursorMove?.(
              e.target.selectionStart ?? 0,
              e.target.selectionEnd ?? 0,
            );
          }}
          onClick={(e: any) => {
            onCursorMove?.(
              e.target.selectionStart ?? 0,
              e.target.selectionEnd ?? 0,
            );
          }}
        />

        <div className="flex flex-col gap-2">
          <Space direction="vertical" style={{ width: "100%" }}>
            <div className="api-flex-wrap" style={{ width: "100%" }}>
              <CustomSelect
                label="Settings"
                className="api-flex-1"
                style={{ width: "100%" }}
                placeholder="Select Parameter"
                value={selectedField || undefined}
                onChange={(val: any) => {
                  setSelectedField(val);
                  setFieldValue("");
                }}
                options={[
                  ...fieldOptions
                    .filter(
                      (opt: any) =>
                        !fields.find((f: any) => f.field === opt.key),
                    )
                    .map((opt: any) => ({
                      label: opt.label,
                      value: opt.key,
                    })),
                  {
                    label: (
                      <span style={{ color: themeColor }}>
                        Add Custom Property
                      </span>
                    ),
                    value: "_custom",
                  },
                ]}
              />

              {selectedField && (
                <>
                  {selectedField === "_custom" ? (
                    <>
                      <Input
                        placeholder="Parameter Name"
                        className="api-flex-1"
                        value={fieldValue.name || ""}
                        onChange={(e) =>
                          setFieldValue({ ...fieldValue, name: e.target.value })
                        }
                        onFocus={() =>
                          onFieldFocus?.(
                            "customParamName",
                            fieldValue.name,
                            (val: string) => {
                              setFieldValue((prev: any) => ({
                                ...prev,
                                name: (prev.name || "") + val,
                              }));
                            },
                          )
                        }
                      />
                      <Input
                        placeholder="Value"
                        className="api-flex-1"
                        value={fieldValue.value || ""}
                        onChange={(e) =>
                          setFieldValue({
                            ...fieldValue,
                            value: e.target.value,
                          })
                        }
                        onFocus={() =>
                          onFieldFocus?.(
                            "customParamValue",
                            fieldValue.value,
                            (val: string) => {
                              setFieldValue((prev: any) => ({
                                ...prev,
                                value: (prev.value || "") + val,
                              }));
                            },
                          )
                        }
                      />
                    </>
                  ) : selectedField === "language" ? (
                    <Select
                      placeholder="Select Language"
                      className="api-flex-1"
                      value={fieldValue || undefined}
                      onChange={setFieldValue}
                    >
                      {languages.map((lang: any) => (
                        <Option key={lang.id} value={lang.language_code}>
                          {lang.name} ({lang.language_code})
                        </Option>
                      ))}
                    </Select>
                  ) : selectedField === "systemAudio" ? (
                    <Select
                      placeholder="Select Audio Type"
                      className="api-flex-1"
                      value={fieldValue || undefined}
                      onChange={setFieldValue}
                    >
                      {systemAudioTypes.map((type: any) => (
                        <Option key={type.value} value={type.label}>
                          {type.label}
                        </Option>
                      ))}
                    </Select>
                  ) : (
                    <Input
                      placeholder="Enter value"
                      className="api-flex-1"
                      value={fieldValue || ""}
                      onChange={(e) => setFieldValue(e.target.value)}
                    />
                  )}
                  <Button type="primary" onClick={handleAddField}>
                    Add
                  </Button>
                </>
              )}
            </div>

            {fields.length > 0 && (
              <Table
                bordered
                dataSource={fields.map((f: any, i: number) => ({
                  key: i,
                  ...f,
                }))}
                columns={columns}
                pagination={false}
                size="small"
                className="pc-table"
              />
            )}
          </Space>
        </div>

        <div className="flex flex-col gap-2">
          <CustomInput
            label="API URL"
            placeholder="https://api.example.com/endpoint"
            value={formData?.url || ""}
            onChange={(e: any) => handleFormChange("url", e.target.value)}
            onFocus={(e: any) => {
              const el = e?.target;
              const sel = el?.selectionStart ?? (formData?.url || "").length;
              onFieldFocus?.(
                "url",
                formData?.url,
                undefined,
                sel,
                el?.selectionEnd ?? sel,
              );
            }}
            onSelect={(e: any) => {
              onCursorMove?.(
                e.target.selectionStart ?? 0,
                e.target.selectionEnd ?? 0,
              );
            }}
            onKeyUp={(e: any) => {
              onCursorMove?.(
                e.target.selectionStart ?? 0,
                e.target.selectionEnd ?? 0,
              );
            }}
            onClick={(e: any) => {
              onCursorMove?.(
                e.target.selectionStart ?? 0,
                e.target.selectionEnd ?? 0,
              );
            }}
          />
        </div>

        <CustomSelect
          label="HTTP Method"
          placeholder="Select HTTP Method"
          value={formData?.method || undefined}
          onChange={(val: any) => handleFormChange("method", val)}
          options={["GET", "POST", "PUT", "DELETE", "PATCH"].map((m) => ({
            label: m,
            value: m,
          }))}
        />

        <div className="flex flex-col gap-2">
          <Text>Headers</Text>
          <Space direction="vertical" className="pc-full-width">
            {headers.map((h: any, i: number) => (
              <div key={i} className="flex items-center gap-2 w-full mb-2">
                <div className="flex-1">
                  <Select
                    placeholder="Key"
                    value={h.key || undefined}
                    onChange={(val) => handleHeaderChange(i, "key", val)}
                    style={{ width: "100%" }}
                  >
                    {[
                      "Accept",
                      "Authorization",
                      "Content-Type",
                      "Cache-Control",
                    ].map((k) => (
                      <Option key={k} value={k}>
                        {k}
                      </Option>
                    ))}
                  </Select>
                </div>

                <div className="flex-1">
                  <Input
                    placeholder="Value"
                    value={h.value}
                    onChange={(e) =>
                      handleHeaderChange(i, "value", e.target.value)
                    }
                    onFocus={(e) => {
                      const sel =
                        e.target.selectionStart ?? (h.value || "").length;
                      fieldCursorRef.current = {
                        start: sel,
                        end: e.target.selectionEnd ?? sel,
                      };
                      onFieldFocus?.("headers", h.value, (val: string) => {
                        const cur = fieldCursorRef.current;
                        const base = headersRef.current[i]?.value || "";
                        const newVal =
                          base.slice(0, cur.start) + val + base.slice(cur.end);
                        fieldCursorRef.current = {
                          start: cur.start + val.length,
                          end: cur.start + val.length,
                        };
                        handleHeaderChange(i, "value", newVal);
                      });
                    }}
                    onSelect={(e: any) => {
                      fieldCursorRef.current = {
                        start: e.target.selectionStart ?? 0,
                        end: e.target.selectionEnd ?? 0,
                      };
                    }}
                    onKeyUp={(e: any) => {
                      fieldCursorRef.current = {
                        start: e.target.selectionStart ?? 0,
                        end: e.target.selectionEnd ?? 0,
                      };
                    }}
                    onClick={(e: any) => {
                      fieldCursorRef.current = {
                        start: e.target.selectionStart ?? 0,
                        end: e.target.selectionEnd ?? 0,
                      };
                    }}
                    style={{ width: "100%" }}
                  />
                </div>

                <Button
                  type="text"
                  icon={<RiDeleteBin5Line className="pc-delete-icon" />}
                  onClick={() => removeHeader(i)}
                />
              </div>
            ))}

            {showCustomHeaderInputs && (
              <Space>
                <Input
                  placeholder="Header Key"
                  value={customHeader.key}
                  onChange={(e) =>
                    setCustomHeader({ ...customHeader, key: e.target.value })
                  }
                  onFocus={() =>
                    onFieldFocus?.(
                      "customHeaderKey",
                      customHeader.key,
                      (val: string) => {
                        setCustomHeader((prev: any) => ({
                          ...prev,
                          key: (prev.key || "") + val,
                        }));
                      },
                    )
                  }
                />
                <Input
                  placeholder="Header Value"
                  value={customHeader.value}
                  onChange={(e) =>
                    setCustomHeader({ ...customHeader, value: e.target.value })
                  }
                  onFocus={() =>
                    onFieldFocus?.(
                      "customHeaderValue",
                      customHeader.value,
                      (val: string) => {
                        setCustomHeader((prev: any) => ({
                          ...prev,
                          value: (prev.value || "") + val,
                        }));
                      },
                    )
                  }
                />
                <Button type="primary" onClick={handleAddCustomHeader}>
                  Save
                </Button>
                <Button onClick={() => setShowCustomHeaderInputs(false)}>
                  Cancel
                </Button>
              </Space>
            )}

            <Space>
              <Button type="link" onClick={addHeader}>
                + Add Header
              </Button>
              <Button
                type="link"
                onClick={() => setShowCustomHeaderInputs(true)}
              >
                + Add Custom
              </Button>
            </Space>
          </Space>
        </div>

        {["POST", "PUT", "PATCH"].includes(
          (formData?.method || "").toUpperCase(),
        ) && (
          <>
            <CustomSelect
              label="Body Type"
              placeholder="Select Body Type"
              value={formData?.bodyType || "json"}
              onChange={(val: any) => handleFormChange("bodyType", val)}
              options={[
                { label: "JSON", value: "json" },
                {
                  label: "x-www-form-urlencoded",
                  value: "x-www-form-urlencoded",
                },
              ]}
            />

            {(formData?.bodyType || "json") === "urlencoded" ||
            (formData?.bodyType || "json") === "x-www-form-urlencoded" ? (
              <div className="flex flex-col gap-2">
                {/* <Text>Body (x-www-form-urlencoded)</Text> */}
                <div className="flex flex-col w-full gap-2">
                  {bodyFields.map((field: any, i: number) => (
                    <div key={i} className="flex items-center gap-2 w-full">
                      <div className="flex-1">
                        <Input
                          placeholder="Key"
                          value={field.key}
                          onChange={(e) =>
                            handleBodyFieldChange(i, "key", e.target.value)
                          }
                          onFocus={(e) => {
                            const sel =
                              e.target.selectionStart ??
                              (field.key || "").length;
                            fieldCursorRef.current = {
                              start: sel,
                              end: e.target.selectionEnd ?? sel,
                            };
                            onFieldFocus?.(
                              "bodyFields_key",
                              field.key,
                              (val: string) => {
                                const cur = fieldCursorRef.current;
                                const base =
                                  bodyFieldsRef.current[i]?.key || "";
                                const newVal =
                                  base.slice(0, cur.start) +
                                  val +
                                  base.slice(cur.end);
                                fieldCursorRef.current = {
                                  start: cur.start + val.length,
                                  end: cur.start + val.length,
                                };
                                handleBodyFieldChange(i, "key", newVal);
                              },
                            );
                          }}
                          onSelect={(e: any) => {
                            fieldCursorRef.current = {
                              start: e.target.selectionStart ?? 0,
                              end: e.target.selectionEnd ?? 0,
                            };
                          }}
                          onKeyUp={(e: any) => {
                            fieldCursorRef.current = {
                              start: e.target.selectionStart ?? 0,
                              end: e.target.selectionEnd ?? 0,
                            };
                          }}
                          onClick={(e: any) => {
                            fieldCursorRef.current = {
                              start: e.target.selectionStart ?? 0,
                              end: e.target.selectionEnd ?? 0,
                            };
                          }}
                          style={{ width: "100%" }}
                        />
                      </div>

                      <div className="flex-1">
                        <Input
                          placeholder="Value"
                          value={field.value}
                          onChange={(e) =>
                            handleBodyFieldChange(i, "value", e.target.value)
                          }
                          onFocus={(e) => {
                            const sel =
                              e.target.selectionStart ??
                              (field.value || "").length;
                            fieldCursorRef.current = {
                              start: sel,
                              end: e.target.selectionEnd ?? sel,
                            };
                            onFieldFocus?.(
                              "bodyFields_value",
                              field.value,
                              (val: string) => {
                                const cur = fieldCursorRef.current;
                                const base =
                                  bodyFieldsRef.current[i]?.value || "";
                                const newVal =
                                  base.slice(0, cur.start) +
                                  val +
                                  base.slice(cur.end);
                                fieldCursorRef.current = {
                                  start: cur.start + val.length,
                                  end: cur.start + val.length,
                                };
                                handleBodyFieldChange(i, "value", newVal);
                              },
                            );
                          }}
                          onSelect={(e: any) => {
                            fieldCursorRef.current = {
                              start: e.target.selectionStart ?? 0,
                              end: e.target.selectionEnd ?? 0,
                            };
                          }}
                          onKeyUp={(e: any) => {
                            fieldCursorRef.current = {
                              start: e.target.selectionStart ?? 0,
                              end: e.target.selectionEnd ?? 0,
                            };
                          }}
                          onClick={(e: any) => {
                            fieldCursorRef.current = {
                              start: e.target.selectionStart ?? 0,
                              end: e.target.selectionEnd ?? 0,
                            };
                          }}
                          style={{ width: "100%" }}
                        />
                      </div>

                      <Button
                        type="text"
                        icon={<RiDeleteBin5Line className="pc-delete-icon" />}
                        onClick={() => removeBodyField(i)}
                      />
                    </div>
                  ))}
                  <div>
                    <Button
                      type="link"
                      onClick={addBodyField}
                      style={{ paddingLeft: 0 }}
                    >
                      + Add Parameter
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <CustomInput
                  label="Body (JSON)"
                  type="textarea"
                  rows={4}
                  value={formData?.body || ""}
                  onChange={(e: any) =>
                    handleFormChange("body", e.target.value)
                  }
                  onFocus={(e: any) => {
                    const el = e?.target;
                    const sel =
                      el?.selectionStart ?? (formData?.body || "").length;
                    onFieldFocus?.(
                      "body",
                      formData?.body,
                      undefined,
                      sel,
                      el?.selectionEnd ?? sel,
                    );
                  }}
                  onSelect={(e: any) => {
                    onCursorMove?.(
                      e.target.selectionStart ?? 0,
                      e.target.selectionEnd ?? 0,
                    );
                  }}
                  onKeyUp={(e: any) => {
                    onCursorMove?.(
                      e.target.selectionStart ?? 0,
                      e.target.selectionEnd ?? 0,
                    );
                  }}
                  onClick={(e: any) => {
                    onCursorMove?.(
                      e.target.selectionStart ?? 0,
                      e.target.selectionEnd ?? 0,
                    );
                  }}
                />
                {isInvalidJson(formData?.body) && (
                  <div className="api-error-text text-red-500 mt-1">
                    Invalid JSON
                  </div>
                )}
              </div>
            )}
          </>
        )}

        <div className="flex justify-between w-full">
          <Button type="primary" loading={testingApi} onClick={handleTestApi}>
            Test API
          </Button>
          <Space>
            <Text>Response Mapping</Text>
            <Switch
              checked={showResponseMapping}
              onChange={(checked) => {
                setShowResponseMapping(checked);

                if (!checked) {
                  handleFormChange("responseMapping", "");
                }
              }}
            />
          </Space>
        </div>

        {showResponseMapping && (
          <div className="flex flex-col gap-2">
            <CustomInput
              label="Response Mapping (JSON)"
              type="textarea"
              rows={6}
              value={formData?.responseMapping || ""}
              placeholder="Enter response mapping JSON..."
              onChange={(e: any) =>
                handleFormChange("responseMapping", e.target.value)
              }
              onFocus={(e: any) => {
                const el = e?.target;
                const sel =
                  el?.selectionStart ??
                  (formData?.responseMapping || "").length;
                onFieldFocus?.(
                  "responseMapping",
                  formData?.responseMapping,
                  undefined,
                  sel,
                  el?.selectionEnd ?? sel,
                );
              }}
              onSelect={(e: any) => {
                onCursorMove?.(
                  e.target.selectionStart ?? 0,
                  e.target.selectionEnd ?? 0,
                );
              }}
              onKeyUp={(e: any) => {
                onCursorMove?.(
                  e.target.selectionStart ?? 0,
                  e.target.selectionEnd ?? 0,
                );
              }}
              onClick={(e: any) => {
                onCursorMove?.(
                  e.target.selectionStart ?? 0,
                  e.target.selectionEnd ?? 0,
                );
              }}
            />
            {isInvalidJson(formData?.responseMapping) && (
              <div className="api-error-text text-red-500 mt-1">
                Invalid JSON
              </div>
            )}
          </div>
        )}

        {apiTestResponse && (
          <Card
            title={
              <Text strong className="api-response-title">
                API Response
              </Text>
            }
            size="small"
            className="mt-4"
          >
            {" "}
            <Text strong>Status:</Text> {apiTestResponse.status}
            <pre className="api-response-pre">
              {typeof apiTestResponse.data === "object"
                ? JSON.stringify(apiTestResponse.data, null, 2)
                : apiTestResponse.data}
            </pre>
          </Card>
        )}

        <div>
          <CustomSelect
            label="Tags"
            mode="tags"
            open={false}
            className="pc-full-width"
            placeholder="Add custom tags"
            value={formData?.apiNodeTags || []}
            onChange={(tags: any) => handleFormChange("apiNodeTags", tags)}
            suffixIcon={null}
            options={[]}
            maxTagCount={expandedApiNodeTags ? undefined : 5}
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
                  onClick={() => setExpandedApiNodeTags(true)}
                >
                  {`+${omitted.length} more`}
                </Button>
              </Tooltip>
            )}
          />
          {expandedApiNodeTags && (
            <Button
              type="link"
              size="small"
              onClick={() => setExpandedApiNodeTags(false)}
            >
              Collapse Tags
            </Button>
          )}
        </div>
      </div>
    </Form>
  );
}
