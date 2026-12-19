import React, { useState, useMemo } from "react";
import { Modal, Input, Button, Tag, Segmented, Checkbox, Empty } from "antd";
import {
  SearchOutlined,
  DashboardOutlined,
  FileTextOutlined,
  CheckCircleFilled,
  BarChartOutlined,
} from "@ant-design/icons";

type DashboardItem = {
  id: number;
  name: string;
  description?: string;
  source: string;
  dashboard_type: string;
  external_id?: string;
  slug?: string;
};

type Props = {
  open: boolean;
  onClose: () => void;
  dashboards: DashboardItem[];
  selectedKeys: string[];
  onSave: (selectedKeys: string[]) => void;
  getDashboardKey: (d: any) => string | null;
};

export const AssignIndividualDashboardsModal: React.FC<Props> = ({
  open,
  onClose,
  dashboards,
  selectedKeys,
  onSave,
  getDashboardKey,
}) => {
  const [searchText, setSearchText] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [tempSelectedKeys, setTempSelectedKeys] =
    useState<string[]>(selectedKeys);

  React.useEffect(() => {
    if (open) {
      setTempSelectedKeys(selectedKeys || []);
      setSearchText("");
      setFilterType("all");
    }
  }, [open, selectedKeys]);

  const historicalCount = useMemo(
    () =>
      dashboards.filter(
        (d) => d.source === "superset" || d.dashboard_type === "historical",
      ).length,
    [dashboards],
  );

  const liveCount = useMemo(
    () =>
      dashboards.filter(
        (d) => d.source === "grafana" || d.dashboard_type === "live",
      ).length,
    [dashboards],
  );

  const filteredDashboards = useMemo(() => {
    return dashboards.filter((d) => {
      const key = getDashboardKey(d);
      if (!key) return false;

      const matchesSearch =
        !searchText.trim() ||
        (d.name || "").toLowerCase().includes(searchText.trim().toLowerCase());

      const isHistorical =
        d.source === "superset" || d.dashboard_type === "historical";
      const isLive = d.source === "grafana" || d.dashboard_type === "live";

      if (filterType === "historical" && !isHistorical) return false;
      if (filterType === "live" && !isLive) return false;

      return matchesSearch;
    });
  }, [dashboards, searchText, filterType, getDashboardKey]);

  const visibleKeys = useMemo(() => {
    return filteredDashboards
      .map(getDashboardKey)
      .filter((k): k is string => Boolean(k));
  }, [filteredDashboards, getDashboardKey]);

  const isAllVisibleSelected = useMemo(() => {
    return (
      visibleKeys.length > 0 &&
      visibleKeys.every((k) => tempSelectedKeys.includes(k))
    );
  }, [visibleKeys, tempSelectedKeys]);

  const isSomeVisibleSelected = useMemo(() => {
    return (
      visibleKeys.some((k) => tempSelectedKeys.includes(k)) &&
      !isAllVisibleSelected
    );
  }, [visibleKeys, tempSelectedKeys, isAllVisibleSelected]);

  const handleToggle = (key: string) => {
    setTempSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleSelectAll = () => {
    setTempSelectedKeys((prev) =>
      Array.from(new Set([...prev, ...visibleKeys])),
    );
  };

  const handleDeselectAll = () => {
    const setOfVisible = new Set(visibleKeys);
    setTempSelectedKeys((prev) => prev.filter((k) => !setOfVisible.has(k)));
  };

  const handleApply = () => {
    onSave(tempSelectedKeys);
    onClose();
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title={
        <div className="d-flex align-items-center gap-2">
          <span className="fs-18"><BarChartOutlined style={{ color: "#2563eb" }} /></span>
          <span className="fw-bold fs-16">Assign Individual Dashboards</span>
        </div>
      }
      width={900}
      footer={
        <div className="d-flex align-items-center justify-content-between pt-2">
          <span className="text-muted fw-bold fs-14">
            <CheckCircleFilled className="text-success me-1.5" />
            {tempSelectedKeys.length} Dashboard(s) Selected
          </span>
          <div className="d-flex gap-2">
            <Button
              size="large"
              onClick={onClose}
              style={{ height: "44px", minWidth: "100px", borderRadius: "8px" }}
            >
              Cancel
            </Button>
            <Button
              type="primary"
              size="large"
              onClick={handleApply}
              style={{ height: "44px", minWidth: "140px", borderRadius: "8px" }}
            >
              Apply Selection
            </Button>
          </div>
        </div>
      }
      destroyOnClose
      style={{ top: 20 }}
      bodyStyle={{ paddingBottom: 0 }}
    >
      <div className="d-flex flex-column gap-3 py-2">
        {/* Search & Filter Controls */}
        <div className="d-flex align-items-center justify-content-between gap-3 flex-wrap">
          <Input
            prefix={<SearchOutlined className="text-muted" />}
            placeholder="Search dashboards by name..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            allowClear
            size="large"
            style={{ width: "320px", borderRadius: "8px" }}
          />

          <Segmented
            value={filterType}
            onChange={(val) => setFilterType(val as string)}
            options={[
              { label: `All (${dashboards.length})`, value: "all" },
              {
                label: (
                  <span>
                    <BarChartOutlined style={{ color: "#2563eb", marginRight: 4 }} /> 
                    Historical ({historicalCount})
                  </span>
                ),
                value: "historical",
              },
              { 
                label: (
                  <span>
                    <DashboardOutlined style={{ color: "#ef4444", marginRight: 4 }} /> 
                    Live ({liveCount})
                  </span>
                ), 
                value: "live" 
              },
            ]}
            size="large"
          />
        </div>

        {/* Quick Actions */}
        <div className="d-flex align-items-center justify-content-between px-1">
          <small className="text-muted">
            Showing {filteredDashboards.length} report(s)
          </small>
          <Checkbox
            checked={isAllVisibleSelected}
            indeterminate={isSomeVisibleSelected}
            onChange={(e) =>
              e.target.checked ? handleSelectAll() : handleDeselectAll()
            }
            className="fw-semibold fs-13"
          >
            Select All
          </Checkbox>
        </div>

        {/* Dashboard List Grid */}
        <div
          className="overflow-auto border rounded-3 p-3 settings-modal-list-container"
          style={{ height: "400px", overflowY: "auto", overflowX: "hidden" }}
        >
          {filteredDashboards.length === 0 ? (
            <Empty
              className="my-5"
              description="No dashboards match your search or filter"
            />
          ) : (
            <div className="row g-2">
              {filteredDashboards.map((d) => {
                const key = getDashboardKey(d);
                if (!key) return null;

                const isSelected = tempSelectedKeys.includes(key);
                const isLive =
                  d.source === "grafana" || d.dashboard_type === "live";

                return (
                  <div className="col-12 col-md-6" key={key}>
                    <div
                      className={`p-3 rounded-3 border cursor-pointer d-flex align-items-center justify-content-between transition-all settings-modal-item ${
                        isSelected ? "checked shadow-2xs" : "hover-shadow-sm"
                      }`}
                      onClick={() => handleToggle(key)}
                      style={{
                        borderWidth: isSelected ? "2px" : "1px",
                        userSelect: "none",
                      }}
                    >
                      <div className="d-flex align-items-center gap-3 overflow-hidden me-2">
                        <Checkbox
                          checked={isSelected}
                          style={{ pointerEvents: "none" }}
                        />
                        <div
                          className="d-flex align-items-center justify-content-center rounded-2 flex-shrink-0"
                          style={{
                            width: "36px",
                            height: "36px",
                            background: isLive ? "#ecfdf5" : "#eff6ff",
                          }}
                        >
                          {isLive ? (
                            <DashboardOutlined
                              style={{ fontSize: "18px", color: "#10b981" }}
                            />
                          ) : (
                            <FileTextOutlined
                              style={{
                                fontSize: "18px",
                                color: "var(--primary-color)",
                              }}
                            />
                          )}
                        </div>
                        <div className="text-truncate">
                          <span className="fw-bold fs-14 d-block text-truncate">
                            {d.name}
                          </span>
                          <div className="d-flex align-items-center gap-1.5 mt-0.5">
                            <Tag
                              color={isLive ? "green" : "blue"}
                              className="m-0 fs-10 rounded-pill px-1.5"
                            >
                              {isLive ? "Live" : "Historical"}
                            </Tag>
                          </div>
                        </div>
                      </div>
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
