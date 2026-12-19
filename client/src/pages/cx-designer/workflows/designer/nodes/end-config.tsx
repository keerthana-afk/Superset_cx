import React, { useState } from "react";
import { Form, Button, Tooltip } from "antd";
import CustomInput from "../../../../../common/input";
import CustomSelect from "../../../../../common/select";

interface EndNodeProps {
  formData: any;
  handleFormChange: (field: string, value: any) => void;
  nameError?: string;
  isTurboDark?: boolean;
}

export default function NodeInfoSection({
  formData,
  handleFormChange,
  nameError,
}: EndNodeProps) {
  const [expandedEndNodeTags, setExpandedEndNodeTags] = useState(false);

  return (
    <Form layout="vertical" className="pc-full-width">
      <div className="flex flex-col gap-3">
        <CustomInput
          label="Name"
          value={formData.nodeName || ""}
          placeholder="Enter name"
          onChange={(e: any) => handleFormChange("nodeName", e.target.value)}
          error={nameError}
          isRequired={true}
        />

        <CustomInput
          label="Description"
          type="textarea"
          rows={3}
          value={formData.nodeDescription || ""}
          placeholder="Enter Description"
          onChange={(e: any) =>
            handleFormChange("nodeDescription", e.target.value)
          }
        />

        <div>
          <CustomSelect
            label="Tags"
            mode="tags"
            open={false}
            className="pc-full-width"
            placeholder="Add custom tags"
            value={formData.endNodeTags || []}
            onChange={(tags: any) => handleFormChange("endNodeTags", tags)}
            suffixIcon={null}
            options={[]}
            maxTagCount={expandedEndNodeTags ? undefined : 5}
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
                  onClick={() => setExpandedEndNodeTags(true)}
                >
                  {`+${omitted.length} more`}
                </Button>
              </Tooltip>
            )}
          />
          {expandedEndNodeTags && (
            <Button
              type="link"
              size="small"
              onClick={() => setExpandedEndNodeTags(false)}
            >
              Collapse Tags
            </Button>
          )}
        </div>
      </div>
    </Form>
  );
}
