import React from "react";
import { Select, Form as AntForm, Typography } from "antd";
import type { SelectProps } from "antd";
import type { DefaultOptionType } from "antd/es/select";

type CustomSelectProps = SelectProps<any> & {
  name?: string;
  error?: string;
  size?: "small" | "large";
  className?: string;
  selectClassName?: string;
  labelClassName?: string;
  value?: any;
  placeholder?: string;
  onChange?: (value: any) => void | any;
  label?: string | React.ReactElement;
  helperText?: string;
  options: DefaultOptionType[];
  disabled?: boolean;
  mode?: "multiple" | "tags" | undefined;
  allowClear?: boolean;
  isRequired?: boolean;
  [key: string]: any;
};

const CustomSelect: React.FC<CustomSelectProps> = ({
  error,
  size = "large",
  className,
  selectClassName,
  labelClassName,
  label,
  value,
  placeholder,
  onChange,
  options,
  disabled = false,
  mode,
  helperText,
  allowClear = true,
  showSearch = true,
  isRequired = false,
  ...props
}) => {
  return (
    <AntForm.Item
      validateStatus={error ? "error" : ""}
      help={error}
      className={`custom-select custom-input-wrapper m-0 ${className || ""}`}
    >
      {!!label && (
        <Typography className={`form-label ${labelClassName}`}>
          {label}
          {isRequired && <span className="text-red-500 ml-1">*</span>}
        </Typography>
      )}
      <Select
        className={`custom-input-inner ${selectClassName || ""}`}
        size={size}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        options={options}
        disabled={disabled}
        mode={mode}
        showSearch={showSearch}
        allowClear={allowClear}
        {...props}
      />
      {!!helperText && (
        <Typography className=" text-muted mt-1 fs-12">{helperText}</Typography>
      )}
    </AntForm.Item>
  );
};

export default CustomSelect;
