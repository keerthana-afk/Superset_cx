import { useState } from "react";
import { Alert, Input, Radio } from "antd";
import { toast } from "react-toastify";

type FolderFormProps = {
  initialData?: any;
  availableDashboards?: any[];
  canEdit?: boolean;
  onSave: (data: any) => Promise<boolean>;
  onClose: () => void;
};

import { DashboardOutlined, LineChartOutlined } from "@ant-design/icons";

const FOLDER_TYPE_OPTIONS = [
  { label: <span><DashboardOutlined style={{ marginRight: 6 }} />Live Report</span>, value: "live" },
  { label: <span><LineChartOutlined style={{ marginRight: 6 }} />Historical Report</span>, value: "historical" },
];

export const FOLDER_COLORS = [
  { name: "Navy Blue", value: "blue", hex: "#1e3a8a" },
  { name: "Purple", value: "purple", hex: "#722ed1" },
  { name: "Green", value: "green", hex: "#52c41a" },
  { name: "Orange", value: "orange", hex: "#fa8c16" },
  { name: "Red", value: "red", hex: "#f5222d" },
  { name: "Cyan", value: "cyan", hex: "#13c2c2" },
  { name: "Pink", value: "pink", hex: "#eb2f96" },
  { name: "Gold", value: "gold", hex: "#faad14" },
];

export const getFolderColorHex = (colorName?: string): string => {
  if (!colorName) return "#1e3a8a";
  const cleanColor = String(colorName).trim();
  if (
    cleanColor.startsWith("#") ||
    cleanColor.startsWith("rgb") ||
    cleanColor.startsWith("hsl")
  ) {
    return cleanColor;
  }
  const found = FOLDER_COLORS.find(
    (c) =>
      c.value.toLowerCase() === cleanColor.toLowerCase() ||
      c.name.toLowerCase() === cleanColor.toLowerCase() ||
      c.hex.toLowerCase() === cleanColor.toLowerCase(),
  );
  return found ? found.hex : "#1e3a8a";
};

export const truncateDescription = (
  text?: string,
  maxWords: number = 20,
): string => {
  if (!text) return "";
  const trimmed = text.trim();
  if (!trimmed) return "";

  const words = trimmed.split(/\s+/);
  if (words.length > maxWords) {
    return words.slice(0, maxWords).join(" ") + "...";
  }

  if (trimmed.length > 100) {
    return trimmed.slice(0, 100) + "...";
  }

  return trimmed;
};

const FolderForm = ({
  initialData = {},
  canEdit = true,
  onSave,
  onClose,
}: FolderFormProps) => {
  const [name, setName] = useState(initialData?.name || "");
  const [description, setDescription] = useState(
    initialData?.description || "",
  );
  const [folderType, setFolderType] = useState<"live" | "historical">(
    initialData?.folder_type === "live" ? "live" : "historical",
  );
  const [color, setColor] = useState<string>(initialData?.color || "blue");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const folderName = name.trim();
  const nameTooLong = folderName.length > 50;
  const lengthMessage = nameTooLong
    ? `Folder name is ${folderName.length} characters. Shorten it to 50 characters or fewer. This folder was not updated.`
    : null;

  const handleFormSubmit = async () => {
    if (!folderName) return;
    if (nameTooLong) {
      toast.error(lengthMessage);
      return;
    }
    try {
      setSaving(true);
      setSaveError(null);
      const success = await onSave({
        id: initialData?.id ? Number(initialData.id) : undefined,
        name: folderName,
        description: description.trim(),
        folder_type: folderType,
        color: color || "blue",
        is_active: true,
      });
      if (success) {
        onClose();
      } else {
        const message = "This folder was not updated.";
        setSaveError(message);
        toast.error(message);
      }
    } catch (error: any) {
      const message = error?.message || "This folder was not updated.";
      setSaveError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const isEdit = Boolean(initialData?.id);

  return (
    <div className="d-flex flex-column gap-3 p-1">
      <div className="row g-3">
        <div className="col-12">
          <label className="fs-13 fw-bold text-dark mb-1 d-block">
            Folder Name *
          </label>
          <Input
            placeholder="e.g. Default_CMS_Dashboard, Call Center Reports"
            value={name}
            onChange={(e) => {
              setSaveError(null);
              setName(e.target.value.slice(0, 50));
            }}
            maxLength={50}
            showCount
            status={nameTooLong ? "error" : undefined}
            size="large"
            readOnly={!canEdit}
            className="rounded-3"
          />
          {(lengthMessage || saveError) && (
            <Alert
              className="mt-2"
              type="error"
              showIcon
              message={lengthMessage || saveError}
            />
          )}
        </div>

        <div className="col-12">
          <label className="fs-13 fw-bold text-dark mb-1 d-block">
            Report Type / Category *
          </label>
          <Radio.Group
            options={FOLDER_TYPE_OPTIONS}
            value={folderType}
            onChange={(e) => setFolderType(e.target.value)}
            optionType="button"
            buttonStyle="solid"
            size="large"
            className="w-100 d-flex text-center"
            disabled={!canEdit || isEdit}
          />
          {isEdit ? (
            <span className="text-muted fs-12 mt-1 d-block">
              🔒 Folder type cannot be changed after creation (
              {folderType === "live" ? "Live" : "Historical"}).
            </span>
          ) : (
            <span className="text-muted fs-12 mt-1 d-block">
              Choose whether this folder belongs to Live Reports or Historical
              Reports.
            </span>
          )}
        </div>

        <div className="col-12">
          <label className="fs-13 fw-bold text-dark mb-1 d-block">
            Folder Icon Color
          </label>
          <div className="d-flex align-items-center gap-2 flex-wrap p-2 bg-light rounded-3 border">
            {FOLDER_COLORS.map((c) => {
              const isSelected =
                color.toLowerCase() === c.value.toLowerCase() ||
                color.toLowerCase() === c.hex.toLowerCase() ||
                color.toLowerCase() === c.name.toLowerCase();
              return (
                <div
                  key={c.value}
                  onClick={() => canEdit && setColor(c.value)}
                  className="d-flex align-items-center gap-1.5 px-3 py-1.5 rounded-pill cursor-pointer transition-all"
                  style={{
                    backgroundColor: isSelected ? c.hex : "#ffffff",
                    color: isSelected ? "#ffffff" : "#333333",
                    border: `2px solid ${c.hex}`,
                    fontWeight: isSelected ? "600" : "normal",
                    fontSize: "13px",
                    boxShadow: isSelected ? `0 2px 8px ${c.hex}66` : "none",
                  }}
                >
                  <span
                    style={{
                      width: "10px",
                      height: "10px",
                      borderRadius: "50%",
                      backgroundColor: isSelected ? "#ffffff" : c.hex,
                      display: "inline-block",
                    }}
                  />
                  <span>{c.name}</span>
                </div>
              );
            })}
          </div>
          <span className="text-muted fs-12 mt-1 d-block">
            Select an accent color for this folder's icon. Default is Navy Blue.
          </span>
        </div>

        <div className="col-12">
          <label className="fs-13 fw-bold text-dark mb-1 d-block">
            Description
          </label>
          <Input.TextArea
            rows={3}
            maxLength={255}
            placeholder="Brief description of the dashboards in this folder..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            readOnly={!canEdit}
            className="rounded-3"
          />
        </div>
      </div>

      <div className="d-flex justify-content-end gap-2 mt-3 pt-3 border-top">
        <button className="btn btn-light rounded-3 px-4" onClick={onClose}>
          Cancel
        </button>
        {canEdit && (
          <button
            className="btn btn-theme-primary rounded-3 px-4 text-white fw-medium"
            onClick={handleFormSubmit}
            disabled={saving || !folderName}
          >
            {saving
              ? "Saving..."
              : initialData?.id
                ? "Update Folder"
                : "Create Folder"}
          </button>
        )}
      </div>
    </div>
  );
};

export default FolderForm;
