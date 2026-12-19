import React from "react";
import { Input, Form as AntForm, Typography, InputNumber } from "antd";

type InputProps = {
  name?: string;
  error?: string;
  size?: "small" | "large";
  readOnly?: boolean;
  className?: string;
  inputClassName?: string;
  labelClassName?: string;
  value?: string | number | null;
  placeholder?: string;
  onChange?: (data: any) => void;
  label?: string | React.ReactElement;
  helperText?: string;
  type?: "text" | "password" | "textarea" | "number";
  disabled?: boolean;
  allowClear?: boolean;
  isRequired?: boolean;
  controls?: boolean | { upIcon?: React.ReactNode; downIcon?: React.ReactNode };
  [key: string]: any;
};
function CustomInput({
  error,
  size = "large",
  readOnly = false,
  className,
  inputClassName,
  labelClassName,
  label,
  value,
  type,
  placeholder,
  helperText,
  onChange,
  disabled = false,
  allowClear = true,
  isRequired = false,
  controls = true,
  ...rest
}: InputProps) {
  const InputComponentType = {
    password: Input.Password,
    textarea: Input.TextArea,
    number: InputNumber,
  };

  const InputComponent = type
    ? InputComponentType[type as keyof typeof InputComponentType] || Input
    : Input;

  const InputComponentProps = {
    className: `custom-input-inner ${inputClassName || ""}`,
    size,
    value: value || "",
    onChange,
    placeholder,
    readOnly,
    type,
    disabled,
    allowClear,
    ...rest,
  };
  if (type === "number") {
    Object.assign(InputComponentProps, { controls });
  }

  return (
    <AntForm.Item
      validateStatus={error ? "error" : ""}
      help={error}
      className={`m-0 custom-input-wrapper ${className || ""}`}
    >
      {!!label && (
        <Typography className={`form-label ${labelClassName}`}>
          {label}
          {isRequired && <span className="text-red-500 ml-1">*</span>}
        </Typography>
      )}
      <InputComponent {...InputComponentProps} />
      {!!helperText && (
        <Typography className="text-muted mt-1 fs-12">{helperText}</Typography>
      )}
    </AntForm.Item>
  );
}

export default CustomInput;
