// src/common/pagination.tsx
import React, { useMemo } from 'react';
import { Button, Select } from 'antd';
import { LeftOutlined, RightOutlined } from '@ant-design/icons';
import { useThemeColors } from '../hooks/use-theme-colors';

interface PaginationHandlerProps {
  currentPage?: number;
  totalRecords?: number;
  pageSize?: number;
  pageSizeOptions?: string[];
  showSizeChanger?: boolean;
  onPageChange?: (page: number, pageSize: number) => void;
  align?: 'start' | 'center' | 'end'; // kept for backward compatibility but layout is fixed
  className?: string;
}

const PaginationHandler: React.FC<PaginationHandlerProps> = ({
  currentPage = 1,
  totalRecords = 0,
  pageSize = 10,
  pageSizeOptions = ['10', '20', '50'],
  showSizeChanger = true,
  onPageChange,
  className = '',
}) => {
  const { isDark } = useThemeColors();
  
  const totalPages = useMemo(
    () => Math.max(1, Math.ceil(totalRecords / pageSize)),
    [totalRecords, pageSize]
  );

  const canPrev = currentPage > 1 && totalRecords > 0;
  const canNext = currentPage < totalPages && totalRecords > 0;

  const goto = (page: number) => {
    if (!onPageChange) return;
    const safe = Math.min(Math.max(1, page), totalPages);
    onPageChange(safe, pageSize);
  };

  const onChangePageSize = (value: number) => {
    onPageChange?.(1, value);
  };

  const startEntry = totalRecords === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endEntry = Math.min(currentPage * pageSize, totalRecords);

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    for (let i = 1; i <= totalPages; i++) {
      if (
        i === 1 ||
        i === totalPages ||
        (i >= currentPage - 1 && i <= currentPage + 1)
      ) {
        pages.push(i);
      } else if (pages[pages.length - 1] !== '...') {
        pages.push('...');
      }
    }
    return pages;
  };

  const pageNumbers = getPageNumbers();

  return (
    <div
      className={`flex items-center justify-between w-full mt-4 ${className} ${
        isDark ? 'text-gray-300' : 'text-slate-600'
      } text-[13px]`}
    >
      {/* Left side: Showing X - Y of Z entries */}
      <div>
        Showing {startEntry} - {endEntry} of {totalRecords} entries
      </div>

      {/* Right side: Pagination and Size Changer */}
      <div className='flex items-center gap-4'>
        <div className='flex items-center gap-1'>
          <Button
            type='text'
            icon={<LeftOutlined style={{ fontSize: '12px' }} />}
            disabled={!canPrev}
            onClick={() => goto(currentPage - 1)}
            className={`min-w-[32px] h-[32px] p-0 flex items-center justify-center rounded-full hover:bg-slate-100 ${
              !canPrev ? 'opacity-50' : 'text-slate-600'
            }`}
          />
          
          {pageNumbers.map((p, i) => {
            if (p === '...') {
              return (
                <span key={i} className='px-1 text-slate-400'>
                  ...
                </span>
              );
            }
            const isCurrent = p === currentPage;
            return (
              <button
                key={i}
                onClick={() => goto(p as number)}
                className={`min-w-[32px] h-[32px] rounded-full flex items-center justify-center text-[13px] transition-colors ${
                  isCurrent
                    ? 'bg-[#186a3b] text-white font-medium shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {p}
              </button>
            );
          })}

          <Button
            type='text'
            icon={<RightOutlined style={{ fontSize: '12px' }} />}
            disabled={!canNext}
            onClick={() => goto(currentPage + 1)}
            className={`min-w-[32px] h-[32px] p-0 flex items-center justify-center rounded-full hover:bg-slate-100 ${
              !canNext ? 'opacity-50' : 'text-slate-600'
            }`}
          />
        </div>

        {showSizeChanger && (
          <Select
            value={pageSize}
            onChange={(v) => onChangePageSize(Number(v))}
            options={pageSizeOptions.map((o) => ({
              label: o,
              value: Number(o),
            }))}
            className='min-w-[70px]'
            size='middle'
          />
        )}
      </div>
    </div>
  );
};

export default PaginationHandler;
