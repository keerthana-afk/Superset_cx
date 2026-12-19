import { useState, useMemo, useEffect } from "react";
import { Modal, Input, Checkbox, Tag, Button, Empty, Tooltip } from "antd";
import {
  SearchOutlined,
  FolderOutlined,
  CheckOutlined,
  DashboardOutlined,
  FileTextOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import { getFolderColorHex, truncateDescription } from "./folder-form";

type AssignReportsModalProps = {
  open: boolean;
  folder: any;
  availableDashboards: any[];
  onClose: () => void;
  onSave: (data: any) => Promise<boolean>;
};

/**
 * Selection key = local catalog id (same as AgnoCon).
 *
 * The old key was `external_id || id`. A folder row could store the embed UUID
 * while the catalog row used the numeric Superset id (or vice versa), so the
 * same report showed twice — once "Selected" and once "Missing / Deleted".
 * The server now resolves folder entries to catalog rows, dedupes them, and
 * drops reports deleted in Superset, so the catalog id is a stable key.
 */
const getDashId = (d: any): string => {
  if (!d) return "";
  if (d.id != null && d.id !== "") return String(d.id);
  return String(d.external_id || "");
};

// Single-line text with ellipsis + full value on hover.
const EllipsisText = ({
  text,
  className,
  style,
}: {
  text: string;
  className?: string;
  style?: React.CSSProperties;
}) => (
  <Tooltip title={text} placement="topLeft" mouseEnterDelay={0.4}>
    <span
      className={className}
      style={{
        display: "block",
        minWidth: 0,
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        ...style,
      }}
    >
      {text}
    </span>
  </Tooltip>
);

const AssignReportsModal = ({
  open,
  folder,
  availableDashboards = [],
  onClose,
  onSave,
}: AssignReportsModalProps) => {
  const [selectedDashboardIds, setSelectedDashboardIds] = useState<string[]>(
    [],
  );
  const [filterText, setFilterText] = useState("");
  const [saving, setSaving] = useState(false);

  const folderType = folder?.folder_type === "live" ? "live" : "historical";
  const folderColorHex = getFolderColorHex(folder?.color);

  // Only reports that exist in the (live-synced) catalog, de-duplicated by id.
  const typeFilteredDashboards = useMemo(() => {
    const seen = new Set<string>();
    return availableDashboards.filter((d) => {
      if (d.dashboard_type !== folderType) return false;
      const id = getDashId(d);
      if (!id || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  }, [availableDashboards, folderType]);

  // Stable string key: the parent passes a new array on every render, so the
  // effect below must not depend on array identity (it would wipe selections).
  const availableKey = useMemo(
    () => typeFilteredDashboards.map(getDashId).join(","),
    [typeFilteredDashboards],
  );

  useEffect(() => {
    if (folder) {
      const availableIdSet = new Set(availableKey.split(",").filter(Boolean));
      const ids = Array.from(
        new Set<string>(
          (folder.dashboards || [])
            .map((d: any) => getDashId(d))
            .filter((id: string) => id && availableIdSet.has(id)),
        ),
      );
      setSelectedDashboardIds(ids);
      setFilterText("");
    }
  }, [folder, availableKey]);

  // Dashboards filtered by search query
  const searchFilteredDashboards = useMemo(() => {
    if (!filterText.trim()) return typeFilteredDashboards;
    const txt = filterText.toLowerCase().trim();
    return typeFilteredDashboards.filter(
      (d) =>
        (d.name || "").toLowerCase().includes(txt) ||
        (d.description || "").toLowerCase().includes(txt),
    );
  }, [typeFilteredDashboards, filterText]);

  const toggleSelectDashboard = (id: string) => {
    if (!id) return;
    setSelectedDashboardIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
    );
  };

  const handleSelectAll = (checked: boolean) => {
    const shownIds = searchFilteredDashboards.map(getDashId).filter(Boolean);
    if (checked) {
      setSelectedDashboardIds((prev) => Array.from(new Set([...prev, ...shownIds])));
    } else {
      const shown = new Set(shownIds);
      setSelectedDashboardIds((prev) => prev.filter((id) => !shown.has(id)));
    }
  };

  const handleSave = async () => {
    if (!folder) return;
    try {
      setSaving(true);

      const payloadDashboards = selectedDashboardIds
        .map((id) => {
          const dash = typeFilteredDashboards.find((d) => getDashId(d) === id);
          if (!dash) return null;
          return {
            external_id: String(dash.external_id || dash.slug || dash.id),
            source: dash.source || "dashboard",
          };
        })
        .filter(Boolean);

      const success = await onSave({
        folder_id: Number(folder.id),
        dashboards: payloadDashboards,
      });
      if (success) {
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  if (!folder) return null;

  const folderName = String(folder.name || "");

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title={
        <div
          className="d-flex align-items-center gap-2.5 py-1 pe-4"
          style={{ minWidth: 0 }}
        >
          <div
            className="d-flex align-items-center justify-content-center rounded-3 p-2 flex-shrink-0"
            style={{
              width: "40px",
              height: "40px",
              backgroundColor: `${folderColorHex}15`,
              border: `1px solid ${folderColorHex}30`,
            }}
          >
            <FolderOutlined style={{ color: folderColorHex, fontSize: "22px" }} />
          </div>
          <div
            className="d-flex align-items-center gap-2"
            style={{ minWidth: 0, flex: 1 }}
          >
            <EllipsisText
              text={`Assign Reports to "${folderName}"`}
              className="fw-bold fs-17"
              style={{ flex: "0 1 auto" }}
            />
            <Tag
              color={folderType === "live" ? "green" : "blue"}
              className="rounded-pill px-3 py-0.5 fw-semibold fs-11 border-0 shadow-2xs flex-shrink-0"
            >
              {folderType === "live" ? "Live Reports" : "Historical Reports"}
            </Tag>
          </div>
        </div>
      }
      footer={[
        <Button
          key="cancel"
          size="large"
          onClick={onClose}
          className="rounded-3 px-4 fw-medium"
          style={{ height: "44px", minWidth: "130px" }}
        >
          Cancel
        </Button>,
        <Button
          key="save"
          type="primary"
          size="large"
          loading={saving}
          onClick={handleSave}
          className="rounded-3 px-4 fw-semibold shadow-sm btn-theme-primary modal-save-btn"
        >
          Save Assignments ({selectedDashboardIds.length})
        </Button>,
      ]}
      width={900}
      destroyOnClose
      style={{ top: 24 }}
    >
      <div className="px-1 py-2">
        {/* SEARCH AND BULK CONTROLS */}
        <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
          <Input
            placeholder="Search report by name..."
            prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            style={{ width: "300px", maxWidth: "100%" }}
            allowClear
            size="large"
            className="rounded-3 shadow-2xs"
          />

          <div className="d-flex align-items-center gap-3">
            <span className="fs-13 fw-semibold text-secondary settings-header-badge px-3 py-1.5 rounded-pill border">
              {selectedDashboardIds.length} of {typeFilteredDashboards.length}{" "}
              Selected
            </span>
            <Checkbox
              onChange={(e) => handleSelectAll(e.target.checked)}
              checked={
                searchFilteredDashboards.length > 0 &&
                searchFilteredDashboards.every((d) =>
                  selectedDashboardIds.includes(getDashId(d)),
                )
              }
              className="fw-semibold fs-13"
            >
              Select All Shown
            </Checkbox>
          </div>
        </div>

        {/* REPORT LIST */}
        <div
          className="border rounded-4 p-3 settings-modal-list-container overflow-auto"
          style={{
            maxHeight: "calc(100vh - 280px)",
            minHeight: "300px",
          }}
        >
          {searchFilteredDashboards.length === 0 ? (
            <Empty
              description={`No available ${folderType === "live" ? "Live" : "Historical"} reports match your search`}
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              className="my-5"
            />
          ) : (
            <div className="d-flex flex-column gap-2.5">
              {searchFilteredDashboards.map((dash) => {
                const dashId = getDashId(dash);
                const isChecked = selectedDashboardIds.includes(dashId);
                const isLive = dash.dashboard_type === "live";

                return (
                  <div
                    key={dashId}
                    className={`p-3.5 rounded-3 border d-flex align-items-center justify-content-between gap-3 cursor-pointer transition-all settings-modal-item ${
                      isChecked
                        ? "checked shadow-sm"
                        : "hover-bg-light border-light-subtle"
                    }`}
                    style={{
                      borderLeft: isChecked
                        ? `4px solid ${folderColorHex}`
                        : "1px solid var(--border-color, #e2e8f0)",
                    }}
                    onClick={() => toggleSelectDashboard(dashId)}
                  >
                    <div
                      className="d-flex align-items-center gap-3.5"
                      style={{ minWidth: 0, flex: 1 }}
                    >
                      <Checkbox
                        checked={isChecked}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => toggleSelectDashboard(dashId)}
                      />
                      <div
                        className="d-flex align-items-center justify-content-center rounded-3 p-2 flex-shrink-0"
                        style={{
                          width: "36px",
                          height: "36px",
                          backgroundColor: isLive ? "#dcfce7" : "#eff6ff",
                          border: `1px solid ${isLive ? "#bbf7d0" : "#bfdbfe"}`,
                        }}
                      >
                        {isLive ? (
                          <DashboardOutlined style={{ color: "#16a34a", fontSize: "18px" }} />
                        ) : (
                          <FileTextOutlined style={{ color: "#2563eb", fontSize: "18px" }} />
                        )}
                      </div>

                      <div style={{ minWidth: 0, flex: 1 }}>
                        <EllipsisText
                          text={dash.name || "Unnamed Report"}
                          className="fw-bold fs-15 line-height-1.2"
                        />
                        {dash.description ? (
                          <EllipsisText
                            text={truncateDescription(dash.description)}
                            className="text-muted fs-13 mt-1"
                          />
                        ) : (
                          <span className="text-secondary fs-12 d-block mt-0.5">
                            {isLive
                              ? "Real-time Live Monitoring Report"
                              : "Historical Data & Analytics Report"}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex-shrink-0">
                      {isChecked ? (
                        <Tag
                          color="blue"
                          className="m-0 rounded-pill px-3 py-1 fw-semibold fs-12 border-0 shadow-2xs d-flex align-items-center gap-1.5 bg-theme-primary text-white"
                        >
                          <CheckOutlined style={{ fontSize: "11px" }} /> Selected
                        </Tag>
                      ) : (
                        <Tag className="m-0 rounded-pill px-3 py-1 fw-medium fs-12 border text-secondary settings-header-badge shadow-2xs d-flex align-items-center gap-1.5">
                          <PlusOutlined style={{ fontSize: "11px" }} /> Add to
                          Folder
                        </Tag>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};

export default AssignReportsModal;
