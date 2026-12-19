import React, { useEffect, useState } from "react";
import { Table, TablePaginationConfig, TableProps } from "antd";

interface CommonTableProps<T = any> extends TableProps<T> {
  columns: any[];
  loading?: boolean;
  dataSource: any[];
  showPagination?: boolean;
  Selection?: boolean;
  serverPagination?: boolean;
  currentPage?: number;
  totalRecords?: number;
  pageSize?: number;
  onPageChange?: (page: number, pageSize: number) => void;
}

const CommonTable: React.FC<CommonTableProps> = ({
  columns,
  loading = false,
  dataSource,
  Selection = false,
  showPagination = true,
  serverPagination = false,
  currentPage = 1,
  totalRecords = 0,
  pageSize = 10,
  onPageChange,
  ...props
}) => {
  const [selectedRowKeys, setSelectedRowKeys] = useState<any[]>([]);
  const [filteredDataSource, setFilteredDataSource] = useState(dataSource);

  useEffect(() => {
    setFilteredDataSource(dataSource);
  }, [dataSource]);

  const onSelectChange = (newSelectedRowKeys: any[]) => {
    setSelectedRowKeys(newSelectedRowKeys);
  };

  const rowSelection = Selection
    ? {
        selectedRowKeys,
        onChange: onSelectChange,
      }
    : undefined;

  let pagination: false | TablePaginationConfig | undefined = undefined;
  if (showPagination) {
    if (serverPagination)
      pagination = {
        locale: { items_per_page: "" },
        nextIcon: <i className="ti ti-chevron-right" />,
        prevIcon: <i className="ti ti-chevron-left" />,
        current: currentPage,
        defaultCurrent: currentPage,
        total: totalRecords,
        pageSize,
        showSizeChanger: true,
        pageSizeOptions: ["10", "20", "30"],
        align: "center",
        onChange: onPageChange,
        showTotal: (total: number, range: [number, number]) =>
          `Showing ${range[0]} - ${range[1]} of ${total} entries`,
      };
    else
      pagination = {
        locale: { items_per_page: "" },
        nextIcon: <i className="ti ti-chevron-right" />,
        prevIcon: <i className="ti ti-chevron-left" />,
        defaultCurrent: currentPage,
        defaultPageSize: 10,
        showSizeChanger: true,
        pageSizeOptions: ["10", "20", "30"],
        align: "center",
        showTotal: (total: number, range: [number, number]) =>
          `Showing ${range[0]} - ${range[1]} of ${total} entries`,
      };
  }

  return (
    <div className="card-body p-0">
      <Table
        size="small"
        className="table datanew dataTable no-footer"
        rowSelection={rowSelection}
        columns={columns}
        rowHoverable={false}
        dataSource={filteredDataSource}
        loading={loading}
        pagination={pagination}
        {...props}
      />
    </div>
  );
};

export default CommonTable;
