import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useCallback,
  useState,
} from "react";
import type { SubmitHandler, UseFormReturn } from "react-hook-form";
import { Controller } from "react-hook-form";
import { z } from "zod";
import { Form } from "../../../common/form";
import CustomInput from "../../../common/input";
import { Button, Col, Row, Tag, Typography } from "antd";
import type { TableColumnsType, TransferProps } from "antd";
import CustomSelect from "../../../common/select";
import { useQuery } from "@apollo/client";
import { toast } from "react-toastify";
import TableTransfer from "../../../common/transfer-table";
import type {
  DataType,
  TableTransferProps,
} from "../../../common/transfer-table";
import { GET_NODE_PROPERTIES } from "../../../core/data/queries/workflow-module";
import { v4 as uuidv4 } from "uuid";

type FormProps = {
  name?: string;
  type?: string;
  channel?: string;
  content?: any;
  handleSubmit: (e: any) => any;
  canEdit?: boolean;
  disableChannel?: boolean;
  disableType?: boolean;
  id?: number | string;
  handleClose?: () => void;
  actionLoading?: boolean;
};

const getTagColor = (value: string) => {
  const colors = {
    global: "cyan",
    session: "magenta",
    event: "orange",
  };
  return colors[value as keyof typeof colors] || "blue";
};

const propTypeOption = [
  {
    label: "Global",
    value: "global",
  },
  {
    label: "Session",
    value: "session",
  },
  {
    label: "Event",
    value: "event",
  },
];

const templateSchema = z.object({
  name: z.string().min(1, "Template Name should not be empty"),
  channel: z.enum(["voice"]).default("voice"),
  type: z.enum(["global", "session", "event"]),
});

type TemplateInput = z.infer<typeof templateSchema>;

const TemplateForm = forwardRef(
  (
    {
      name,
      type,
      channel,
      content = [],
      handleSubmit,
      canEdit = false,
      disableChannel = false,
      disableType = false,
      id,
      handleClose,
    }: FormProps,
    ref,
  ) => {
    let formSubmit: any;

    const [nodeProperties, setNodeProperties] = useState<any>([]);
    const [customPropError, setCustomPropError] = useState<any>({});
    const [targetKeys, setTargetKeys] = useState<TransferProps["targetKeys"]>(
      [],
    );

    const [isCustomFormOpen, setIsCustomFormOpen] = useState(false);

    useQuery(GET_NODE_PROPERTIES, {
      variables: { limit: 10000 },
      fetchPolicy: "network-only",
      onCompleted: (data) => {
        // Normalize: server returns property_label/property/property_data_type
        // template-form expects:  label / key+value / data_type
        const raw = data?.getNodeProperties?.nodeProperties || [];
        const nodeProps = raw.map((item: any) => ({
          ...item,
          key: item.property,
          value: item.property,
          label: item.property_label || item.property,
          data_type: item.property_data_type || "string",
        }));

        const nodePropsMap = new Map(
          nodeProps.map((item: any) => [item.value, item]),
        );

        const finalResult: any[] = [];

        for (const item1 of content) {
          const itemKey =
            item1.property || item1.key || item1.value || String(item1.id);
          if (nodePropsMap.has(itemKey)) {
            const item2: any = nodePropsMap.get(itemKey);
            let val = item1.property_value ?? item2.property_value;
            const isAudioSource =
              itemKey === "AudioLibrarySource" ||
              itemKey === "StandardAudioLibrarySource" ||
              item2?.property === "AudioLibrarySource" ||
              item2?.property === "StandardAudioLibrarySource" ||
              item2?.label === "AudioLibrarySource" ||
              item2?.label === "StandardAudioLibrarySource" ||
              item2?.value === "AudioLibrarySource" ||
              item2?.value === "StandardAudioLibrarySource" ||
              item2?.property_label === "Audio Library Source" ||
              item2?.property_label === "Standard Audio Library Source";
            if (isAudioSource) {
              if (!val || val === "[]") {
                val = '["path"]';
              } else {
                try {
                  const parsed =
                    typeof val === "string" ? JSON.parse(val) : val;
                  if (Array.isArray(parsed) && parsed.length > 0) {
                    const first = String(parsed[0]).toLowerCase();
                    val = JSON.stringify([first === "url" ? "url" : "path"]);
                  } else {
                    val = '["path"]';
                  }
                } catch {
                  const first = String(val).toLowerCase();
                  val = JSON.stringify([first === "url" ? "url" : "path"]);
                }
              }
            }
            finalResult.push({
              ...item2,
              ...item1,
              property_value: val,
              value: itemKey,
            });

            nodePropsMap.delete(itemKey);
          } else {
            let val = item1.property_value;
            const isAudioSource =
              itemKey === "AudioLibrarySource" ||
              itemKey === "StandardAudioLibrarySource" ||
              item1?.property === "AudioLibrarySource" ||
              item1?.property === "StandardAudioLibrarySource" ||
              item1?.label === "AudioLibrarySource" ||
              item1?.label === "StandardAudioLibrarySource" ||
              item1?.value === "AudioLibrarySource" ||
              item1?.value === "StandardAudioLibrarySource" ||
              item1?.property_label === "Audio Library Source" ||
              item1?.property_label === "Standard Audio Library Source";
            if (isAudioSource) {
              if (!val || val === "[]") {
                val = '["path"]';
              } else {
                try {
                  const parsed =
                    typeof val === "string" ? JSON.parse(val) : val;
                  if (Array.isArray(parsed) && parsed.length > 0) {
                    const first = String(parsed[0]).toLowerCase();
                    val = JSON.stringify([first === "url" ? "url" : "path"]);
                  } else {
                    val = '["path"]';
                  }
                } catch {
                  const first = String(val).toLowerCase();
                  val = JSON.stringify([first === "url" ? "url" : "path"]);
                }
              }
            }
            finalResult.push({
              ...item1,
              property_value: val,
              key: itemKey,
              value: itemKey,
            });
          }
        }

        const remainingProps = Array.from(nodePropsMap.values()).map(
          (item2: any) => {
            const isAudioSource =
              item2.key === "AudioLibrarySource" ||
              item2.value === "AudioLibrarySource" ||
              item2.key === "StandardAudioLibrarySource" ||
              item2.value === "StandardAudioLibrarySource" ||
              item2.property === "AudioLibrarySource" ||
              item2.property === "StandardAudioLibrarySource" ||
              item2.label === "AudioLibrarySource" ||
              item2.label === "StandardAudioLibrarySource" ||
              item2.property_label === "Audio Library Source" ||
              item2.property_label === "Standard Audio Library Source";
            if (isAudioSource) {
              return {
                ...item2,
                property_value: '["path"]',
              };
            }
            return item2;
          },
        );

        setNodeProperties([...finalResult, ...remainingProps]);
        setTargetKeys(
          content?.map(
            (item: any) =>
              item.property || item.key || item.value || String(item.id),
          ),
        );
      },
    });

    const nodeProps = useMemo(() => {
      return (nodeProperties || [])?.map((item: any) => ({
        ...item,
        key: item?.key || item?.value,
        data_type: item?.data_type || item?.property_data_type || "string",
      }));
    }, [nodeProperties]);

    const checkIsValidCustomProps = () => {
      const fields = [
        { label: "label", name: "Property" },
        { label: "property_type", name: "Type" },
      ];
      let isValid = true;
      const errors: any = {};
      fields.forEach(({ label, name }) => {
        if (!customPropForm[label]) {
          errors[label] = `${name} is required`;
          isValid = false;
        }
      });
      const isAlreadyExist = nodeProperties?.find(
        (item: any) =>
          item?.label === customPropForm?.label &&
          item?.property_type === customPropForm?.property_type,
      );

      if (isAlreadyExist) {
        errors["label"] = "Property already exist in the type";
        isValid = false;
      }

      if (
        customPropForm?.data_type === "json" &&
        customPropForm?.property_value
      ) {
        try {
          JSON.parse(customPropForm.property_value);
        } catch {
          errors["property_value"] = "Invalid JSON format";
          isValid = false;
        }
      }

      if (!isValid) setCustomPropError(errors);
      return isValid;
    };

    const handleAddCustomProp = () => {
      const isValid = checkIsValidCustomProps();
      if (!isValid) return;
      setNodeProperties((prev: any) => [
        ...prev,
        { key: uuidv4(), data_type: "string", ...customPropForm },
      ]);
      setCustomPropForm({});
      setCustomPropError({});
      setIsCustomFormOpen(false);
    };

    const handlePropValueChange = useCallback((id: string, value: any) => {
      setNodeProperties((prev: any) => {
        const clonedProps = JSON.parse(JSON.stringify(prev || []));
        const prop = clonedProps?.find(
          (item: any) => (item?.key || item?.value) === id,
        );
        if (prop) {
          prop.property_value = value;
          const dataType =
            prop.data_type || prop.property_data_type || "string";
          if (dataType === "json" && value) {
            try {
              JSON.parse(value);
              prop.error = undefined;
            } catch {
              prop.error = "Invalid JSON format";
            }
          } else {
            prop.error = undefined;
          }
        }
        return clonedProps;
      });
    }, []);

    const handlePropDataTypeChange = useCallback((id: string, value: any) => {
      setNodeProperties((prev: any) => {
        const clonedProps = JSON.parse(JSON.stringify(prev || []));
        const prop = clonedProps?.find(
          (item: any) => (item?.key || item?.value) === id,
        );
        if (prop) {
          prop.data_type = value;
          if (value === "boolean") {
            prop.property_value = "true";
            prop.error = undefined;
          } else if (value === "json" && prop.property_value) {
            try {
              JSON.parse(prop.property_value);
              prop.error = undefined;
            } catch {
              prop.error = "Invalid JSON format";
            }
          } else {
            prop.error = undefined;
          }
        }
        return clonedProps;
      });
    }, []);

    const leftcolumns: TableColumnsType<DataType> = useMemo(
      () => [
        {
          dataIndex: "label",
          title: "Property",
          width: "60%",
          render: (text: string, record: any) =>
            record?.label ||
            record?.property_label ||
            record?.property ||
            record?.key,
        },
        {
          dataIndex: "property_type",
          title: "Type",
          width: "40%",
          render: (tag: string) => (
            <Tag style={{ marginInlineEnd: 0 }} color={getTagColor(tag)}>
              {tag?.toUpperCase() || "N/A"}
            </Tag>
          ),
        },
      ],
      [],
    );
    const rightcolumns: TableColumnsType<DataType> = useMemo(
      () => [
        {
          dataIndex: "label",
          title: "Property",
          width: "25%",
          render: (text: string, record: any) =>
            record?.label ||
            record?.property_label ||
            record?.property ||
            record?.key,
        },
        {
          dataIndex: "property_type",
          title: "Type",
          width: "20%",
          render: (tag: string) => (
            <Tag style={{ marginInlineEnd: 0 }} color={getTagColor(tag)}>
              {tag?.toUpperCase() || "N/A"}
            </Tag>
          ),
        },
        {
          dataIndex: "data_type",
          title: "Data Type",
          width: "25%",
          onCell: () => ({
            style: { minWidth: 120, maxWidth: 300 },
            onClick: (e: any) => e.stopPropagation(),
          }),
          render: (value: string, record: any) => (
            <CustomSelect
              options={[
                { label: "String", value: "string" },
                { label: "Boolean", value: "boolean" },
                { label: "Array", value: "array" },
                { label: "JSON", value: "json" },
              ]}
              status={record?.error ? "error" : undefined}
              value={value}
              defaultValue={"string"}
              onChange={(val: any) => {
                handlePropDataTypeChange(record.key, val);
              }}
              allowClear={false}
            />
          ),
        },
        {
          dataIndex: "property_value",
          title: "Value",
          width: "30%",
          onCell: () => ({
            style: { minWidth: 150, maxWidth: 400 },
            onClick: (e: any) => e.stopPropagation(),
          }),
          render: (value: string, record: any) => {
            const isAudioSource =
              record?.property === "AudioLibrarySource" ||
              record?.property === "StandardAudioLibrarySource" ||
              record?.key === "AudioLibrarySource" ||
              record?.key === "StandardAudioLibrarySource" ||
              record?.value === "AudioLibrarySource" ||
              record?.value === "StandardAudioLibrarySource" ||
              record?.label === "AudioLibrarySource" ||
              record?.label === "StandardAudioLibrarySource" ||
              record?.label === "Audio Library Source" ||
              record?.label === "Standard Audio Library Source" ||
              record?.property_label === "Audio Library Source" ||
              record?.property_label === "Standard Audio Library Source";

            if (isAudioSource) {
              const getAudioSourceDropdownValue = (val: any) => {
                if (!val) return "path";
                try {
                  const parsed =
                    typeof val === "string" ? JSON.parse(val) : val;
                  if (Array.isArray(parsed) && parsed.length > 0) {
                    return String(parsed[0]).toLowerCase() === "url"
                      ? "url"
                      : "path";
                  }
                } catch {
                  /* ignore */
                }
                const cleanStr = String(val)
                  .replace(/[[\]"']/g, "")
                  .trim()
                  .toLowerCase();
                return cleanStr === "url" ? "url" : "path";
              };

              const dropdownVal = getAudioSourceDropdownValue(value);

              return (
                <CustomSelect
                  options={[
                    { label: "path", value: "path" },
                    { label: "url", value: "url" },
                  ]}
                  value={dropdownVal}
                  onChange={(val: any) => {
                    handlePropValueChange(record.key, JSON.stringify([val]));
                  }}
                  allowClear={false}
                />
              );
            }

            return record?.data_type === "boolean" ? (
              <CustomSelect
                options={[
                  { label: "True", value: "true" },
                  { label: "False", value: "false" },
                ]}
                value={value}
                onChange={(val: any) => {
                  handlePropValueChange(record.key, val);
                }}
              />
            ) : (
              <CustomInput
                className="w-100"
                type="textarea"
                value={value}
                onChange={(e: any) => {
                  handlePropValueChange(record.key, e?.target?.value);
                }}
                error={record?.error}
              />
            );
          },
        },
      ],
      [handlePropDataTypeChange, handlePropValueChange],
    );

    const [customPropForm, setCustomPropForm] = useState<any>({});

    const handleCutomFormChange = (name: string, value: any) => {
      setCustomPropForm((prev: any) => {
        const next = { ...prev, [name]: value };
        if (next.data_type === "json" && next.property_value) {
          try {
            JSON.parse(next.property_value);
            setCustomPropError((err: any) => ({
              ...err,
              property_value: undefined,
            }));
          } catch {
            setCustomPropError((err: any) => ({
              ...err,
              property_value: "Invalid JSON format",
            }));
          }
        } else {
          setCustomPropError((err: any) => ({
            ...err,
            property_value: undefined,
          }));
        }
        return next;
      });
    };

    const onSubmit: SubmitHandler<TemplateInput> = async (data) => {
      if (!targetKeys?.length)
        return toast.error("Please select at least one property to save.");

      // Save all selected properties — type is a template-level field, not a per-property filter
      const content = nodeProps
        ?.filter((item: any) => targetKeys?.includes(item.key))
        ?.sort(
          (a: any, b: any) =>
            (targetKeys as string[]).indexOf(a.key) -
            (targetKeys as string[]).indexOf(b.key),
        );

      const hasErrors = content?.some((item: any) => item?.error);
      if (hasErrors) {
        return toast.error("Please fix the errors before submitting.");
      }

      const success = await handleSubmit({ ...data, id, content });
      if (success) handleClose?.();
    };

    useImperativeHandle(ref, () => ({
      submitForm: formSubmit,
    }));

    const defaultValues = useMemo(
      () => ({
        name: name || "",
        channel: (channel as any) || "voice",
        content: content || "",
        type: (type as any) || undefined,
      }),
      [content, name, type, channel],
    );

    const filterOption = (input: string, item: any) => {
      return item.label?.toUpperCase()?.includes(input?.toUpperCase());
    };

    const onChange: TableTransferProps["onChange"] = (nextTargetKeys: any) => {
      setTargetKeys(nextTargetKeys);
    };

    return (
      <Form<TemplateInput>
        onSubmit={onSubmit}
        validationSchema={templateSchema}
        useFormProps={{ defaultValues }}
      >
        {(methods: UseFormReturn<TemplateInput>) => {
          const { handleSubmit, control, watch } = methods;
          const watchedName = watch("name");
          const watchedType = watch("type");

          // Filter properties in the left panel based on the selected Type
          const filteredNodeProps = useMemo(() => {
            if (!watchedType) return nodeProps;
            return (nodeProps || []).filter((prop: any) => {
              const propType = (prop.property_type || "").toLowerCase();
              return (
                propType === watchedType ||
                propType === "both" ||
                targetKeys?.includes(prop.key)
              );
            });
          }, [nodeProps, watchedType, targetKeys]);

          formSubmit = handleSubmit(onSubmit);

          return (
            <>
              <div className="row g-3 mb-3">
                <div className="col-12 col-md-4">
                  <label className="form-label fw-semibold mb-1">Name</label>
                  <Controller
                    name="name"
                    control={control}
                    render={({ field, fieldState: { error } }) => (
                      <CustomInput
                        {...field}
                        error={error?.message}
                        placeholder="Enter Template Name"
                        className="w-100"
                      />
                    )}
                  />
                </div>
                <div className="col-12 col-md-4">
                  <label className="form-label fw-semibold mb-1">Channel</label>
                  <Controller
                    name="channel"
                    control={control}
                    render={({ field, fieldState: { error } }) => (
                      <CustomSelect
                        {...field}
                        error={error?.message}
                        placeholder="Select Channel"
                        options={[{ label: "Voice", value: "voice" }]}
                        className="w-100"
                        disabled={disableChannel}
                      />
                    )}
                  />
                </div>
                <div className="col-12 col-md-4">
                  <label className="form-label fw-semibold mb-1">Type</label>
                  <Controller
                    name="type"
                    control={control}
                    render={({ field, fieldState: { error } }) => (
                      <CustomSelect
                        {...field}
                        error={error?.message}
                        placeholder="Select Type"
                        options={[
                          { label: "Global", value: "global" },
                          { label: "Session", value: "session" },
                          { label: "Event", value: "event" },
                        ]}
                        className="w-100"
                        disabled={disableType}
                      />
                    )}
                  />
                </div>
              </div>

              {!isCustomFormOpen ? (
                <Row justify="end" className="mb-2">
                  <Col>
                    <Button
                      size="large"
                      type="primary"
                      onClick={() => setIsCustomFormOpen(!isCustomFormOpen)}
                      className="btn-theme-primary py-0 d-flex align-items-center gap-1"
                    >
                      {" "}
                      <i className="ti ti-circle-plus me-2" />
                      Add Custom Property
                    </Button>
                  </Col>
                </Row>
              ) : (
                <div className="col-md-12">
                  <Typography.Title level={5}>Custom Property</Typography.Title>
                  <div className="mb-2 py-2 px-3 col-md-12 bg-light border border-dashed rounded">
                    <div
                      className="d-flex flex-nowrap gap-2 justify-content-start"
                      style={{ overflowX: "auto" }}
                    >
                      <div className="grow mb-3" style={{ minWidth: "120px" }}>
                        <CustomInput
                          name="name"
                          label="Property"
                          value={customPropForm?.label || ""}
                          onChange={(e: any) => {
                            handleCutomFormChange("label", e.target.value);
                          }}
                          placeholder="Enter Property Name"
                          error={customPropError?.label || undefined}
                          disabled={!canEdit}
                          allowClear={false}
                        />
                      </div>
                      <div className="grow mb-3" style={{ minWidth: "120px" }}>
                        <CustomSelect
                          name="name"
                          label="Type"
                          value={customPropForm?.property_type || ""}
                          options={propTypeOption}
                          onChange={(value: any) => {
                            handleCutomFormChange("property_type", value);
                          }}
                          placeholder="Select Type"
                          error={customPropError?.property_type || undefined}
                          disabled={!canEdit}
                          allowClear={false}
                        />
                      </div>
                      <div className="grow mb-3" style={{ minWidth: "120px" }}>
                        <CustomSelect
                          name="data_type"
                          label="Data Type"
                          value={customPropForm?.data_type || "string"}
                          options={[
                            { label: "String", value: "string" },
                            { label: "Boolean", value: "boolean" },
                            { label: "Array", value: "array" },
                            { label: "JSON", value: "json" },
                          ]}
                          onChange={(value: any) => {
                            handleCutomFormChange("data_type", value);
                            if (value === "boolean") {
                              handleCutomFormChange("property_value", "true");
                            } else {
                              handleCutomFormChange("property_value", "");
                            }
                          }}
                          placeholder="Select Data Type"
                          error={customPropError?.data_type || undefined}
                          disabled={!canEdit}
                          allowClear={false}
                        />
                      </div>
                      {customPropForm?.data_type !== "array" &&
                        customPropForm?.data_type !== "json" && (
                          <div
                            className="grow mb-3"
                            style={{ minWidth: "120px" }}
                          >
                            {customPropForm?.data_type === "boolean" ? (
                              <CustomSelect
                                name="property_value"
                                label="Value"
                                value={customPropForm?.property_value || "true"}
                                options={[
                                  { label: "True", value: "true" },
                                  { label: "False", value: "false" },
                                ]}
                                onChange={(value: any) => {
                                  handleCutomFormChange(
                                    "property_value",
                                    value,
                                  );
                                }}
                                placeholder="Select Value"
                                error={
                                  customPropError?.property_value || undefined
                                }
                                disabled={!canEdit}
                                allowClear={false}
                              />
                            ) : (
                              <CustomInput
                                name="property_value"
                                label="Value"
                                value={customPropForm?.property_value || ""}
                                onChange={(e: any) => {
                                  handleCutomFormChange(
                                    "property_value",
                                    e.target.value,
                                  );
                                }}
                                placeholder="Enter Value"
                                error={
                                  customPropError?.property_value || undefined
                                }
                                disabled={!canEdit}
                                allowClear={false}
                              />
                            )}
                          </div>
                        )}
                      <div className="mb-3 shrink-0">
                        <div
                          className="d-flex align-items-center gap-1 mb-1"
                          style={{ visibility: "hidden" }}
                        >
                          <Typography className="form-label">&nbsp;</Typography>
                        </div>
                        <div className="d-flex justify-content-start gap-2">
                          <Button
                            size="large"
                            onClick={() => {
                              setIsCustomFormOpen(false);
                              setCustomPropForm({});
                              setCustomPropError({});
                            }}
                          >
                            Cancel
                          </Button>
                          <Button
                            size="large"
                            onClick={handleAddCustomProp}
                            type="primary"
                          >
                            Add
                          </Button>
                        </div>
                      </div>
                    </div>
                    {(customPropForm?.data_type === "array" ||
                      customPropForm?.data_type === "json") && (
                      <div
                        className="d-flex flex-nowrap gap-2 w-100 mb-2"
                        style={{ overflowX: "auto" }}
                      >
                        <div className="grow">
                          <CustomInput
                            type="textarea"
                            name="property_value"
                            label="Value"
                            value={customPropForm?.property_value || ""}
                            onChange={(e: any) => {
                              handleCutomFormChange(
                                "property_value",
                                e.target.value,
                              );
                            }}
                            placeholder="Enter Value"
                            error={customPropError?.property_value || undefined}
                            disabled={!canEdit}
                            allowClear={false}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div>
                <TableTransfer
                  className="custom-transfer"
                  dataSource={filteredNodeProps}
                  targetKeys={targetKeys}
                  showSelectAll={false}
                  onChange={onChange}
                  filterOption={filterOption}
                  leftColumns={leftcolumns}
                  rightColumns={rightcolumns}
                  tableScroll={{ y: 280, x: "max-content" }}
                  listStyle={{ width: "100%", height: 420 }}
                />
              </div>

              <div
                className="d-flex justify-content-end gap-2"
                style={{ paddingTop: "16px", marginTop: "32px" }}
              >
                <Button size="large" onClick={handleClose}>
                  Cancel
                </Button>
                <Button
                  size="large"
                  type="primary"
                  onClick={formSubmit}
                  disabled={!watchedName?.trim()}
                  className="btn-theme-primary"
                >
                  {id ? "Update" : "Create"}
                </Button>
              </div>
            </>
          );
        }}
      </Form>
    );
  },
);

export default TemplateForm;
