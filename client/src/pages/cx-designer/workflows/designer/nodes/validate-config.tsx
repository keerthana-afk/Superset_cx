import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Form,
  Input,
  Select,
  Button,
  Tooltip,
  Segmented,
  Typography,
  Popover,
} from "antd";
import {
  DeleteOutlined,
  PlusOutlined,
  MenuOutlined,
  InfoCircleOutlined,
} from "@ant-design/icons";
import { v4 as uuidv4 } from "uuid";

import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import CustomInput from "../../../../../common/input";
import CustomSelect from "../../../../../common/select";

const { Text } = Typography;
const { Option } = Select;

const conditionOptions = [
  { label: "Equal (==)", value: "==" },
  { label: "Not Equal (!=)", value: "!=" },
  { label: "Greater Than (>)", value: ">" },
  { label: "Less Than (<)", value: "<" },
  { label: "Greater or Equal (≥)", value: ">=" },
  { label: "Less or Equal (≤)", value: "<=" },
  { label: "Is Empty (∅)", value: "∅" },
  { label: "Is Not Empty (≠∅)", value: "≠∅" },
];

interface DraggableRowProps {
  id: UniqueIdentifier;
  row: any;
  onDelete: (id: UniqueIdentifier) => void;
  onChange: (id: UniqueIdentifier, key: string, value: any) => void;
  isTurboDark?: boolean;
  customOptions: any[];
  setCustomOptions: (options: any[]) => void;
  savedSessionVariables?: any[];
  onFieldFocus?: (
    field: string,
    value: any,
    onInsert?: (val: string) => void,
    selectionStart?: number,
    selectionEnd?: number,
  ) => void;
  onCursorMove?: (selectionStart: number, selectionEnd: number) => void;
}

const DraggableRow = React.memo(
  ({
    id,
    row,
    onDelete,
    onChange,
    customOptions,
    setCustomOptions,
    savedSessionVariables,
    onFieldFocus,
    onCursorMove,
  }: DraggableRowProps) => {
    const { attributes, listeners, setNodeRef, transform, transition } =
      useSortable({ id });
    const [searchValue, setSearchValue] = useState("");
    // Tracks cursor position inside the Value input for onInsert
    const valueCursorRef = useRef<{ start: number; end: number }>({
      start: 0,
      end: 0,
    });

    const style = {
      transform: CSS.Transform.toString(transform),
      transition,
    };

    const options = React.useMemo(() => {
      const baseOptions = [
        ...(savedSessionVariables || []).map((prop: any) => ({
          value: prop.value,
          label: prop.property_value || prop.label,
        })),
        ...customOptions.map((opt) => ({
          value: opt,
          label: opt,
        })),
      ];

      if (searchValue && !baseOptions.some((o) => o.value === searchValue)) {
        return [
          ...baseOptions,
          { value: searchValue, label: `Add "${searchValue}"` },
        ];
      }

      return baseOptions;
    }, [customOptions, savedSessionVariables, searchValue]);

    return (
      <div
        ref={setNodeRef}
        className="flex items-center gap-3 mb-3"
        style={style}
        {...attributes}
      >
        <Button
          {...listeners}
          icon={<MenuOutlined />}
          size="small"
          className="shrink-0 grab-cursor"
        />

        <Select
          placeholder="Property"
          value={row.field || undefined}
          className="flex-1 min-w-0"
          showSearch
          allowClear
          onSearch={setSearchValue}
          filterOption={(input: any, option: any) => {
            const label =
              typeof option?.label === "string" ? option.label : option?.value;

            if (label?.toString().startsWith('Add "')) return true;

            return (label ?? "").toLowerCase().includes(input.toLowerCase());
          }}
          onChange={(value) => {
            if (
              value &&
              !(savedSessionVariables || []).some(
                (v: any) => v.value === value,
              ) &&
              !customOptions.includes(value)
            ) {
              setCustomOptions([...customOptions, value]);
            }
            onChange(id, "field", value);
            setSearchValue("");
          }}
          onFocus={() => {
            // Open Value Picker for the Session field; insertion updates the select value
            onFieldFocus?.(
              `validate_session_${String(id)}`,
              row.field,
              (val: string) => {
                const base = row.field || "";
                // For a select field, append the variable to the current value
                const newVal = base ? `${base}${val}` : val;
                onChange(id, "field", newVal);
              },
            );
          }}
          options={options.map((opt) => ({
            ...opt,
            label: (
              <div
                className="select-option-ellipsis"
                title={
                  typeof opt.label === "string" ? opt.label : String(opt.value)
                }
              >
                {opt.label}
              </div>
            ),
          }))}
        />

        <Select
          placeholder="Condition"
          value={row.condition || undefined}
          onChange={(value) => onChange(id, "condition", value)}
          className="w-40 shrink-0"
          allowClear
        >
          {conditionOptions.map((opt) => (
            <Option key={opt.value} value={opt.value}>
              {opt.label}
            </Option>
          ))}
        </Select>

        <Input
          placeholder="Value"
          value={row.value}
          onChange={(e) => onChange(id, "value", e.target.value)}
          className="flex-1 min-w-20"
          onFocus={(e) => {
            const sel = e.target.selectionStart ?? (row.value || "").length;
            valueCursorRef.current = {
              start: sel,
              end: e.target.selectionEnd ?? sel,
            };
            onFieldFocus?.(
              `validate_value_${String(id)}`,
              row.value,
              (val: string) => {
                const cur = valueCursorRef.current;
                const base = row.value || "";
                const newVal =
                  base.slice(0, cur.start) + val + base.slice(cur.end);
                valueCursorRef.current = {
                  start: cur.start + val.length,
                  end: cur.start + val.length,
                };
                onChange(id, "value", newVal);
              },
            );
          }}
          onSelect={(e: any) => {
            valueCursorRef.current = {
              start: e.target.selectionStart ?? 0,
              end: e.target.selectionEnd ?? 0,
            };
            onCursorMove?.(
              e.target.selectionStart ?? 0,
              e.target.selectionEnd ?? 0,
            );
          }}
          onKeyUp={(e: any) => {
            valueCursorRef.current = {
              start: e.target.selectionStart ?? 0,
              end: e.target.selectionEnd ?? 0,
            };
            onCursorMove?.(
              e.target.selectionStart ?? 0,
              e.target.selectionEnd ?? 0,
            );
          }}
          onClick={(e: any) => {
            valueCursorRef.current = {
              start: e.target.selectionStart ?? 0,
              end: e.target.selectionEnd ?? 0,
            };
            onCursorMove?.(
              e.target.selectionStart ?? 0,
              e.target.selectionEnd ?? 0,
            );
          }}
        />

        <Button
          icon={<DeleteOutlined />}
          danger
          size="small"
          className="shrink-0"
          onClick={() => onDelete(id)}
        />
      </div>
    );
  },
);

interface ValidateConfigProps {
  formData: any;
  handleFormChange: (key: string, value: any) => void;
  nameError?: string;
  isTurboDark?: boolean;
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

const ValidateHelpContent = () => (
  <div className="w-[230px] p-4 bg-white rounded-lg">
    <div className="flex flex-col gap-6">
      {/* Comparison Guide */}
      <div>
        <div className="space-y-4">
          <div>
            <div className="text-[9px] font-bold text-black uppercase tracking-wider mb-1">
              Left (Source)
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              Session Variable
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              Input storage to be compared
            </div>
          </div>

          <div>
            <div className="text-[9px] font-bold text-black uppercase tracking-wider mb-2.5">
              Right (Target)
            </div>
            <div className="space-y-2">
              <div className="flex gap-3 items-center">
                <span className="font-mono text-[10px] font-bold text-slate-600 bg-slate-50 px-1.5 py-0.5 border border-slate-200 rounded min-w-[42px] text-center">
                  2002
                </span>
                <span className="text-[10px] text-slate-500 font-medium">
                  Direct Value
                </span>
              </div>
              <div className="flex gap-3 items-center">
                <span className="font-mono text-[10px] font-bold text-slate-600 bg-slate-50 px-1.5 py-0.5 border border-slate-200 rounded min-w-[42px] text-center">
                  [var]
                </span>
                <span className="text-[10px] text-slate-500 font-medium">
                  Dynamic Var
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
);
export default function ValidateNode({
  formData,
  handleFormChange,
  nameError,
  globalSettings,
  onFieldFocus,
  onCursorMove,
}: ValidateConfigProps) {
  const [expandedValidateNodeTags, setExpandedValidateNodeTags] =
    useState(false);
  const [activeLogic, setActiveLogic] = useState<"and" | "or">(
    formData.logicGroup?.toLowerCase() === "or" ? "or" : "and",
  );
  const [customOptions, setCustomOptions] = useState<any[]>([]);
  const sensors = useSensors(useSensor(PointerSensor));

  const savedSessionVariables = React.useMemo(() => {
    const props = globalSettings?.callVariables || [];
    const dynamicFields = globalSettings?.dynamicFields || [];

    const allVars = [
      ...props.map((p: any) => ({
        label: `${p.field} (session)`,
        value: p.field, // No prefix for session variables
        source: "Session",
      })),
      ...dynamicFields.map((p: any) => ({
        label: `${p.field} (global)`,
        value: `Global.${p.field}`, // Prefix for global variables
        source: "Global",
      })),
    ];

    // Deduplicate by the newly unique prefixed value
    const varMap = new Map();
    allVars.forEach((item) => {
      if (!varMap.has(item.value)) {
        varMap.set(item.value, item);
      }
    });

    return Array.from(varMap.values());
  }, [globalSettings]);

  // Initialize custom options from existing conditions to ensure saved custom values are displayed
  useEffect(() => {
    if (formData.conditions) {
      const existingValues: any[] = [];

      const sessionVarNames = (globalSettings?.callVariables || []).map(
        (v: any) => (v.field || "").replace(/^\{\{/, "").replace(/\}\}$/, ""), // No prefix for session variables
      );
      const globalVarNames = (globalSettings?.dynamicFields || []).map(
        (v: any) => `Global.${v.field}`,
      );
      const allKnownVarNames = [...sessionVarNames, ...globalVarNames];

      ["and", "or"].forEach((type) => {
        (formData.conditions[type] || []).forEach((row: any) => {
          if (
            row.field &&
            !allKnownVarNames.includes(row.field) &&
            !existingValues.includes(row.field)
          ) {
            existingValues.push(row.field);
          }
        });
      });

      if (existingValues.length > 0) {
        setCustomOptions((prev) => {
          const unique = new Set([...prev, ...existingValues]);
          return Array.from(unique);
        });
      }
    }
  }, [
    formData.conditions,
    globalSettings?.callVariables,
    globalSettings?.dynamicFields,
  ]);

  useEffect(() => {
    if (!formData.conditions) {
      const initialRow = { id: uuidv4(), field: "", condition: "", value: "" };
      handleFormChange("conditions", {
        and: [initialRow],
        or: [initialRow],
      });
    } else {
      // If conditions exist, ensure and/or are in sync based on current logic
      const logic = formData.logicGroup?.toLowerCase() === "or" ? "or" : "and";
      const currentList = formData.conditions[logic] || [];
      const otherLogic = logic === "and" ? "or" : "and";
      const otherList = formData.conditions[otherLogic] || [];

      if (JSON.stringify(currentList) !== JSON.stringify(otherList)) {
        handleFormChange("conditions", {
          and: currentList,
          or: currentList,
        });
      }
    }
  }, [formData.conditions, formData.logicGroup, handleFormChange]);

  const handleAddRow = () => {
    const newRow = { id: uuidv4(), field: "", condition: "", value: "" };
    const currentList = formData.conditions?.[activeLogic] || [];
    const newList = [...currentList, newRow];

    handleFormChange("conditions", {
      and: newList,
      or: newList,
    });
  };

  const handleDeleteRow = (id: UniqueIdentifier) => {
    const currentList = formData.conditions?.[activeLogic] || [];
    const newList = currentList.filter(
      (r: { id: UniqueIdentifier }) => r.id !== id,
    );

    handleFormChange("conditions", {
      and: newList,
      or: newList,
    });
  };

  const handleRowChange = (id: UniqueIdentifier, key: string, value: any) => {
    const currentList = formData.conditions?.[activeLogic] || [];
    const newList = currentList.map((r: { id: UniqueIdentifier }) =>
      r.id === id ? { ...r, [key]: value } : r,
    );

    handleFormChange("conditions", {
      and: newList,
      or: newList,
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    if (active.id !== over.id) {
      const items = formData.conditions?.[activeLogic] || [];
      const oldIndex = items.findIndex(
        (i: { id: UniqueIdentifier }) => i.id === active.id,
      );
      const newIndex = items.findIndex(
        (i: { id: UniqueIdentifier }) => i.id === over.id,
      );

      const newList = arrayMove(items, oldIndex, newIndex);
      handleFormChange("conditions", {
        and: newList,
        or: newList,
      });
    }
  };
  const handleNameChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) =>
      handleFormChange("nodeName", e.target.value),
    [handleFormChange],
  );

  const conditions = formData.conditions;

  if (!conditions) {
    return null;
  }

  return (
    <Form layout="vertical" className="vc-form">
      <div className="flex flex-col gap-3">
        <CustomInput
          label="Name"
          value={formData.nodeName || ""}
          placeholder="Enter name"
          onChange={(e: any) => handleNameChange(e as any)}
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

        <div className="bg-gray-50/50 p-4 rounded-xl border border-gray-100 mb-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div />
              <div className="flex items-center gap-1.5">
                <Text
                  strong
                  className="text-gray-700 uppercase text-xs tracking-wider"
                >
                  Condition Logic
                </Text>
                <Popover
                  content={<ValidateHelpContent />}
                  trigger="hover"
                  placement="rightTop"
                  overlayInnerStyle={{ padding: 0 }}
                  overlayClassName="variable-help-popover"
                >
                  <InfoCircleOutlined
                    className="transition-colors text-[13px]"
                    style={{ cursor: "pointer" }}
                  />
                </Popover>
              </div>
            </div>
            <Segmented
              options={[
                {
                  label: (
                    <Tooltip
                      title="Checks if ALL conditions match simultaneously."
                      mouseEnterDelay={0.5}
                    >
                      <div className="px-1">AND</div>
                    </Tooltip>
                  ),
                  value: "and",
                },
                {
                  label: (
                    <Tooltip
                      title="Checks if ANY one specified condition matches."
                      mouseEnterDelay={0.5}
                    >
                      <div className="px-1">OR</div>
                    </Tooltip>
                  ),
                  value: "or",
                },
              ]}
              value={activeLogic}
              onChange={(val) => {
                const newLogic = val as "and" | "or";
                setActiveLogic(newLogic);
                handleFormChange("logicGroup", newLogic.toUpperCase());
              }}
              className="premium-segmented"
            />
          </div>

          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={conditions[activeLogic].map((r: { id: any }) => r.id)}
              strategy={verticalListSortingStrategy}
            >
              {conditions[activeLogic].map(
                (row: { id: UniqueIdentifier; [key: string]: any }) => (
                  <DraggableRow
                    key={row.id}
                    id={row.id}
                    row={row}
                    onDelete={(id: UniqueIdentifier) => handleDeleteRow(id)}
                    onChange={(id: UniqueIdentifier, key: string, val: any) =>
                      handleRowChange(id, key, val)
                    }
                    customOptions={customOptions}
                    setCustomOptions={setCustomOptions}
                    savedSessionVariables={savedSessionVariables}
                    onFieldFocus={onFieldFocus}
                    onCursorMove={onCursorMove}
                  />
                ),
              )}
            </SortableContext>
          </DndContext>

          <Button
            type="dashed"
            icon={<PlusOutlined />}
            block
            onClick={handleAddRow}
            className="mt-2 border-gray-300 hover:border-blue-400 hover:text-blue-500 rounded-lg h-9"
          >
            Add Condition
          </Button>
        </div>

        <CustomSelect
          label="Tags"
          mode="tags"
          open={false}
          className="pc-form"
          placeholder="Add custom tags"
          suffixIcon={null}
          value={formData.validateNodeTags || []}
          onChange={(tags: any) => handleFormChange("validateNodeTags", tags)}
          options={[]}
          maxTagCount={expandedValidateNodeTags ? undefined : 5}
          maxTagPlaceholder={(omitted: any) => (
            <Tooltip
              title={omitted
                .map(({ label, value }: any) => label || value)
                .join(", ")}
            >
              <Button
                type="link"
                size="small"
                onClick={() => setExpandedValidateNodeTags(true)}
              >
                {`+${omitted.length} more`}
              </Button>
            </Tooltip>
          )}
        />
        {expandedValidateNodeTags && (
          <Button
            type="link"
            size="small"
            onClick={() => setExpandedValidateNodeTags(false)}
          >
            Collapse Tags
          </Button>
        )}
      </div>
    </Form>
  );
}
