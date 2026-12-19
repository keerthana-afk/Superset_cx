import React, { forwardRef, useImperativeHandle, useState } from "react";
import { useQuery } from "@apollo/client";
import { Input, Select, Switch, Tag } from "antd";
import { GET_ALL_TAGS } from "../../../core/data/queries/templates";

type FormProps = {
  handleSubmit: (values: any) => Promise<boolean> | boolean;
  handleClose?: () => void;
  initialValues?: {
    template_name?: string;
    root_name?: string;
    tag_ids?: number[];
    template_enabled?: boolean;
  };
  isEditMode?: boolean;
  workspaceId?: number;
};

const HolidayListForm = forwardRef<any, FormProps>(
  (
    {
      handleSubmit,
      handleClose,
      initialValues,
      isEditMode = false,
      workspaceId = 1,
    }: FormProps,
    ref,
  ) => {
    const [templateName, setTemplateName] = useState(
      initialValues?.template_name || "",
    );
    const [rootName, setRootName] = useState(initialValues?.root_name || "");
    const [tagIds, setTagIds] = useState<number[]>(
      initialValues?.tag_ids || [],
    );
    const [templateEnabled, setTemplateEnabled] = useState(
      initialValues?.template_enabled ?? true,
    );
    const [errors, setErrors] = useState<{
      templateName?: string;
      rootName?: string;
    }>({});

    const { data: tagsData } = useQuery(GET_ALL_TAGS, {
      variables: { workspaceId: Number(workspaceId) },
      skip: !workspaceId,
    });

    const tagOptions = (tagsData?.allTags?.list ?? []).map((t: any) => ({
      label: t.name,
      value: t.id,
      color: t.color || "#3b82f6",
    }));

    const tagRender = (props: any) => {
      const tag = tagOptions.find((t: any) => t.value === props.value);
      return (
        <Tag
          color={tag?.color || "#3b82f6"}
          closable={props.closable}
          onClose={props.onClose}
          style={{ marginRight: 3 }}
        >
          {props.label}
        </Tag>
      );
    };

    const onSubmit = async (e?: React.FormEvent) => {
      if (e) e.preventDefault();

      const newErrors: { templateName?: string; rootName?: string } = {};
      if (!templateName.trim()) {
        newErrors.templateName = "Template name is required";
      }
      if (!isEditMode && !rootName.trim()) {
        newErrors.rootName = "Folder name is required";
      }

      if (Object.keys(newErrors).length > 0) {
        setErrors(newErrors);
        return false;
      }

      const payload: any = {
        template_name: templateName.trim(),
        tag_ids: tagIds,
        template_enabled: templateEnabled,
      };

      if (!isEditMode) {
        payload.root_name = rootName.trim();
      }

      const success = await handleSubmit(payload);
      if (success) {
        handleClose?.();
      }
      return success;
    };

    useImperativeHandle(ref, () => ({
      submitForm: onSubmit,
    }));

    return (
      <form onSubmit={onSubmit} className="d-flex flex-column gap-3">
        <div className="form-group mb-0">
          <label className="fw-medium mb-1">
            Template Name <span className="text-danger">*</span>
          </label>
          <Input
            placeholder="Enter holiday list name..."
            value={templateName}
            onChange={(e) => {
              setTemplateName(e.target.value);
              if (errors.templateName)
                setErrors((prev) => ({ ...prev, templateName: undefined }));
            }}
            status={errors.templateName ? "error" : ""}
            size="large"
          />
          {errors.templateName && (
            <div className="text-danger small mt-1">{errors.templateName}</div>
          )}
        </div>

        {!isEditMode && (
          <div className="form-group mb-0">
            <label className="fw-medium mb-1">
              Folder Name <span className="text-danger">*</span>
            </label>
            <Input
              placeholder="Enter folder/root name..."
              value={rootName}
              onChange={(e) => {
                setRootName(e.target.value);
                if (errors.rootName)
                  setErrors((prev) => ({ ...prev, rootName: undefined }));
              }}
              status={errors.rootName ? "error" : ""}
              size="large"
            />
            {errors.rootName && (
              <div className="text-danger small mt-1">{errors.rootName}</div>
            )}
          </div>
        )}

        <div className="form-group mb-0">
          <label className="fw-medium mb-1">Tags</label>
          <Select
            mode="multiple"
            style={{ width: "100%" }}
            placeholder="Select tags..."
            value={tagIds}
            onChange={(vals) => setTagIds(vals)}
            options={tagOptions.map((t: any) => ({
              label: (
                <span className="d-flex align-items-center gap-1">
                  <span
                    className="d-inline-block rounded-circle"
                    style={{ width: 8, height: 8, backgroundColor: t.color }}
                  />
                  {t.label}
                </span>
              ),
              value: t.value,
            }))}
            tagRender={tagRender}
            size="large"
            allowClear
          />
        </div>

        {isEditMode && (
          <div className="form-group mb-0 d-flex align-items-center justify-content-between pt-1">
            <label className="fw-medium mb-0">Template Enabled</label>
            <Switch
              checked={templateEnabled}
              onChange={(val) => setTemplateEnabled(val)}
              checkedChildren="Yes"
              unCheckedChildren="No"
            />
          </div>
        )}
      </form>
    );
  },
);

HolidayListForm.displayName = "HolidayListForm";

export default HolidayListForm;
