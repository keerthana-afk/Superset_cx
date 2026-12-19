import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Modal, Input, Select, Button, Typography, message } from "antd";

const { Text } = Typography;
const { Option } = Select;
const { TextArea } = Input;

interface NodePropertyOption {
  label: string;
  value: string;
  property_type?: string;
  [key: string]: any;
}

interface NodePropertyModalProps {
  visible: boolean;
  onCancel: () => void;
  onSave: (data: any) => void;
  isEditing?: boolean;
  initialData?: any;
  nodePropertiesOptions?: NodePropertyOption[];
  usedKeys?: Set<string>;
  themeColor?: string;
}

const NodePropertyModal: React.FC<NodePropertyModalProps> = ({
  visible,
  onCancel,
  onSave,
  isEditing = false,
  initialData = {},
  nodePropertiesOptions = [],
  usedKeys = new Set(),
}) => {
  const [propertyName, setPropertyName] = useState("");
  const [valueType, setValueType] = useState("");
  const [fieldValue, setFieldValue] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isBuiltInProperty, setIsBuiltInProperty] = useState(false);

  const jsonPreview = useMemo(() => {
    if (!fieldValue || !fieldValue.trim()) {
      return "{}";
    }

    try {
      let jsonStr = fieldValue.trim();
      if (!jsonStr.startsWith("{") && !jsonStr.startsWith("[")) {
        jsonStr = `{${jsonStr}}`;
      }
      const parsed = JSON.parse(jsonStr);
      return JSON.stringify(parsed, null, 2);
    } catch {
      return "Invalid JSON format";
    }
  }, [fieldValue]);

  const arrayPreview = useMemo(() => {
    if (!fieldValue || !fieldValue.trim()) {
      return "[]";
    }

    const items = fieldValue
      .split(/[\n,]+/)
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

    if (items.length === 0) return "[]";

    return (
      "[\n" +
      items
        .map(
          (item, index, arr) =>
            `  "${item}"${index < arr.length - 1 ? "," : ""}`,
        )
        .join("\n") +
      "\n]"
    );
  }, [fieldValue]);

  const builtInPropertyForInitialData = useMemo(
    () => nodePropertiesOptions.find((opt) => opt.label === initialData?.field),
    [nodePropertiesOptions, initialData?.field],
  );

  useEffect(() => {
    if (!visible || !initialData) return;

    const isBuiltIn = !!builtInPropertyForInitialData;
    setIsBuiltInProperty(isBuiltIn);

    setPropertyName(initialData.field || "");

    if (isEditing && initialData.type) {
      setValueType(initialData.type);
    } else {
      setValueType("");
    }

    if (isEditing && initialData.value !== undefined) {
      let processedValue = "";
      const type = initialData.type;

      if (type === "array" && Array.isArray(initialData.value)) {
        processedValue = initialData.value.join(", ");
      } else if (type === "json" && typeof initialData.value === "object") {
        processedValue = JSON.stringify(initialData.value, null, 2);
      } else if (type === "boolean") {
        processedValue = initialData.value ? "true" : "false";
      } else {
        processedValue = String(initialData.value);
      }

      setFieldValue(processedValue);
    } else {
      setFieldValue("");
    }
  }, [visible, initialData, isEditing, builtInPropertyForInitialData]);

  const handleCancel = () => {
    setPropertyName("");
    setValueType("");
    setFieldValue("");
    setIsBuiltInProperty(false);
    setIsSubmitting(false);
    onCancel();
  };

  const processValue = (fieldValue: any, valueType: string) => {
    let processedValue = fieldValue;

    if (valueType === "json") {
      try {
        processedValue = JSON.parse(fieldValue);
      } catch {
        throw new Error("Invalid JSON format");
      }
    } else if (valueType === "array") {
      if (fieldValue && fieldValue.trim() !== "") {
        processedValue = fieldValue
          .split(/[\n,]+/)
          .map((item: string) => item.trim())
          .filter((item: string | any[]) => item.length > 0);
      } else {
        processedValue = [];
      }
    } else if (valueType === "boolean") {
      processedValue = fieldValue === true || fieldValue === "true";
    }

    return processedValue;
  };

  const builtInProperty = useMemo(
    () =>
      nodePropertiesOptions.find((opt) => opt.label === propertyName.trim()),
    [nodePropertiesOptions, propertyName],
  );

  const shouldDisableSubmit = useCallback(() => {
    if (!propertyName.trim() || !valueType) return true;

    if (!isEditing && usedKeys.has(propertyName.trim())) return true;

    if (builtInProperty && builtInProperty.property_type === "global") {
      if (
        valueType === "string" ||
        valueType === "array" ||
        valueType === "json"
      ) {
        if (!fieldValue || fieldValue.trim() === "") return true;
      }
    }

    return false;
  }, [
    propertyName,
    valueType,
    isEditing,
    usedKeys,
    builtInProperty,
    fieldValue,
  ]);

  const handleSubmit = async () => {
    try {
      const fieldName = propertyName.trim();

      if (!fieldName) {
        message.error("Please enter a property name");
        return;
      }

      if (!valueType) {
        message.error("Please select a value type");
        return;
      }

      if (!isEditing && usedKeys.has(fieldName)) {
        message.error(`Property "${fieldName}" already exists`);
        return;
      }

      setIsSubmitting(true);

      let processedValue;
      try {
        processedValue = processValue(fieldValue, valueType);
      } catch {
        //message.error(error.message);
        setIsSubmitting(false);
        return;
      }

      onSave({
        field: fieldName,
        value: processedValue,
        type: valueType,
      });

      setPropertyName("");
      setValueType("");
      setFieldValue("");
      setIsBuiltInProperty(false);
      setIsSubmitting(false);
    } catch (error) {
      console.error("Validation failed:", error);
      setIsSubmitting(false);
    }
  };

  const renderPropertyNameInput = () => {
    if (isBuiltInProperty) {
      return (
        <div className="node-property-input-group">
          <Text strong className="node-property-section-title">
            Property Name
          </Text>
          <Input
            value={propertyName}
            readOnly
            size="large"
            className="node-property-readonly-input"
          />
        </div>
      );
    } else {
      return (
        <div className="node-property-input-group">
          <Text strong className="node-property-section-title">
            Property Name
          </Text>
          <Input
            placeholder="Enter property name"
            value={propertyName}
            onChange={(e) => setPropertyName(e.target.value)}
            size="large"
          />
        </div>
      );
    }
  };

  const renderValueInput = () => {
    if (!valueType) return null;

    switch (valueType) {
      case "string":
        return (
          <div className="node-property-input-group">
            <Text strong className="node-property-section-title">
              String Value
            </Text>
            <Input
              placeholder="Enter text value"
              value={fieldValue}
              onChange={(e) => setFieldValue(e.target.value)}
              size="large"
            />
          </div>
        );

      case "boolean":
        return (
          <div className="node-property-input-group">
            <Text strong className="node-property-section-title">
              Boolean Value
            </Text>
            <div className="node-property-boolean-buttons">
              <Button
                className={`node-property-boolean-button ${fieldValue === "true" ? "theme-btn-primary" : "default"}`}
                size="large"
                onClick={() => setFieldValue("true")}
              >
                <div className="node-property-boolean-btn-content">
                  <div className="node-property-boolean-icon">✓</div>
                  <div>True</div>
                </div>
              </Button>
              <Button
                className={`node-property-boolean-button ${fieldValue === "false" ? "theme-btn-primary" : "default"}`}
                size="large"
                onClick={() => setFieldValue("false")}
              >
                <div className="node-property-boolean-btn-content">
                  <div className="node-property-boolean-icon">✗</div>
                  <div>False</div>
                </div>
              </Button>
            </div>
            <div className="node-property-selection-preview">
              <Text type="secondary">
                Current:{" "}
                <Text strong>
                  {fieldValue === "true"
                    ? "True"
                    : fieldValue === "false"
                      ? "False"
                      : "Not selected"}
                </Text>
              </Text>
            </div>
          </div>
        );

      case "array":
        return (
          <div className="node-property-input-group">
            <Text strong className="node-property-section-title">
              Array Values
            </Text>
            <TextArea
              placeholder="Enter values separated by commas or new lines"
              value={fieldValue}
              onChange={(e) => setFieldValue(e.target.value)}
              rows={4}
              className="node-property-textarea node-property-full-width"
            />
            <div className="node-property-help-text">
              <Text type="secondary">
                • Values will be trimmed automatically
              </Text>
            </div>
          </div>
        );

      case "json":
        return (
          <div className="node-property-input-group">
            <Text strong className="node-property-section-title">
              JSON Object
            </Text>
            <TextArea
              placeholder={`{
  "key": "value",
  "number": 123,
  "enabled": true,
  "list": ["item1", "item2"]
}`}
              value={fieldValue}
              onChange={(e) => setFieldValue(e.target.value)}
              rows={4}
              className="node-property-json-textarea node-property-full-width"
            />
            <div className="node-property-help-text">
              <Text type="secondary">
                <div>• Enter key-value pairs (braces added automatically)</div>
                <div>• Use double quotes for keys and string values</div>
              </Text>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  const renderInfoText = () => {
    const builtInProperty = nodePropertiesOptions.find(
      (opt) => opt.label === propertyName.trim(),
    );

    const isBuiltIn = !!builtInProperty;
    const propertyType = builtInProperty?.property_type || "custom";

    if (isBuiltIn) {
      return (
        <div className="node-property-help-text">
          <Text type="secondary" className="node-property-info-text">
            Type:{" "}
            <Text strong>
              {propertyType === "global"
                ? "Global Built-in"
                : propertyType === "session"
                  ? "Session Built-in"
                  : propertyType === "event"
                    ? "Event Built-in"
                    : "Built-in"}
            </Text>
          </Text>
          {propertyType === "global" && (
            <Text type="secondary" className="node-property-warning-text">
              ⚠ Global built-in values do not accept null/empty values
            </Text>
          )}
          {(propertyType === "session" || propertyType === "event") && (
            <Text type="secondary" className="node-property-success-text">
              ✓ {propertyType === "session" ? "Session" : "Event"} built-in
              values allow null/empty values
            </Text>
          )}
        </div>
      );
    }

    return (
      <div className="node-property-help-text">
        <Text type="secondary" className="node-property-info-text">
          Type: <Text strong>Custom Property</Text>
        </Text>
        <Text type="secondary" className="node-property-success-text">
          ✓ Custom properties allow null/empty values
        </Text>
      </div>
    );
  };

  const renderPreviewSection = () => {
    if (!valueType) return null;

    let previewContent = "";

    switch (valueType) {
      case "string":
        previewContent = `"${fieldValue}"`;
        break;

      case "boolean":
        previewContent = fieldValue === "true" ? "true" : "false";
        break;

      case "array":
        previewContent = arrayPreview;
        break;

      case "json":
        previewContent = jsonPreview;
        break;

      default:
        previewContent = "";
    }

    return (
      <div className="node-property-preview-container">
        <Text type="secondary" className="node-property-preview-label">
          Preview ({valueType.toUpperCase()}):
        </Text>
        <div
          className={`node-property-preview-content ${
            valueType === "json"
              ? "node-property-json-preview"
              : "node-property-array-preview"
          }`}
        >
          {previewContent}
        </div>
      </div>
    );
  };

  const modalTitle = (
    <div className="node-property-modal-title-container">
      <Text strong className="node-property-modal-title">
        {isEditing ? "Edit Property" : "➕ Add Property"}
      </Text>
    </div>
  );

  return (
    <Modal
      title={modalTitle}
      open={visible}
      onCancel={handleCancel}
      footer={[
        <Button key="cancel" onClick={handleCancel} disabled={isSubmitting}>
          Cancel
        </Button>,
        <Button
          key="submit"
          onClick={handleSubmit}
          loading={isSubmitting}
          disabled={shouldDisableSubmit()}
          className="theme-btn-primary"
        >
          {isEditing ? "Update Property" : "Add Property"}
        </Button>,
      ]}
      width={520}
      centered
      destroyOnClose
    >
      <div className="node-property-modal-content">
        {renderPropertyNameInput()}

        <div className="node-property-input-group">
          <Text strong className="node-property-section-title">
            Value Type
          </Text>
          <Select
            placeholder="Select type"
            value={valueType || undefined}
            onChange={(value) => {
              setValueType(value);

              if (isEditing && value === initialData.type) {
                // Restore initial value
              } else {
                setFieldValue("");
              }
            }}
            size="large"
            className="node-property-full-width"
          >
            <Option value="string">String</Option>
            <Option value="boolean">Boolean</Option>
            <Option value="array">Array</Option>
            <Option value="json">JSON</Option>
          </Select>
        </div>

        {renderValueInput()}
        {renderPreviewSection()}
        {renderInfoText()}
      </div>
    </Modal>
  );
};

export default NodePropertyModal;
