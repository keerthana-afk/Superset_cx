import React, { useState, useMemo, useCallback, useEffect } from "react";
import {
  Drawer,
  Table,
  Button,
  Tag,
  Select,
  Input,
  DatePicker,
  Radio,
  Dropdown,
  Modal,
  message,
  Tooltip,
} from "antd";
import { useQuery, useLazyQuery } from "@apollo/client";
import {
  LIST_EXECUTIONS,
  GET_EXECUTION,
} from "../../../../../core/data/queries/cx-designer/workflows";
import { Eye, X, MoreHorizontal, FileJson } from "lucide-react";
import dayjs from "dayjs";
import type { ColumnsType } from "antd/es/table";
import "./top-tool-bar.css";
import { all_routes as routes } from "../../../../../feature-module/router/all_routes";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import { parseServerDate } from "../../../Utils/mocks";

dayjs.extend(utc);
dayjs.extend(timezone);

interface ExecutionHistoryDrawerProps {
  open: boolean;
  onClose: () => void;
  flowId: string;
  onReplay: (executionId: string, versionId?: string) => void;
  isTurboDark?: boolean;
  globalProperties?: {
    dynamicFields?: any[];
    callVariables?: any[];
  } | null;
}

interface ExecutionRecord {
  id: string;
  session_id: string;
  visitor_id: string;
  conversation_id: string;
  status: string;
  waiting_for_input: boolean;
  current_page: string;
  flow_version?: string;
  created_at: string;
  updated_at: string;
  path?: any;
}

const getExecutionDate = (date: any): dayjs.Dayjs => {
  return parseServerDate(date);
};

const formatToIST = (
  utcTimestamp: string | null | undefined,
): React.ReactElement => {
  if (!utcTimestamp) return <span className="date-cell-na">N/A</span>;

  try {
    const istDate = parseServerDate(utcTimestamp).tz("Asia/Kolkata");

    if (!istDate.isValid()) return <span className="date-cell-na">N/A</span>;

    return (
      <div className="date-cell-wrapper">
        <span className="date-cell-main">{istDate.format("MMM DD, YYYY")}</span>
        <span className="date-cell-sub">{istDate.format("hh:mm A")}</span>
      </div>
    );
  } catch {
    return <span className="date-cell-na">N/A</span>;
  }
};

const truncateId = (id: string) => {
  if (!id) return "-";
  if (id.length <= 4) return id;
  return `${id.slice(0, 8)}..`;
};

const ExecutionHistoryDrawer: React.FC<ExecutionHistoryDrawerProps> = ({
  open,
  onClose,
  flowId,
  onReplay,
  globalProperties,
}) => {
  const [pageSize, setPageSize] = useState(10);
  const [current, setCurrent] = useState(1);
  const [timeRange, setTimeRange] = useState<string>("Custom");
  const [searchField, setSearchField] = useState<string>("session_id");
  const [searchValue, setSearchValue] = useState<string>("");
  const [dates, setDates] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null]>([
    null,
    null,
  ]);
  const [drawerWidth, setDrawerWidth] = useState(850);
  const [isResizing, setIsResizing] = useState(false);

  const [activeFilters, setActiveFilters] = useState({
    field: "session_id",
    value: "",
    start: null as dayjs.Dayjs | null,
    end: null as dayjs.Dayjs | null,
  });

  const [jsonModalOpen, setJsonModalOpen] = useState(false);
  const [jsonContent, setJsonContent] = useState<any>(null);

  const [getExecutionDetails] = useLazyQuery(GET_EXECUTION);

  const startResizing = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  }, []);

  const stopResizing = useCallback(() => {
    setIsResizing(false);
  }, []);

  const resize = useCallback(
    (e: MouseEvent) => {
      if (isResizing) {
        const newWidth = window.innerWidth - e.clientX;
        if (newWidth > 500 && newWidth < window.innerWidth * 0.95) {
          setDrawerWidth(newWidth);
        }
      }
    },
    [isResizing],
  );

  useEffect(() => {
    if (isResizing) {
      window.addEventListener("mousemove", resize);
      window.addEventListener("mouseup", stopResizing);
    }

    return () => {
      window.removeEventListener("mousemove", resize);
      window.removeEventListener("mouseup", stopResizing);
    };
  }, [isResizing, resize, stopResizing]);

  const { data, loading } = useQuery<{ listExecutions: ExecutionRecord[] }>(
    LIST_EXECUTIONS,
    {
      variables: {
        flowId,
        limit: 500,
        offset: 0,
      },
      skip: !open || !flowId,
      fetchPolicy: "cache-and-network",
      pollInterval: 3000,
    },
  );

  const filteredAndSortedData = useMemo(() => {
    if (!data?.listExecutions) return [];

    let result = [...data.listExecutions];

    if (activeFilters.value) {
      const val = activeFilters.value.toLowerCase();
      result = result.filter((item) => {
        let target = "";
        if (activeFilters.field === "session_id") target = item.session_id;
        else if (activeFilters.field === "visitor_id") target = item.visitor_id;
        else if (activeFilters.field === "conversation_id")
          target = item.conversation_id;
        else target = item.status;
        return target?.toLowerCase().includes(val);
      });
    }

    if (activeFilters.start || activeFilters.end) {
      result = result.filter((item) => {
        const d = getExecutionDate(item.created_at);

        if (!d.isValid()) return false;

        if (activeFilters.start && d.isBefore(activeFilters.start))
          return false;
        if (activeFilters.end && d.isAfter(activeFilters.end)) return false;

        return true;
      });
    }

    return result.sort((a, b) => {
      const dateA = getExecutionDate(a.created_at).valueOf();
      const dateB = getExecutionDate(b.created_at).valueOf();
      const valA = isNaN(dateA) ? 0 : dateA;
      const valB = isNaN(dateB) ? 0 : dateB;
      return valB - valA;
    });
  }, [data?.listExecutions, activeFilters]);

  const timeShortcuts = [
    "1 hour",
    "4 hours",
    "12 hours",
    "24 hours",
    "48 hours",
    "72 hours",
    "1 week",
    "Custom",
  ];

  const handleTimeRangeChange = (range: string) => {
    setTimeRange(range);
    if (range !== "Custom") {
      const now = dayjs();
      let start = now;
      if (range === "1 hour") start = now.subtract(1, "hour");
      else if (range === "4 hours") start = now.subtract(4, "hour");
      else if (range === "12 hours") start = now.subtract(12, "hour");
      else if (range === "24 hours") start = now.subtract(24, "hour");
      else if (range === "48 hours") start = now.subtract(48, "hour");
      else if (range === "72 hours") start = now.subtract(72, "hour");
      else if (range === "1 week") start = now.subtract(1, "week");

      setDates([start, now]);

      setActiveFilters((prev) => ({
        ...prev,
        start: start,
        end: now,
      }));
      setCurrent(1);
    }
  };

  const handleSearch = () => {
    setActiveFilters({
      field: searchField,
      value: searchValue,
      start: dates[0],
      end: dates[1],
    });
    setCurrent(1);
  };

  const showJson = async (record: ExecutionRecord) => {
    try {
      const { data } = await getExecutionDetails({
        variables: { id: record.id },
      });
      if (data?.getExecution) {
        const execution = { ...data.getExecution };
        const path = execution.path;
        delete execution.__typename;
        delete execution.created_at;
        delete execution.updated_at;
        delete execution.flow_id;
        delete execution.id;
        delete execution.path;

        const isNewFormat =
          path &&
          Array.isArray(path) &&
          path.length > 0 &&
          "messageId" in path[0];

        let cleanPath;

        if (isNewFormat) {
          cleanPath = path.map((p: any) => {
            const msgClone = { ...p };
            delete msgClone.__typename;
            return msgClone;
          });
        } else {
          cleanPath = path?.map((p: any) => {
            const nodeClone = { ...p };
            delete nodeClone.__typename;
            delete nodeClone.nodeId;
            delete nodeClone.timestamp;
            return nodeClone;
          });
        }

        const finalJson = {
          ...(globalProperties?.dynamicFields
            ? { dynamicFields: globalProperties.dynamicFields }
            : {}),
          ...(globalProperties?.callVariables
            ? { callVariables: globalProperties.callVariables }
            : {}),
          ...execution,
          path: cleanPath,
        };

        setJsonContent(finalJson);
        setJsonModalOpen(true);
      }
    } catch (error) {
      console.error(error);
      message.error("Failed to fetch execution details");
    }
  };

  const columns: ColumnsType<ExecutionRecord> = [
    {
      title: "SESSION ID",
      dataIndex: "session_id",
      key: "session_id",
      width: "14%",
      sorter: (a, b) => (a.session_id || "").localeCompare(b.session_id || ""),
      render: (text: string, record: ExecutionRecord) => {
        const link = routes.executionViewer.replace(":executionId", record.id);
        return (
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            className="session-id-link"
            onClick={(e) => e.stopPropagation()}
          >
            <Tooltip title={text} placement="topLeft">
              {truncateId(text)}
            </Tooltip>
          </a>
        );
      },
    },
    {
      title: "CONV ID",
      dataIndex: "conversation_id",
      key: "conversation_id",
      width: "12%",
      sorter: (a, b) =>
        (a.conversation_id || "").localeCompare(b.conversation_id || ""),
      render: (text: string) => (
        <Tooltip title={text || "N/A"} placement="topLeft">
          <span className="id-cell-text">{truncateId(text)}</span>
        </Tooltip>
      ),
    },
    {
      title: "VISITOR ID",
      dataIndex: "visitor_id",
      key: "visitor_id",
      width: "12%",
      render: (text: string) => (
        <Tooltip title={text || "N/A"} placement="topLeft">
          <span className="id-cell-text">{truncateId(text)}</span>
        </Tooltip>
      ),
    },
    {
      title: "STATUS",
      dataIndex: "status",
      key: "status",
      width: "10%",
      align: "center",
      render: (status: string) => (
        <Tag
          color={status === "COMPLETED" ? "success" : "processing"}
          className="status-tag"
        >
          {status}
        </Tag>
      ),
    },
    // {
    //   title: 'VERSION',
    //   dataIndex: 'flow_version',
    //   key: 'flow_version',
    //   width: '10%',
    //   render: (version: string) => (
    //     <Tag color='purple' className='version-tag'>
    //       {version || 'V1.0'}
    //     </Tag>
    //   ),
    // },
    {
      title: "WAITING INPUT",
      dataIndex: "waiting_for_input",
      key: "waiting_for_input",
      width: "10%",
      align: "center",
      sorter: (a, b) =>
        Number(a.waiting_for_input) - Number(b.waiting_for_input),
      render: (val: boolean) => {
        const isWaiting = val === true;
        return (
          <Tag
            color={isWaiting ? "orange" : "default"}
            className="waiting-input-tag"
          >
            {isWaiting ? "true" : "false"}
          </Tag>
        );
      },
    },
    {
      title: "PAGE",
      dataIndex: "current_page",
      key: "current_page",
      width: "8%",
      align: "center",
      render: (page: string) => (
        <Tag color="blue" className="page-tag">
          {page || "1"}
        </Tag>
      ),
    },
    {
      title: "CREATED AT",
      dataIndex: "created_at",
      key: "created_at",
      width: "14%",
      sorter: (a, b) => {
        const dateA = getExecutionDate(a.created_at).valueOf();
        const dateB = getExecutionDate(b.created_at).valueOf();
        return (isNaN(dateA) ? 0 : dateA) - (isNaN(dateB) ? 0 : dateB);
      },
      render: (date: string) => formatToIST(date),
    },
    {
      title: "UPDATED AT",
      dataIndex: "updated_at",
      key: "updated_at",
      width: "14%",
      sorter: (a, b) => {
        const dateA = getExecutionDate(a.updated_at).valueOf();
        const dateB = getExecutionDate(b.updated_at).valueOf();
        return (isNaN(dateA) ? 0 : dateA) - (isNaN(dateB) ? 0 : dateB);
      },
      render: (date: string) => formatToIST(date),
    },
    {
      title: "ACTIONS",
      key: "actions",
      align: "center",
      width: "6%",
      render: (_: unknown, record: ExecutionRecord) => {
        const items = [
          {
            key: "preview",
            label: "Preview",
            icon: <Eye size={14} />,
            onClick: () => {
              onReplay(record.id);
              onClose();
            },
          },
          {
            key: "json",
            label: "JSON",
            icon: <FileJson size={14} />,
            onClick: () => showJson(record),
          },
        ];

        return (
          <Dropdown
            menu={{ items }}
            trigger={["click"]}
            placement="bottomRight"
          >
            <Button
              type="text"
              icon={<MoreHorizontal size={18} />}
              className="action-btn"
            />
          </Dropdown>
        );
      },
    },
  ];

  return (
    <Drawer
      title={
        <div className="execution-header-title-container">
          <span className="execution-header-title-text">
            Search Workflow Sessions
          </span>
        </div>
      }
      open={open}
      onClose={onClose}
      width={drawerWidth}
      destroyOnClose
      closable={false}
      mask={false}
      className="execution-history-drawer"
      extra={<X className="drawer-close-btn" size={20} onClick={onClose} />}
    >
      <div
        onMouseDown={startResizing}
        className={`resize-handle ${isResizing ? "resizing" : ""}`}
      />

      <div className="execution-history-content">
        <div className="execution-history-filter-section">
          <div className="filter-container">
            <div className="filter-label">START TIME IN CUSTOM RANGE</div>
            <Radio.Group
              value={timeRange}
              onChange={(e) => handleTimeRangeChange(e.target.value)}
              className="time-range-group"
            >
              {timeShortcuts.map((range) => (
                <Radio.Button
                  key={range}
                  value={range}
                  className="time-range-btn"
                >
                  {range}
                </Radio.Button>
              ))}
            </Radio.Group>
          </div>

          <div className="search-grid">
            <Select
              className="custom-select-history"
              placeholder="Select Field"
              value={searchField}
              onChange={setSearchField}
              size="middle"
              dropdownClassName="history-select-dropdown"
            >
              <Select.Option value="session_id">Session ID</Select.Option>
              <Select.Option value="conversation_id">
                Conversation ID
              </Select.Option>
              <Select.Option value="visitor_id">Visitor ID</Select.Option>
              <Select.Option value="status">Status</Select.Option>
            </Select>

            <Input
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              placeholder="Enter Search Value"
              size="middle"
              className="custom-input-history"
            />

            <DatePicker
              showTime
              use12Hours
              format="MM-DD-YYYY hh:mm A"
              className="custom-datepicker-history"
              value={dates[0]}
              onChange={(val) => setDates([val, dates[1]])}
              placeholder="mm-dd-yyyy --:-- --"
              size="middle"
              disabled={timeRange !== "Custom"}
            />

            <DatePicker
              showTime
              use12Hours
              format="MM-DD-YYYY hh:mm A"
              className="custom-datepicker-history"
              value={dates[1]}
              onChange={(val) => setDates([dates[0], val])}
              placeholder="mm-dd-yyyy --:-- --"
              size="middle"
              disabled={timeRange !== "Custom"}
            />

            <Button
              type="primary"
              onClick={handleSearch}
              className="search-go-btn"
            >
              Go
            </Button>
          </div>
        </div>

        <div className="table-wrapper">
          <Table
            dataSource={filteredAndSortedData}
            columns={columns}
            loading={loading}
            rowKey="id"
            pagination={{
              current,
              pageSize,
              total: filteredAndSortedData.length,
              showSizeChanger: true,
              size: "small",
              onChange: (page: number, pSize: number) => {
                setCurrent(page);
                setPageSize(pSize);
              },
            }}
            size="middle"
            className="custom-execution-table"
          />

          <Modal
            title="Execution JSON"
            open={jsonModalOpen}
            onCancel={() => setJsonModalOpen(false)}
            footer={[
              <Button key="close" onClick={() => setJsonModalOpen(false)}>
                Close
              </Button>,
            ]}
            width={800}
          >
            <div className="json-modal-content">
              <pre>{JSON.stringify(jsonContent, null, 2)}</pre>
            </div>
          </Modal>
        </div>
      </div>
    </Drawer>
  );
};

export default ExecutionHistoryDrawer;
