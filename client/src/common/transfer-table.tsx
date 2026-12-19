import React, { useState } from "react";
import { Table, Transfer, Input } from "antd";
import type {
  GetProp,
  TableColumnsType,
  TableProps,
  TransferProps,
} from "antd";
import { SearchOutlined } from "@ant-design/icons";
import CustomSelect from "./select";

type TransferItem = GetProp<TransferProps, "dataSource">[number];
type TableRowSelection<T extends object> = TableProps<T>["rowSelection"];

export interface DataType {
  key: string;
  title: string;
  description: string;
  tag: string;
}

export interface TableTransferProps extends TransferProps<TransferItem> {
  dataSource: DataType[];
  leftColumns: TableColumnsType<DataType>;
  rightColumns: TableColumnsType<DataType>;
  pagination?: any;
  typeFilterLeft?: string;
  typeFilterRight?: string;
  onTypeFilterLeftChange?: (val: string) => void;
  onTypeFilterRightChange?: (val: string) => void;
  filterOptions?: { label: string; value: string }[];
  tableScroll?: any;
}

const TableTransfer: React.FC<TableTransferProps> = (props) => {
  const {
    leftColumns,
    rightColumns,
    pagination,
    typeFilterLeft,
    typeFilterRight,
    onTypeFilterLeftChange,
    onTypeFilterRightChange,
    filterOptions,
    tableScroll,
    ...restProps
  } = props;

  const [searchState, setSearchState] = useState<{
    left: string;
    right: string;
  }>({
    left: "",
    right: "",
  });

  const handleSearch = (direction: "left" | "right", value: string) => {
    setSearchState((prev) => ({ ...prev, [direction]: value }));
  };

  return (
    <Transfer
      style={{ width: "100%" }}
      listStyle={Object.assign(
        { width: "100%" },
        restProps.listStyle as object,
      )}
      showSearch={false}
      {...restProps}
    >
      {({
        direction,
        filteredItems,
        onItemSelect,
        onItemSelectAll,
        selectedKeys: listSelectedKeys,
        disabled: listDisabled,
      }) => {
        const columns = direction === "left" ? leftColumns : rightColumns;
        const searchText =
          direction === "left" ? searchState.left : searchState.right;
        const typeFilter =
          direction === "left" ? typeFilterLeft : typeFilterRight;
        const onTypeFilterChange =
          direction === "left"
            ? onTypeFilterLeftChange
            : onTypeFilterRightChange;

        let displayedItems = filteredItems;

        if (searchText) {
          displayedItems = displayedItems.filter(
            (item) =>
              item.title?.toLowerCase().includes(searchText.toLowerCase()) ||
              item.description
                ?.toLowerCase()
                .includes(searchText.toLowerCase()) ||
              (item as any).label
                ?.toLowerCase()
                .includes(searchText.toLowerCase()),
          );
        }

        if (typeFilter && typeFilter !== "all") {
          displayedItems = displayedItems.filter(
            (item: any) => item.property_type === typeFilter,
          );
        }

        const rowSelection: TableRowSelection<TransferItem> = {
          getCheckboxProps: () => ({ disabled: listDisabled }),
          onSelect(record, selected) {
            onItemSelect(record.key as string, selected);
          },
          onSelectAll(selected) {
            const keys = selected
              ? (displayedItems || []).map((item) => item.key)
              : [];
            onItemSelectAll(keys as string[], "replace");
          },
          selectedRowKeys: listSelectedKeys,
          selections: [
            Table.SELECTION_ALL,
            Table.SELECTION_INVERT,
            Table.SELECTION_NONE,
          ],
        };

        return (
          <>
            {/* Search bar */}
            <div
              style={{
                padding: "0 8px 8px",
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              {filterOptions && onTypeFilterChange && (
                <CustomSelect
                  value={typeFilter}
                  onChange={onTypeFilterChange}
                  options={filterOptions}
                  style={{ width: 120 }}
                  allowClear={false}
                />
              )}
              <Input
                prefix={<SearchOutlined style={{ color: "#aaa" }} />}
                placeholder="Search here"
                value={searchText}
                onChange={(e) => handleSearch(direction, e.target.value)}
                style={{ flex: 1 }}
                allowClear
              />
            </div>

            {/* Table — plain Ant Design Table matching AgnoCon approach */}
            <Table
              rowSelection={rowSelection}
              columns={columns}
              dataSource={displayedItems}
              size="small"
              rowHoverable={false}
              pagination={{
                ...pagination,
                position: ["bottomRight"],
                size: "small",
              }}
              scroll={tableScroll || { y: 260, x: "max-content" }}
              style={{ pointerEvents: listDisabled ? "none" : undefined }}
              onRow={(row) => ({
                onClick: () => {
                  const { key, disabled: itemDisabled } = row as any;
                  if (itemDisabled || listDisabled) return;
                  onItemSelect(key, !listSelectedKeys.includes(key));
                },
              })}
            />
          </>
        );
      }}
    </Transfer>
  );
};

export default TableTransfer;
