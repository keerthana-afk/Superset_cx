import { useState, useCallback, useRef } from "react";
import { Form, Button, Tooltip } from "antd";
import CustomInput from "../../../../../common/input";
import CustomSelect from "../../../../../common/select";

interface TransferNodeProps {
  formData: any;
  handleFormChange: (key: string, value: any) => void;
  nameError?: string;
  isTurboDark?: boolean;
  themeColor?: string;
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

export default function TransferNode({
  formData,
  handleFormChange,
  nameError,
  globalSettings,
  onFieldFocus,
  onCursorMove,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  themeColor,
}: TransferNodeProps) {
  const [expandedTransferNodeTags, setExpandedTransferNodeTags] =
    useState(false);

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

  const transferConfig = formData?.transferConfig || {};

  const formDataRef = useRef(formData);
  formDataRef.current = formData;

  const transferConfigRef = useRef(transferConfig);
  transferConfigRef.current = transferConfig;

  const onFieldFocusRef = useRef(onFieldFocus);
  onFieldFocusRef.current = onFieldFocus;

  const onCursorMoveRef = useRef(onCursorMove);
  onCursorMoveRef.current = onCursorMove;

  const handleTransferConfigChange = (field: string, value: string) => {
    handleFormChange("transferConfig", {
      ...transferConfigRef.current,
      [field]: value,
    });
  };

  return (
    <Form layout="vertical" className="tc-form">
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
          onFocus={(e: any) => {
            const el = e.target;
            const sel = el?.selectionStart ?? 0;
            onFieldFocusRef.current?.(
              "nodeDescription",
              formDataRef.current?.nodeDescription || "",
              (val: string) => {
                const currentVal = formDataRef.current?.nodeDescription || "";
                const start = el?.selectionStart ?? currentVal.length;
                const end = el?.selectionEnd ?? start;
                const newVal =
                  currentVal.slice(0, start) + val + currentVal.slice(end);
                handleFormChange("nodeDescription", newVal);

                const newCursorPos = start + val.length;
                setTimeout(() => {
                  try {
                    el.focus();
                    el.setSelectionRange(newCursorPos, newCursorPos);
                  } catch {
                    // ignore focus errors if input is unmounted
                  }
                }, 0);
                onCursorMoveRef.current?.(newCursorPos, newCursorPos);
              },
              sel,
              el?.selectionEnd ?? sel,
            );
          }}
          onSelect={(e: any) => {
            const el = e.target;
            onCursorMoveRef.current?.(
              el?.selectionStart ?? 0,
              el?.selectionEnd ?? 0,
            );
          }}
          onKeyUp={(e: any) => {
            const el = e.target;
            onCursorMoveRef.current?.(
              el?.selectionStart ?? 0,
              el?.selectionEnd ?? 0,
            );
          }}
          onClick={(e: any) => {
            const el = e.target;
            onCursorMoveRef.current?.(
              el?.selectionStart ?? 0,
              el?.selectionEnd ?? 0,
            );
          }}
        />

        <CustomSelect
          label="Destination Type"
          className="pc-full-width"
          value={transferConfig.destination_type || undefined}
          placeholder="--Select--"
          onChange={(value: any) =>
            handleTransferConfigChange("destination_type", value)
          }
          options={[
            { label: "Extension", value: "extension" },
            { label: "Queue", value: "queue" },
            { label: "VDN", value: "vdn" },
            { label: "App", value: "app" },
          ]}
        />

        <CustomSelect
          label="Subtype"
          className="pc-full-width"
          value={transferConfig.subtype || undefined}
          placeholder="--Select--"
          onChange={(value: any) => {
            handleFormChange("transferConfig", {
              ...transferConfig,
              subtype: value,
              transfer_destination: "",
            });
          }}
          options={[
            { label: "Destination Number", value: "destination_number" },
            { label: "Destination variable", value: "destination_variable" },
          ]}
        />

        <CustomInput
          label="Transfer Destination"
          value={transferConfig?.transfer_destination || ""}
          onChange={(e: any) => {
            const val = e.target.value;
            const filteredVal =
              transferConfigRef.current.subtype === "destination_number"
                ? val.replace(/\D/g, "")
                : val;
            handleTransferConfigChange("transfer_destination", filteredVal);
          }}
          placeholder={
            transferConfig.subtype === "destination_number"
              ? "Enter transfer destination number..."
              : "Select variable or enter destination..."
          }
          onFocus={(e: any) => {
            const el = e.target;
            const sel = el?.selectionStart ?? 0;
            onFieldFocusRef.current?.(
              "transfer_destination",
              transferConfigRef.current.transfer_destination || "",
              (val: string) => {
                const currentVal =
                  transferConfigRef.current.transfer_destination || "";
                const start = el?.selectionStart ?? currentVal.length;
                const end = el?.selectionEnd ?? start;
                const rawNewVal =
                  currentVal.slice(0, start) + val + currentVal.slice(end);
                const filteredVal =
                  transferConfigRef.current.subtype === "destination_number"
                    ? rawNewVal.replace(/\D/g, "")
                    : rawNewVal;
                handleTransferConfigChange("transfer_destination", filteredVal);

                const newCursorPos = start + val.length;
                setTimeout(() => {
                  try {
                    el.focus();
                    el.setSelectionRange(newCursorPos, newCursorPos);
                  } catch {
                    // ignore focus errors if input is unmounted
                  }
                }, 0);
                onCursorMoveRef.current?.(newCursorPos, newCursorPos);
              },
              sel,
              el?.selectionEnd ?? sel,
            );
          }}
          onSelect={(e: any) => {
            const el = e.target;
            onCursorMoveRef.current?.(
              el?.selectionStart ?? 0,
              el?.selectionEnd ?? 0,
            );
          }}
          onKeyUp={(e: any) => {
            const el = e.target;
            onCursorMoveRef.current?.(
              el?.selectionStart ?? 0,
              el?.selectionEnd ?? 0,
            );
          }}
          onClick={(e: any) => {
            const el = e.target;
            onCursorMoveRef.current?.(
              el?.selectionStart ?? 0,
              el?.selectionEnd ?? 0,
            );
          }}
        />

        <CustomInput
          label="Variable Checks"
          value={transferConfig.variable_checks || ""}
          onChange={(e: any) =>
            handleTransferConfigChange("variable_checks", e.target.value)
          }
          placeholder="Enter variable checks..."
          onFocus={(e: any) => {
            const el = e.target;
            const sel = el?.selectionStart ?? 0;
            onFieldFocusRef.current?.(
              "variable_checks",
              transferConfigRef.current.variable_checks || "",
              (val: string) => {
                const currentVal =
                  transferConfigRef.current.variable_checks || "";
                const start = el?.selectionStart ?? currentVal.length;
                const end = el?.selectionEnd ?? start;
                const newVal =
                  currentVal.slice(0, start) + val + currentVal.slice(end);
                handleTransferConfigChange("variable_checks", newVal);

                const newCursorPos = start + val.length;
                setTimeout(() => {
                  try {
                    el.focus();
                    el.setSelectionRange(newCursorPos, newCursorPos);
                  } catch {
                    // ignore focus errors if input is unmounted
                  }
                }, 0);
                onCursorMoveRef.current?.(newCursorPos, newCursorPos);
              },
              sel,
              el?.selectionEnd ?? sel,
            );
          }}
          onSelect={(e: any) => {
            const el = e.target;
            onCursorMoveRef.current?.(
              el?.selectionStart ?? 0,
              el?.selectionEnd ?? 0,
            );
          }}
          onKeyUp={(e: any) => {
            const el = e.target;
            onCursorMoveRef.current?.(
              el?.selectionStart ?? 0,
              el?.selectionEnd ?? 0,
            );
          }}
          onClick={(e: any) => {
            const el = e.target;
            onCursorMoveRef.current?.(
              el?.selectionStart ?? 0,
              el?.selectionEnd ?? 0,
            );
          }}
        />

        <CustomInput
          label="UUI"
          type="textarea"
          rows={3}
          value={transferConfig.uui || ""}
          onChange={(e: any) =>
            handleTransferConfigChange("uui", e.target.value)
          }
          placeholder="Enter User-to-User Information (UUI)..."
          onFocus={(e: any) => {
            const el = e.target;
            const sel = el?.selectionStart ?? 0;
            onFieldFocusRef.current?.(
              "uui",
              transferConfigRef.current.uui || "",
              (val: string) => {
                const currentVal = transferConfigRef.current.uui || "";
                const start = el?.selectionStart ?? currentVal.length;
                const end = el?.selectionEnd ?? start;
                const newVal =
                  currentVal.slice(0, start) + val + currentVal.slice(end);
                handleTransferConfigChange("uui", newVal);

                const newCursorPos = start + val.length;
                setTimeout(() => {
                  try {
                    el.focus();
                    el.setSelectionRange(newCursorPos, newCursorPos);
                  } catch {
                    // ignore focus errors if input is unmounted
                  }
                }, 0);
                onCursorMoveRef.current?.(newCursorPos, newCursorPos);
              },
              sel,
              el?.selectionEnd ?? sel,
            );
          }}
          onSelect={(e: any) => {
            const el = e.target;
            onCursorMoveRef.current?.(
              el?.selectionStart ?? 0,
              el?.selectionEnd ?? 0,
            );
          }}
          onKeyUp={(e: any) => {
            const el = e.target;
            onCursorMoveRef.current?.(
              el?.selectionStart ?? 0,
              el?.selectionEnd ?? 0,
            );
          }}
          onClick={(e: any) => {
            const el = e.target;
            onCursorMoveRef.current?.(
              el?.selectionStart ?? 0,
              el?.selectionEnd ?? 0,
            );
          }}
        />

        <CustomSelect
          label="Tags"
          className="pc-full-width"
          mode="tags"
          open={false}
          showSearch={false}
          suffixIcon={null}
          placeholder="Add custom tags"
          value={formData?.transferNodeTags || []}
          onChange={(tags: any) => handleFormChange("transferNodeTags", tags)}
          options={[]}
          onFocus={() => {
            onFieldFocusRef.current?.(
              "transferNodeTags",
              formDataRef.current?.transferNodeTags || [],
              (val: string) => {
                const currentTags = formDataRef.current?.transferNodeTags || [];
                if (!currentTags.includes(val)) {
                  handleFormChange("transferNodeTags", [...currentTags, val]);
                }
              },
            );
          }}
          maxTagCount={expandedTransferNodeTags ? undefined : 5}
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
                onClick={() => setExpandedTransferNodeTags(true)}
              >
                {`+${omitted.length} more`}
              </Button>
            </Tooltip>
          )}
        />
        {expandedTransferNodeTags && (
          <Button
            type="link"
            size="small"
            onClick={() => setExpandedTransferNodeTags(false)}
          >
            Collapse Tags
          </Button>
        )}
      </div>
    </Form>
  );
}
