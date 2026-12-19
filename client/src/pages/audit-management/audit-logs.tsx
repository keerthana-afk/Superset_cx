import { useCallback, useEffect, useMemo, useState } from "react";
import { useLazyQuery, useQuery } from "@apollo/client";
import {
  GET_AUDIT_LOGS,
  AUDIT_LOGGED_BY_OPTIONS,
} from "../../core/data/queries/audit-logs";
import moment from "moment";
import { exportToExcel } from "../../utils/common-function";
import { pdf } from "@react-pdf/renderer";
import PDFTemplate from "../../common/pdf-template";
import { toast } from "react-toastify";
import Export from "../../common/export";
import { Button, Tag, Tooltip, Tabs, Row, Col } from "antd";
import CommonDaterangePicker from "../../common/daterange-picker";
import CommonTable from "../../common/data-table";
import Breadcrumbs from "../../common/breadcrumb";
import { disableLoader } from "../../utils/loader";
import DebounceSelect from "../../common/debounce-select";
import { useNavigate, useSearchParams } from "react-router-dom";
import { all_routes } from "../../feature-module/router/all_routes";
import CustomInput from "../../common/input";
import Footer from "../../common/footer";

const AuditLogsPage = () => {
  const [orderBy, setOrderBy] = useState<string | undefined>();
  const [orderDirection, setOrderDirection] = useState<
    "ASC" | "DESC" | undefined
  >();
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [searchText, setSearchText] = useState<string>("");
  const [dateRange, setDateRange] = useState<string[] | null>(null);
  const [selectedLoggedBy, setSelectedLoggedBy] = useState<number | null>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") || "general";
  const navigation = useNavigate();
  const routes = all_routes;

  const {
    data: auditLogsResponse,
    loading,
    refetch,
  } = useQuery(GET_AUDIT_LOGS, {
    variables: {
      limit: pageSize,
      offset: (currentPage - 1) * pageSize,
      searchText: searchText || null,
      dateRange: dateRange || null,
      action: null,
      loggedBy: selectedLoggedBy || null,
      orderBy: orderBy || null,
      orderDirection: orderDirection || null,
      type: activeTab === "ivr-flows" ? "workflows" : null,
      excludeType: activeTab === "general" ? "workflows" : null,
    },
    fetchPolicy: "network-only",
  });

  const { data: options, loading: auditLoggedByLoading } = useQuery(
    AUDIT_LOGGED_BY_OPTIONS,
    {
      fetchPolicy: "network-only",
      onCompleted: (data) => {
        setUsers(
          data?.getUsers.map((user: any) => ({
            ...user,
            value: Number(user.value),
          })) || [],
        );
      },
    },
  );

  const [fetchExportData] = useLazyQuery(GET_AUDIT_LOGS, {
    variables: {
      limit: 100000,
      offset: 0,
      searchText: searchText || null,
      dateRange: dateRange || null,
      action: null,
      loggedBy: selectedLoggedBy || null,
      orderBy: orderBy || null,
      orderDirection: orderDirection || null,
      type: activeTab === "ivr-flows" ? "workflows" : null,
      excludeType: activeTab === "general" ? "workflows" : null,
    },
    fetchPolicy: "network-only",
  });

  const handlePageChange = (page: number, pageSize: number) => {
    setCurrentPage(page);
    setPageSize(pageSize);
  };

  const columns = useMemo(
    () => [
      {
        key: "action",
        title: "ACTION",
        dataIndex: "action",
        sorter: true,
        render: (action: string) => (
          <span className="fw-normal text-dark">{action || "--"}</span>
        ),
      },
      {
        key: "description",
        title: "DESCRIPTION",
        dataIndex: "description",
        sorter: true,
        render: (description: string) => (
          <div className="d-flex align-items-center gap-2 text-dark fs-13">
            <i className="ti ti-notes text-muted fs-15 flex-shrink-0" />
            <Tooltip title={description} placement="bottomLeft" overlayInnerStyle={{ maxWidth: 500 }}>
              <span
                className="fw-normal text-truncate"
                style={{ maxWidth: "380px", cursor: "pointer" }}
              >
                {description || "--"}
              </span>
            </Tooltip>
          </div>
        ),
      },
      {
        key: "created_at",
        title: "LOGGED AT",
        dataIndex: "created_at",
        sorter: true,
        render: (date: any) => (
          <div className="d-flex align-items-center gap-2 text-muted fs-13">
            <i className="ti ti-calendar-time text-primary fs-15" />
            <span>
              {date ? moment(date).format("DD-MM-YYYY hh:mm A") : "--"}
            </span>
          </div>
        ),
      },
      {
        key: "created_by",
        title: "LOGGED BY",
        dataIndex: "creator",
        sorter: true,
        render: (creator: any) => {
          const name =
            `${creator?.first_name || ""} ${creator?.last_name || ""}`.trim();
          return <span className="text-dark fs-13">{name || "System"}</span>;
        },
      },
    ],
    [],
  );

  const handleExport = useCallback(
    async (type: "excel" | "pdf") => {
      try {
        const { data } = await fetchExportData({
          variables: {
            limit: 100000,
            offset: 0,
            searchText: searchText || null,
            dateRange: dateRange || null,
            action: null,
            loggedBy: selectedLoggedBy || null,
            orderBy: orderBy || null,
            orderDirection: orderDirection || null,
            type: activeTab === "ivr-flows" ? "workflows" : null,
            excludeType: activeTab === "general" ? "workflows" : null,
          },
          fetchPolicy: "network-only",
        });
        const exportData = data?.auditLogs?.auditLogs?.map((row: any) => ({
          action: row.action,
          description: row.description,
          created_at: row.created_at,
          creator: `${row?.creator?.first_name || ""} ${
            row?.creator?.last_name || ""
          }`,
        }));
        if (!exportData?.length) { toast.info("No records found to export"); return; }
        if (type === "excel") {
          const header = "Action,Description,Logged At,Logged By";
          exportToExcel(exportData, header, "AuditLogs");
        } else {
          const blob = await pdf(
            <PDFTemplate
              data={exportData}
              fileName={"Audit Logs"}
              filters={{
                Range: dateRange
                  ? dateRange
                      .map((date) => moment(date).format("DD-MM-YYYY"))
                      .join(",")
                  : undefined,
                Search: searchText,
              }}
              header={columns
                .filter((item) => item.key !== "actions")
                .map((item) => ({ ...item, render: undefined }))}
            />,
          ).toBlob();
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = "Audit Logs.pdf";
          link.click();
          URL.revokeObjectURL(url);
        }
      } catch (error) {
        toast.error(`Failed to export ${type}`);
      }
    },
    [
      columns,
      dateRange,
      fetchExportData,
      searchText,
      selectedLoggedBy,
      orderBy,
      orderDirection,
      activeTab,
    ],
  );

  const resetFilters = () => {
    setSearchText("");
    setSelectedLoggedBy(null);
    setDateRange(null);
  };

  const hasActiveFilters = !!(
    searchText ||
    selectedLoggedBy ||
    dateRange
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [
    searchText,
    dateRange,
    selectedLoggedBy,
    activeTab,
  ]);

  useEffect(() => {
    !loading && !auditLoggedByLoading && disableLoader();
  }, [loading, auditLoggedByLoading]);

  const totalLogsCount = auditLogsResponse?.auditLogs?.totalCount || 0;

  return (
    <>
      {/* Page Wrapper */}
      <div className="page-wrapper">
        <div className="content">
          <Breadcrumbs
            title="Audit Logs"
            data={[{ title: "Administration" }, { title: "Audit Logs" }]}
            rightContent={
              <div className="d-flex my-xl-auto right-content align-items-center gap-2 flex-wrap">
                <Export handleExport={handleExport} />
              </div>
            }
          />

          {/* Main Card */}
          <div className="card mb-4">
            <div className="px-4 pt-3">
              <Tabs
                activeKey={activeTab}
                onChange={(key) => {
                  const newParams = new URLSearchParams(searchParams);
                  newParams.set("tab", key);
                  setSearchParams(newParams);
                  resetFilters();
                }}
                items={[
                  { key: "general", label: "General Logs" },
                  { key: "ivr-flows", label: "WorkFlow Logs" },
                ]}
              />
            </div>

            {/* Filter Bar */}
            <div className="card-body p-3 bg-light-subtle border-bottom border-light">
              <div className="row g-3 align-items-center">
                {/* Search */}
                <div className="col-12 col-md-4">
                  <CustomInput
                    className="w-100"
                    placeholder="Search by action, description or user..."
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    size="large"
                  />
                </div>

                {/* Logged By Filter */}
                <div className="col-12 col-md-4">
                  <DebounceSelect
                    className="w-100"
                    placeholder="Filter by User"
                    fetchOptions={async (value: string) => {
                      const res = options?.getUsers?.filter((r: any) => {
                        return r.label
                          .toLowerCase()
                          .includes(value.toLowerCase());
                      });
                      setUsers(
                        res.map((user: any) => ({
                          ...user,
                          value: Number(user.value),
                        })) || [],
                      );
                    }}
                    value={selectedLoggedBy}
                    onChange={(value: number) => {
                      setSelectedLoggedBy(value);
                    }}
                    options={users || []}
                    allowClear
                    size="large"
                  />
                </div>

                {/* Date Range Picker */}
                <div className="col-12 col-md-4">
                  <CommonDaterangePicker
                    value={dateRange}
                    onChange={(dateRange) => {
                      setDateRange(dateRange || null);
                    }}
                    size="large"
                  />
                </div>
              </div>
            </div>

            {/* Audit Logs Table */}
            <div className="card-body p-0">
              <CommonTable
                className="rounded-0 overflow-hidden"
                bordered={false}
                size="middle"
                loading={loading}
                dataSource={auditLogsResponse?.auditLogs?.auditLogs || []}
                columns={columns}
                serverPagination={true}
                currentPage={currentPage}
                totalRecords={auditLogsResponse?.auditLogs?.totalCount}
                pageSize={pageSize}
                onPageChange={handlePageChange}
                Selection={false}
                onChange={(_: any, __: any, sorter: any) => {
                  if (sorter.field) {
                    setOrderBy(sorter.field);
                    setOrderDirection(
                      sorter.order === "ascend" ? "ASC" : "DESC",
                    );
                  } else {
                    setOrderBy(undefined);
                    setOrderDirection(undefined);
                  }
                }}
              />
            </div>
          </div>
        </div>
        <Footer />
      </div>
      {/* /Page Wrapper */}
    </>
  );
};

export default AuditLogsPage;
