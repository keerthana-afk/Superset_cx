import React, { useMemo, useState } from "react";
import { Select, Spin, SelectProps, Form as AntForm, Typography } from "antd";
import debounce from "lodash/debounce";
import { Controller } from "react-hook-form";

export interface DebounceSelectProps<ValueType = any> extends Omit<
  SelectProps<ValueType | ValueType[]>,
  "options" | "children"
> {
  fetchOptions: (search: string) => Promise<ValueType[]>;
  debounceTimeout?: number;
  options: any[];
  className: string | undefined;
  name?: string;
  control?: any;
}

const DebounceSelect = ({
  className,
  fetchOptions,
  options,
  debounceTimeout = 800,
  error,
  name,
  control,
  ...props
}: DebounceSelectProps | any) => {
  const [fetching, setFetching] = useState(false);

  const debounceFetcher = useMemo(() => {
    const loadOptions = async (value: string) => {
      setFetching(true);
      await fetchOptions(value);
      setFetching(false);
    };

    return debounce(loadOptions, debounceTimeout);
  }, [fetchOptions, debounceTimeout]);

  return control && name ? (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <AntForm.Item
          validateStatus={props?.errors?.[name] ? "error" : ""}
          help={props?.errors?.[name]?.message}
          className={`custom-select custom-input-wrapper m-0 ${className || ""}`}
        >
          {!!props?.label && (
            <Typography className="form-label">{props?.label}</Typography>
          )}
          <Select
            size="large"
            className={`custom-input-inner ${props?.selectClassName || ""}`}
            showSearch
            showArrow={true}
            filterOption={false}
            onSearch={debounceFetcher}
            notFoundContent={fetching ? <Spin size="small" /> : null}
            status={error ? "error" : ""}
            {...props}
            {...field}
            options={options}
          />
        </AntForm.Item>
      )}
    />
  ) : (
    <AntForm.Item
      validateStatus={error ? "error" : ""}
      help={error}
      className={`custom-select custom-input-wrapper m-0 ${className || ""}`}
    >
      {!!props?.label && (
        <Typography className="form-label">{props?.label}</Typography>
      )}
      <Select
        size="large"
        className={`custom-input-inner ${props?.selectClassName || ""}`}
        showSearch
        showArrow={true}
        filterOption={false}
        onSearch={debounceFetcher}
        notFoundContent={fetching ? <Spin size="small" /> : null}
        {...props}
        options={options}
        status={error ? "error" : ""}
      />
    </AntForm.Item>
  );
};

export default DebounceSelect;
