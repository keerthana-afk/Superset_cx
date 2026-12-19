import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Table, type TableProps } from 'antd';
import { useThemeColors } from '../hooks/use-theme-colors';
import PaginationHandler from './pagination';

interface CommonTableProps<T = any> extends TableProps<T> {
  columns: any[];
  loading?: boolean;
  dataSource: any[];
  Selection?: boolean;
  serverPagination?: boolean;
  showPagination?: boolean;
  currentPage?: number;
  totalRecords?: number;
  pageSize?: number;
  onPageChange?: (page: number, pageSize: number) => void;
  className?: string;
  size?: 'small' | 'middle' | 'large';
  pageSizeOptions?: string[];
  selectedRowKeys?: any[];
  onSelectionChange?: (selectedRowKeys: any[]) => void;
}

const CommonTable: React.FC<CommonTableProps> = ({
  columns,
  loading = false,
  dataSource,
  Selection = false,
  serverPagination = false,
  showPagination = false,
  currentPage = 1,
  totalRecords = 0,
  pageSize = 10,
  onPageChange,
  className = '',
  size = 'middle',
  pageSizeOptions = ['5', '10', '20', '30'],
  selectedRowKeys: externalSelectedRowKeys,
  onSelectionChange,
  ...props
}) => {
  const [internalPage, setInternalPage] = useState(currentPage);
  const [internalPageSize, setInternalPageSize] = useState(pageSize);
  const [internalSelectedRowKeys, setInternalSelectedRowKeys] = useState<any[]>(
    [],
  );

  useEffect(() => {
    setInternalPageSize(pageSize);
  }, [pageSize]);

  useEffect(() => {
    if (serverPagination) {
      setInternalPage(currentPage);
    }
  }, [currentPage, serverPagination]);

  const isClientPagination = showPagination && !serverPagination;
  const activePage = serverPagination ? currentPage : internalPage;
  const activePageSize = serverPagination ? pageSize : internalPageSize;

  const displayedDataSource = useMemo(() => {
    if (!isClientPagination) return dataSource;
    const start = (activePage - 1) * activePageSize;
    return dataSource.slice(start, start + activePageSize);
  }, [activePage, activePageSize, dataSource, isClientPagination]);

  useEffect(() => {
    if (!isClientPagination) return;
    const maxPage = Math.max(1, Math.ceil(dataSource.length / activePageSize));
    if (activePage > maxPage) {
      setInternalPage(maxPage);
    }
  }, [activePage, activePageSize, dataSource.length, isClientPagination]);

  const handlePaginationChange = useCallback(
    (page: number, size: number) => {
      if (serverPagination) {
        onPageChange?.(page, size);
        return;
      }

      setInternalPage(page);
      setInternalPageSize(size);
      onPageChange?.(page, size);
    },
    [onPageChange, serverPagination],
  );

  const selectedRowKeys = externalSelectedRowKeys || internalSelectedRowKeys;

  const { isDark } = useThemeColors();

  const onSelectChange = useCallback(
    (newSelectedRowKeys: any[]) => {
      if (onSelectionChange) {
        onSelectionChange(newSelectedRowKeys);
      } else {
        setInternalSelectedRowKeys(newSelectedRowKeys);
      }
    },
    [onSelectionChange],
  );

  const rowSelection = useMemo(
    () =>
      Selection
        ? {
            selectedRowKeys,
            onChange: onSelectChange,
          }
        : undefined,
    [Selection, selectedRowKeys, onSelectChange],
  );

  const shouldShowPagination = useMemo(
    () => serverPagination || showPagination,
    [serverPagination, showPagination],
  );

  return (
    <div className='p-0 flex flex-col'>
      <Table
        showSorterTooltip={false}
        className={`${
          isDark ? 'table-skin-dark' : 'table-skin-light'
        } ${className}`}
        rowSelection={rowSelection}
        columns={columns}
        rowHoverable={false}
        dataSource={displayedDataSource}
        loading={loading}
        size={size}
        pagination={false}
        {...props}
      />
      {shouldShowPagination && (
        <div className='px-4 pb-4 pt-2'>
          <PaginationHandler
            currentPage={activePage}
            totalRecords={totalRecords || dataSource.length}
            pageSize={activePageSize}
            onPageChange={handlePaginationChange}
            pageSizeOptions={pageSizeOptions}
            className='mt-0!'
          />
        </div>
      )}
    </div>
  );
};

export default CommonTable;
