import { useState } from "react";
import { Form, Switch, Button, Typography, Tooltip } from "antd";
import CustomInput from "../../../../../common/input";
import CustomSelect from "../../../../../common/select";
import PlayTypeSection from "../prompts/play-type-station";

const { Text } = Typography;

interface AnnouncementNodeProps {
  formData: any;
  handleFormChange: (field: string, value: any) => void;
  wavFiles?: any[];
  nameError?: string;
  globalSettings?: any;
  isTurboDark?: boolean;
  workspace_id?: number;
}

export default function AnnouncementNode({
  formData,
  handleFormChange,
  nameError,
  workspace_id,
  globalSettings,
  wavFiles,
}: AnnouncementNodeProps) {
  const [expandedAnnouncementNodeTags, setExpandedAnnouncementNodeTags] =
    useState(false);
  const [overrideLang, setOverrideLang] = useState<string>("en");

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const removeOverride = (lang: string, value: any) => {
    const currentOverrides = formData?.overrides || [];
    const newOverrides = currentOverrides.filter(
      (o: any) => o.language_id !== lang,
    );
    handleFormChange("overrides", newOverrides);
  };

  const safeRender = (value: string | null | undefined, fallback = "") => {
    if (value === null || value === undefined) return fallback;
    if (typeof value === "string") return value;
    if (typeof value === "number" || typeof value === "boolean")
      return String(value);
    if (typeof value === "object") return JSON.stringify(value);
    return String(value);
  };

  return (
    <Form className="ac-form" layout="vertical">
      <div className="flex flex-col gap-3">
        <CustomInput
          label="Node Name"
          value={safeRender(formData?.nodeName, "")}
          placeholder="Enter node name..."
          onChange={(e: any) => handleFormChange("nodeName", e.target.value)}
          error={nameError}
          isRequired={true}
        />

        <CustomInput
          label="Description"
          type="textarea"
          rows={3}
          className="node-description"
          value={safeRender(formData?.nodeDescription, "")}
          placeholder="Enter node description..."
          onChange={(e: any) =>
            handleFormChange("nodeDescription", e.target.value)
          }
        />

        <CustomSelect
          label="Prompt Type"
          className="pc-full-width"
          placeholder="-- Select --"
          value={formData?.playType || undefined}
          onChange={(val: any) => handleFormChange("playType", val)}
          options={[
            { label: "Audio Library", value: "wav" },
            { label: "Text to Speech (TTS)", value: "tts" },
          ]}
        />

        <PlayTypeSection
          formData={formData}
          handleFormChange={handleFormChange}
          wavFiles={wavFiles}
          globalSettings={globalSettings}
          overrideLang={overrideLang}
          setOverrideLang={setOverrideLang}
          removeOverride={removeOverride}
          workspace_id={workspace_id}
        />

        <div className="node-config-setting-box">
          <div>
            <Text strong>Node Setting</Text>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Switch
              checked={formData?.announceLoopSystemPrompt || false}
              onChange={(checked) =>
                handleFormChange("announceLoopSystemPrompt", checked)
              }
            />
            <Text>Loop system prompt</Text>
          </div>
        </div>

        <div>
          <CustomSelect
            label="Tags"
            className="pc-full-width"
            mode="tags"
            open={false}
            placeholder="Add custom tags"
            value={formData?.announcementNodeTags || []}
            onChange={(tags: any) =>
              handleFormChange("announcementNodeTags", tags)
            }
            suffixIcon={null}
            options={[]}
            maxTagCount={expandedAnnouncementNodeTags ? undefined : 5}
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
                  onClick={() => setExpandedAnnouncementNodeTags(true)}
                >
                  {`+${omitted.length} more`}
                </Button>
              </Tooltip>
            )}
          />
          {expandedAnnouncementNodeTags && (
            <Button
              type="link"
              size="small"
              onClick={() => setExpandedAnnouncementNodeTags(false)}
            >
              Collapse Tags
            </Button>
          )}
        </div>
      </div>
    </Form>
  );
}
