import { useState } from "react";
import { Form, Button, Tooltip } from "antd";
import CustomInput from "../../../../../common/input";
import CustomSelect from "../../../../../common/select";

interface StartNodeProps {
  formData: any;
  handleFormChange: (field: string, value: any) => void;
  nameError?: string;
  turboDark?: boolean;
}

const StartNode = ({
  formData,
  handleFormChange,
  nameError,
}: StartNodeProps) => {
  const [expandedStartNodeTags, setExpandedStartNodeTags] = useState(false);

  return (
    <div className="p-2 start-node-container">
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

          <div className="flex flex-col">
            <CustomSelect
              label="Tags"
              mode="tags"
              className="pc-full-width"
              placeholder="Add custom tags"
              value={formData.startNodeTags || []}
              onChange={(tags: any) => handleFormChange("startNodeTags", tags)}
              options={[]}
              maxTagCount={expandedStartNodeTags ? undefined : 5}
              maxTagPlaceholder={(omitted: any) => (
                <Tooltip
                  title={omitted
                    .map(({ label, value }: any) => label || value)
                    .join(", ")}
                >
                  <Button
                    type="link"
                    size="small"
                    onClick={() => setExpandedStartNodeTags(true)}
                  >
                    {`+${omitted.length} more`}
                  </Button>
                </Tooltip>
              )}
            />
            {expandedStartNodeTags && (
              <Button
                type="link"
                size="small"
                onClick={() => setExpandedStartNodeTags(false)}
              >
                Collapse Tags
              </Button>
            )}
          </div>
        </div>
      </Form>
    </div>
  );
};

export default StartNode;
