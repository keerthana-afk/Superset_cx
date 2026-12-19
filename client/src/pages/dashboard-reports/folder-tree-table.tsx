import React, { useState, useMemo, useEffect } from "react";
import {
  Input,
  Button,
  Tag,
  Popconfirm,
  Empty,
  Checkbox,
  Select,
  Dropdown,
  Tooltip,
  Pagination,
} from "antd";
import type { MenuProps } from "antd";
import Swal from "sweetalert2";
import {
  SearchOutlined,
  FolderOutlined,
  EditOutlined,
  DeleteOutlined,
  PlusOutlined,
  FileTextOutlined,
  DashboardOutlined,
  EyeOutlined,
  MinusCircleOutlined,
  PlusCircleOutlined,
  MoreOutlined,
} from "@ant-design/icons";
import AssignReportsModal from "./assign-reports-modal";
import { getFolderColorHex, truncateDescription } from "./folder-form";

// Long folder / report names: single line with "…", full name on hover.
const NAME_ELLIPSIS_STYLE: React.CSSProperties = {
  display: "block",
  maxWidth: 420,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
};

type FolderTreeTableProps = {
  folders: any[];
  allDashboards: any[];
  onCreateFolder: () => void;
  onEditFolder: (folder: any) => void;
  onSaveFolderAssignments?: (data: any) => Promise<boolean>;
  onDeleteFolder: (folderId: number) => void;
  onViewDashboard?: (dashboard: any) => void;
  onAssignToRole?: (folderIds: string[]) => void;
  onRemoveReport?: (folderId: string, reportId: string) => void;
  canManage?: boolean;
  unassignedDashboards?: any[];
  resetSelectionTrigger?: number;
};

const FolderTreeTable = ({
  folders = [],
  allDashboards = [],
  onCreateFolder,
  onEditFolder,
  onSaveFolderAssignments,
  onDeleteFolder,
  onViewDashboard,
  onAssignToRole,
  onRemoveReport,
  canManage = true,
  unassignedDashboards = [],
  resetSelectionTrigger = 0,
}: FolderTreeTableProps) => {
  const [searchText, setSearchText] = useState("");
  const [expandedFolders, setExpandedFolders] = useState<
    Record<string, boolean>
  >({});
  const [selectedFolderIds, setSelectedFolderIds] = useState<
    Record<string, boolean>
  >({});
  const [assigningFolder, setAssigningFolder] = useState<any>(null);
  const [filterType, setFilterType] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Initialize all folders as collapsed by default
  useEffect(() => {
    setSelectedFolderIds({});
  }, [resetSelectionTrigger]);

  useEffect(() => {
    const defaultExpanded: Record<string, boolean> = {};
    folders.forEach((f) => {
      if (expandedFolders[f.id] === undefined) {
        defaultExpanded[f.id] = false;
      }
    });
    if (Object.keys(defaultExpanded).length > 0) {
      setExpandedFolders((prev) => ({ ...defaultExpanded, ...prev }));
    }
  }, [folders]);

  const toggleExpand = (folderId: string) => {
    setExpandedFolders((prev) => ({
      ...prev,
      [folderId]: !prev[folderId],
    }));
  };

  const toggleSelectFolder = (folderId: string) => {
    setSelectedFolderIds((prev) => ({
      ...prev,
      [folderId]: !prev[folderId],
    }));
  };

  // Filter folders & reports based on search query
  const filteredFolders = useMemo(() => {
    let result = folders;
    if (filterType !== "all") {
      result = result.filter((f) =>
        filterType === "live"
          ? f.folder_type === "live"
          : f.folder_type !== "live",
      );
    }
    if (!searchText.trim()) return result;
    const query = searchText.toLowerCase().trim();
    return result.filter((f) => {
      const folderNameMatch = (f.name || "").toLowerCase().includes(query);
      const folderDescMatch = (f.description || "")
        .toLowerCase()
        .includes(query);
      const childMatch = (f.dashboards || []).some(
        (d: any) =>
          (d.name || "").toLowerCase().includes(query) ||
          (d.description || "").toLowerCase().includes(query),
      );
      return folderNameMatch || folderDescMatch || childMatch;
    });
  }, [folders, searchText, filterType]);

  const filteredUnassigned = useMemo(() => {
    let result = unassignedDashboards;
    if (filterType !== "all") {
      result = result.filter((d) =>
        filterType === "live"
          ? d.dashboard_type === "live"
          : d.dashboard_type !== "live",
      );
    }
    if (!searchText.trim()) return result;
    const query = searchText.toLowerCase().trim();
    return result.filter(
      (d) =>
        (d.name || "").toLowerCase().includes(query) ||
        (d.description || "").toLowerCase().includes(query),
    );
  }, [unassignedDashboards, searchText, filterType]);

  const { paginatedFolders, paginatedUnassigned, totalItems } = useMemo(() => {
    const allRootItems = [
      ...filteredFolders.map((f) => ({ ...f, _type: "folder" })),
      ...filteredUnassigned.map((d) => ({ ...d, _type: "dashboard" })),
    ];
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = currentPage * pageSize;
    const paginatedItems = allRootItems.slice(startIndex, endIndex);

    return {
      paginatedFolders: paginatedItems.filter((i) => i._type === "folder"),
      paginatedUnassigned: paginatedItems.filter(
        (i) => i._type === "dashboard",
      ),
      totalItems: allRootItems.length,
    };
  }, [filteredFolders, filteredUnassigned, currentPage, pageSize]);

  // Reset pagination to page 1 on search or filter change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchText, filterType]);

  return (
    <div className="card border-0 shadow-sm rounded-3 overflow-hidden mb-4 settings-section-body-bg">
      {/* Top Toolbar Header */}
      <div className="p-2.5 px-3 border-bottom d-flex align-items-center justify-content-between flex-wrap gap-2 settings-section-body-bg">
        <div
          className="d-flex align-items-center gap-2"
          style={{ minWidth: "320px" }}
        >
          <Input
            placeholder="Search folders and reports..."
            prefix={
              <SearchOutlined style={{ color: "#8c8c8c", fontSize: "14px" }} />
            }
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            allowClear
            size="middle"
            className="rounded-2 shadow-2xs"
            style={{ borderRadius: "6px", minWidth: "220px" }}
          />
          <Select
            value={filterType}
            onChange={setFilterType}
            size="middle"
            style={{ width: 125, borderRadius: "6px" }}
            options={[
              { value: "all", label: "All Folders" },
              { value: "live", label: "Live" },
              { value: "historical", label: "Historical" },
            ]}
          />
        </div>

        {canManage && Object.values(selectedFolderIds).some(Boolean) && (
          <Button
            type="primary"
            size="middle"
            onClick={() => {
              if (onAssignToRole) {
                const selected = Object.keys(selectedFolderIds).filter(
                  (k) => selectedFolderIds[k],
                );
                onAssignToRole(selected);
              }
            }}
            className="d-flex align-items-center gap-2 px-3 shadow-2xs rounded-2 fw-medium btn-theme-action text-white"
            style={{ color: "#ffffff", fontWeight: 500 }}
          >
            <span
              className="text-white"
              style={{ color: "#ffffff", fontWeight: 500 }}
            >
              Assign to Role
            </span>
          </Button>
        )}
      </div>

      {/* Expandable Tree Table Body */}
      <div
        className="table-responsive"
        style={{ maxHeight: "calc(100vh - 230px)", overflowY: "auto" }}
      >
        <table
          className="table table-hover align-middle mb-0"
          style={{ borderCollapse: "separate" }}
        >
          <thead
            className="bg-light-subtle"
            style={{ position: "sticky", top: 0, zIndex: 10 }}
          >
            <tr
              className="settings-config-header"
              style={{
                borderBottom: "1px solid var(--border-color, #f0f0f0)",
              }}
            >
              <th
                style={{ width: "4%", textAlign: "center" }}
                className="py-2 ps-3"
              >
                <Checkbox
                  onChange={(e) => {
                    const checked = e.target.checked;
                    const nextSel: Record<string, boolean> = {};
                    paginatedFolders.forEach((f) => (nextSel[f.id] = checked));
                    setSelectedFolderIds(nextSel);
                  }}
                  checked={
                    paginatedFolders.length > 0 &&
                    paginatedFolders.every((f) => selectedFolderIds[f.id])
                  }
                />
              </th>
              <th
                className="py-2.5 ps-3 fw-bold text-secondary fs-12 text-uppercase"
                style={{ width: "38%" }}
              >
                FOLDER NAME
              </th>
              <th
                className="py-2.5 ps-3 fw-bold text-secondary fs-12 text-uppercase"
                style={{ width: "12%" }}
              >
                TYPE
              </th>
              <th
                className="py-2.5 ps-3 fw-bold text-secondary fs-12 text-uppercase"
                style={{ width: "34%" }}
              >
                DESCRIPTION
              </th>
              <th
                className="py-2.5 ps-3 fw-bold text-secondary fs-12 text-uppercase"
                style={{ width: "12%" }}
              >
                ACTIONS
              </th>
            </tr>
          </thead>
          <tbody>
            {paginatedFolders.length === 0 &&
            paginatedUnassigned.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-center py-4 text-muted">
                  <Empty
                    description="No report folders found"
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                  />
                </td>
              </tr>
            ) : (
              paginatedFolders.map((folder: any) => {
                const isExpanded = expandedFolders[folder.id] ?? false;
                const reports = folder.dashboards || [];

                return (
                  <ReactFragmentWrapper key={folder.id}>
                    {/* PARENT FOLDER ROW */}
                    <tr className="settings-section-body-bg border-bottom">
                      <td className="text-center ps-3 py-2">
                        <Checkbox
                          checked={!!selectedFolderIds[folder.id]}
                          onChange={() => toggleSelectFolder(folder.id)}
                        />
                      </td>

                      <td className="py-2 ps-3">
                        <div className="d-flex align-items-center gap-2">
                          {/* Expand/Collapse Toggle Button */}
                          <button
                            type="button"
                            className="btn btn-link p-0 border-0 shadow-none me-1"
                            onClick={() => toggleExpand(folder.id)}
                            style={{
                              fontSize: "15px",
                              lineHeight: 1,
                              color: "#1b5e20",
                            }}
                          >
                            {isExpanded ? (
                              <MinusCircleOutlined />
                            ) : (
                              <PlusCircleOutlined />
                            )}
                          </button>

                          {/* Folder Icon & Name */}
                          {(() => {
                            const folderHex = getFolderColorHex(folder.color);
                            return (
                              <>
                                <div
                                  className="d-flex align-items-center justify-content-center rounded-2 flex-shrink-0 me-1.5"
                                  style={{
                                    width: "32px",
                                    height: "32px",
                                    backgroundColor: `${folderHex}15`,
                                    border: `1px solid ${folderHex}30`,
                                  }}
                                >
                                  <FolderOutlined
                                    style={{
                                      fontSize: "16px",
                                      color: folderHex,
                                    }}
                                  />
                                </div>
                                <div
                                  className="ms-1 d-flex flex-column justify-content-center"
                                  style={{ minWidth: 0 }}
                                >
                                  <Tooltip title={folder.name} placement="topLeft" mouseEnterDelay={0.4}>
                                    <span
                                      className="fw-bold fs-14 cursor-pointer hover-primary"
                                      style={NAME_ELLIPSIS_STYLE}
                                      onClick={() => setAssigningFolder(folder)}
                                    >
                                      {folder.name}
                                    </span>
                                  </Tooltip>
                                  <span
                                    className="text-muted"
                                    style={{ fontSize: "12px" }}
                                  >
                                    {reports.length}{" "}
                                    {reports.length === 1
                                      ? "Report"
                                      : "Reports"}
                                  </span>
                                </div>
                              </>
                            );
                          })()}
                        </div>
                      </td>

                      <td className="py-2 ps-3">
                        {folder.folder_type && (
                          <Tag
                            color={
                              folder.folder_type === "live" ? "green" : "blue"
                            }
                            className="rounded-pill px-2 py-0 fw-medium fs-11"
                          >
                            {folder.folder_type === "live"
                              ? "Live"
                              : "Historical"}
                          </Tag>
                        )}
                      </td>

                      <td className="py-2 ps-3 text-secondary fs-13 tree-table-desc-cell">
                        {folder.description ? (
                          <span className="desc-line-clamp">
                            {truncateDescription(folder.description)}
                          </span>
                        ) : (
                          ""
                        )}
                      </td>

                      <td className="py-2 ps-3">
                        <div className="d-flex align-items-center justify-content-start gap-1">
                          {canManage && (
                            <>
                              <Button
                                type="text"
                                size="small"
                                className="text-muted hover-primary p-1"
                                icon={
                                  <EditOutlined style={{ fontSize: "14px" }} />
                                }
                                onClick={() => onEditFolder(folder)}
                              />
                              {(() => {
                                const hasReports = (reports || []).length > 0;
                                return (
                                  <Button
                                    type="text"
                                    size="small"
                                    danger
                                    icon={<DeleteOutlined />}
                                    onClick={() => {
                                      Swal.fire({
                                        title: "Are you sure?",
                                        text: hasReports
                                          ? `Do you want to delete "${folder.name}" folder? All dashboards within it will also be deleted.`
                                          : `Do you want to delete "${folder.name}" folder?`,
                                        icon: "warning",
                                        showCancelButton: true,
                                        confirmButtonColor: "#0d5236",
                                        cancelButtonColor: "#d33",
                                        confirmButtonText: "Yes, delete it!",
                                        reverseButtons: true,
                                      }).then((result) => {
                                        if (result.isConfirmed) {
                                          onDeleteFolder(Number(folder.id));
                                        }
                                      });
                                    }}
                                  />
                                );
                              })()}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>

                    {/* NESTED CHILD REPORT ROWS (WHEN EXPANDED) */}
                    {isExpanded &&
                      reports.map((dash: any) => (
                        <tr
                          key={`${folder.id}_${dash.id}`}
                          className="border-bottom settings-config-row"
                        >
                          <td className="text-center ps-3 py-1.5"></td>

                          <td className="py-2 ps-4">
                            <div className="d-flex align-items-center gap-2.5 ps-3">
                              {(() => {
                                const isLive = dash.dashboard_type === "live";
                                const iconColor = isLive
                                  ? "#16a34a"
                                  : "#2563eb";
                                const bgColor = isLive ? "#dcfce7" : "#eff6ff";
                                const borderColor = isLive
                                  ? "#bbf7d0"
                                  : "#bfdbfe";

                                return (
                                  <div
                                    className="d-flex align-items-center justify-content-center rounded-2 flex-shrink-0"
                                    style={{
                                      width: "30px",
                                      height: "30px",
                                      backgroundColor: bgColor,
                                      border: `1px solid ${borderColor}`,
                                    }}
                                  >
                                    {isLive ? (
                                      <DashboardOutlined
                                        style={{
                                          color: iconColor,
                                          fontSize: "15px",
                                        }}
                                      />
                                    ) : (
                                      <FileTextOutlined
                                        style={{
                                          color: iconColor,
                                          fontSize: "15px",
                                        }}
                                      />
                                    )}
                                  </div>
                                );
                              })()}
                              <div className="d-flex flex-column" style={{ minWidth: 0 }}>
                                <Tooltip title={dash.name} placement="topLeft" mouseEnterDelay={0.4}>
                                  <span
                                    className="fw-semibold fs-13 cursor-pointer hover-primary"
                                    style={NAME_ELLIPSIS_STYLE}
                                    onClick={() =>
                                      onViewDashboard && onViewDashboard(dash)
                                    }
                                  >
                                    {dash.name}
                                  </span>
                                </Tooltip>
                                <span
                                  className="text-muted"
                                  style={{ fontSize: "11px" }}
                                >
                                  ID: {dash.id || dash.external_id || "N/A"}
                                </span>
                              </div>
                            </div>
                          </td>

                          <td className="py-1.5 ps-3">
                            {/* Type badge is not needed for individual reports */}
                          </td>

                          <td className="py-1.5 ps-3 text-muted fs-12 tree-table-desc-cell">
                            {dash.description ? (
                              <span className="desc-line-clamp">
                                {truncateDescription(dash.description)}
                              </span>
                            ) : (
                              ""
                            )}
                          </td>

                          <td className="py-1.5 ps-3">
                            <Dropdown
                              menu={{
                                items: [
                                  {
                                    key: "view",
                                    label: "View",
                                    icon: <EyeOutlined />,
                                    onClick: () =>
                                      onViewDashboard && onViewDashboard(dash),
                                  },
                                  ...(canManage && onRemoveReport
                                    ? [
                                        {
                                          type: "divider" as const,
                                        },
                                        {
                                          key: "delete",
                                          label: "Delete",
                                          danger: true,
                                          icon: <DeleteOutlined />,
                                          onClick: () => {
                                            Swal.fire({
                                              title: "Are you sure?",
                                              text: `Do you want to delete "${dash.name || "this report"}" from "${folder.name}"?`,
                                              icon: "warning",
                                              showCancelButton: true,
                                              confirmButtonColor: "#0d5236",
                                              cancelButtonColor: "#d33",
                                              confirmButtonText:
                                                "Yes, delete it!",
                                              reverseButtons: true,
                                            }).then((result) => {
                                              if (result.isConfirmed) {
                                                onRemoveReport(
                                                  folder.id,
                                                  dash.id,
                                                );
                                              }
                                            });
                                          },
                                        },
                                      ]
                                    : []),
                                ],
                              }}
                              trigger={["click"]}
                              placement="bottomRight"
                            >
                              <Button
                                type="text"
                                size="small"
                                icon={
                                  <MoreOutlined style={{ fontSize: "15px" }} />
                                }
                              />
                            </Dropdown>
                          </td>
                        </tr>
                      ))}
                  </ReactFragmentWrapper>
                );
              })
            )}

            {paginatedUnassigned.length > 0 &&
              paginatedUnassigned.map((dash: any) => (
                <tr
                  key={`unassigned_${dash.id}`}
                  className="settings-section-body-bg border-bottom"
                >
                  <td className="text-center ps-3 py-2"></td>

                  <td className="py-2.5 ps-3">
                    <div className="d-flex align-items-center gap-3">
                      {dash.dashboard_type === "live" ? (
                        <DashboardOutlined
                          style={{ color: "#52c41a", fontSize: "18px" }}
                        />
                      ) : (
                        <FileTextOutlined
                          style={{ color: "#3b82f6", fontSize: "18px" }}
                        />
                      )}
                      <div className="d-flex flex-column" style={{ minWidth: 0 }}>
                        <Tooltip title={dash.name} placement="topLeft" mouseEnterDelay={0.4}>
                          <span
                            className="fw-bold fs-15 cursor-pointer hover-underline"
                            style={NAME_ELLIPSIS_STYLE}
                            onClick={() =>
                              onViewDashboard && onViewDashboard(dash)
                            }
                          >
                            {dash.name}
                          </span>
                        </Tooltip>
                        <span
                          className="text-muted"
                          style={{ fontSize: "13px" }}
                        >
                          ID: {dash.id || dash.external_id || "N/A"}
                        </span>
                      </div>
                    </div>
                  </td>

                  <td className="py-3">
                    <Tag
                      color={dash.dashboard_type === "live" ? "green" : "blue"}
                      className="rounded-pill px-2 py-0 fw-semibold fs-11"
                    >
                      {dash.dashboard_type === "live" ? "Live" : "Historical"}
                    </Tag>
                  </td>

                  <td className="py-2.5 text-muted fs-13 tree-table-desc-cell">
                    {dash.description ? (
                      <span className="desc-line-clamp">
                        {truncateDescription(dash.description)}
                      </span>
                    ) : (
                      ""
                    )}
                  </td>

                  <td className="py-2.5 text-end pe-4">
                    <Dropdown
                      menu={{
                        items: [
                          {
                            key: "view",
                            label: "View",
                            icon: <EyeOutlined />,
                            onClick: () =>
                              onViewDashboard && onViewDashboard(dash),
                          },
                            ...(canManage && onRemoveReport
                              ? [
                                  {
                                    type: "divider" as const,
                                  },
                                  {
                                    key: "delete",
                                    label: "Delete",
                                    danger: true,
                                    icon: <DeleteOutlined />,
                                    onClick: () => {
                                      Swal.fire({
                                        title: "Are you sure?",
                                        text: "Are you sure you want to delete this report?",
                                        icon: "warning",
                                        showCancelButton: true,
                                        confirmButtonColor: "#0d5236",
                                        cancelButtonColor: "#d33",
                                        confirmButtonText: "Yes, delete it!",
                                        reverseButtons: true,
                                      }).then((result) => {
                                        if (result.isConfirmed) {
                                          onRemoveReport("unassigned", dash.id);
                                        }
                                      });
                                    },
                                  },
                                ]
                              : []),
                        ],
                      }}
                      trigger={["click"]}
                      placement="bottomRight"
                    >
                      <Button
                        type="text"
                        icon={<MoreOutlined style={{ fontSize: "18px" }} />}
                      />
                    </Dropdown>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      <div className="d-flex justify-content-end align-items-center py-2 px-3 border-top settings-section-body-bg">
        <Pagination
          current={currentPage}
          pageSize={pageSize}
          total={totalItems}
          showSizeChanger
          showTotal={(total, range) =>
            `Showing ${range[0]} - ${range[1]} of ${total} entries`
          }
          locale={{ items_per_page: "" }}
          pageSizeOptions={["10", "20", "30", "50"]}
          nextIcon={<i className="ti ti-chevron-right" />}
          prevIcon={<i className="ti ti-chevron-left" />}
          onChange={(page, size) => {
            setCurrentPage(page);
            setPageSize(size);
          }}
          className="m-0"
        />
      </div>

      {/* Report Assignment Modal when folder is selected */}
      {assigningFolder && onSaveFolderAssignments && (
        <AssignReportsModal
          open={!!assigningFolder}
          folder={assigningFolder}
          availableDashboards={allDashboards}
          onClose={() => setAssigningFolder(null)}
          onSave={onSaveFolderAssignments}
        />
      )}
    </div>
  );
};

// Helper fragment wrapper to avoid React key warnings in table loops
const ReactFragmentWrapper = ({ children }: { children: React.ReactNode }) => (
  <>{children}</>
);

export default FolderTreeTable;
