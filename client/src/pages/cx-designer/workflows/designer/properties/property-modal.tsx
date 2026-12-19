import React, { useState, useEffect, useMemo } from "react";
import {
  Button,
  Typography,
  message,
  Modal,
  Form,
  Row,
  Col,
  Space,
} from "antd";
import CustomInput from "../../../../../common/input";
import CustomSelect from "../../../../../common/select";
import { getPropertyPlaceholderVal } from "./placeholder-utils";

const { Text } = Typography;

interface PropertyModalProps {
  visible: boolean;
  onCancel: () => void;
  onSave: (data: {
    field: string;
    value: any;
    type: string;
    subtype?: string;
  }) => Promise<void> | void;
  isEditing?: boolean;
  propertyType?: string;
  initialData?: {
    field?: string;
    value?: any;
    type?: string;
    label?: string;
    subtype?: string;
  };
  isCustom?: boolean;
  themeColor?: string;
  nodePropertiesOptions?: any[];
  existingKeys?: string[];
}

const PropertyModal: React.FC<PropertyModalProps> = ({
  visible,
  onCancel,
  onSave,
  isEditing = false,
  propertyType = "Global",
  initialData = {},
  isCustom = true,
  themeColor,
  nodePropertiesOptions = [],
  existingKeys = [],
}) => {
  const [form] = Form.useForm();
  const [propertyName, setPropertyName] = useState("");
  const [valueType, setValueType] = useState("");
  const [fieldValue, setFieldValue] = useState<any>("");
  const [arraySubtype, setArraySubtype] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);

  const jsonPreview = useMemo(() => {
    if (valueType !== "json") return null;

    try {
      if (
        !fieldValue ||
        (typeof fieldValue === "string" && !fieldValue.trim())
      ) {
        return <div>{"{}"}</div>;
      }

      let jsonStr =
        typeof fieldValue === "string"
          ? fieldValue.trim()
          : JSON.stringify(fieldValue);
      if (!jsonStr.startsWith("{") && !jsonStr.startsWith("[")) {
        jsonStr = `{${jsonStr}}`;
      }

      const parsed = JSON.parse(jsonStr);
      const entries = Object.entries(parsed);

      return (
        <div>
          {"{"}
          <br />

          {entries.map(([key, val], index, arr) => (
            <div key={key} className="property-preview-item">
              "{key}": {JSON.stringify(val)}
              {index < arr.length - 1 ? "," : ""}
            </div>
          ))}
          <br />
          {"}"}
        </div>
      );
    } catch {
      return <Text type="danger">Invalid JSON</Text>;
    }
  }, [valueType, fieldValue]);

  // Set default subtype to PATH when array is selected (except for special source properties)
  useEffect(() => {
    const isSpecialSource =
      propertyName === "AudioLibrarySource" ||
      propertyName === "StandardAudioLibrarySource";
    if (valueType === "array" && !arraySubtype && !isSpecialSource) {
      setArraySubtype("PATH");
      form.setFieldsValue({ arraySubtype: "PATH" });
    }
  }, [valueType, arraySubtype, form, propertyName]);

  useEffect(() => {
    if (!visible) return;

    const name = initialData?.field || "";
    let type = initialData?.type || "";
    const subtype = initialData?.subtype || "";

    // Dynamically look up datatype from database properties options
    if (name && nodePropertiesOptions && nodePropertiesOptions.length > 0) {
      const opt = nodePropertiesOptions.find(
        (o: any) => o.label === name || o.property === name || o.value === name,
      );
      if (opt && opt.property_data_type) {
        const dbType = opt.property_data_type.toLowerCase();
        if (["string", "boolean", "array", "json"].includes(dbType)) {
          type = dbType;
        }
      }
    }

    // Force "AudioLibrarySource" and "StandardAudioLibrarySource" to be 'array' type by default
    if (
      name === "AudioLibrarySource" ||
      name === "StandardAudioLibrarySource"
    ) {
      type = "array";
    }

    setPropertyName(name);
    setValueType(type);
    setArraySubtype(subtype);

    let processedValue: any = "";
    if (initialData?.value !== undefined) {
      if (type === "array" && Array.isArray(initialData.value)) {
        processedValue = initialData.value.join(", ");
      } else if (type === "json" && typeof initialData.value === "object") {
        processedValue = JSON.stringify(initialData.value, null, 2);
      } else if (type === "boolean") {
        processedValue = initialData.value ? "true" : "false";
      } else {
        processedValue = String(initialData.value);
      }
    }

    if (
      name === "AudioLibrarySource" ||
      name === "StandardAudioLibrarySource"
    ) {
      const lower = String(processedValue || "").toLowerCase();
      processedValue = lower === "url" ? "url" : "path";
    }

    setFieldValue(processedValue);

    // Ant Design Form sync
    form.setFieldsValue({
      propertyName: name,
      valueType: type,
      fieldValue: processedValue,
      arraySubtype: subtype,
    });
  }, [
    initialData?.field,
    initialData?.type,
    initialData?.value,
    initialData?.subtype,
    visible,
    form,
    nodePropertiesOptions,
  ]);

  const handleCancel = () => {
    setPropertyName("");
    setValueType("string");
    setFieldValue("");
    setArraySubtype("");
    form.resetFields();
    setIsSubmitting(false);
    onCancel();
  };

  const handleSubmit = async () => {
    if (!propertyName || propertyName.trim() === "") {
      message.error("Property Name is required");
      form.setFields([
        {
          name: "propertyName",
          errors: ["Property Name is required"],
        },
      ]);
      return;
    }

    if (!valueType) {
      message.error("Value Type is required");
      form.setFields([
        {
          name: "valueType",
          errors: ["Value Type is required"],
        },
      ]);
      return;
    }

    if (!isEditing && existingKeys.includes(propertyName.trim())) {
      message.error(`Property "${propertyName.trim()}" already exists`);
      form.setFields([
        {
          name: "propertyName",
          errors: [`Property already exists`],
        },
      ]);
      return;
    }

    const isSpecialSource =
      propertyName === "AudioLibrarySource" ||
      propertyName === "StandardAudioLibrarySource";
    if (valueType === "array" && !arraySubtype && !isSpecialSource) {
      message.error("Array Subtype is required");
      return;
    }

    try {
      await form.validateFields();
    } catch {
      return;
    }

    if (!isCustom && propertyType === "Global") {
      if (
        (valueType === "string" ||
          valueType === "array" ||
          valueType === "json") &&
        (!fieldValue ||
          (typeof fieldValue === "string" && fieldValue.trim() === ""))
      ) {
        message.error("Global built-in properties require a value");
        return;
      }
    }

    setIsSubmitting(true);

    try {
      const processedValue = processFieldValue(fieldValue, valueType);

      await onSave({
        field: propertyName.trim(),
        value: processedValue,
        type: valueType,
        subtype:
          valueType === "array" && !isSpecialSource ? arraySubtype : undefined,
      });

      // Batch state resets
      setPropertyName("");
      setValueType("");
      setFieldValue("");
      setArraySubtype("");
      form.resetFields();
    } catch (error: any) {
      message.error(error.message || "Failed to save property");
    } finally {
      setIsSubmitting(false);
    }
  };

  const processFieldValue = (value: any, type: string) => {
    if (type === "json") {
      try {
        if (typeof value === "string" && !value.trim()) return {};
        let jsonStr =
          typeof value === "string" ? value.trim() : JSON.stringify(value);
        if (!jsonStr.startsWith("{") && !jsonStr.startsWith("[")) {
          jsonStr = `{${jsonStr}}`;
        }
        return JSON.parse(jsonStr);
      } catch {
        throw new Error("Invalid JSON format. Please check your syntax.");
      }
    } else if (type === "array") {
      if (value && typeof value === "string" && value.trim() !== "") {
        return value
          .split(/[\n,]+/)
          .map((item) => item.trim())
          .filter((item) => item.length > 0);
      }
      return [];
    } else if (type === "boolean") {
      return value === true || value === "true";
    }
    return value;
  };

  return (
    <Modal
      title={
        <Space>
          <Text strong>
            {isEditing ? "Edit " : "Add "}
            {isCustom ? "Custom " : "Built-in "}
            Property
          </Text>
          {propertyType && (
            <div className="text-xs px-2 py-0.5 bg-gray-100 rounded">
              {propertyType}
            </div>
          )}
        </Space>
      }
      open={visible}
      onCancel={handleCancel}
      footer={[
        <Button
          key="cancel"
          onClick={handleCancel}
          size="large"
          disabled={isSubmitting}
        >
          Cancel
        </Button>,
        <Button
          key="submit"
          type="primary"
          size="large"
          onClick={handleSubmit}
          loading={isSubmitting}
          className="theme-btn-primary"
          style={
            themeColor
              ? { backgroundColor: themeColor, borderColor: themeColor }
              : undefined
          }
        >
          {isEditing ? "Update Property" : "Add Property"}
        </Button>,
      ]}
      width={600}
      maskClosable={false}
      destroyOnClose
    >
      <Form
        layout="vertical"
        form={form}
        initialValues={{ propertyName, valueType, fieldValue, arraySubtype }}
      >
        <Row gutter={16}>
          <Col span={12}>
            <CustomInput
              label="Property Name"
              name="propertyName"
              placeholder="Enter property name"
              value={propertyName}
              onChange={(e: any) => setPropertyName(e.target.value)}
              disabled={!isCustom}
              isRequired
              helperText={
                !isCustom && initialData?.label
                  ? `Built-in: ${initialData.label}`
                  : undefined
              }
            />
          </Col>
          <Col span={12}>
            <CustomSelect
              label="Value Type"
              name="valueType"
              placeholder="Select value type"
              value={valueType || undefined}
              onChange={(value: any) => {
                setValueType(value);
                setFieldValue("");
                setArraySubtype("");
                form.setFieldsValue({ fieldValue: "", arraySubtype: "" });
              }}
              isRequired
              options={[
                { label: "String", value: "string" },
                { label: "Boolean", value: "boolean" },
                { label: "Array", value: "array" },
                { label: "JSON", value: "json" },
              ]}
            />
          </Col>
        </Row>

        {valueType === "string" && (
          <div className="flex flex-col gap-2">
            <CustomInput
              label="String Value"
              name="fieldValue"
              placeholder={getPropertyPlaceholderVal(
                propertyName,
                valueType,
                undefined,
                nodePropertiesOptions,
              )}
              value={fieldValue}
              onChange={(e: any) => setFieldValue(e.target.value)}
              helperText="Any text value will be stored as a string"
            />
          </div>
        )}

        {valueType === "boolean" && (
          <Form.Item label="Boolean Value" name="fieldValue">
            <Row gutter={16}>
              <Col span={12}>
                <Button
                  className={
                    fieldValue === true || fieldValue === "true"
                      ? "theme-btn-primary"
                      : "default"
                  }
                  size="large"
                  block
                  onClick={() => {
                    setFieldValue(true);
                    form.setFieldsValue({ fieldValue: true });
                  }}
                >
                  True
                </Button>
              </Col>
              <Col span={12}>
                <Button
                  className={
                    fieldValue === false || fieldValue === "false"
                      ? "theme-btn-primary"
                      : "default"
                  }
                  size="large"
                  block
                  onClick={() => {
                    setFieldValue(false);
                    form.setFieldsValue({ fieldValue: false });
                  }}
                >
                  False
                </Button>
              </Col>
            </Row>
          </Form.Item>
        )}

        {valueType === "array" && (
          <div className="flex flex-col gap-4 mt-2">
            {propertyName === "AudioLibrarySource" ||
            propertyName === "StandardAudioLibrarySource" ? (
              <CustomSelect
                label="Property Value"
                name="fieldValue"
                placeholder="Select source type"
                value={fieldValue || undefined}
                onChange={(value: any) => {
                  setFieldValue(value);
                  form.setFieldsValue({ fieldValue: value });
                }}
                isRequired
                options={[
                  { label: "path", value: "path" },
                  { label: "url", value: "url" },
                ]}
              />
            ) : (
              <div className="flex flex-col gap-2">
                <CustomInput
                  label="Array Values"
                  name="fieldValue"
                  placeholder={getPropertyPlaceholderVal(
                    propertyName,
                    valueType,
                    undefined,
                    nodePropertiesOptions,
                  )}
                  value={fieldValue}
                  onChange={(e: any) => setFieldValue(e.target.value)}
                  rows={4}
                  helperText="Enter array values separated by commas or new lines"
                />
              </div>
            )}
          </div>
        )}

        {valueType === "json" && (
          <div className="flex flex-col gap-2">
            <CustomInput
              label="JSON Object"
              name="fieldValue"
              placeholder={getPropertyPlaceholderVal(
                propertyName,
                valueType,
                undefined,
                nodePropertiesOptions,
              )}
              value={fieldValue}
              onChange={(e: any) => setFieldValue(e.target.value)}
              rows={6}
              helperText="Enter a valid JSON object. Use {} for objects or [] for arrays."
            />
            <div className="mt-2 p-2 bg-gray-50 rounded">
              <Text type="secondary" className="text-xs">
                Preview JSON:
              </Text>
              {jsonPreview}
            </div>
          </div>
        )}
      </Form>
    </Modal>
  );
};

export default PropertyModal;
