import React, { useState, useEffect } from "react";
import {
  Form,
  Typography,
  Button,
  Card,
  Row,
  Col,
  Tooltip,
  Popover,
} from "antd";
import { InfoCircleOutlined } from "@ant-design/icons";
import { v4 as uuidv4 } from "uuid";
import CustomInput from "../../../../../common/input";
import CustomSelect from "../../../../../common/select";

const { Text } = Typography;

interface VariableRow {
  id: string;
  name: string;
  type: string;
  value: string;
  key?: string;
}

interface SetVariableConfigProps {
  formData: any;
  handleFormChange: (key: string, value: any) => void;
  nameError?: string;
  turboDark?: boolean;
  sessionVariables?: string[];
  globalSettings?: any;
  onFieldFocus?: (
    field: string,
    value: any,
    onInsert?: (val: string) => void,
    selectionStart?: number,
    selectionEnd?: number,
  ) => void;
  onCursorMove?: (selectionStart: number, selectionEnd: number) => void;
}

const VariableHelpContent = () => {
  const data = [
    {
      label: "Target",
      desc: "Select the session variable where the value will be stored",
      example: "v_account_id",
      italic: true,
    },
    {
      label: "Assign",
      desc: "Enter a fixed value in the field",
      example: "2013",
    },
    {
      label: "Assign Var",
      desc: "Enter the variable name to copy its value",
      example: "v_ani",
    },
    {
      label: "Add to List",
      desc: "Enter a value to append to the existing list",
      example: "1234",
    },
  ];

  return (
    <div className="w-[280px] p-3 bg-white rounded-lg">
      <div className="space-y-3.5">
        {data.map((item) => (
          <div
            key={item.label}
            className="relative pl-3 border-l-2 border-slate-100 hover:border-blue-400 transition-colors"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-bold text-slate-800 tracking-tight">
                {item.label}
              </span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded shadow-sm ${item.italic ? "italic text-slate-400 bg-slate-50" : "font-mono text-blue-600 font-bold bg-blue-50/50 border border-blue-100/50"}`}
              >
                {item.example}
              </span>
            </div>
            <p className="text-[10px] text-slate-500 leading-snug pr-2">
              {item.desc}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};

const SetVariableRow = ({
  row,
  index,
  onDelete,
  onChange,
  allVariables,
  customOptions,
  setCustomOptions,
  onFieldFocus,
}: {
  row: VariableRow;
  index: number;
  onDelete: (id: string) => void;
  onChange: (id: string, key: keyof VariableRow, val: string) => void;
  allVariables: string[];
  customOptions: string[];
  setCustomOptions: (options: string[]) => void;
  onFieldFocus?: (
    field: string,
    value: any,
    onInsert?: (val: string) => void,
    selectionStart?: number,
    selectionEnd?: number,
  ) => void;
}) => {
  const [targetSearch, setTargetSearch] = useState("");
  const [sourceSearch, setSourceSearch] = useState("");
  const [keySearch, setKeySearch] = useState("");

  const latestRowRef = React.useRef(row);
  latestRowRef.current = row;

  const getOptions = React.useCallback(
    (searchValue: string) => {
      const baseOptions = [
        ...allVariables.map((v) => ({ label: v, value: v })),
        ...customOptions.map((opt: any) => ({ label: opt, value: opt })),
      ];

      if (searchValue && !baseOptions.some((o) => o.value === searchValue)) {
        return [
          ...baseOptions,
          { label: `Add "${searchValue}"`, value: searchValue },
        ];
      }

      return baseOptions;
    },
    [allVariables, customOptions],
  );

  return (
    <Card
      className="set-var-card"
      size="small"
      title={
        <div className="set-var-card-header">
          <span>Variable {index + 1}</span>
          <Button type="link" danger onClick={() => onDelete(row.id)}>
            Clear
          </Button>
        </div>
      }
    >
      <Row gutter={12}>
        <Col span={8}>
          <CustomSelect
            label="Target"
            showSearch
            placeholder="Enter or Select Variable"
            value={row.name || undefined}
            allowClear
            onSearch={setTargetSearch}
            onChange={(val: any) => {
              if (
                val &&
                !allVariables.includes(val) &&
                !customOptions.includes(val)
              ) {
                setCustomOptions([...customOptions, val]);
              }
              onChange(row.id, "name", val);
              setTargetSearch("");
            }}
            onFocus={() => {
              onFieldFocus?.(
                `setvar_target_${row.id}`,
                row.name,
                (val: string) => {
                  const base = latestRowRef.current.name || "";
                  const newVal = base ? `${base}${val}` : val;
                  if (
                    !allVariables.includes(newVal) &&
                    !customOptions.includes(newVal)
                  ) {
                    setCustomOptions([...customOptions, newVal]);
                  }
                  onChange(row.id, "name", newVal);
                },
              );
            }}
            filterOption={(input: any, option: any) => {
              if (option?.label?.toString().startsWith('Add "')) return true;
              return (option?.label ?? "")
                .toLowerCase()
                .includes(input.toLowerCase());
            }}
            options={getOptions(targetSearch)}
          />
        </Col>

        <Col span={8}>
          <CustomSelect
            label="Type"
            placeholder="Select Type"
            value={row.type || undefined}
            allowClear
            onChange={(val: any) => onChange(row.id, "type", val)}
            options={[
              { label: "Assign", value: "Assign" },
              { label: "Get Key", value: "Get Key" },
              { label: "Assign(var)", value: "Assign(var)" },
              { label: "Add to List", value: "Add to List" },
            ]}
          />
        </Col>

        <Col span={8}>
          <CustomSelect
            label="Source"
            showSearch
            placeholder="Select or type Value"
            value={row.value || undefined}
            allowClear
            labelInValue={false}
            onSearch={setSourceSearch}
            onChange={(val: any) => {
              if (
                val &&
                !allVariables.includes(val) &&
                !customOptions.includes(val)
              ) {
                setCustomOptions([...customOptions, val]);
              }
              onChange(row.id, "value", val);
              setSourceSearch("");
            }}
            onFocus={() => {
              onFieldFocus?.(
                `setvar_source_${row.id}`,
                row.value,
                (val: string) => {
                  const base = latestRowRef.current.value || "";
                  const newVal = base ? `${base}${val}` : val;
                  if (
                    !allVariables.includes(newVal) &&
                    !customOptions.includes(newVal)
                  ) {
                    setCustomOptions([...customOptions, newVal]);
                  }
                  onChange(row.id, "value", newVal);
                },
              );
            }}
            filterOption={(input: any, option: any) => {
              if (option?.label?.toString().startsWith('Add "')) return true;
              return (option?.label ?? "")
                .toLowerCase()
                .includes(input.toLowerCase());
            }}
            options={getOptions(sourceSearch)}
          />
        </Col>
        {row.type === "Get Key" && (
          <Col span={8} className="mt-4">
            <CustomSelect
              label="Key"
              showSearch
              placeholder="Select or type Key"
              value={row.key || undefined}
              allowClear
              onSearch={setKeySearch}
              onChange={(val: any) => {
                if (
                  val &&
                  !allVariables.includes(val) &&
                  !customOptions.includes(val)
                ) {
                  setCustomOptions([...customOptions, val]);
                }
                onChange(row.id, "key", val);
                setKeySearch("");
              }}

              onFocus={() => {
                onFieldFocus?.(
                  `setvar_key_${row.id}`,
                  row.key,
                  (val: string) => {
                    const base = latestRowRef.current.key || "";
                    const newVal = base ? `${base}${val}` : val;
                    if (
                      !allVariables.includes(newVal) &&
                      !customOptions.includes(newVal)
                    ) {
                      setCustomOptions([...customOptions, newVal]);
                    }
                    onChange(row.id, "key", newVal);
                  },
                );
              }}

              filterOption={(input: any, option: any) => {
                if (option?.label?.toString().startsWith('Add "')) return true;
                return (option?.label ?? "")
                  .toLowerCase()
                  .includes(input.toLowerCase());
              }}
              options={getOptions(keySearch)}
            />
          </Col>
        )}
      </Row>
    </Card>
  );
};

export default function SetVariableConfig({
  formData,
  handleFormChange,
  nameError,
  sessionVariables = [],
  globalSettings = {},
  onFieldFocus,
}: SetVariableConfigProps) {
  const [expandedTags, setExpandedTags] = useState(false);
  const [customOptions, setCustomOptions] = useState<string[]>([]);

  const allVariables = React.useMemo(() => {
    const normalize = (f: any) =>
      (f.field || "").replace(/^\{\{/, "").replace(/\}\}$/, "");

    const globalVars: string[] =
      globalSettings?.dynamicFields?.map(normalize) || [];
    const callVars: string[] =
      globalSettings?.callVariables?.map(normalize) || [];
    const globalSavedVars: string[] =
      globalSettings?.globalVariables?.map(normalize) || [];
    const sessionVars: string[] = (sessionVariables || []).map((v: any) =>
      (v || "").replace(/^\{\{/, "").replace(/\}\}$/, ""),
    );

    return [
      ...new Set([
        ...sessionVars,
        ...globalVars,
        ...callVars,
        ...globalSavedVars,
      ]),
    ].filter(Boolean);
  }, [sessionVariables, globalSettings]);

  useEffect(() => {
    if (!formData.variables) {
      handleFormChange("variables", []);
    }
  }, [formData.variables, handleFormChange]);

  const variables: VariableRow[] = formData.variables || [];

  const handleAddVariable = () => {
    handleFormChange("variables", [
      ...variables,
      { id: uuidv4(), name: "", type: "", value: "" },
    ]);
  };

  const handleClearVariable = (id: string) => {
    handleFormChange(
      "variables",
      variables.filter((v: VariableRow) => v.id !== id),
    );
  };

  const handleRowChange = (id: string, key: keyof VariableRow, val: string) => {
    const next = variables.map((v) =>
      v.id === id && v[key] !== val ? { ...v, [key]: val } : v,
    );

    handleFormChange("variables", next);
  };

  return (
    <Form
      layout="vertical"
      style={{ marginLeft: 16, marginRight: 16, paddingTop: 6 }}
    >
      <div className="flex flex-col gap-3">
        <CustomInput
          label="Name"
          value={formData.nodeName || ""}
          placeholder="Enter Node Name"
          onChange={(e: any) => handleFormChange("nodeName", e.target.value)}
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

        <div>
          <div className="flex items-center gap-1.5 mb-2">
            <Text
              strong
              className="set-var-section-title"
              style={{ marginBottom: 0 }}
            >
              Variable
            </Text>
            <Popover
              content={<VariableHelpContent />}
              trigger="hover"
              placement="rightTop"
              overlayInnerStyle={{ padding: 0 }}
              overlayClassName="variable-help-popover"
            >
              <InfoCircleOutlined
                className="transition-colors shadow-sm"
                style={{ fontSize: "13px", cursor: "pointer" }}
              />
            </Popover>
          </div>

          <div className="flex flex-col gap-3">
            {variables.map((row, index) => (
              <SetVariableRow
                key={row.id}
                row={row}
                index={index}
                onDelete={handleClearVariable}
                onChange={handleRowChange}
                allVariables={allVariables}
                customOptions={customOptions}
                setCustomOptions={setCustomOptions}
                onFieldFocus={onFieldFocus}
              />
            ))}
          </div>

          <Button
            type="dashed"
            icon={<span style={{ fontWeight: "bold" }}>+</span>}
            block
            size="small"
            onClick={handleAddVariable}
            className="pc-mt-md mt-3"
          >
            Add Variable
          </Button>
        </div>

        <div>
          <CustomSelect
            label="Tags"
            mode="tags"
            className="pc-more-tags w-full"
            placeholder="Add custom tags"
            value={formData.nodeTags || []}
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
        </div>
      </div>
    </Form>
  );
}
