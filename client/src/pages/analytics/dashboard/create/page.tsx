import React, { useState, useMemo } from 'react';
import Chart from 'react-apexcharts';
import {
  Card,
  Input,
  Switch,
  Button,
  Select,
  Space,
  Modal,
  Tabs,
  Checkbox,
  ColorPicker,
  InputNumber,
  Radio,
  Upload,
  Slider,
  Pagination,
  Popover,
  message,
  notification,
} from 'antd';
import {
  BiLayout,
  BiChart,
  BiTable,
  BiLineChart,
  BiImageAlt,
  BiHeading,
  BiColorFill,
  BiTachometer,
  BiPieChart,
  BiGridAlt,
  BiBarChart,
  BiExport,
  BiUpload,
  BiPlus,
  BiCog,
  BiImage,
  BiGlobe,
  BiMinus,
  BiTime,
  BiBarChartAlt2,
  BiData,
  BiPieChartAlt2,
} from 'react-icons/bi';
import {
  Responsive as ResponsiveGridLayout,
  useContainerWidth,
  verticalCompactor,
} from 'react-grid-layout';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useQuery, useMutation } from '@apollo/client';
import {
  GET_CUSTOM_VIEWS,
  CREATE_CUSTOM_DASHBOARD,
  GET_DASHBOARD_FOLDERS,
} from '../../../../core/data/queries/analytics/custom-dashboards';
import { UPLOAD_WORKSPACE_LOGO } from '../../../../core/data/queries/general-settings';
import CommonBreadcrumb from '../../../../common/breadcrumb';
import { useThemeColors } from '../../../../hooks/use-theme-colors';
import {
  BulbOutlined,
  BulbFilled,
  IdcardOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons';

import {
  UserOutlined,
  TeamOutlined,
  PhoneOutlined,
  VideoCameraOutlined,
  MessageOutlined,
  CloudOutlined,
  SafetyOutlined,
  StarOutlined,
  HeartOutlined,
  FireOutlined,
  TrophyOutlined,
  RocketOutlined,
  GlobalOutlined,
  WalletOutlined,
  ShoppingCartOutlined,
  BankOutlined,
  HomeOutlined,
  ThunderboltOutlined,
  DesktopOutlined,
  MobileOutlined,
  SoundOutlined,
  KeyOutlined,
} from '@ant-design/icons';

import {
  DashboardOutlined,
  PieChartOutlined,
  LineChartOutlined,
  BarChartOutlined,
  FundOutlined,
  SettingOutlined,
} from '@ant-design/icons';

const AVAILABLE_ICONS: any = {
  ClockCircleOutlined,
  IdcardOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
  DashboardOutlined,
  PieChartOutlined,
  LineChartOutlined,
  BarChartOutlined,
  FundOutlined,
  UserOutlined,
  TeamOutlined,
  PhoneOutlined,
  VideoCameraOutlined,
  MessageOutlined,
  CloudOutlined,
  SafetyOutlined,
  StarOutlined,
  HeartOutlined,
  FireOutlined,
  TrophyOutlined,
  RocketOutlined,
  GlobalOutlined,
  WalletOutlined,
  ShoppingCartOutlined,
  BankOutlined,
  HomeOutlined,
  ThunderboltOutlined,
  DesktopOutlined,
  MobileOutlined,
  SoundOutlined,
  KeyOutlined,
  SettingOutlined,
};



import { all_routes as routes } from '../../../../feature-module/router/all_routes';
import { GET_CONNECTORS } from '../../../../core/data/queries/application-server';
import { mockWebhookData, VIEW_PRESETS } from '../mockData';
import { GET_GENERAL_SETTINGS } from '../../../../core/data/queries/general-settings';
import { decryptConfig, getLogoUrl } from '../../../../utils/common-function';
import SharedChartRenderer from '../components/SharedChartRenderer';
import { applyTransformationPipeline } from '../transformations/engine';
import type { TransformationStep } from '../transformations/types';

let liveAnalyticsData: any = { Agent: [], Skill: [], VDN: [], Campaign: [] };

const DASHBOARD_PRESETS = [
  {
    id: 'ocean',
    name: 'Ocean Depth',
    colors: ['#f0f4ff', '#1e3a5f', '#0e9f8c', '#ffffff'],
  },
  {
    id: 'forest',
    name: 'Forest Grove',
    colors: ['#f0fdf4', '#065f46', '#34d399', '#ffffff'],
  },
  {
    id: 'sunset',
    name: 'Sunset Glow',
    colors: ['#fff7ed', '#b45309', '#f97316', '#ffffff'],
  },
  {
    id: 'corporate',
    name: 'Corporate Blue',
    colors: ['#f5f7ff', '#1e40af', '#6366f1', '#ffffff'],
  },
  {
    id: 'berry',
    name: 'Berry Burst',
    colors: ['#fdf4ff', '#6b21a8', '#ec4899', '#ffffff'],
  },
  {
    id: 'mono',
    name: 'Zinc Industrial',
    colors: ['#f4f4f5', '#27272a', '#52525b', '#ffffff'],
  },
  {
    id: 'dark_ocean',
    name: 'Dark Ocean',
    colors: ['#0f172a', '#1e293b', '#38bdf8', '#f8fafc'],
  },
  {
    id: 'dark_forest',
    name: 'Dark Forest',
    colors: ['#052e16', '#14532d', '#4ade80', '#f0fdf4'],
  },
];

// Accent palette cycled across dashboard panels for a richer, less monotone preview
const PANEL_ACCENTS = [
  {
    solid: 'var(--color-primary-500)',
    from: 'bg-primary-500',
    to: 'bg-primary-600',
  },
  {
    solid: 'var(--color-primary-500)',
    from: 'bg-primary-500',
    to: 'bg-primary-600',
  },
  {
    solid: 'var(--color-primary-500)',
    from: 'bg-primary-500',
    to: 'bg-primary-600',
  },
  {
    solid: 'var(--color-primary-500)',
    from: 'bg-primary-500',
    to: 'bg-primary-600',
  },
  {
    solid: 'var(--color-primary-500)',
    from: 'bg-primary-500',
    to: 'bg-primary-600',
  },
  {
    solid: 'var(--color-primary-500)',
    from: 'bg-primary-500',
    to: 'bg-primary-600',
  },
];

const DashboardClock = ({
  format,
  timezone,
  color,
}: {
  format: string;
  timezone: string;
  color: string;
}) => {
  const [time, setTime] = useState(new Date());
  React.useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const dateOpts: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: timezone === 'local' ? undefined : timezone,
  };
  const timeOpts: Intl.DateTimeFormatOptions = {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: format === '12h',
    timeZone: timezone === 'local' ? undefined : timezone,
  };

  const dateStr = time.toLocaleDateString('en-CA', dateOpts);
  const timeStr = time.toLocaleTimeString('en-US', timeOpts);

  return (
    <div className='flex flex-col text-right font-medium' style={{ color }}>
      <span className='text-xs opacity-75 mb-0.5'>{dateStr}</span>
      <span className='text-xl tracking-tight leading-none'>{timeStr}</span>
    </div>
  );
};

// Layout preset tile — gradient glow ring + lift when selected
const LayoutIcon = ({
  selected,
  children,
}: {
  selected?: boolean;
  children: React.ReactNode;
}) => (
  <div
    className={`relative w-14 h-14 p-1.5 cursor-pointer transition-all duration-200 rounded-xl flex gap-1 ${
      selected
        ? 'bg-white ring-2 ring-primary shadow-lg shadow-slate-200 scale-105'
        : 'bg-slate-50 ring-1 ring-slate-200 hover:ring-primary hover:bg-white hover:shadow-md hover:-translate-y-0.5'
    }`}
  >
    {children}
    {selected && (
      <span className='absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-primary flex items-center justify-center shadow-sm'>
        <svg viewBox='0 0 12 12' className='w-2.5 h-2.5' fill='none'>
          <path
            d='M2 6l2.5 2.5L10 3'
            stroke='white'
            strokeWidth='1.8'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
        </svg>
      </span>
    )}
  </div>
);

const evaluateDashboardThreshold = (
  measure: string,
  val: any,
  thresholds: any[],
): { color: string; target: 'background' | 'text' } | null => {
  if (!thresholds || thresholds.length === 0) return null;
  const matchingRules = thresholds.filter(
    (r) => r.measure === measure && r.value !== '',
  );
  if (matchingRules.length === 0) return null;

  const numVal = Number(val);
  const isValNaN = isNaN(numVal);

  for (const rule of matchingRules) {
    const ruleVal = Number(rule.value);
    const target = rule.target || 'background';

    if (isValNaN || isNaN(ruleVal)) {
      if (rule.operator === '==') {
        if (String(val) === String(rule.value))
          return { color: rule.bgColor, target };
      } else if (rule.operator === '!=') {
        if (String(val) !== String(rule.value))
          return { color: rule.bgColor, target };
      }
    } else {
      if (rule.operator === '==') {
        if (numVal === ruleVal) return { color: rule.bgColor, target };
      } else if (rule.operator === '!=') {
        if (numVal !== ruleVal) return { color: rule.bgColor, target };
      } else if (rule.operator === '>') {
        if (numVal > ruleVal) return { color: rule.bgColor, target };
      } else if (rule.operator === '<') {
        if (numVal < ruleVal) return { color: rule.bgColor, target };
      } else if (rule.operator === '>=') {
        if (numVal >= ruleVal) return { color: rule.bgColor, target };
      } else if (rule.operator === '<=') {
        if (numVal <= ruleVal) return { color: rule.bgColor, target };
      }
    }
  }

  return null;
};

const getFilteredData = (
  dataType: string,
  filter: string | string[] = 'All',
) => {
  // Normalize 'Skillset' to 'Skill' to match mockWebhookData keys
  const normalizedType = dataType === 'Skillset' ? 'Skill' : dataType;
  let data = (liveAnalyticsData as any)[normalizedType] || [];
  if (filter && filter !== 'All' && filter.length > 0) {
    const filterArray = Array.isArray(filter) ? filter : [filter];
    if (!filterArray.includes('All')) {
      data = data.filter(
        (row: any) =>
          filterArray.includes(row.agentgroup) ||
          filterArray.includes(row.skillgroup) ||
          filterArray.includes(row.vdngroup),
      );
    }
  }
  return data;
};

const DashboardTableWidget = ({
  dataType,
  globalGroupFilter,
  measures,
  columnAliases,
  transformations,
  thresholds,
  rowFilters,
  tablePageSize = 5,
  tableAutoSlideSeconds = 0,
  showIndexColumn = true,
}: any) => {
  const [currentPage, setCurrentPage] = React.useState(1);
  const pageSize = tablePageSize || 5;
  let rawData = getFilteredData(dataType, globalGroupFilter);
  if (rowFilters && rowFilters.length > 0) {
    rawData = rawData.filter((row: any) => {
      // Return true to KEEP the row. We exclude if it matches ANY filter.
      return !rowFilters.some((filter: any) => {
        if (!filter.column || !filter.value) return false;
        const rowVal = String(row[filter.column] ?? '').toLowerCase();
        const filterVal = String(filter.value).toLowerCase();
        switch (filter.operator) {
          case '==':
            return rowVal === filterVal;
          case '!=':
            return rowVal !== filterVal;
          case '>':
            return Number(row[filter.column]) > Number(filter.value);
          case '<':
            return Number(row[filter.column]) < Number(filter.value);
          case '>=':
            return Number(row[filter.column]) >= Number(filter.value);
          case '<=':
            return Number(row[filter.column]) <= Number(filter.value);
          default:
            return false;
        }
      });
    });
  }

  const topBottomThresholds: Record<string, any> = {};
  if (transformations && Array.isArray(transformations)) {
    transformations.forEach((t: any) => {
      if (t.type === 'topBottomN' && t.topBottomColumn) {
        const targetCol = t.topBottomColumn;
        const vals = rawData
          .map((r: any) => Number(r[targetCol]))
          .filter((v: number) => !isNaN(v))
          .sort((a: number, b: number) => b - a);

        let minTop, maxBottom;
        if (t.topN && t.topN > 0 && vals.length > 0) {
          minTop = vals[Math.min(t.topN - 1, vals.length - 1)];
        }
        if (t.bottomN && t.bottomN > 0 && vals.length > 0) {
          maxBottom = vals[Math.max(vals.length - t.bottomN, 0)];
        }
        topBottomThresholds[targetCol] = {
          minTop,
          maxBottom,
          topColor: t.topColor || '#4ade80',
          bottomColor: t.bottomColor || '#f87171',
        };
      }
    });

    if (Object.keys(topBottomThresholds).length > 0) {
      rawData = rawData.filter((r: any) => {
        for (const [col, tbRule] of Object.entries(
          topBottomThresholds,
        ) as any) {
          const numVal = Number(r[col]);
          if (!isNaN(numVal)) {
            if (tbRule.minTop !== undefined && numVal >= tbRule.minTop)
              return true;
            if (tbRule.maxBottom !== undefined && numVal <= tbRule.maxBottom)
              return true;
          }
        }
        return false;
      });
    }
  }

  const totalRecords = rawData.length;

  React.useEffect(() => {
    if (!tableAutoSlideSeconds || tableAutoSlideSeconds === 0) return;
    const interval = setInterval(() => {
      setCurrentPage((prev) => {
        const maxPage = Math.ceil((totalRecords || 0) / pageSize);
        if (maxPage <= 1) return 1;
        return prev >= maxPage ? 1 : prev + 1;
      });
    }, tableAutoSlideSeconds * 1000);
    return () => clearInterval(interval);
  }, [tableAutoSlideSeconds, pageSize, totalRecords]);

  const startIndex = (currentPage - 1) * pageSize;
  const paginatedData = rawData.slice(startIndex, startIndex + pageSize);

  return (
    <div className='flex-1 w-full h-full flex flex-col mt-1 bg-white border border-slate-200 rounded shadow-sm overflow-hidden'>
      <style>{`
        .custom-table-scrollbar::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        .custom-table-scrollbar::-webkit-scrollbar-track {
          background: #f8fafc;
        }
        .custom-table-scrollbar::-webkit-scrollbar-thumb {
          background: #cbd5e1;
          border-radius: 10px;
        }
        .custom-table-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #94a3b8;
        }
      `}</style>
      <div className='flex-1 overflow-auto pointer-events-auto custom-table-scrollbar'>
        <table
          className='w-full text-xs text-left text-slate-600'
          style={{
            borderCollapse: 'separate',
            borderSpacing: 0,
            tableLayout: 'auto',
          }}
        >
          <thead className='text-[10px] text-slate-700 uppercase bg-slate-50 sticky top-0 z-20 shadow-[0_1px_2px_rgba(0,0,0,0.05)] tracking-wider'>
            <tr>
              {showIndexColumn && (
                <th className='px-3 py-2.5 font-semibold text-center border-b border-slate-200'>
                  #
                </th>
              )}
              {measures.map((m: string) => (
                <th
                  key={m}
                  className='px-3 py-2.5 font-semibold text-center border-b border-slate-200'
                  title={columnAliases[m] || m}
                >
                  {columnAliases[m] || m}
                </th>
              ))}
              {transformations
                .filter((t: any) => t.type !== 'topBottomN')
                .map((t: any) => (
                  <th
                    key={t.id}
                    className='px-3 py-2.5 font-semibold text-center text-indigo-700 bg-indigo-50/30 border-b border-slate-200'
                    title={t.alias || 'Calculated'}
                  >
                    {t.alias ||
                      `${columnAliases[t.leftColumn] || t.leftColumn} ${t.binaryOperator === '*' ? '×' : t.binaryOperator === '/' ? '÷' : t.binaryOperator} ${columnAliases[t.rightColumn] || t.rightColumn}`}
                  </th>
                ))}
            </tr>
          </thead>
          <tbody className='divide-y divide-slate-100'>
            {paginatedData.map((rowObj: any, index: number) => {
              const globalIndex = startIndex + index;
              return (
                <tr
                  key={globalIndex}
                  className={`hover:bg-slate-50/80 transition-colors ${index % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'}`}
                >
                  {showIndexColumn && (
                    <td className='px-3 py-2 font-medium text-center text-slate-500'>
                      {globalIndex + 1}
                    </td>
                  )}
                  {measures.map((m: string) => {
                    const val = rowObj[m];
                    const displayVal = val !== undefined ? val : '-';
                    const thresholdResult = evaluateDashboardThreshold(
                      m,
                      val,
                      thresholds,
                    );
                    let isBg =
                      thresholdResult &&
                      thresholdResult.target === 'background';
                    const isText =
                      thresholdResult && thresholdResult.target === 'text';
                    let cellBgColor = isBg
                      ? (thresholdResult?.color ?? 'transparent')
                      : 'transparent';
                    let cellTextColor = isText
                      ? (thresholdResult?.color ?? 'inherit')
                      : isBg
                        ? '#ffffff'
                        : 'inherit';

                    const tbRule = topBottomThresholds[m];
                    if (tbRule && val !== undefined) {
                      const numVal = Number(val);
                      if (!isNaN(numVal)) {
                        if (
                          tbRule.minTop !== undefined &&
                          numVal >= tbRule.minTop
                        ) {
                          cellBgColor = tbRule.topColor;
                          isBg = true;
                          cellTextColor = '#ffffff';
                        } else if (
                          tbRule.maxBottom !== undefined &&
                          numVal <= tbRule.maxBottom
                        ) {
                          cellBgColor = tbRule.bottomColor;
                          isBg = true;
                          cellTextColor = '#ffffff';
                        }
                      }
                    }

                    return (
                      <td
                        key={m}
                        className='px-3 py-2 text-center transition-colors'
                        title={String(displayVal)}
                        style={{
                          backgroundColor: cellBgColor,
                          color: cellTextColor,
                          fontWeight: isBg || isText ? '600' : 'normal',
                        }}
                      >
                        {displayVal}
                      </td>
                    );
                  })}
                  {transformations
                    .filter((t: any) => t.type !== 'topBottomN')
                    .map((transform: any) => {
                      const leftVal = Number(rowObj[transform.leftColumn]) || 0;
                      const rightVal =
                        Number(rowObj[transform.rightColumn]) || 0;
                      let result = 0;
                      if (transform.binaryOperator === '+')
                        result = leftVal + rightVal;
                      else if (transform.binaryOperator === '-')
                        result = leftVal - rightVal;
                      else if (transform.binaryOperator === '*')
                        result = leftVal * rightVal;
                      else if (transform.binaryOperator === '/')
                        result = rightVal !== 0 ? leftVal / rightVal : 0;
                      const formattedResult = Number.isInteger(result)
                        ? result
                        : Number(result.toFixed(2));
                      return (
                        <td
                          key={transform.id}
                          className='px-3 py-2 text-center text-indigo-700 bg-indigo-50/10'
                          title={String(formattedResult)}
                        >
                          {formattedResult}
                        </td>
                      );
                    })}
                </tr>
              );
            })}
            {paginatedData.length === 0 && (
              <tr>
                <td
                  colSpan={measures.length + transformations.length + 1}
                  className='px-3 py-6 text-center text-slate-400 text-xs italic'
                >
                  No data available
                </td>
              </tr>
            )}
          </tbody>
          <tfoot className='sticky bottom-0 z-20 bg-slate-50 shadow-[0_-1px_2px_rgba(0,0,0,0.05)]'>
            <tr>
              {showIndexColumn && (
                <td className='px-3 py-2.5 font-bold text-center text-slate-700 uppercase text-[10px] tracking-wider border-t border-slate-200'>
                  Total
                </td>
              )}
              {measures.map((m: string) => {
                const isNumeric =
                  rawData.length > 0 &&
                  rawData.every((row: any) => {
                    const v = row[m];
                    return (
                      v !== undefined &&
                      v !== '-' &&
                      v !== '' &&
                      !isNaN(Number(v)) &&
                      typeof v !== 'boolean'
                    );
                  });
                const total = isNumeric
                  ? rawData.reduce(
                      (acc: number, row: any) => acc + (Number(row[m]) || 0),
                      0,
                    )
                  : null;
                const formattedTotal =
                  total !== null
                    ? Number.isInteger(total)
                      ? total
                      : Number(total.toFixed(2))
                    : '—';
                return (
                  <td
                    key={m}
                    className='px-3 py-2.5 text-center font-bold text-slate-800 border-t border-slate-200'
                  >
                    {formattedTotal}
                  </td>
                );
              })}
              {transformations
                .filter((t: any) => t.type !== 'topBottomN')
                .map((transform: any) => {
                  const total = rawData.reduce((acc: number, row: any) => {
                    const leftVal = Number(row[transform.leftColumn]) || 0;
                    const rightVal = Number(row[transform.rightColumn]) || 0;
                    let result = 0;
                    if (transform.binaryOperator === '+')
                      result = leftVal + rightVal;
                    else if (transform.binaryOperator === '-')
                      result = leftVal - rightVal;
                    else if (transform.binaryOperator === '*')
                      result = leftVal * rightVal;
                    else if (transform.binaryOperator === '/')
                      result = rightVal !== 0 ? leftVal / rightVal : 0;
                    return acc + result;
                  }, 0);
                  const formattedTotal = Number.isInteger(total)
                    ? total
                    : Number(total.toFixed(2));
                  return (
                    <td
                      key={transform.id}
                      className='px-3 py-2.5 text-center font-bold text-indigo-800 bg-indigo-50/30 border-t border-slate-200'
                    >
                      {formattedTotal}
                    </td>
                  );
                })}
            </tr>
          </tfoot>
        </table>
      </div>
      <div className='px-4 py-2 flex items-center justify-between border-t border-slate-200 bg-slate-50 shrink-0'>
        <div className='text-[11px] text-slate-500 font-medium'>
          Showing {totalRecords === 0 ? 0 : startIndex + 1} -{' '}
          {Math.min(startIndex + pageSize, totalRecords)} of {totalRecords}
        </div>
        <Pagination
          current={currentPage}
          pageSize={pageSize}
          total={totalRecords}
          onChange={(page) => setCurrentPage(page)}
          size='small'
          showSizeChanger={false}
          className='m-0!'
        />
      </div>
    </div>
  );
};

const renderWidgetContent = (
  view: any,
  globalGroupFilter: string | string[] = 'All',
  darkMode: boolean = false,
) => {
  if (!view) return null;
  const type = view.type_of_view;
  const dataType = view.type_of_data || 'Agent';
  const measuresStr = view.measures;
  let measures: string[] = [];
  let headingConfig: any = null;
  let thresholds: any[] = [];
  let columnAliases: Record<string, string> = {};
  let transformations: any[] = [];
  let transformationPipeline: TransformationStep[] = [];
  let rowFilters: any[] = [];
  let typeOfInstance = 'Multiple';
  let selectedInstances: string[] = [];
  let textContent = '';
  let metricIcon = 'ClockCircleOutlined';
  let timingChartUnit = 'Seconds';
  let gaugeTitle = '';
  let tablePageSize = 5;
  let tableAutoSlideSeconds = 0;
  let showIndexColumn = true;
  let marqueeBanners: any[] = view.marqueeBanners || [];
  let marqueeDirection = view.marqueeDirection || 'left';
  let marqueeInterval = view.marqueeInterval || 3;
  try {
    const parsed =
      typeof measuresStr === 'string'
        ? JSON.parse(measuresStr)
        : measuresStr || [];
    if (parsed && !Array.isArray(parsed)) {
      measures = parsed.selected || [];
      headingConfig = parsed.heading;
      thresholds = parsed.thresholds || [];
      columnAliases = parsed.columnAliases || {};
      transformations = parsed.transformations || [];
      transformationPipeline = parsed.transformationPipeline || [];
      rowFilters = parsed.rowFilters || [];
      typeOfInstance = parsed.typeOfInstance || 'Multiple';
      selectedInstances = parsed.selectedInstances || [];
      textContent = parsed.textContent || '';
      metricIcon = parsed.metricIcon || 'ClockCircleOutlined';
      timingChartUnit = parsed.timingChartUnit || 'Seconds';
      gaugeTitle = parsed.gaugeTitle || '';
      tablePageSize =
        parsed.tablePageSize !== undefined ? parsed.tablePageSize : 5;
      tableAutoSlideSeconds =
        parsed.tableAutoSlideSeconds !== undefined
          ? parsed.tableAutoSlideSeconds
          : 0;
      showIndexColumn =
        parsed.showIndexColumn !== undefined ? parsed.showIndexColumn : true;
      if (parsed.marqueeBanners) marqueeBanners = parsed.marqueeBanners;
      if (parsed.marqueeDirection) marqueeDirection = parsed.marqueeDirection;
      if (parsed.marqueeInterval !== undefined)
        marqueeInterval = parsed.marqueeInterval;
    } else {
      measures = parsed;
    }
  } catch (e) {
    /* ignore parse errors */
  }

  if (measures.length === 0)
    measures = ['Sample Measure 1', 'Sample Measure 2']; // fallback
  const colors = [
    '#73c2a8',
    '#0c8756',
    '#f27329',
    '#3781f5',
    '#8a5df6',
    '#9c7300',
    '#3b3b3b',
  ];

  let activePresetColors = colors;
  let usePresetConfig = false;
  let selectedPreset = '';
  let customBgColor = '';
  let customTextColor = '';

  try {
    const parsed =
      typeof measuresStr === 'string'
        ? JSON.parse(measuresStr)
        : measuresStr || [];
    if (parsed && !Array.isArray(parsed)) {
      if (parsed.usePresetConfig) {
        usePresetConfig = true;
        selectedPreset = parsed.selectedPreset;
      }
      if (parsed.customBgColor) {
        customBgColor = parsed.customBgColor;
      }
      if (parsed.customTextColor) {
        customTextColor = parsed.customTextColor;
      }
    }
  } catch (e) {
    /* ignore parse errors */
  }

  if (usePresetConfig && selectedPreset) {
    const typePresets = VIEW_PRESETS[type] || VIEW_PRESETS['Bar Chart'];
    const preset = typePresets.find((p) => p.id === selectedPreset);
    if (preset) {
      activePresetColors = preset.colors;
    }
  }

  let filteredRawData = getFilteredData(dataType, globalGroupFilter);
  if (type === 'Table' && rowFilters && rowFilters.length > 0) {
    filteredRawData = filteredRawData.filter((row: any) => {
      return !rowFilters.some((filter: any) => {
        if (!filter.column || !filter.value) return false;
        const rowVal = String(row[filter.column] ?? '').toLowerCase();
        const filterVal = String(filter.value).toLowerCase();
        switch (filter.operator) {
          case '==':
            return rowVal === filterVal;
          case '!=':
            return rowVal !== filterVal;
          case '>':
            return Number(row[filter.column]) > Number(filter.value);
          case '<':
            return Number(row[filter.column]) < Number(filter.value);
          case '>=':
            return Number(row[filter.column]) >= Number(filter.value);
          case '<=':
            return Number(row[filter.column]) <= Number(filter.value);
          default:
            return false;
        }
      });
    });
  }

  // Materialize the "Calculations" feature (binary/count/countColumnOnly)
  // into real row columns, matching exactly what the View Manager's own live
  // preview already does (view/edit/page.tsx). Without this, a view's
  // calculated columns only ever worked inside the View Manager preview and
  // silently evaluated to 0/blank once placed on an actual Dashboard, since
  // each SharedChartRenderer view-type block only special-cases 'count' and
  // binary operations directly from raw fields, not 'countColumnOnly', and
  // never sees a calculated column unless it already exists on the row.
  if (transformations && transformations.length > 0) {
    filteredRawData = filteredRawData.map((row: any) => {
      const newRow = { ...row };
      transformations.forEach((transform: any) => {
        let result = 0;
        let colName = transform.alias;

        if (transform.type === 'count') {
          const rowVal = String(newRow[transform.countColumn || ''] ?? '');
          const targetVal = String(transform.countValue ?? '');
          result = rowVal === targetVal ? 1 : 0;
          if (!colName) {
            colName = `Count of ${columnAliases[transform.countColumn || ''] || transform.countColumn} = ${transform.countValue}`;
          }
        } else if (transform.type === 'countColumnOnly') {
          const rowVal = newRow[transform.countColumn || ''];
          result =
            rowVal !== undefined && rowVal !== null && String(rowVal).trim() !== ''
              ? 1
              : 0;
          if (!colName) {
            colName = `Count of ${columnAliases[transform.countColumn || ''] || transform.countColumn}`;
          }
        } else if (transform.type === 'topBottomN') {
          return;
        } else {
          const leftVal =
            newRow[transform.leftColumn] !== undefined
              ? Number(newRow[transform.leftColumn]) || 0
              : !isNaN(Number(transform.leftColumn))
                ? Number(transform.leftColumn)
                : 0;
          const rightVal =
            newRow[transform.rightColumn] !== undefined
              ? Number(newRow[transform.rightColumn]) || 0
              : !isNaN(Number(transform.rightColumn))
                ? Number(transform.rightColumn)
                : 0;
          if (transform.binaryOperator === '+') result = leftVal + rightVal;
          else if (transform.binaryOperator === '-') result = leftVal - rightVal;
          else if (transform.binaryOperator === '*') result = leftVal * rightVal;
          else if (transform.binaryOperator === '/')
            result = rightVal !== 0 ? leftVal / rightVal : 0;
          if (!colName) {
            colName = `${columnAliases[transform.leftColumn] || transform.leftColumn} ${transform.binaryOperator === '*' ? '×' : transform.binaryOperator === '/' ? '÷' : transform.binaryOperator} ${columnAliases[transform.rightColumn] || transform.rightColumn}`;
          }
        }

        newRow[colName!] = Number.isInteger(result)
          ? result
          : Number(result.toFixed(2));
      });
      return newRow;
    });
  }

  // Grafana-style Data Transformations pipeline - runs after row filters and
  // before topBottomN highlighting, matching the admin preview's order. Runs
  // for every view type (not just Table), matching the View Manager's own
  // live preview, so a view behaves identically whether it's being edited or
  // placed on a Dashboard. A missing/empty pipeline (every view saved before
  // this feature existed) is a strict no-op, so existing views render
  // exactly as before.
  if (transformationPipeline && transformationPipeline.length > 0) {
    const pipelineResult = applyTransformationPipeline(
      filteredRawData,
      transformationPipeline,
      liveAnalyticsData,
    );
    filteredRawData = pipelineResult.rows;
  }

  let content = null;
  content = (
    <SharedChartRenderer
      selectedViewType={type}
      selectedDataType={dataType}
      selectedMeasures={measures}
      liveAnalyticsData={liveAnalyticsData}
      rawData={filteredRawData}
      selectedInstances={selectedInstances}
      showIndividualInstances={false}
      typeOfInstance={typeOfInstance}
      usePresetConfig={usePresetConfig}
      activePresetColors={activePresetColors}
      measureColors={{}}
      customBgColor={customBgColor}
      customTextColor={customTextColor}
      columnAliases={columnAliases}
      thresholds={thresholds}
      transformations={transformations}
      valueMappings={[]}
      metricIcon={metricIcon}
      darkMode={darkMode}
      clockEnabled={view.clockEnabled !== false}
      clockFormat={view.clockFormat || '12-Hour'}
      clockTimezone={view.clockTimezone || 'Local Time'}
      marqueeBanners={marqueeBanners}
      marqueeDirection={marqueeDirection}
      marqueeInterval={marqueeInterval}
      headerBgColor={darkMode ? '#1e2130' : 'rgba(255,255,255,0.9)'}
      heading={headingConfig?.text}
      subtitle={headingConfig?.subtitle}
      headingAlign={headingConfig?.textAlign}
      headingWeight={headingConfig?.fontWeight}
      headingStyle={headingConfig?.fontStyle}
      headingColor={headingConfig?.color}
      headingSize={headingConfig?.fontSize}
      headingFont={headingConfig?.fontFamily}
      showIndexColumn={showIndexColumn}
      tablePageSize={tablePageSize}
      tableAutoSlideSeconds={tableAutoSlideSeconds}
      rowFilters={rowFilters}
      logoUrl={view.logoUrl}
      logoWidth={view.logoWidth}
      logoSize={view.logoSize}
      gaugeTitle={gaugeTitle}
      timingChartUnit={timingChartUnit}
      showTableFooter={false}
      groupFilter={
        typeof globalGroupFilter === 'string' ? globalGroupFilter : 'All'
      }
      applyValueMapping={undefined}
      formatCellValue={(v: any, m: any) => String(v)}
    />
  );
  return (
    <div className='flex-1 flex flex-col relative w-full h-full'>
      {headingConfig && (
        <div
          className='w-full pb-2 z-10 shrink-0'
          style={{
            fontFamily: headingConfig.fontFamily,
            fontSize: headingConfig.fontSize,
            color: headingConfig.color,
            textAlign: headingConfig.textAlign || 'center',
            fontWeight: headingConfig.fontWeight || 'normal',
            fontStyle: headingConfig.fontStyle || 'normal',
            lineHeight: 1.2,
            paddingTop: '4px',
          }}
        >
          {headingConfig.text}
        </div>
      )}
      {content}
    </div>
  );
};

const renderPreviewPanel = (
  index: number,
  widgets?: Record<string, string>,
  customViews?: any[],
  hideHeader?: boolean,
  globalGroupFilter: string | string[] = 'All',
  darkMode?: boolean,
) => {
  const selectedViewId = widgets?.[index - 1]; // index is 1-based, widgets uses 0-based
  const selectedView = selectedViewId
    ? customViews?.find((v) => v.id.toString() === String(selectedViewId)) ||
      customViews?.find((v) => v.name === String(selectedViewId))
    : null;
  const accent = PANEL_ACCENTS[(index - 1) % PANEL_ACCENTS.length];

  return (
    <div className='bg-white w-full h-full overflow-hidden relative group rounded-xl shadow-sm ring-1 ring-slate-200 hover:shadow-md transition-shadow'>
      {selectedView ? (
        <div className='absolute inset-0 flex flex-col'>
          {!hideHeader && (
            <div
              className={`w-full bg-primary text-white text-sm font-medium px-3 py-2 truncate z-10 shrink-0 flex items-center gap-2`}
            >
              <span className='w-1.5 h-1.5 rounded-full bg-white/80 shrink-0'></span>
              {selectedView.name}
            </div>
          )}
          <div
            className={`flex-1 w-full overflow-hidden flex flex-col p-2 ${darkMode ? 'bg-[#161b2e]' : 'bg-white'}`}
          >
            {renderWidgetContent(selectedView, globalGroupFilter, darkMode)}
          </div>
        </div>
      ) : (
        <div className='absolute inset-0 flex flex-col items-center justify-center gap-1 bg-slate-50/70 border-2 border-dashed border-slate-200 rounded-xl m-0.5'>
          <span className='text-2xl font-semibold text-slate-300'>{index}</span>
          <span className='text-[10px] uppercase tracking-wide text-slate-300'>
            Empty panel
          </span>
        </div>
      )}
    </div>
  );
};

const packLayout = (layout: any[], cols: number = 12) => {
  const sorted = [...layout].sort((a, b) => {
    if (a.y === b.y) return a.x - b.x;
    return a.y - b.y;
  });

  const grid: boolean[][] = [];
  const getRow = (y: number) => {
    while (grid.length <= y) grid.push(Array(cols).fill(false));
    return grid[y];
  };

  return sorted.map((item) => {
    let placed = false;
    let newX = 0;
    let newY = 0;

    for (let y = 0; !placed; y++) {
      for (let x = 0; x <= cols - item.w; x++) {
        let fits = true;
        for (let i = 0; i < item.h; i++) {
          for (let j = 0; j < item.w; j++) {
            if (getRow(y + i)[x + j]) {
              fits = false;
              break;
            }
          }
          if (!fits) break;
        }

        if (fits) {
          newX = x;
          newY = y;
          for (let i = 0; i < item.h; i++) {
            for (let j = 0; j < item.w; j++) {
              getRow(newY + i)[newX + j] = true;
            }
          }
          placed = true;
        }
      }
    }
    return { ...item, x: newX, y: newY };
  });
};

const PRESET_LAYOUTS: Record<string, any[]> = {
  'layout-1': [{ i: '1', x: 0, y: 0, w: 12, h: 10 }],
  'layout-2': [
    { i: '1', x: 0, y: 0, w: 6, h: 10 },
    { i: '2', x: 6, y: 0, w: 6, h: 10 },
  ],
  'layout-3': [
    { i: '1', x: 0, y: 0, w: 12, h: 5 },
    { i: '2', x: 0, y: 5, w: 12, h: 5 },
  ],
  'layout-4': [
    { i: '1', x: 0, y: 0, w: 12, h: 5 },
    { i: '2', x: 0, y: 5, w: 6, h: 5 },
    { i: '3', x: 6, y: 5, w: 6, h: 5 },
  ],
  'layout-5': [
    { i: '1', x: 0, y: 0, w: 6, h: 5 },
    { i: '2', x: 6, y: 0, w: 6, h: 5 },
    { i: '3', x: 0, y: 5, w: 12, h: 5 },
  ],
  'layout-6': [
    { i: '1', x: 0, y: 0, w: 4, h: 10 },
    { i: '2', x: 4, y: 0, w: 4, h: 10 },
    { i: '3', x: 8, y: 0, w: 4, h: 10 },
  ],
  'layout-7': [
    { i: '1', x: 0, y: 0, w: 3, h: 10 },
    { i: '2', x: 3, y: 0, w: 3, h: 10 },
    { i: '3', x: 6, y: 0, w: 3, h: 10 },
    { i: '4', x: 9, y: 0, w: 3, h: 10 },
  ],
  'layout-8': [
    { i: '1', x: 0, y: 0, w: 6, h: 5 },
    { i: '2', x: 6, y: 0, w: 6, h: 5 },
    { i: '3', x: 0, y: 5, w: 6, h: 5 },
    { i: '4', x: 6, y: 5, w: 6, h: 5 },
  ],
  'layout-9': [
    { i: '1', x: 0, y: 0, w: 4, h: 5 },
    { i: '2', x: 4, y: 0, w: 4, h: 5 },
    { i: '3', x: 8, y: 0, w: 4, h: 5 },
    { i: '4', x: 0, y: 5, w: 4, h: 5 },
    { i: '5', x: 4, y: 5, w: 4, h: 5 },
    { i: '6', x: 8, y: 5, w: 4, h: 5 },
  ],
  'layout-10': [
    { i: '1', x: 0, y: 0, w: 6, h: 4 },
    { i: '2', x: 6, y: 0, w: 6, h: 4 },
    { i: '3', x: 0, y: 4, w: 6, h: 4 },
    { i: '4', x: 6, y: 4, w: 6, h: 4 },
    { i: '5', x: 0, y: 8, w: 12, h: 4 },
  ],
  'layout-11': [
    ...Array.from({ length: 6 }).map((_, i) => ({
      i: String(i + 1),
      x: i * 2,
      y: 0,
      w: 2,
      h: 5,
    })),
    { i: '7', x: 0, y: 5, w: 6, h: 5 },
    { i: '8', x: 6, y: 5, w: 6, h: 5 },
  ],
  'layout-12': Array.from({ length: 25 }).map((_, i) => ({
    i: String(i + 1),
    x: (i % 5) * 2 + (i % 5 < 2 ? 0 : 1), // approximate 12 cols to 5 panels
    y: Math.floor(i / 5) * 3,
    w: i % 5 === 0 || i % 5 === 4 ? 3 : 2,
    h: 3,
  })),
  'layout-13': Array.from({ length: 16 }).map((_, i) => ({
    i: String(i + 1),
    x: (i % 4) * 3,
    y: Math.floor(i / 4) * 3,
    w: 3,
    h: 3,
  })),
  'layout-14': [
    ...Array.from({ length: 4 }).map((_, i) => ({
      i: String(i + 1),
      x: i * 3,
      y: 0,
      w: 3,
      h: 3,
    })),
    ...Array.from({ length: 4 }).map((_, i) => ({
      i: String(i + 5),
      x: i * 3,
      y: 3,
      w: 3,
      h: 3,
    })),
    ...Array.from({ length: 3 }).map((_, i) => ({
      i: String(i + 9),
      x: i * 4,
      y: 6,
      w: 4,
      h: 3,
    })),
    ...Array.from({ length: 3 }).map((_, i) => ({
      i: String(i + 12),
      x: i * 4,
      y: 9,
      w: 4,
      h: 3,
    })),
  ],
  'layout-15': [
    ...Array.from({ length: 4 })
      .map((_, rowIndex) =>
        Array.from({ length: 5 }).map((_, colIndex) => ({
          i: String(rowIndex * 5 + colIndex + 1),
          x: colIndex * 2,
          y: rowIndex * 3,
          w: colIndex === 4 ? 4 : 2,
          h: 3,
        })),
      )
      .flat(),
    { i: '21', x: 0, y: 12, w: 12, h: 3 },
  ],
  'layout-16': [
    { i: '1', x: 0, y: 0, w: 6, h: 5 },
    { i: '2', x: 0, y: 5, w: 6, h: 4 },
    { i: '3', x: 0, y: 9, w: 6, h: 3 },
    { i: '4', x: 6, y: 0, w: 2, h: 3 },
    { i: '5', x: 8, y: 0, w: 2, h: 3 },
    { i: '6', x: 10, y: 0, w: 2, h: 3 },
    { i: '7', x: 6, y: 3, w: 2, h: 3 },
    { i: '8', x: 8, y: 3, w: 2, h: 3 },
    { i: '9', x: 10, y: 3, w: 2, h: 3 },
    { i: '10', x: 6, y: 6, w: 3, h: 3 },
    { i: '11', x: 9, y: 6, w: 3, h: 3 },
    { i: '12', x: 6, y: 9, w: 6, h: 3 },
  ],
};

const ResponsiveGrid: any = ResponsiveGridLayout;

const CreateDashboardPage: React.FC = () => {
  const [notifApi, notifContextHolder] = notification.useNotification();
  const { activeColor, isDark } = useThemeColors();
  
  const [isDashboardDarkTheme, setIsDashboardDarkTheme] = useState(false);
  const [usePresetTheme, setUsePresetTheme] = useState<boolean>(false);
  const [dashboardPresetTheme, setDashboardPresetTheme] = useState<string>('');

  const applyPresetTheme = (themeId: string) => {
    const preset = DASHBOARD_PRESETS.find((p) => p.id === themeId);
    if (preset) {
      setDashboardBgColor(preset.colors[0]);
      setDashboardHeaderBgColor(preset.colors[1]);
      setDashboardHeaderColor(preset.colors[3]);
      setDashboardSubtitleColor(preset.colors[2]);
      if (themeId.startsWith('dark_')) {
        setIsDashboardDarkTheme(true);
      } else {
        setIsDashboardDarkTheme(false);
      }
    }
  };
  const [dashboardTransparentPanels, setDashboardTransparentPanels] =
    useState<boolean>(false);
  const [dashboardPanelShadows, setDashboardPanelShadows] =
    useState<boolean>(true);
  const [dashboardAutoPageScroll, setDashboardAutoPageScroll] =
    useState<boolean>(true);
  const workspaceId = '0';

  React.useEffect(() => {
    if (!sessionStorage.getItem('theme_reset_done')) {
      
      sessionStorage.setItem('theme_reset_done', 'true');
    }
  }, []);
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [folderId, setFolderId] = useState<number | null>(
    location.state?.folderId ?? null,
  );
  const [selectedLayout, setSelectedLayout] = useState<string>('layout-1');
  const [activeTabKey, setActiveTabKey] = useState('details');
  const [selectedElement, setSelectedElement] = useState<string>('dashboard');
  const [gridPositions, setGridPositions] = useState<any[]>([
    ...PRESET_LAYOUTS['layout-1'],
  ]);
  const normalizedGridPositions = useMemo(() => {
    const contentPanels = gridPositions.filter(
      (panel: any) => !panel.isTextWidget,
    );
    const layoutWidth =
      contentPanels.length > 0
        ? Math.min(
            12,
            Math.max(
              1,
              ...contentPanels.map(
                (panel: any) => Number(panel?.x || 0) + Number(panel?.w || 0),
              ),
            ),
          )
        : 12;

    return gridPositions.map((panel: any) =>
      panel.isTextWidget
        ? { ...panel, h: Math.max(Number(panel?.h || 1), 1), minH: 1 }
        : panel,
    );
  }, [gridPositions]);
  const { width, containerRef, mounted } = useContainerWidth();
  const autoScrollPaused = React.useRef(false);

  React.useEffect(() => {
    if (!dashboardAutoPageScroll || !containerRef.current) return;

    let interval: NodeJS.Timeout;
    const startTimeout = setTimeout(() => {
      const c = containerRef.current;
      if (!c) return;

      let waiting = false;

      interval = setInterval(() => {
        if (autoScrollPaused.current || waiting) return;
        if (c.scrollHeight <= c.clientHeight + 10) return;

        c.scrollTop += 1;

        const isAtBottom =
          Math.ceil(c.scrollTop) >= c.scrollHeight - c.clientHeight - 5;

        if (isAtBottom) {
          waiting = true;
          setTimeout(() => {
            if (containerRef.current) containerRef.current.scrollTop = 0;
            setTimeout(() => {
              waiting = false;
            }, 2000);
          }, 3000);
        }
      }, 30);
    }, 2000);

    return () => {
      clearTimeout(startTimeout);
      if (interval) clearInterval(interval);
    };
  }, [dashboardAutoPageScroll, mounted, width]);
  const [hideBillboard, setHideBillboard] = useState(false);
  const [isGridMode, setIsGridMode] = useState(false);
  const [globalGroupFilter, setGlobalGroupFilter] = useState<string | string[]>(
    'All',
  );
  const [dataTrigger, setDataTrigger] = useState(0);

  const { data: generalSettingsData } = useQuery(GET_GENERAL_SETTINGS, {
    variables: { type: 'BI_TOOLS' },
    fetchPolicy: 'network-only'
  });

  const websocketConnectorId = useMemo(() => {
    const wsidItem = generalSettingsData?.generalSettings?.find(
      (s: any) => s.field === 'WEBSOCKET_CONNECTOR_ID',
    );
    return wsidItem?.value ? Number(wsidItem.value) : null;
  }, [generalSettingsData]);

  const { data: websocketConnectorsData } = useQuery(GET_CONNECTORS, {
    skip: !websocketConnectorId,
    fetchPolicy: 'network-only'
  });

  const wsUrl = useMemo(() => {
    if (!websocketConnectorsData || !websocketConnectorId) return null;
    const connector = websocketConnectorsData.connectors.find(
      (c: any) => c.id === websocketConnectorId,
    );
    if (!connector || !connector.config) return null;
    const conf = decryptConfig(connector.config);
    return (
      conf.WEBSOCKET_URL ||
      conf.url ||
      conf.endpoint ||
      conf.wsUrl ||
      conf.ws_url ||
      conf.WEBSOCKET_URL_1 ||
      conf.websocket_url ||
      null
    );
  }, [websocketConnectorsData, websocketConnectorId]);

  React.useEffect(() => {
    if (!wsUrl) {
      liveAnalyticsData = { Agent: [], Skill: [], VDN: [], Campaign: [] };
      setDataTrigger((t) => t + 1);
      return;
    }
    let ws: WebSocket;
    let reconnectTimer: NodeJS.Timeout;

    const connect = () => {
      try {
        ws = new WebSocket(wsUrl);
        ws.onmessage = (e) => {
          try {
            const rawSocketData = JSON.parse(e.data);
            liveAnalyticsData = {
              Agent: Object.values(rawSocketData.agent || {}),
              Skill: Object.values(rawSocketData.skill || {}),
              VDN: Object.values(rawSocketData.vdn || {}),
            };
            setDataTrigger((t) => t + 1);
          } catch (err) {
            /* ignore websocket parse errors */
          }
        };
        ws.onclose = () => {
          reconnectTimer = setTimeout(connect, 3000);
        };
      } catch (err) {
        reconnectTimer = setTimeout(connect, 3000);
      }
    };

    connect();

    return () => {
      clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, [wsUrl]);

  const availableGroups = useMemo(() => {
    const groups = new Set<string>();
    (liveAnalyticsData.Agent || []).forEach((r: any) => {
      if (r.agentgroup) groups.add(r.agentgroup);
    });
    ((liveAnalyticsData as any).Skill || []).forEach((r: any) => {
      if (r.skillgroup) groups.add(r.skillgroup);
    });
    (liveAnalyticsData.VDN || []).forEach((r: any) => {
      if (r.vdngroup) groups.add(r.vdngroup);
    });
    return Array.from(groups).sort();
  }, [dataTrigger]);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [isLeftSidebarOpen, setIsLeftSidebarOpen] = useState(true);
  const [isRightSidebarOpen, setIsRightSidebarOpen] = useState(true);
  const [widgets, setWidgets] = useState<Record<string, string>>({});
  const [dashboardBgColor, setDashboardBgColor] = useState('#ffffff');
  const [dashboardBgImage, setDashboardBgImage] = useState('');
  const [dashboardIcon, setDashboardIcon] = useState('BiLayout');
  const [dashboardHeader, setDashboardHeader] = useState('');
  const [dashboardSubtitle, setDashboardSubtitle] = useState('');
  const [dashboardHeaderColor, setDashboardHeaderColor] = useState('#1e293b');
  const [dashboardSubtitleColor, setDashboardSubtitleColor] =
    useState('#64748b');
  const [dashboardHeaderBgColor, setDashboardHeaderBgColor] = useState(
    'rgba(255,255,255,0.9)',
  );
  const [dashboardHeaderFontSize, setDashboardHeaderFontSize] =
    useState<number>(20);
  const [dashboardSubtitleFontSize, setDashboardSubtitleFontSize] =
    useState<number>(14);
  const [dashboardSubtitleFontWeight, setDashboardSubtitleFontWeight] =
    useState('normal');
  const [dashboardSubtitleFontStyle, setDashboardSubtitleFontStyle] =
    useState('normal');
  const [dashboardSubtitleAlignment, setDashboardSubtitleAlignment] =
    useState('left');
  const [dashboardHeaderAlignment, setDashboardHeaderAlignment] =
    useState('flex-start');
  const [dashboardHeaderFontFamily, setDashboardHeaderFontFamily] =
    useState('Inter');
  const [dashboardHeaderFontWeight, setDashboardHeaderFontWeight] =
    useState('bold');
  const [dashboardHeaderFontStyle, setDashboardHeaderFontStyle] =
    useState('normal');
  const [dashboardLogoAlignment, setDashboardLogoAlignment] =
    useState('flex-start');
  const [dashboardShowClock, setDashboardShowClock] = useState(false);
  const [dashboardClockFormat, setDashboardClockFormat] = useState('12h');
  const [dashboardClockTimezone, setDashboardClockTimezone] = useState('local');
  const [dashboardLogoUrl, setDashboardLogoUrl] = useState('');
  const [dashboardLogoSize, setDashboardLogoSize] = useState<number>(48);
  const [dashboardLogoWidth, setDashboardLogoWidth] = useState<number>(150);
  const { data: viewsData, loading: viewsLoading } = useQuery(
    GET_CUSTOM_VIEWS,
    {
      variables: { workspaceId: Number(workspaceId) },
      skip: !workspaceId,
      fetchPolicy: 'network-only',
    },
  );

  const { data: foldersData, loading: foldersLoading } = useQuery(
    GET_DASHBOARD_FOLDERS,
    {
      variables: { workspaceId: Number(workspaceId) },
      skip: !workspaceId,
      fetchPolicy: 'cache-and-network',
    },
  );

  const customViews = useMemo(
    () => viewsData?.getCustomViews || [],
    [viewsData],
  );

  const [uploadLogo, { loading: uploadingLogo }] = useMutation(
    UPLOAD_WORKSPACE_LOGO,
  );

  const [createDashboard, { loading: saving }] = useMutation(
    CREATE_CUSTOM_DASHBOARD,
    {
      onCompleted: () => {
        navigate(
          routes.analyticsDashboardList + (folderId ? `?folderId=${folderId}` : '')
        );
      },
      onError: (error: any) => {
        console.error('Failed to save dashboard', error);
        const errMsg =
          error?.graphQLErrors?.[0]?.message ||
          error?.message ||
          'Failed to save dashboard';
        notifApi.error({
          message: 'Error',
          description: errMsg.replace('GraphQL error: ', ''),
          placement: 'topRight',
          duration: 4,
        });
      },
    },
  );

  const layouts = useMemo(
    () => [
      {
        id: 'layout-1',
        panelsCount: 1,
        icon: <div className='bg-[#24428b] w-full h-full rounded-sm'></div>,
        renderPreview: (
          widgets: Record<string, string>,
          customViews: any[],
        ) => (
          <div className='w-full h-full flex' style={{ minHeight: '400px' }}>
            {renderPreviewPanel(
              1,
              widgets,
              customViews,
              false,
              globalGroupFilter,
              isDashboardDarkTheme,
            )}
          </div>
        ),
      },
      {
        id: 'layout-2',
        panelsCount: 2,
        icon: (
          <div className='flex gap-1 w-full h-full'>
            <div className='bg-[#24428b] w-1/2 h-full rounded-sm'></div>
            <div className='bg-[#24428b] w-1/2 h-full rounded-sm'></div>
          </div>
        ),
        renderPreview: (
          widgets: Record<string, string>,
          customViews: any[],
        ) => (
          <div
            className='w-full h-full flex gap-2'
            style={{ minHeight: '400px' }}
          >
            <div className='w-1/2 h-full'>
              {renderPreviewPanel(
                1,
                widgets,
                customViews,
                false,
                globalGroupFilter,
                isDashboardDarkTheme,
              )}
            </div>
            <div className='w-1/2 h-full'>
              {renderPreviewPanel(
                2,
                widgets,
                customViews,
                false,
                globalGroupFilter,
                isDashboardDarkTheme,
              )}
            </div>
          </div>
        ),
      },
      {
        id: 'layout-3',
        panelsCount: 2,
        icon: (
          <div className='flex flex-col gap-1 w-full h-full'>
            <div className='bg-[#24428b] w-full h-1/2 rounded-sm'></div>
            <div className='bg-[#24428b] w-full h-1/2 rounded-sm'></div>
          </div>
        ),
        renderPreview: (
          widgets: Record<string, string>,
          customViews: any[],
        ) => (
          <div
            className='w-full h-full flex flex-col gap-4'
            style={{ minHeight: '400px' }}
          >
            <div className='w-full h-1/2'>
              {renderPreviewPanel(
                1,
                widgets,
                customViews,
                false,
                globalGroupFilter,
                isDashboardDarkTheme,
              )}
            </div>
            <div className='w-full h-1/2'>
              {renderPreviewPanel(
                2,
                widgets,
                customViews,
                false,
                globalGroupFilter,
                isDashboardDarkTheme,
              )}
            </div>
          </div>
        ),
      },
      {
        id: 'layout-4',
        panelsCount: 3,
        icon: (
          <div className='flex flex-col gap-1 w-full h-full'>
            <div className='bg-[#24428b] w-full h-1/2 rounded-sm'></div>
            <div className='flex gap-1 w-full h-1/2'>
              <div className='bg-[#24428b] w-1/2 h-full rounded-sm'></div>
              <div className='bg-[#24428b] w-1/2 h-full rounded-sm'></div>
            </div>
          </div>
        ),
        renderPreview: (
          widgets: Record<string, string>,
          customViews: any[],
        ) => (
          <div
            className='w-full h-full flex flex-col gap-4'
            style={{ minHeight: '400px' }}
          >
            <div className='w-full h-1/2'>
              {renderPreviewPanel(
                1,
                widgets,
                customViews,
                false,
                globalGroupFilter,
                isDashboardDarkTheme,
              )}
            </div>
            <div className='w-full h-1/2 flex gap-4'>
              <div className='w-1/2 h-full'>
                {renderPreviewPanel(
                  2,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
              <div className='w-1/2 h-full'>
                {renderPreviewPanel(
                  3,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
            </div>
          </div>
        ),
      },
      {
        id: 'layout-5',
        panelsCount: 3,
        icon: (
          <div className='flex flex-col gap-1 w-full h-full'>
            <div className='flex gap-1 w-full h-1/2'>
              <div className='bg-[#24428b] w-1/2 h-full rounded-sm'></div>
              <div className='bg-[#24428b] w-1/2 h-full rounded-sm'></div>
            </div>
            <div className='bg-[#24428b] w-full h-1/2 rounded-sm'></div>
          </div>
        ),
        renderPreview: (
          widgets: Record<string, string>,
          customViews: any[],
        ) => (
          <div
            className='w-full h-full flex flex-col gap-4'
            style={{ minHeight: '400px' }}
          >
            <div className='w-full h-1/2 flex gap-4'>
              <div className='w-1/2 h-full'>
                {renderPreviewPanel(
                  1,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
              <div className='w-1/2 h-full'>
                {renderPreviewPanel(
                  2,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
            </div>
            <div className='w-full h-1/2'>
              {renderPreviewPanel(
                3,
                widgets,
                customViews,
                false,
                globalGroupFilter,
                isDashboardDarkTheme,
              )}
            </div>
          </div>
        ),
      },
      {
        id: 'layout-6',
        panelsCount: 3,
        icon: (
          <div className='flex gap-1 w-full h-full'>
            <div className='bg-[#24428b] w-1/3 h-full rounded-sm'></div>
            <div className='bg-[#24428b] w-1/3 h-full rounded-sm'></div>
            <div className='bg-[#24428b] w-1/3 h-full rounded-sm'></div>
          </div>
        ),
        renderPreview: (
          widgets: Record<string, string>,
          customViews: any[],
        ) => (
          <div
            className='w-full h-full flex gap-4'
            style={{ minHeight: '400px' }}
          >
            <div className='w-1/3 h-full'>
              {renderPreviewPanel(
                1,
                widgets,
                customViews,
                false,
                globalGroupFilter,
                isDashboardDarkTheme,
              )}
            </div>
            <div className='w-1/3 h-full'>
              {renderPreviewPanel(
                2,
                widgets,
                customViews,
                false,
                globalGroupFilter,
                isDashboardDarkTheme,
              )}
            </div>
            <div className='w-1/3 h-full'>
              {renderPreviewPanel(
                3,
                widgets,
                customViews,
                false,
                globalGroupFilter,
                isDashboardDarkTheme,
              )}
            </div>
          </div>
        ),
      },
      {
        id: 'layout-7',
        panelsCount: 4,
        icon: (
          <div className='flex gap-1 w-full h-full'>
            <div className='bg-[#24428b] w-1/4 h-full rounded-sm'></div>
            <div className='bg-[#24428b] w-1/4 h-full rounded-sm'></div>
            <div className='bg-[#24428b] w-1/4 h-full rounded-sm'></div>
            <div className='bg-[#24428b] w-1/4 h-full rounded-sm'></div>
          </div>
        ),
        renderPreview: (
          widgets: Record<string, string>,
          customViews: any[],
        ) => (
          <div
            className='w-full h-full flex gap-4'
            style={{ minHeight: '400px' }}
          >
            <div className='w-1/4 h-full'>
              {renderPreviewPanel(
                1,
                widgets,
                customViews,
                false,
                globalGroupFilter,
                isDashboardDarkTheme,
              )}
            </div>
            <div className='w-1/4 h-full'>
              {renderPreviewPanel(
                2,
                widgets,
                customViews,
                false,
                globalGroupFilter,
                isDashboardDarkTheme,
              )}
            </div>
            <div className='w-1/4 h-full'>
              {renderPreviewPanel(
                3,
                widgets,
                customViews,
                false,
                globalGroupFilter,
                isDashboardDarkTheme,
              )}
            </div>
            <div className='w-1/4 h-full'>
              {renderPreviewPanel(
                4,
                widgets,
                customViews,
                false,
                globalGroupFilter,
                isDashboardDarkTheme,
              )}
            </div>
          </div>
        ),
      },
      {
        id: 'layout-8',
        panelsCount: 4,
        icon: (
          <div className='flex flex-col gap-1 w-full h-full'>
            <div className='flex gap-1 w-full h-1/2'>
              <div className='bg-[#24428b] w-1/2 h-full rounded-sm'></div>
              <div className='bg-[#24428b] w-1/2 h-full rounded-sm'></div>
            </div>
            <div className='flex gap-1 w-full h-1/2'>
              <div className='bg-[#24428b] w-1/2 h-full rounded-sm'></div>
              <div className='bg-[#24428b] w-1/2 h-full rounded-sm'></div>
            </div>
          </div>
        ),
        renderPreview: (
          widgets: Record<string, string>,
          customViews: any[],
        ) => (
          <div
            className='w-full h-full flex flex-col gap-4'
            style={{ minHeight: '400px' }}
          >
            <div className='w-full h-1/2 flex gap-4'>
              <div className='w-1/2 h-full'>
                {renderPreviewPanel(
                  1,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
              <div className='w-1/2 h-full'>
                {renderPreviewPanel(
                  2,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
            </div>
            <div className='w-full h-1/2 flex gap-4'>
              <div className='w-1/2 h-full'>
                {renderPreviewPanel(
                  3,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
              <div className='w-1/2 h-full'>
                {renderPreviewPanel(
                  4,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
            </div>
          </div>
        ),
      },
      {
        id: 'layout-9',
        panelsCount: 6,
        icon: (
          <div className='flex flex-col gap-1 w-full h-full'>
            <div className='flex gap-1 w-full h-1/2'>
              <div className='bg-[#24428b] w-1/3 h-full rounded-sm'></div>
              <div className='bg-[#24428b] w-1/3 h-full rounded-sm'></div>
              <div className='bg-[#24428b] w-1/3 h-full rounded-sm'></div>
            </div>
            <div className='flex gap-1 w-full h-1/2'>
              <div className='bg-[#24428b] w-1/3 h-full rounded-sm'></div>
              <div className='bg-[#24428b] w-1/3 h-full rounded-sm'></div>
              <div className='bg-[#24428b] w-1/3 h-full rounded-sm'></div>
            </div>
          </div>
        ),
        renderPreview: (
          widgets: Record<string, string>,
          customViews: any[],
        ) => (
          <div
            className='w-full h-full flex flex-col gap-4'
            style={{ minHeight: '400px' }}
          >
            <div className='w-full h-1/2 flex gap-4'>
              <div className='w-1/3 h-full'>
                {renderPreviewPanel(
                  1,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
              <div className='w-1/3 h-full'>
                {renderPreviewPanel(
                  2,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
              <div className='w-1/3 h-full'>
                {renderPreviewPanel(
                  3,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
            </div>
            <div className='w-full h-1/2 flex gap-4'>
              <div className='w-1/3 h-full'>
                {renderPreviewPanel(
                  4,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
              <div className='w-1/3 h-full'>
                {renderPreviewPanel(
                  5,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
              <div className='w-1/3 h-full'>
                {renderPreviewPanel(
                  6,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
            </div>
          </div>
        ),
      },
      {
        id: 'layout-10',
        panelsCount: 5,
        icon: (
          <div className='flex flex-col gap-1 w-full h-full'>
            <div className='flex gap-1 w-full h-1/3'>
              <div className='bg-[#24428b] w-1/2 h-full rounded-sm'></div>
              <div className='bg-[#24428b] w-1/2 h-full rounded-sm'></div>
            </div>
            <div className='flex gap-1 w-full h-1/3'>
              <div className='bg-[#24428b] w-1/2 h-full rounded-sm'></div>
              <div className='bg-[#24428b] w-1/2 h-full rounded-sm'></div>
            </div>
            <div className='bg-[#24428b] w-full h-1/3 rounded-sm'></div>
          </div>
        ),
        renderPreview: (
          widgets: Record<string, string>,
          customViews: any[],
        ) => (
          <div
            className='w-full h-full flex flex-col gap-4'
            style={{ minHeight: '400px' }}
          >
            <div className='w-full h-1/3 flex gap-4'>
              <div className='w-1/2 h-full'>
                {renderPreviewPanel(
                  1,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
              <div className='w-1/2 h-full'>
                {renderPreviewPanel(
                  2,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
            </div>
            <div className='w-full h-1/3 flex gap-4'>
              <div className='w-1/2 h-full'>
                {renderPreviewPanel(
                  3,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
              <div className='w-1/2 h-full'>
                {renderPreviewPanel(
                  4,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
            </div>
            <div className='w-full h-1/3'>
              {renderPreviewPanel(
                5,
                widgets,
                customViews,
                false,
                globalGroupFilter,
                isDashboardDarkTheme,
              )}
            </div>
          </div>
        ),
      },
      {
        id: 'layout-11',
        panelsCount: 8,
        icon: (
          <div className='flex flex-col gap-1 w-full h-full'>
            <div className='flex gap-1 w-full h-1/2'>
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className='bg-[#24428b] flex-1 h-full rounded-sm'
                ></div>
              ))}
            </div>
            <div className='flex gap-1 w-full h-1/2'>
              <div className='bg-[#24428b] w-1/2 h-full rounded-sm'></div>
              <div className='bg-[#24428b] w-1/2 h-full rounded-sm'></div>
            </div>
          </div>
        ),
        renderPreview: (
          widgets: Record<string, string>,
          customViews: any[],
        ) => (
          <div
            className='w-full h-full flex flex-col gap-4'
            style={{ minHeight: '400px' }}
          >
            <div className='w-full h-1/2 flex gap-4'>
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className='flex-1 h-full'>
                  {renderPreviewPanel(
                    i + 1,
                    widgets,
                    customViews,
                    false,
                    globalGroupFilter,
                  )}
                </div>
              ))}
            </div>
            <div className='w-full h-1/2 flex gap-4'>
              <div className='w-1/2 h-full'>
                {renderPreviewPanel(
                  7,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
              <div className='w-1/2 h-full'>
                {renderPreviewPanel(
                  8,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
            </div>
          </div>
        ),
      },
      {
        id: 'layout-12',
        panelsCount: 25,
        icon: (
          <div className='flex flex-col gap-1 w-full h-full'>
            {Array.from({ length: 5 }).map((_, rowIndex) => (
              <div key={rowIndex} className='flex gap-1 w-full h-1/5'>
                {Array.from({ length: 5 }).map((_, colIndex) => (
                  <div
                    key={colIndex}
                    className='bg-[#24428b] flex-1 h-full rounded-sm'
                  ></div>
                ))}
              </div>
            ))}
          </div>
        ),
        renderPreview: (
          widgets: Record<string, string>,
          customViews: any[],
        ) => (
          <div
            className='w-full h-full flex flex-col gap-4'
            style={{ minHeight: '600px' }}
          >
            {Array.from({ length: 5 }).map((_, rowIndex) => (
              <div key={rowIndex} className='w-full h-1/5 flex gap-4'>
                {Array.from({ length: 5 }).map((_, colIndex) => (
                  <div key={colIndex} className='flex-1 h-full'>
                    {renderPreviewPanel(
                      rowIndex * 5 + colIndex + 1,
                      widgets,
                      customViews,
                      false,
                      globalGroupFilter,
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        ),
      },
      {
        id: 'layout-13',
        panelsCount: 16,
        icon: (
          <div className='flex flex-col gap-1 w-full h-full'>
            {Array.from({ length: 4 }).map((_, rowIndex) => (
              <div key={rowIndex} className='flex gap-1 w-full h-1/4'>
                {Array.from({ length: 4 }).map((_, colIndex) => (
                  <div
                    key={colIndex}
                    className='bg-[#24428b] flex-1 h-full rounded-sm'
                  ></div>
                ))}
              </div>
            ))}
          </div>
        ),
        renderPreview: (
          widgets: Record<string, string>,
          customViews: any[],
        ) => (
          <div
            className='w-full h-full flex flex-col gap-4'
            style={{ minHeight: '500px' }}
          >
            {Array.from({ length: 4 }).map((_, rowIndex) => (
              <div key={rowIndex} className='w-full h-1/4 flex gap-4'>
                {Array.from({ length: 4 }).map((_, colIndex) => (
                  <div key={colIndex} className='flex-1 h-full'>
                    {renderPreviewPanel(
                      rowIndex * 4 + colIndex + 1,
                      widgets,
                      customViews,
                      false,
                      globalGroupFilter,
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        ),
      },
      {
        id: 'layout-14',
        panelsCount: 14,
        icon: (
          <div className='flex flex-col gap-1 w-full h-full'>
            <div className='flex gap-1 w-full h-1/4'>
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className='bg-[#24428b] flex-1 h-full rounded-sm'
                ></div>
              ))}
            </div>
            <div className='flex gap-1 w-full h-1/4'>
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className='bg-[#24428b] flex-1 h-full rounded-sm'
                ></div>
              ))}
            </div>
            <div className='flex gap-1 w-full h-1/4'>
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className='bg-[#24428b] flex-1 h-full rounded-sm'
                ></div>
              ))}
            </div>
            <div className='flex gap-1 w-full h-1/4'>
              {Array.from({ length: 2 }).map((_, i) => (
                <div
                  key={i}
                  className='bg-[#24428b] flex-1 h-full rounded-sm'
                ></div>
              ))}
            </div>
          </div>
        ),
        renderPreview: (
          widgets: Record<string, string>,
          customViews: any[],
        ) => (
          <div
            className='w-full h-full flex flex-col gap-2'
            style={{ minHeight: '500px' }}
          >
            {Array.from({ length: 3 }).map((_, rowIndex) => (
              <div key={rowIndex} className='w-full h-1/4 flex gap-2'>
                {Array.from({ length: 4 }).map((_, colIndex) => (
                  <div key={colIndex} className='flex-1 h-full'>
                    {renderPreviewPanel(
                      rowIndex * 4 + colIndex + 1,
                      widgets,
                      customViews,
                      false,
                      globalGroupFilter,
                    )}
                  </div>
                ))}
              </div>
            ))}
            <div className='w-full h-1/4 flex gap-2'>
              <div className='flex-1 h-full'>
                {renderPreviewPanel(
                  13,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
              <div className='flex-1 h-full'>
                {renderPreviewPanel(
                  14,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
            </div>
          </div>
        ),
      },
      {
        id: 'layout-15',
        panelsCount: 21,
        icon: (
          <div className='flex flex-col gap-1 w-full h-full'>
            {Array.from({ length: 4 }).map((_, rowIndex) => (
              <div key={rowIndex} className='flex gap-1 w-full h-1/5'>
                {Array.from({ length: 5 }).map((_, colIndex) => (
                  <div
                    key={colIndex}
                    className='bg-[#24428b] flex-1 h-full rounded-sm'
                  ></div>
                ))}
              </div>
            ))}
            <div className='bg-[#24428b] w-full h-1/5 rounded-sm'></div>
          </div>
        ),
        renderPreview: (
          widgets: Record<string, string>,
          customViews: any[],
        ) => (
          <div
            className='w-full h-full flex flex-col gap-2'
            style={{ minHeight: '600px' }}
          >
            {Array.from({ length: 4 }).map((_, rowIndex) => (
              <div key={rowIndex} className='w-full h-1/5 flex gap-2'>
                {Array.from({ length: 5 }).map((_, colIndex) => (
                  <div key={colIndex} className='flex-1 h-full'>
                    {renderPreviewPanel(
                      rowIndex * 5 + colIndex + 1,
                      widgets,
                      customViews,
                    )}
                  </div>
                ))}
              </div>
            ))}
            <div className='w-full h-1/5'>
              {renderPreviewPanel(
                21,
                widgets,
                customViews,
                false,
                globalGroupFilter,
                isDashboardDarkTheme,
              )}
            </div>
          </div>
        ),
      },
      {
        id: 'layout-16',
        panelsCount: 12,
        icon: (
          <div className='flex gap-0.5 w-full h-full'>
            <div className='flex flex-col gap-0.5 w-[50%] h-full'>
              <div className='bg-[#24428b] w-full h-[40%] rounded-sm'></div>
              <div className='bg-[#24428b] w-full h-[35%] rounded-sm'></div>
              <div className='bg-[#24428b] w-full h-[25%] rounded-sm'></div>
            </div>
            <div className='flex flex-col gap-0.5 w-[50%] h-full'>
              <div className='flex gap-0.5 w-full h-1/4'>
                <div className='bg-[#24428b] w-1/3 h-full rounded-sm'></div>
                <div className='bg-[#24428b] w-1/3 h-full rounded-sm'></div>
                <div className='bg-[#24428b] w-1/3 h-full rounded-sm'></div>
              </div>
              <div className='flex gap-0.5 w-full h-1/4'>
                <div className='bg-[#24428b] w-1/3 h-full rounded-sm'></div>
                <div className='bg-[#24428b] w-1/3 h-full rounded-sm'></div>
                <div className='bg-[#24428b] w-1/3 h-full rounded-sm'></div>
              </div>
              <div className='flex gap-0.5 w-full h-1/4'>
                <div className='bg-[#24428b] w-1/2 h-full rounded-sm'></div>
                <div className='bg-[#24428b] w-1/2 h-full rounded-sm'></div>
              </div>
              <div className='bg-[#24428b] w-full h-1/4 rounded-sm'></div>
            </div>
          </div>
        ),
        renderPreview: (
          widgets: Record<string, string>,
          customViews: any[],
          globalGroupFilter: string = 'All',
        ) => (
          <div
            className='w-full h-full flex gap-4'
            style={{ minHeight: '600px' }}
          >
            <div className='w-[50%] h-full flex flex-col gap-4'>
              <div className='w-full h-[41.6%]'>
                {renderPreviewPanel(
                  1,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
              <div className='w-full h-[33.3%]'>
                {renderPreviewPanel(
                  2,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
              <div className='w-full h-[25%]'>
                {renderPreviewPanel(
                  3,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
            </div>
            <div className='w-[50%] h-full flex flex-col gap-4'>
              <div className='w-full h-1/4 flex gap-4'>
                <div className='w-1/3 h-full'>
                  {renderPreviewPanel(
                    4,
                    widgets,
                    customViews,
                    false,
                    globalGroupFilter,
                    isDashboardDarkTheme,
                  )}
                </div>
                <div className='w-1/3 h-full'>
                  {renderPreviewPanel(
                    5,
                    widgets,
                    customViews,
                    false,
                    globalGroupFilter,
                    isDashboardDarkTheme,
                  )}
                </div>
                <div className='w-1/3 h-full'>
                  {renderPreviewPanel(
                    6,
                    widgets,
                    customViews,
                    false,
                    globalGroupFilter,
                    isDashboardDarkTheme,
                  )}
                </div>
              </div>
              <div className='w-full h-1/4 flex gap-4'>
                <div className='w-1/3 h-full'>
                  {renderPreviewPanel(
                    7,
                    widgets,
                    customViews,
                    false,
                    globalGroupFilter,
                    isDashboardDarkTheme,
                  )}
                </div>
                <div className='w-1/3 h-full'>
                  {renderPreviewPanel(
                    8,
                    widgets,
                    customViews,
                    false,
                    globalGroupFilter,
                    isDashboardDarkTheme,
                  )}
                </div>
                <div className='w-1/3 h-full'>
                  {renderPreviewPanel(
                    9,
                    widgets,
                    customViews,
                    false,
                    globalGroupFilter,
                    isDashboardDarkTheme,
                  )}
                </div>
              </div>
              <div className='w-full h-1/4 flex gap-4'>
                <div className='w-1/2 h-full'>
                  {renderPreviewPanel(
                    10,
                    widgets,
                    customViews,
                    false,
                    globalGroupFilter,
                    isDashboardDarkTheme,
                  )}
                </div>
                <div className='w-1/2 h-full'>
                  {renderPreviewPanel(
                    11,
                    widgets,
                    customViews,
                    false,
                    globalGroupFilter,
                    isDashboardDarkTheme,
                  )}
                </div>
              </div>
              <div className='w-full h-1/4'>
                {renderPreviewPanel(
                  12,
                  widgets,
                  customViews,
                  false,
                  globalGroupFilter,
                  isDashboardDarkTheme,
                )}
              </div>
            </div>
          </div>
        ),
      },
      {
        id: 'layout-custom',
        panelsCount: 0,
        icon: (
          <div className='flex flex-col gap-0.5 w-full h-full p-1 border border-dashed border-primary-400 rounded-sm items-center justify-center bg-slate-50'>
            <BiPlus className='text-primary-400 text-lg' />
          </div>
        ),
      },
    ],
    [globalGroupFilter],
  );

  const currentLayoutConfig = layouts.find((l) => l.id === selectedLayout);

  const handleLayoutSelect = (id: string) => {
    setSelectedLayout(id);
    if (id === 'layout-custom') {
      setGridPositions([]);
    } else if (PRESET_LAYOUTS[id]) {
      setGridPositions([...PRESET_LAYOUTS[id]]);
    }
  };

  const handleSave = (status: 'draft' | 'published') => {
    if (!name.trim()) return;

    const widgetsPayload = JSON.stringify({
      mapping: widgets,
      layout: gridPositions,
      design: {
        bgColor: dashboardBgColor,
        bgImage: dashboardBgImage,
        icon: dashboardIcon,
        logoUrl: dashboardLogoUrl,
        logoSize: dashboardLogoSize,
        logoWidth: dashboardLogoWidth,
        headerText: dashboardHeader,
        subtitleText: dashboardSubtitle,
        headerColor: dashboardHeaderColor,
        subtitleColor: dashboardSubtitleColor,
        headerBgColor: dashboardHeaderBgColor,
        headerFontSize: dashboardHeaderFontSize,
        subtitleFontSize: dashboardSubtitleFontSize,
        subtitleFontWeight: dashboardSubtitleFontWeight,
        subtitleFontStyle: dashboardSubtitleFontStyle,
        subtitleAlignment: dashboardSubtitleAlignment,
        headerAlignment: dashboardHeaderAlignment,
        headerFontFamily: dashboardHeaderFontFamily,
        headerFontWeight: dashboardHeaderFontWeight,
        headerFontStyle: dashboardHeaderFontStyle,
        logoAlignment: dashboardLogoAlignment,
        showClock: dashboardShowClock,
        clockFormat: dashboardClockFormat,
        clockTimezone: dashboardClockTimezone,
        darkTheme: isDashboardDarkTheme,
        usePresetTheme: usePresetTheme,
        presetTheme: dashboardPresetTheme,
        transparentPanels: dashboardTransparentPanels,
        panelShadows: dashboardPanelShadows,
        autoPageScroll: dashboardAutoPageScroll,
        globalGroupFilter: globalGroupFilter,
      },
    });

    createDashboard({
      variables: {
        input: {
          workspace_id: Number(workspaceId),
          name: name.trim(),
          description,
          folder_id: folderId,
          layout_id: selectedLayout,
          hide_billboard: hideBillboard,
          widgets: widgetsPayload,
          is_default: false,
          visibility: status === 'published' ? 'public' : 'private',
          status: status,
        },
      },
    });
  };

  const filledCount = Object.keys(widgets).filter((k) => widgets[k]).length;
  const progressPct =
    currentLayoutConfig && currentLayoutConfig.panelsCount > 0
      ? Math.round((filledCount / currentLayoutConfig.panelsCount) * 100)
      : 0;

  return (
    <div className='page-wrapper'>
      <div className='content'>
        <div className='bg-slate-50 min-h-screen -m-4 p-4 md:-m-6 md:p-6'>
      {notifContextHolder}
      <div className='w-full'>
        <CommonBreadcrumb
          data={[
            {
              title: 'Analytics',
            },
            {
              title: 'Dashboard',
              link: routes.analyticsDashboardList,
            },
            { title: 'Create Dashboard' },
          ]}
          title='Create Dashboard'
          rightContent={
            <div className='flex gap-2 items-center'>
              <Button
                onClick={() => setIsDashboardDarkTheme(!isDashboardDarkTheme)}
                className='border-slate-300 text-slate-600 hover:text-indigo-600! hover:border-indigo-300! rounded-lg flex items-center justify-center'
                icon={isDashboardDarkTheme ? <BulbFilled /> : <BulbOutlined />}
              >
                {isDashboardDarkTheme ? 'Light Theme' : 'Dark Theme'}
              </Button>
              <Button
                onClick={() =>
                  navigate(
                    routes.analyticsDashboardList + (folderId ? `?folderId=${folderId}` : '')
                  )
                }
                className='border-slate-300 text-slate-600 hover:text-indigo-600! hover:border-indigo-300! rounded-lg'
              >
                Cancel
              </Button>
              <Button
                onClick={() => setIsPreviewModalOpen(true)}
                className='border-indigo-200 text-indigo-700 bg-indigo-50 hover:!bg-indigo-100! hover:text-indigo-800! rounded-lg'
              >
                Preview
              </Button>
              <Button
                className='text-slate-600! border-slate-300! hover:bg-slate-50! hover:!border-slate-400! rounded-lg transition-colors font-medium shadow-sm'
                loading={saving}
                onClick={() => handleSave('draft')}
                disabled={!name.trim()}
              >
                Save as Draft
              </Button>
              <Button
                type='primary'
                className='border-0! rounded-lg shadow-md'
                style={{ backgroundColor: activeColor, color: '#fff' }}
                loading={saving}
                onClick={() => handleSave('published')}
                disabled={!name.trim()}
                icon={<BiUpload className='text-lg' />}
              >
                Publish Dashboard
              </Button>
              <Select
                mode='multiple'
                maxTagCount='responsive'
                value={
                  Array.isArray(globalGroupFilter)
                    ? globalGroupFilter
                    : [globalGroupFilter]
                }
                onChange={(checkedValues) => {
                  const prevIsAll = Array.isArray(globalGroupFilter)
                    ? globalGroupFilter.includes('All')
                    : globalGroupFilter === 'All';
                  if (checkedValues.includes('All') && !prevIsAll) {
                    setGlobalGroupFilter(['All']);
                  } else {
                    const newVals = checkedValues.filter((v) => v !== 'All');
                    if (newVals.length === 0) setGlobalGroupFilter(['All']);
                    else setGlobalGroupFilter(newVals);
                  }
                }}
                style={{ width: 160 }}
                placeholder='Filter by Group'
                options={[
                  { label: 'All Groups', value: 'All' },
                  ...availableGroups.map((g) => ({ label: g, value: g })),
                ]}
              />
            </div>
          }
        />
      </div>

      <Card
        className='rounded-2xl border-0 p-0 mt-4! shadow-xl shadow-slate-200/60 overflow-hidden'
        styles={{ body: { padding: 0 } }}
        bodyStyle={{ padding: 0 }}
      >
        <div className='flex flex-row gap-0 h-[calc(100vh-100px)] min-h-[560px] relative'>
          {/* Left Column - Configuration */}
          <div
            className={`shrink-0 flex flex-col bg-white border-r border-slate-100 transition-all duration-300 ease-in-out ${
              isLeftSidebarOpen
                ? 'w-[340px] overflow-y-auto overflow-x-hidden'
                : 'w-0 overflow-hidden'
            }`}
          >
            <Tabs
              activeKey={activeTabKey}
              onChange={setActiveTabKey}
              className='[&_.ant-tabs-tab-btn]:font-bold! [&_.ant-tabs-tab-btn]:text-sm! [&_.ant-tabs-tab-active_.ant-tabs-tab-btn]:text-indigo-600! [&_.ant-tabs-ink-bar]:bg-indigo-600! mb-2 w-full flex-1 flex flex-col dashboard-config-tabs [&_.ant-tabs-nav]:sticky! [&_.ant-tabs-nav]:top-0! [&_.ant-tabs-nav]:bg-white! [&_.ant-tabs-nav]:z-20! [&_.ant-tabs-nav]:pt-4! [&_.ant-tabs-nav]:px-4! [&_.ant-tabs-nav]:m-0! [&_.ant-tabs-content-holder]:px-4! [&_.ant-tabs-content-holder]:pb-4!'
              items={[
                {
                  key: 'details',
                  label: 'Layout',
                  children: (
                    <div className='w-full flex flex-col gap-4 pt-2'>
                      <div>
                        <label className='block text-sm font-medium text-slate-700 mb-1'>
                          Name <span className='text-rose-500'>*</span>
                        </label>
                        <Input
                          size='large'
                          placeholder='Name'
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className='rounded-lg'
                        />
                      </div>

                      <div>
                        <label className='block text-sm font-medium text-slate-700 mb-1'>
                          Description <span className='text-rose-500'>*</span>
                        </label>
                        <Input.TextArea
                          placeholder='Description'
                          rows={3}
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          className='rounded-lg'
                        />
                      </div>

                      <div>
                        <label className='block text-sm font-medium text-slate-700 mb-1'>
                          Folder (Optional)
                        </label>
                        <Select
                          size='large'
                          className='w-full rounded-lg'
                          placeholder='Select a folder'
                          allowClear
                          value={folderId}
                          onChange={(val) => setFolderId(val)}
                          loading={foldersLoading}
                          options={(foldersData?.getDashboardFolders || []).map(
                            (f: any) => ({
                              label: f.name,
                              value: f.id,
                            }),
                          )}
                        />
                      </div>

                      <div className='flex items-center gap-2 mt-1 bg-slate-50 rounded-lg px-3 py-2.5'>
                        <Switch
                          size='small'
                          checked={hideBillboard}
                          onChange={setHideBillboard}
                        />
                        <span className='text-sm font-medium text-slate-700'>
                          Hide Billboard View Title
                        </span>
                      </div>

                      <div className='flex items-center justify-between mt-1 bg-slate-50 rounded-lg px-3 py-2.5'>
                        <span className='text-sm font-medium text-slate-700'>
                          Transparent Panels
                        </span>
                        <Switch
                          size='small'
                          checked={dashboardTransparentPanels}
                          onChange={setDashboardTransparentPanels}
                        />
                      </div>

                      <div className='flex items-center justify-between mt-1 bg-slate-50 rounded-lg px-3 py-2.5'>
                        <span className='text-sm font-medium text-slate-700'>
                          Panel Shadows
                        </span>
                        <Switch
                          size='small'
                          checked={dashboardPanelShadows}
                          onChange={setDashboardPanelShadows}
                        />
                      </div>
                      <div className='flex items-center justify-between mt-1 bg-slate-50 rounded-lg px-3 py-2.5'>
                        <span className='text-sm font-medium text-slate-700'>
                          Auto Page Scroll
                        </span>
                        <Switch
                          size='small'
                          checked={dashboardAutoPageScroll}
                          onChange={setDashboardAutoPageScroll}
                        />
                      </div>

                      <div className='mt-1'>
                        <label className='block text-sm font-medium text-slate-700 mb-2'>
                          Select Layout <span className='text-rose-500'>*</span>
                        </label>
                        <div className='flex flex-wrap gap-3 justify-start'>
                          {layouts.map((layout) => (
                            <div
                              key={layout.id}
                              onClick={() => handleLayoutSelect(layout.id)}
                              className='cursor-pointer'
                            >
                              <LayoutIcon
                                selected={selectedLayout === layout.id}
                              >
                                {layout.icon}
                              </LayoutIcon>
                            </div>
                          ))}
                        </div>
                        {selectedLayout === 'layout-custom' && (
                          <div className='mt-4 flex flex-col gap-2.5'>
                            <div className='text-[10px] font-bold tracking-widest text-slate-400 uppercase mb-1 mt-2'>
                              Add Elements
                            </div>
                            <Button
                              type='default'
                              block
                              icon={
                                <BiPlus className='text-indigo-500 text-lg group-hover:scale-110 transition-transform' />
                              }
                              className='h-11 flex items-center justify-start px-4 border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/60 shadow-sm hover:shadow transition-all rounded-lg font-medium group bg-white'
                              onClick={() => {
                                const maxY = Math.max(
                                  ...gridPositions.map((p) => p.y + p.h),
                                  0,
                                );
                                const maxId = Math.max(
                                  0,
                                  ...gridPositions.map((p) => Number(p.i) || 0),
                                );
                                setGridPositions([
                                  ...gridPositions,
                                  {
                                    i: String(maxId + 1),
                                    x: 0,
                                    y: maxY,
                                    w: 4,
                                    h: 4,
                                  },
                                ]);
                              }}
                            >
                              <span className='ml-2 text-[13px] text-slate-700 group-hover:text-indigo-700 transition-colors'>
                                Data Chart Panel
                              </span>
                            </Button>
                            <Button
                              type='default'
                              block
                              icon={
                                <BiHeading className='text-emerald-500 text-lg group-hover:scale-110 transition-transform' />
                              }
                              className='h-11 flex items-center justify-start px-4 border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/60 shadow-sm hover:shadow transition-all rounded-lg font-medium group bg-white'
                              onClick={() => {
                                const maxY = Math.max(
                                  ...gridPositions.map((p) => p.y + p.h),
                                  0,
                                );
                                const maxId = Math.max(
                                  0,
                                  ...gridPositions.map((p) => Number(p.i) || 0),
                                );
                                const contentPanels = gridPositions.filter(
                                  (panel: any) => !panel.isTextWidget,
                                );
                                const textPanelWidth =
                                  contentPanels.length > 0
                                    ? Math.min(
                                        12,
                                        Math.max(
                                          1,
                                          ...contentPanels.map(
                                            (panel: any) =>
                                              Number(panel?.x || 0) +
                                              Number(panel?.w || 0),
                                          ),
                                        ),
                                      )
                                    : 12;
                                setGridPositions([
                                  ...gridPositions,
                                  {
                                    i: String(maxId + 1),
                                    x: 0,
                                    y: maxY,
                                    w: 4,
                                    h: 1,
                                    minH: 1,
                                    isTextWidget: true,
                                    textContent: 'Type your text here...',
                                  },
                                ]);
                              }}
                            >
                              <span className='ml-2 text-[13px] text-slate-700 group-hover:text-emerald-700 transition-colors'>
                                Text Block
                              </span>
                            </Button>
                            <Button
                              type='default'
                              block
                              icon={
                                <BiImage className='text-amber-500 text-lg group-hover:scale-110 transition-transform' />
                              }
                              className='h-11 flex items-center justify-start px-4 border border-slate-200 hover:border-amber-300 hover:bg-amber-50/60 shadow-sm hover:shadow transition-all rounded-lg font-medium group bg-white'
                              onClick={() => {
                                const maxY = Math.max(
                                  ...gridPositions.map((p) => p.y + p.h),
                                  0,
                                );
                                const maxId = Math.max(
                                  0,
                                  ...gridPositions.map((p) => Number(p.i) || 0),
                                );
                                setGridPositions([
                                  ...gridPositions,
                                  {
                                    i: String(maxId + 1),
                                    x: 0,
                                    y: maxY,
                                    w: 4,
                                    h: 4,
                                    minH: 2,
                                    isImageWidget: true,
                                    imageUrl: '',
                                  },
                                ]);
                              }}
                            >
                              <span className='ml-2 text-[13px] text-slate-700 group-hover:text-amber-700 transition-colors'>
                                Image Panel
                              </span>
                            </Button>

                            <Button
                              type='default'
                              block
                              icon={
                                <BiMinus className='text-slate-400 text-lg group-hover:scale-110 transition-transform' />
                              }
                              className='h-11 flex items-center justify-start px-4 border border-slate-200 hover:border-slate-300 hover:bg-slate-100/60 shadow-sm hover:shadow transition-all rounded-lg font-medium group bg-white'
                              onClick={() => {
                                const maxY = Math.max(
                                  ...gridPositions.map((p) => p.y + p.h),
                                  0,
                                );
                                const maxId = Math.max(
                                  0,
                                  ...gridPositions.map((p) => Number(p.i) || 0),
                                );
                                setGridPositions([
                                  ...gridPositions,
                                  {
                                    i: String(maxId + 1),
                                    x: 0,
                                    y: maxY,
                                    w: 12,
                                    h: 1,
                                    minH: 1,
                                    isDividerWidget: true,
                                    dividerColor: '#e2e8f0',
                                    dividerThickness: 2,
                                    dividerStyle: 'solid',
                                  },
                                ]);
                              }}
                            >
                              <span className='ml-2 text-[13px] text-slate-600 group-hover:text-slate-800 transition-colors'>
                                Divider Line
                              </span>
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  ),
                },
                {
                  key: 'design',
                  label: 'Design',
                  children: (
                    <div className='w-full flex flex-col gap-5 pt-2 pb-4'>
                      {(selectedElement === 'dashboard' ||
                        (selectedElement !== 'header' &&
                          !gridPositions.find((p) => p.i === selectedElement)
                            ?.isTextWidget)) && (
                        <>
                          {/* Theme & Background */}
                          <div className='flex flex-col gap-3 bg-white p-3 rounded-lg border border-slate-200 shadow-sm'>
                            <h3 className='text-sm font-bold text-slate-800 border-b border-slate-100 pb-2 flex items-center gap-2'>
                              <BiColorFill className='text-indigo-500' /> Theme
                              & Background
                            </h3>

                            <div className='flex flex-col gap-1.5'>
                              <label className='text-xs font-semibold text-slate-600'>
                                Dashboard Background Color
                              </label>
                              <ColorPicker
                                value={dashboardBgColor}
                                onChange={(color) =>
                                  setDashboardBgColor(color.toHexString())
                                }
                                showText
                                className='w-full justify-start'
                              />
                            </div>

                            <div className='flex flex-col gap-1.5'>
                              <label className='text-xs font-semibold text-slate-600'>
                                Background Image Set
                              </label>
                              <Select
                                size='middle'
                                className='w-full'
                                value={dashboardBgImage}
                                onChange={setDashboardBgImage}
                                allowClear
                                placeholder='Select a background image'
                                options={[
                                  { label: 'None', value: '' },
                                  {
                                    label: 'Abstract Wave',
                                    value:
                                      'https://images.unsplash.com/photo-1557682250-33bd709cbe85?ixlib=rb-4.0.3&auto=format&fit=crop&w=1920&q=80',
                                  },
                                  {
                                    label: 'Dark Hexagons',
                                    value:
                                      'https://images.unsplash.com/photo-1518770660439-4636190af475?ixlib=rb-4.0.3&auto=format&fit=crop&w=1920&q=80',
                                  },
                                  {
                                    label: 'Soft Gradient',
                                    value:
                                      'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?ixlib=rb-4.0.3&auto=format&fit=crop&w=1920&q=80',
                                  },
                                  {
                                    label: 'Tech Nodes',
                                    value:
                                      'https://images.unsplash.com/photo-1451187580459-43490279c0fa?ixlib=rb-4.0.3&auto=format&fit=crop&w=1920&q=80',
                                  },
                                ]}
                              />
                            </div>
                            <div className='flex items-center justify-between mt-2 pt-3 border-t border-slate-100'>
                              <h3 className='text-sm font-bold text-slate-800'>
                                Preset Theme
                              </h3>
                              <Switch
                                size='small'
                                checked={usePresetTheme}
                                onChange={(checked) => {
                                  setUsePresetTheme(checked);
                                  if (checked && !dashboardPresetTheme) {
                                    setDashboardPresetTheme('corporate');
                                    applyPresetTheme('corporate');
                                  }
                                }}
                              />
                            </div>

                            {usePresetTheme && (
                              <div className='flex flex-col gap-1.5 mt-1'>
                                <label className='text-xs font-semibold text-slate-600'>
                                  Select Preset
                                </label>
                                <Select
                                  className='w-full'
                                  size='small'
                                  value={dashboardPresetTheme}
                                  onChange={(val) => {
                                    setDashboardPresetTheme(val);
                                    applyPresetTheme(val);
                                  }}
                                  options={DASHBOARD_PRESETS.map((p) => ({
                                    value: p.id,
                                    label: (
                                      <div className='flex items-center justify-between gap-2'>
                                        <span className='font-medium text-xs'>
                                          {p.name}
                                        </span>
                                        <div className='flex gap-0.5'>
                                          {p.colors
                                            .slice(0, 3)
                                            .map((c, idx) => (
                                              <span
                                                key={idx}
                                                className='w-2.5 h-2.5 rounded-full inline-block border border-black/10'
                                                style={{ backgroundColor: c }}
                                              />
                                            ))}
                                        </div>
                                      </div>
                                    ),
                                  }))}
                                />
                              </div>
                            )}
                          </div>
                        </>
                      )}
                      {(selectedElement === 'header' ||
                        selectedElement === 'dashboard') && (
                        <>
                          {/* Header Configuration */}
                          <div className='flex flex-col gap-3 bg-white p-3 rounded-lg border border-slate-200 shadow-sm'>
                            <div className='flex items-center justify-between border-b border-slate-100 pb-2'>
                              <h3 className='text-sm font-bold text-slate-800 flex items-center gap-2'>
                                <BiHeading className='text-indigo-500' /> Header
                                Configuration
                              </h3>
                              <Popover
                                trigger='hover'
                                placement='left'
                                title={
                                  <span className='text-xs font-bold text-slate-600 uppercase tracking-wider'>
                                    Styling Options
                                  </span>
                                }
                                content={
                                  <div className='flex flex-col gap-3 w-72 pt-1'>
                                    {/* Row 1: Font Family + Font Size */}
                                    <div className='grid grid-cols-2 gap-2'>
                                      <div className='flex flex-col gap-1'>
                                        <label className='text-[11px] font-semibold text-slate-500 uppercase tracking-wide'>
                                          Font Family
                                        </label>
                                        <Select
                                          size='small'
                                          className='w-full'
                                          value={dashboardHeaderFontFamily}
                                          onChange={
                                            setDashboardHeaderFontFamily
                                          }
                                          options={[
                                            { label: 'Inter', value: 'Inter' },
                                            {
                                              label: 'Roboto',
                                              value: 'Roboto',
                                            },
                                            { label: 'Arial', value: 'Arial' },
                                            {
                                              label: 'Georgia',
                                              value: 'Georgia',
                                            },
                                            {
                                              label: 'Verdana',
                                              value: 'Verdana',
                                            },
                                            {
                                              label: 'Courier New',
                                              value: 'Courier New',
                                            },
                                            {
                                              label: 'Poppins',
                                              value: 'Poppins',
                                            },
                                            {
                                              label: 'Montserrat',
                                              value: 'Montserrat',
                                            },
                                          ]}
                                        />
                                      </div>
                                      <div className='flex flex-col gap-1'>
                                        <label className='text-[11px] font-semibold text-slate-500 uppercase tracking-wide'>
                                          Font Size
                                        </label>
                                        <Select
                                          size='small'
                                          className='w-full'
                                          value={dashboardHeaderFontSize}
                                          onChange={(v) =>
                                            setDashboardHeaderFontSize(v || 20)
                                          }
                                          options={[
                                            14, 16, 18, 20, 22, 24, 28, 32, 36,
                                            40, 48,
                                          ].map((s) => ({
                                            label: `${s}px`,
                                            value: s,
                                          }))}
                                        />
                                      </div>
                                    </div>

                                    {/* Row 2: Style + Align + Title Color */}
                                    <div className='flex items-end justify-between gap-2'>
                                      <div className='flex flex-col gap-1'>
                                        <label className='text-[11px] font-semibold text-slate-500 uppercase tracking-wide'>
                                          Style
                                        </label>
                                        <div className='flex'>
                                          <button
                                            type='button'
                                            className={`w-8 h-8 flex items-center justify-center border text-sm font-bold rounded-l-md transition-colors ${dashboardHeaderFontWeight === 'bold' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'}`}
                                            onClick={() =>
                                              setDashboardHeaderFontWeight(
                                                (v) =>
                                                  v === 'bold'
                                                    ? 'normal'
                                                    : 'bold',
                                              )
                                            }
                                          >
                                            B
                                          </button>
                                          <button
                                            type='button'
                                            className={`w-8 h-8 flex items-center justify-center border-t border-b border-r text-sm italic rounded-r-md transition-colors ${dashboardHeaderFontStyle === 'italic' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'}`}
                                            onClick={() =>
                                              setDashboardHeaderFontStyle(
                                                (v) =>
                                                  v === 'italic'
                                                    ? 'normal'
                                                    : 'italic',
                                              )
                                            }
                                          >
                                            I
                                          </button>
                                        </div>
                                      </div>
                                      <div className='flex flex-col gap-1'>
                                        <label className='text-[11px] font-semibold text-slate-500 uppercase tracking-wide'>
                                          Align
                                        </label>
                                        <div className='flex'>
                                          {(
                                            [
                                              ['flex-start', 'left'],
                                              ['center', 'center'],
                                              ['flex-end', 'right'],
                                            ] as const
                                          ).map(([val, label], idx) => (
                                            <button
                                              key={val}
                                              type='button'
                                              className={`w-8 h-8 flex items-center justify-center border text-slate-600 transition-colors ${idx === 0 ? 'rounded-l-md' : idx === 2 ? 'rounded-r-md border-l-0' : 'border-l-0'} ${dashboardHeaderAlignment === val ? 'bg-primary text-white border-primary' : 'bg-white border-slate-300 hover:bg-slate-50'}`}
                                              onClick={() =>
                                                setDashboardHeaderAlignment(val)
                                              }
                                            >
                                              {label === 'left' && (
                                                <svg
                                                  className='w-3.5 h-3.5'
                                                  fill='currentColor'
                                                  viewBox='0 0 20 20'
                                                >
                                                  <path
                                                    fillRule='evenodd'
                                                    d='M2 4h16v2H2V4zm0 4h10v2H2V8zm0 4h16v2H2v-2zm0 4h10v2H2v-2z'
                                                    clipRule='evenodd'
                                                  />
                                                </svg>
                                              )}
                                              {label === 'center' && (
                                                <svg
                                                  className='w-3.5 h-3.5'
                                                  fill='currentColor'
                                                  viewBox='0 0 20 20'
                                                >
                                                  <path
                                                    fillRule='evenodd'
                                                    d='M2 4h16v2H2V4zm3 4h10v2H5V8zm-3 4h16v2H2v-2zm3 4h10v2H5v-2z'
                                                    clipRule='evenodd'
                                                  />
                                                </svg>
                                              )}
                                              {label === 'right' && (
                                                <svg
                                                  className='w-3.5 h-3.5'
                                                  fill='currentColor'
                                                  viewBox='0 0 20 20'
                                                >
                                                  <path
                                                    fillRule='evenodd'
                                                    d='M2 4h16v2H2V4zm6 4h10v2H8V8zm-6 4h16v2H2v-2zm6 4h10v2H8v-2z'
                                                    clipRule='evenodd'
                                                  />
                                                </svg>
                                              )}
                                            </button>
                                          ))}
                                        </div>
                                      </div>
                                      <div className='flex flex-col gap-1'>
                                        <label className='text-[11px] font-semibold text-slate-500 uppercase tracking-wide'>
                                          Color
                                        </label>
                                        <div className='flex items-center gap-1'>
                                          <span className='text-[10px] font-mono text-slate-500'>
                                            {dashboardHeaderColor}
                                          </span>
                                          <ColorPicker
                                            size='small'
                                            value={dashboardHeaderColor}
                                            onChange={(c) =>
                                              setDashboardHeaderColor(
                                                c.toHexString(),
                                              )
                                            }
                                          />
                                        </div>
                                      </div>
                                    </div>
                                    {/* Row 3: Subtitle */}
                                    <div className='border-t border-slate-100 pt-2 flex flex-col gap-2'>
                                      <span className='text-[11px] font-semibold text-slate-500 uppercase tracking-wide'>
                                        Subtitle
                                      </span>
                                      <div className='grid grid-cols-2 gap-2 mb-2'>
                                        <div className='flex flex-col gap-1'>
                                          <label className='text-[11px] font-semibold text-slate-500 uppercase tracking-wide'>
                                            Style
                                          </label>
                                          <div className='flex'>
                                            <button
                                              type='button'
                                              className={`w-8 h-8 flex items-center justify-center border text-sm font-bold rounded-l-md transition-colors ${dashboardSubtitleFontWeight === 'bold' ? 'bg-primary text-white border-primary' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'}`}
                                              onClick={() =>
                                                setDashboardSubtitleFontWeight(
                                                  (v) =>
                                                    v === 'bold'
                                                      ? 'normal'
                                                      : 'bold',
                                                )
                                              }
                                            >
                                              B
                                            </button>
                                            <button
                                              type='button'
                                              className={`w-8 h-8 flex items-center justify-center border-t border-b border-r text-sm italic rounded-r-md transition-colors ${dashboardSubtitleFontStyle === 'italic' ? 'bg-primary text-white border-primary' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'}`}
                                              onClick={() =>
                                                setDashboardSubtitleFontStyle(
                                                  (v) =>
                                                    v === 'italic'
                                                      ? 'normal'
                                                      : 'italic',
                                                )
                                              }
                                            >
                                              I
                                            </button>
                                          </div>
                                        </div>
                                        <div className='flex flex-col gap-1'>
                                          <label className='text-[11px] font-semibold text-slate-500 uppercase tracking-wide'>
                                            Align
                                          </label>
                                          <div className='flex'>
                                            {(
                                              [
                                                ['left', 'left'],
                                                ['center', 'center'],
                                                ['right', 'right'],
                                              ] as const
                                            ).map(([val, label], idx) => (
                                              <button
                                                key={val}
                                                type='button'
                                                className={`w-8 h-8 flex items-center justify-center border text-slate-600 transition-colors ${idx === 0 ? 'rounded-l-md' : idx === 2 ? 'rounded-r-md border-l-0' : 'border-l-0'} ${dashboardSubtitleAlignment === val ? 'bg-primary text-white border-primary' : 'bg-white border-slate-300 hover:bg-slate-50'}`}
                                                onClick={() =>
                                                  setDashboardSubtitleAlignment(
                                                    val,
                                                  )
                                                }
                                              >
                                                {label === 'left' && (
                                                  <svg
                                                    className='w-3.5 h-3.5'
                                                    fill='currentColor'
                                                    viewBox='0 0 20 20'
                                                  >
                                                    <path
                                                      fillRule='evenodd'
                                                      d='M2 4h16v2H2V4zm0 4h10v2H2V8zm0 4h16v2H2v-2zm0 4h10v2H2v-2z'
                                                      clipRule='evenodd'
                                                    />
                                                  </svg>
                                                )}
                                                {label === 'center' && (
                                                  <svg
                                                    className='w-3.5 h-3.5'
                                                    fill='currentColor'
                                                    viewBox='0 0 20 20'
                                                  >
                                                    <path
                                                      fillRule='evenodd'
                                                      d='M2 4h16v2H2V4zm3 4h10v2H5V8zm-3 4h16v2H2v-2zm3 4h10v2H5v-2z'
                                                      clipRule='evenodd'
                                                    />
                                                  </svg>
                                                )}
                                                {label === 'right' && (
                                                  <svg
                                                    className='w-3.5 h-3.5'
                                                    fill='currentColor'
                                                    viewBox='0 0 20 20'
                                                  >
                                                    <path
                                                      fillRule='evenodd'
                                                      d='M2 4h16v2H2V4zm6 4h10v2H8V8zm-6 4h16v2H2v-2zm6 4h10v2H8v-2z'
                                                      clipRule='evenodd'
                                                    />
                                                  </svg>
                                                )}
                                              </button>
                                            ))}
                                          </div>
                                        </div>
                                      </div>
                                      <div className='grid grid-cols-2 gap-2'>
                                        <div className='flex flex-col gap-1'>
                                          <label className='text-[11px] font-semibold text-slate-500 uppercase tracking-wide'>
                                            Size
                                          </label>
                                          <Select
                                            size='small'
                                            className='w-full'
                                            value={dashboardSubtitleFontSize}
                                            onChange={(v) =>
                                              setDashboardSubtitleFontSize(
                                                v || 14,
                                              )
                                            }
                                            options={[
                                              10, 11, 12, 13, 14, 15, 16, 18,
                                              20,
                                            ].map((s) => ({
                                              label: `${s}px`,
                                              value: s,
                                            }))}
                                          />
                                        </div>
                                        <div className='flex flex-col gap-1'>
                                          <label className='text-[11px] font-semibold text-slate-500 uppercase tracking-wide'>
                                            Color
                                          </label>
                                          <div className='flex items-center gap-1'>
                                            <span className='text-[10px] font-mono text-slate-500'>
                                              {dashboardSubtitleColor}
                                            </span>
                                            <ColorPicker
                                              size='small'
                                              value={dashboardSubtitleColor}
                                              onChange={(c) =>
                                                setDashboardSubtitleColor(
                                                  c.toHexString(),
                                                )
                                              }
                                            />
                                          </div>
                                        </div>
                                      </div>
                                    </div>

                                    {/* Row 4: Background */}
                                    <div className='flex flex-col gap-1'>
                                      <label className='text-[11px] font-semibold text-slate-500 uppercase tracking-wide'>
                                        Background
                                      </label>
                                      <div className='flex items-center gap-2'>
                                        <ColorPicker
                                          size='small'
                                          value={dashboardHeaderBgColor}
                                          onChange={(c) =>
                                            setDashboardHeaderBgColor(
                                              c.toRgbString(),
                                            )
                                          }
                                        />
                                        <span className='text-xs font-mono text-slate-500'>
                                          {dashboardHeaderBgColor}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                }
                              >
                                <Button
                                  type='text'
                                  icon={
                                    <BiCog className='text-slate-400 hover:text-indigo-500 text-lg' />
                                  }
                                  size='small'
                                  className='h-6 w-6 p-0 flex items-center justify-center'
                                />
                              </Popover>
                            </div>

                            <div className='flex flex-col gap-1.5'>
                              <label className='text-xs font-semibold text-slate-600'>
                                Header Title
                              </label>
                              <Input
                                size='middle'
                                placeholder='Dashboard Header Title'
                                value={dashboardHeader}
                                onChange={(e) =>
                                  setDashboardHeader(e.target.value)
                                }
                                className='rounded-md'
                              />
                            </div>

                            <div className='flex flex-col gap-1.5'>
                              <label className='text-xs font-semibold text-slate-600'>
                                Header Subtitle
                              </label>
                              <Input
                                size='middle'
                                placeholder='Optional Subtitle'
                                value={dashboardSubtitle}
                                onChange={(e) =>
                                  setDashboardSubtitle(e.target.value)
                                }
                                className='rounded-md'
                              />
                            </div>
                          </div>

                          {/* Logo & Icon */}
                          <div className='flex flex-col gap-3 bg-white p-3 rounded-lg border border-slate-200 shadow-sm'>
                            <h3 className='text-sm font-bold text-slate-800 border-b border-slate-100 pb-2 flex items-center gap-2'>
                              <BiImageAlt className='text-indigo-500' /> Logo &
                              Icon
                            </h3>

                            <div className='flex flex-col gap-1.5'>
                              <label className='text-xs font-semibold text-slate-600'>
                                Dashboard Icon
                              </label>
                              <Select
                                size='middle'
                                className='w-full'
                                value={dashboardIcon}
                                onChange={setDashboardIcon}
                                options={[
                                  { label: 'Layout Icon', value: 'BiLayout' },
                                  { label: 'Chart Icon', value: 'BiChart' },
                                  { label: 'Table Icon', value: 'BiTable' },
                                  {
                                    label: 'Line Chart Icon',
                                    value: 'BiLineChart',
                                  },
                                  {
                                    label: 'Dashboard Icon',
                                    value: 'BiTachometer',
                                  },
                                  { label: 'Grid Icon', value: 'BiGridAlt' },
                                  {
                                    label: 'Pie Chart Icon',
                                    value: 'BiPieChart',
                                  },
                                  {
                                    label: 'Bar Chart Icon',
                                    value: 'BiBarChart',
                                  },
                                ]}
                              />
                            </div>

                            <div className='flex flex-col gap-1.5'>
                              <div className='flex items-center justify-between'>
                                <label className='text-xs font-semibold text-slate-600'>
                                  Custom Logo
                                </label>
                                {dashboardLogoUrl && (
                                  <Button
                                    type='text'
                                    size='small'
                                    danger
                                    className='text-[10px] h-5 py-0 px-1'
                                    onClick={() => setDashboardLogoUrl('')}
                                  >
                                    Remove
                                  </Button>
                                )}
                              </div>
                              {!dashboardLogoUrl ? (
                                <Upload
                                  accept='image/*'
                                  showUploadList={false}
                                  beforeUpload={(file) => {
                                    const reader = new FileReader();
                                    reader.onload = async (e) => {
                                      const base64 = e.target?.result as string;
                                      try {
                                        const res = await uploadLogo({
                                          variables: {
                                            workspace_id: Number(workspaceId),
                                            file_name: file.name,
                                            base64,
                                            content_type:
                                              file.type || 'image/png',
                                          },
                                        });
                                        if (
                                          res.data?.uploadWorkspaceLogo?.success
                                        ) {
                                          setDashboardLogoUrl(
                                            res.data.uploadWorkspaceLogo.path,
                                          );
                                        } else {
                                          message.error(
                                            res.data?.uploadWorkspaceLogo
                                              ?.message ||
                                              'Failed to upload logo',
                                          );
                                        }
                                      } catch (err: any) {
                                        message.error('Failed to upload logo');
                                      }
                                    };
                                    reader.readAsDataURL(file);
                                    return false; // Prevent default upload behavior
                                  }}
                                >
                                  <Button
                                    icon={<BiUpload />}
                                    size='middle'
                                    className='w-full text-xs'
                                    loading={uploadingLogo}
                                  >
                                    Upload Logo
                                  </Button>
                                </Upload>
                              ) : (
                                <div className='flex flex-col gap-3 mt-1 border border-slate-100 rounded-md p-2 bg-slate-50'>
                                  <div className='w-full h-16 border border-dashed border-slate-300 rounded flex items-center justify-center p-1 bg-white'>
                                    <img
                                      src={getLogoUrl(dashboardLogoUrl)}
                                      alt='Logo Preview'
                                      className='max-w-full max-h-full object-contain'
                                    />
                                  </div>
                                  <div className='flex flex-col gap-2'>
                                    <div className='flex items-center gap-2'>
                                      <span className='text-[10px] text-slate-500 font-medium w-8'>
                                        Width
                                      </span>
                                      <Slider
                                        className='flex-1 m-0'
                                        min={20}
                                        max={400}
                                        value={dashboardLogoWidth}
                                        onChange={setDashboardLogoWidth}
                                      />
                                    </div>
                                    <div className='flex items-center gap-2'>
                                      <span className='text-[10px] text-slate-500 font-medium w-8'>
                                        Height
                                      </span>
                                      <Slider
                                        className='flex-1 m-0'
                                        min={20}
                                        max={120}
                                        value={dashboardLogoSize}
                                        onChange={setDashboardLogoSize}
                                      />
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>

                            <div className='flex flex-col gap-1.5 mt-1'>
                              <label className='text-xs font-semibold text-slate-600'>
                                Logo Alignment
                              </label>
                              <Radio.Group
                                value={dashboardLogoAlignment}
                                onChange={(e) =>
                                  setDashboardLogoAlignment(e.target.value)
                                }
                                className='flex w-full'
                                size='middle'
                              >
                                <Radio.Button
                                  value='flex-start'
                                  className='flex-1 text-center px-1'
                                >
                                  Left
                                </Radio.Button>
                                <Radio.Button
                                  value='center'
                                  className='flex-1 text-center px-1'
                                >
                                  Center
                                </Radio.Button>
                                <Radio.Button
                                  value='flex-end'
                                  className='flex-1 text-center px-1'
                                >
                                  Right
                                </Radio.Button>
                              </Radio.Group>
                            </div>
                          </div>

                          {/* Advanced */}
                          <div className='flex flex-col gap-2 bg-white p-3 rounded-lg border border-slate-200 shadow-sm'>
                            <div className='flex items-center justify-between'>
                              <h3 className='text-sm font-bold text-slate-800'>
                                Live Clock
                              </h3>
                              <Switch
                                size='small'
                                checked={dashboardShowClock}
                                onChange={setDashboardShowClock}
                              />
                            </div>
                            {dashboardShowClock && (
                              <div className='flex flex-col gap-3 mt-1 border-t border-slate-100 pt-3'>
                                <div className='flex flex-col gap-1.5'>
                                  <label className='text-[11px] font-semibold text-slate-600'>
                                    Time Format
                                  </label>
                                  <Radio.Group
                                    value={dashboardClockFormat}
                                    onChange={(e) =>
                                      setDashboardClockFormat(e.target.value)
                                    }
                                    className='flex w-full'
                                    size='small'
                                  >
                                    <Radio.Button
                                      value='12h'
                                      className='flex-1 text-center'
                                    >
                                      12-Hour
                                    </Radio.Button>
                                    <Radio.Button
                                      value='24h'
                                      className='flex-1 text-center'
                                    >
                                      24-Hour
                                    </Radio.Button>
                                  </Radio.Group>
                                </div>
                                <div className='flex flex-col gap-1.5'>
                                  <label className='text-[11px] font-semibold text-slate-600'>
                                    Timezone
                                  </label>
                                  <Select
                                    size='small'
                                    value={dashboardClockTimezone}
                                    onChange={setDashboardClockTimezone}
                                    className='w-full'
                                    options={[
                                      { label: 'Local Time', value: 'local' },
                                      { label: 'UTC', value: 'UTC' },
                                      {
                                        label: 'India (IST)',
                                        value: 'Asia/Kolkata',
                                      },
                                      {
                                        label: 'UK (GMT/BST)',
                                        value: 'Europe/London',
                                      },
                                      {
                                        label: 'US Eastern (EST/EDT)',
                                        value: 'America/New_York',
                                      },
                                      {
                                        label: 'US Central (CST/CDT)',
                                        value: 'America/Chicago',
                                      },
                                      {
                                        label: 'US Pacific (PST/PDT)',
                                        value: 'America/Los_Angeles',
                                      },
                                      {
                                        label: 'Australia Sydney',
                                        value: 'Australia/Sydney',
                                      },
                                      {
                                        label: 'Japan (JST)',
                                        value: 'Asia/Tokyo',
                                      },
                                      {
                                        label: 'Dubai (GST)',
                                        value: 'Asia/Dubai',
                                      },
                                      {
                                        label: 'Singapore (SGT)',
                                        value: 'Asia/Singapore',
                                      },
                                      {
                                        label: 'Europe Central',
                                        value: 'Europe/Paris',
                                      },
                                    ]}
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        </>
                      )}
                      {selectedElement !== 'dashboard' &&
                        selectedElement !== 'header' &&
                        gridPositions.find((p) => p.i === selectedElement)
                          ?.isTextWidget &&
                        (() => {
                          const panelKey = selectedElement;
                          const panelItem = gridPositions.find(
                            (p) => p.i === panelKey,
                          );
                          if (!panelItem) return null;
                          return (
                            <div className='flex flex-col gap-3 bg-white p-3 rounded-lg border border-slate-200 shadow-sm'>
                              <h3 className='text-sm font-bold text-slate-800 border-b border-slate-100 pb-2 flex items-center gap-2'>
                                <BiColorFill className='text-indigo-500' /> Text
                                Panel Styling
                              </h3>

                              {/* Row 1: Font Family + Font Size */}
                              <div className='grid grid-cols-2 gap-2'>
                                <div className='flex flex-col gap-1'>
                                  <label className='text-[11px] font-semibold text-slate-500 uppercase tracking-wide'>
                                    Font Family
                                  </label>
                                  <Select
                                    size='small'
                                    className='w-full'
                                    value={panelItem.fontFamily || 'Inter'}
                                    onChange={(v) =>
                                      setGridPositions((prev: any[]) =>
                                        prev.map((p: any) =>
                                          p.i === panelKey
                                            ? { ...p, fontFamily: v }
                                            : p,
                                        ),
                                      )
                                    }
                                    options={[
                                      { label: 'Inter', value: 'Inter' },
                                      { label: 'Roboto', value: 'Roboto' },
                                      { label: 'Arial', value: 'Arial' },
                                      { label: 'Georgia', value: 'Georgia' },
                                      { label: 'Verdana', value: 'Verdana' },
                                      {
                                        label: 'Courier New',
                                        value: 'Courier New',
                                      },
                                      {
                                        label: 'Times New Roman',
                                        value: 'Times New Roman',
                                      },
                                      {
                                        label: 'Trebuchet MS',
                                        value: 'Trebuchet MS',
                                      },
                                      { label: 'Poppins', value: 'Poppins' },
                                      {
                                        label: 'Montserrat',
                                        value: 'Montserrat',
                                      },
                                    ]}
                                  />
                                </div>
                                <div className='flex flex-col gap-1'>
                                  <label className='text-[11px] font-semibold text-slate-500 uppercase tracking-wide'>
                                    Font Size
                                  </label>
                                  <Select
                                    size='small'
                                    className='w-full'
                                    value={panelItem.fontSize || 16}
                                    onChange={(v) =>
                                      setGridPositions((prev: any[]) =>
                                        prev.map((p: any) =>
                                          p.i === panelKey
                                            ? { ...p, fontSize: v }
                                            : p,
                                        ),
                                      )
                                    }
                                    options={[
                                      10, 11, 12, 13, 14, 15, 16, 18, 20, 22,
                                      24, 28, 32, 36, 40, 48,
                                    ].map((s) => ({
                                      label: `${s}px`,
                                      value: s,
                                    }))}
                                  />
                                </div>
                              </div>

                              {/* Row 2: Style + Align + Color */}
                              <div className='flex items-end justify-between gap-2'>
                                {/* Style: Bold + Italic */}
                                <div className='flex flex-col gap-1'>
                                  <label className='text-[11px] font-semibold text-slate-500 uppercase tracking-wide'>
                                    Style
                                  </label>
                                  <div className='flex'>
                                    <button
                                      type='button'
                                      className={`w-8 h-8 flex items-center justify-center border text-sm font-bold rounded-l-md transition-colors ${
                                        panelItem.fontWeight === 'bold'
                                          ? 'bg-primary text-white border-primary'
                                          : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                                      }`}
                                      title='Bold'
                                      onClick={() =>
                                        setGridPositions((prev: any[]) =>
                                          prev.map((p: any) =>
                                            p.i === panelKey
                                              ? {
                                                  ...p,
                                                  fontWeight:
                                                    p.fontWeight === 'bold'
                                                      ? '400'
                                                      : 'bold',
                                                }
                                              : p,
                                          ),
                                        )
                                      }
                                    >
                                      B
                                    </button>
                                    <button
                                      type='button'
                                      className={`w-8 h-8 flex items-center justify-center border-t border-b border-r text-sm italic rounded-r-md transition-colors ${
                                        panelItem.fontStyle === 'italic'
                                          ? 'bg-primary text-white border-primary'
                                          : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                                      }`}
                                      title='Italic'
                                      onClick={() =>
                                        setGridPositions((prev: any[]) =>
                                          prev.map((p: any) =>
                                            p.i === panelKey
                                              ? {
                                                  ...p,
                                                  fontStyle:
                                                    p.fontStyle === 'italic'
                                                      ? 'normal'
                                                      : 'italic',
                                                }
                                              : p,
                                          ),
                                        )
                                      }
                                    >
                                      I
                                    </button>
                                  </div>
                                </div>

                                {/* Align */}
                                <div className='flex flex-col gap-1'>
                                  <label className='text-[11px] font-semibold text-slate-500 uppercase tracking-wide'>
                                    Align
                                  </label>
                                  <div className='flex'>
                                    {(['left', 'center', 'right'] as const).map(
                                      (align, idx) => (
                                        <button
                                          key={align}
                                          type='button'
                                          className={`w-8 h-8 flex items-center justify-center border text-slate-600 transition-colors ${
                                            idx === 0
                                              ? 'rounded-l-md'
                                              : idx === 2
                                                ? 'rounded-r-md border-l-0'
                                                : 'border-l-0'
                                          } ${
                                            (panelItem.textAlign ||
                                              'center') === align
                                              ? 'bg-primary text-white border-primary'
                                              : 'bg-white border-slate-300 hover:bg-slate-50'
                                          }`}
                                          title={
                                            align.charAt(0).toUpperCase() +
                                            align.slice(1)
                                          }
                                          onClick={() =>
                                            setGridPositions((prev: any[]) =>
                                              prev.map((p: any) =>
                                                p.i === panelKey
                                                  ? { ...p, textAlign: align }
                                                  : p,
                                              ),
                                            )
                                          }
                                        >
                                          {align === 'left' && (
                                            <svg
                                              className='w-3.5 h-3.5'
                                              fill='currentColor'
                                              viewBox='0 0 20 20'
                                            >
                                              <path
                                                fillRule='evenodd'
                                                d='M2 4h16v2H2V4zm0 4h10v2H2V8zm0 4h16v2H2v-2zm0 4h10v2H2v-2z'
                                                clipRule='evenodd'
                                              />
                                            </svg>
                                          )}
                                          {align === 'center' && (
                                            <svg
                                              className='w-3.5 h-3.5'
                                              fill='currentColor'
                                              viewBox='0 0 20 20'
                                            >
                                              <path
                                                fillRule='evenodd'
                                                d='M2 4h16v2H2V4zm3 4h10v2H5V8zm-3 4h16v2H2v-2zm3 4h10v2H5v-2z'
                                                clipRule='evenodd'
                                              />
                                            </svg>
                                          )}
                                          {align === 'right' && (
                                            <svg
                                              className='w-3.5 h-3.5'
                                              fill='currentColor'
                                              viewBox='0 0 20 20'
                                            >
                                              <path
                                                fillRule='evenodd'
                                                d='M2 4h16v2H2V4zm6 4h10v2H8V8zm-6 4h16v2H2v-2zm6 4h10v2H8v-2z'
                                                clipRule='evenodd'
                                              />
                                            </svg>
                                          )}
                                        </button>
                                      ),
                                    )}
                                  </div>
                                </div>

                                {/* Text Color */}
                                <div className='flex flex-col gap-1'>
                                  <label className='text-[11px] font-semibold text-slate-500 uppercase tracking-wide'>
                                    Color
                                  </label>
                                  <div className='flex items-center gap-1.5'>
                                    <span className='text-xs font-mono text-slate-500'>
                                      {panelItem.textColor || '#334155'}
                                    </span>
                                    <ColorPicker
                                      size='small'
                                      value={
                                        panelItem.textColor ||
                                        (isDashboardDarkTheme
                                          ? '#cdd9e5'
                                          : '#334155')
                                      }
                                      onChange={(c) =>
                                        setGridPositions((prev: any[]) =>
                                          prev.map((p: any) =>
                                            p.i === panelKey
                                              ? {
                                                  ...p,
                                                  textColor: c.toHexString(),
                                                }
                                              : p,
                                          ),
                                        )
                                      }
                                    />
                                  </div>
                                </div>
                              </div>

                              {/* Row 3: Background Color */}
                              <div className='flex flex-col gap-1'>
                                <label className='text-[11px] font-semibold text-slate-500 uppercase tracking-wide'>
                                  Background Color
                                </label>
                                <div className='flex items-center gap-2'>
                                  <ColorPicker
                                    size='small'
                                    value={panelItem.bgColor || 'transparent'}
                                    onChange={(c) =>
                                      setGridPositions((prev: any[]) =>
                                        prev.map((p: any) =>
                                          p.i === panelKey
                                            ? { ...p, bgColor: c.toHexString() }
                                            : p,
                                        ),
                                      )
                                    }
                                  />
                                  <span className='text-xs font-mono bg-white border border-slate-200 rounded px-1.5 py-0.5 text-slate-500'>
                                    {panelItem.bgColor || 'transparent'}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })()}

                      {/* Image Widget Config */}
                      {selectedElement !== 'dashboard' &&
                        selectedElement !== 'header' &&
                        gridPositions.find((p) => p.i === selectedElement)
                          ?.isImageWidget &&
                        (() => {
                          const panelKey = selectedElement;
                          const panelItem = gridPositions.find(
                            (p) => p.i === panelKey,
                          );
                          if (!panelItem) return null;
                          return (
                            <div className='flex flex-col gap-3 bg-white p-3 rounded-lg border border-slate-200 shadow-sm'>
                              <h3 className='text-sm font-bold text-slate-800 border-b border-slate-100 pb-2 flex items-center gap-2'>
                                <BiImage className='text-indigo-500' /> Image
                                Settings
                              </h3>
                              <div className='flex flex-col gap-1'>
                                <label className='text-[11px] font-semibold text-slate-500 uppercase tracking-wide'>
                                  Upload Image
                                </label>
                                {!panelItem.imageUrl ? (
                                  <Upload
                                    accept='image/*'
                                    showUploadList={false}
                                    beforeUpload={(file) => {
                                      const reader = new FileReader();
                                      reader.onload = async (e) => {
                                        const base64 = e.target
                                          ?.result as string;
                                        try {
                                          const res = await uploadLogo({
                                            variables: {
                                              workspace_id: Number(workspaceId),
                                              file_name: file.name,
                                              base64,
                                              content_type:
                                                file.type || 'image/png',
                                            },
                                          });
                                          if (
                                            res.data?.uploadWorkspaceLogo
                                              ?.success
                                          ) {
                                            setGridPositions((prev: any[]) =>
                                              prev.map((p: any) =>
                                                p.i === panelKey
                                                  ? {
                                                      ...p,
                                                      imageUrl:
                                                        res.data
                                                          .uploadWorkspaceLogo
                                                          .path,
                                                    }
                                                  : p,
                                              ),
                                            );
                                          } else {
                                            message.error(
                                              res.data?.uploadWorkspaceLogo
                                                ?.message ||
                                                'Failed to upload image',
                                            );
                                          }
                                        } catch (err: any) {
                                          message.error(
                                            'Failed to upload image',
                                          );
                                        }
                                      };
                                      reader.readAsDataURL(file);
                                      return false;
                                    }}
                                  >
                                    <Button
                                      icon={<BiUpload />}
                                      size='middle'
                                      className='w-full text-xs'
                                      loading={uploadingLogo}
                                    >
                                      Upload Image
                                    </Button>
                                  </Upload>
                                ) : (
                                  <div className='flex flex-col gap-2'>
                                    <div className='w-full h-24 border border-dashed border-slate-300 rounded flex items-center justify-center p-1 bg-slate-50'>
                                      <img
                                        src={panelItem.imageUrl}
                                        alt='Preview'
                                        className='max-w-full max-h-full object-contain'
                                      />
                                    </div>
                                    <Button
                                      type='text'
                                      size='small'
                                      danger
                                      className='text-[10px]'
                                      onClick={() =>
                                        setGridPositions((prev: any[]) =>
                                          prev.map((p: any) =>
                                            p.i === panelKey
                                              ? { ...p, imageUrl: '' }
                                              : p,
                                          ),
                                        )
                                      }
                                    >
                                      Remove Image
                                    </Button>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })()}

                      {/* Divider Widget Config */}
                      {selectedElement !== 'dashboard' &&
                        selectedElement !== 'header' &&
                        gridPositions.find((p) => p.i === selectedElement)
                          ?.isDividerWidget &&
                        (() => {
                          const panelKey = selectedElement;
                          const panelItem = gridPositions.find(
                            (p) => p.i === panelKey,
                          );
                          if (!panelItem) return null;
                          return (
                            <div className='flex flex-col gap-3 bg-white p-3 rounded-lg border border-slate-200 shadow-sm'>
                              <h3 className='text-sm font-bold text-slate-800 border-b border-slate-100 pb-2 flex items-center gap-2'>
                                <BiMinus className='text-indigo-500' /> Divider
                                Settings
                              </h3>
                              <div className='flex flex-col gap-1'>
                                <label className='text-[11px] font-semibold text-slate-500 uppercase tracking-wide'>
                                  Color
                                </label>
                                <ColorPicker
                                  value={panelItem.dividerColor || '#e2e8f0'}
                                  onChange={(c) =>
                                    setGridPositions((prev: any[]) =>
                                      prev.map((p: any) =>
                                        p.i === panelKey
                                          ? {
                                              ...p,
                                              dividerColor: c.toHexString(),
                                            }
                                          : p,
                                      ),
                                    )
                                  }
                                />
                              </div>
                              <div className='flex flex-col gap-1'>
                                <label className='text-[11px] font-semibold text-slate-500 uppercase tracking-wide'>
                                  Thickness (px)
                                </label>
                                <InputNumber
                                  min={1}
                                  max={20}
                                  value={panelItem.dividerThickness || 2}
                                  onChange={(v) =>
                                    setGridPositions((prev: any[]) =>
                                      prev.map((p: any) =>
                                        p.i === panelKey
                                          ? { ...p, dividerThickness: v }
                                          : p,
                                      ),
                                    )
                                  }
                                />
                              </div>
                              <div className='flex flex-col gap-1'>
                                <label className='text-[11px] font-semibold text-slate-500 uppercase tracking-wide'>
                                  Style
                                </label>
                                <Select
                                  value={panelItem.dividerStyle || 'solid'}
                                  onChange={(v) =>
                                    setGridPositions((prev: any[]) =>
                                      prev.map((p: any) =>
                                        p.i === panelKey
                                          ? { ...p, dividerStyle: v }
                                          : p,
                                      ),
                                    )
                                  }
                                  options={[
                                    { label: 'Solid', value: 'solid' },
                                    { label: 'Dashed', value: 'dashed' },
                                    { label: 'Dotted', value: 'dotted' },
                                  ]}
                                />
                              </div>
                            </div>
                          );
                        })()}
                    </div>
                  ),
                },
                {
                  key: 'filter',
                  label: 'Filter',
                  children: (
                    <div className='w-full flex flex-col gap-4 pt-2 pb-6'>
                      <div className='font-semibold text-slate-700 mb-2'>
                        Group Filter
                      </div>
                      <Checkbox.Group
                        className='flex flex-col gap-3'
                        options={[
                          { label: 'All Groups', value: 'All' },
                          ...availableGroups.map((g) => ({
                            label: g,
                            value: g,
                          })),
                        ]}
                        value={
                          Array.isArray(globalGroupFilter)
                            ? globalGroupFilter
                            : [globalGroupFilter]
                        }
                        onChange={(checkedValues) => {
                          const prevIsAll = Array.isArray(globalGroupFilter)
                            ? globalGroupFilter.includes('All')
                            : globalGroupFilter === 'All';
                          if (checkedValues.includes('All') && !prevIsAll) {
                            setGlobalGroupFilter(['All']);
                          } else {
                            const newVals = checkedValues.filter(
                              (v) => v !== 'All',
                            );
                            if (newVals.length === 0)
                              setGlobalGroupFilter(['All']);
                            else setGlobalGroupFilter(newVals);
                          }
                        }}
                      />
                    </div>
                  ),
                },
                {
                  key: 'widgets',
                  label: 'Widgets',
                  children: (
                    <div className='w-full flex flex-col gap-3 pt-2 max-h-[calc(100vh-270px)] overflow-y-auto pr-1'>
                      {gridPositions.map((panelItem: any, arrIndex: number) => {
                        const widgetIndex = Number(panelItem.i) - 1;
                        const panelKey = panelItem.i;
                        const isTextWidget = panelItem.isTextWidget;
                        if (isTextWidget) {
                          return null;
                        }

                        return (
                          <div
                            key={panelKey}
                            className='rounded-lg border border-slate-100 p-2.5 bg-slate-50/60'
                          >
                            <label className='flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1.5'>
                              <span
                                className={`inline-block w-2 h-2 rounded-full bg-[#24428b]`}
                              ></span>
                              Widget {panelKey}
                            </label>
                            <Select
                              size='large'
                              showSearch
                              optionFilterProp='label'
                              className={`w-full ${!widgets[widgetIndex] ? '[&_.ant-select-selector]:border-rose-300!' : '[&_.ant-select-selector]:border-slate-200!'}`}
                              placeholder='Select View'
                              loading={viewsLoading}
                              value={widgets[widgetIndex]}
                              onChange={(val) =>
                                setWidgets((prev) => ({
                                  ...prev,
                                  [widgetIndex]: val,
                                }))
                              }
                              options={customViews.map((view: any) => ({
                                value: view.is_default
                                  ? view.name
                                  : view.id.toString(),
                                label: view.is_default
                                  ? view.description || view.name
                                  : view.name,
                              }))}
                            />
                            {/* Hide Header toggle */}
                            <div className='flex items-center justify-between mt-3 mb-1'>
                              <span className='text-xs font-semibold text-slate-500'>
                                Hide Widget Title
                              </span>
                              <Switch
                                size='small'
                                checked={panelItem?.hideHeader || false}
                                onChange={(checked) => {
                                  setGridPositions((prev: any[]) =>
                                    prev.map((p: any) =>
                                      p.i === panelKey
                                        ? { ...p, hideHeader: checked }
                                        : p,
                                    ),
                                  );
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ),
                },
              ]}
            />
          </div>

          <button
            onClick={() => setIsLeftSidebarOpen(!isLeftSidebarOpen)}
            title='Toggle Details Sidebar'
            className={`flex absolute top-4 z-10 bg-white border border-slate-200 shadow-sm text-slate-500 hover:text-primary transition-all duration-300 items-center justify-center w-6 h-8 rounded-r-md cursor-pointer ${
              isLeftSidebarOpen ? 'left-[340px] border-l-0' : 'left-0'
            }`}
          >
            {isLeftSidebarOpen ? (
              <svg
                xmlns='http://www.w3.org/2000/svg'
                className='h-4 w-4'
                viewBox='0 0 20 20'
                fill='currentColor'
              >
                <path
                  fillRule='evenodd'
                  d='M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z'
                  clipRule='evenodd'
                />
              </svg>
            ) : (
              <svg
                xmlns='http://www.w3.org/2000/svg'
                className='h-4 w-4'
                viewBox='0 0 20 20'
                fill='currentColor'
              >
                <path
                  fillRule='evenodd'
                  d='M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z'
                  clipRule='evenodd'
                />
              </svg>
            )}
          </button>

          {/* Middle Column - Preview Area */}
          <div className='flex-1 min-w-0 p-4 flex flex-col bg-[radial-gradient(circle,#e2e8f0_1px,transparent_1px)] bg-size-[16px_16px] bg-slate-50/40'>
            <div className='flex items-center justify-between mb-3 shrink-0'>
              <span className='text-xs font-semibold text-slate-500 uppercase tracking-wide'>
                Live Preview
              </span>
              <div className='flex items-center gap-2'>
                <div className='w-24 h-1.5 rounded-full bg-slate-200 overflow-hidden'>
                  <div
                    className='h-full rounded-full bg-primary transition-all'
                    style={{ width: `${progressPct}%` }}
                  ></div>
                </div>
                <span className='text-[11px] font-medium text-slate-500'>
                  {filledCount}/{currentLayoutConfig?.panelsCount || 0} filled
                </span>
              </div>
            </div>
            <div className='flex-1 min-h-0 flex overflow-hidden'>
              <div
                ref={containerRef}
                onMouseEnter={() => {
                  autoScrollPaused.current = true;
                }}
                onMouseLeave={() => {
                  autoScrollPaused.current = false;
                }}
                className={`flex-1 w-full h-full overflow-auto rounded-xl ring-2 ring-slate-200/50 flex flex-col relative ${isDashboardDarkTheme ? 'dashboard-dark-mode' : ''} ${dashboardTransparentPanels ? 'dashboard-transparent-panels' : ''} ${!dashboardPanelShadows ? 'dashboard-no-shadows' : ''}`}
                onClick={() => {
                  setSelectedElement('dashboard');
                  setActiveTabKey('design');
                }}
                style={{
                  backgroundColor: isDashboardDarkTheme
                    ? '#111217'
                    : dashboardBgColor || '#ffffff',
                  backgroundImage: dashboardBgImage
                    ? `url(${dashboardBgImage})`
                    : 'none',
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }}
              >
                {isDashboardDarkTheme && (
                  <style>{`
                    .dashboard-dark-mode .bg-white {
                      background-color: #181b1f !important;
                      color: #cdd9e5 !important;
                    }
                    .dashboard-dark-mode .bg-primary {
                      background-color: #22252b !important;
                      color: #cdd9e5 !important;
                    }
                    .dashboard-dark-mode .bg-slate-50,
                    .dashboard-dark-mode .bg-indigo-50\\/30,
                    .dashboard-dark-mode .bg-indigo-50\\/10 {
                      background-color: #22252b !important;
                    }
                    .dashboard-dark-mode .bg-slate-50\\/80 {
                      background-color: #2d3139 !important;
                    }
                    .dashboard-dark-mode .bg-slate-50\\/30 {
                      background-color: #1c1f26 !important;
                    }
                    .dashboard-dark-mode .text-slate-800, 
                    .dashboard-dark-mode .text-slate-700, 
                    .dashboard-dark-mode .text-black, 
                    .dashboard-dark-mode .text-slate-600,
                    .dashboard-dark-mode .text-slate-500,
                    .dashboard-dark-mode .text-slate-400,
                    .dashboard-dark-mode .text-gray-800,
                    .dashboard-dark-mode .text-gray-700,
                    .dashboard-dark-mode .text-gray-600,
                    .dashboard-dark-mode .text-gray-500,
                    .dashboard-dark-mode .text-gray-400,
                    .dashboard-dark-mode .text-indigo-700 {
                      color: #a3aed0 !important;
                    }
                    .dashboard-dark-mode .ring-slate-200 {
                      --tw-ring-color: #2d3139 !important;
                      box-shadow: var(--tw-ring-inset) 0 0 0 calc(1px + var(--tw-ring-offset-width)) var(--tw-ring-color) !important;
                    }
                    .dashboard-dark-mode .border-slate-100, 
                    .dashboard-dark-mode .border-slate-200,
                    .dashboard-dark-mode .border-gray-100,
                    .dashboard-dark-mode .border-gray-200 {
                      border-color: #2d3139 !important;
                    }
                    .dashboard-dark-mode .divide-slate-100 > :not([hidden]) ~ :not([hidden]) {
                      border-color: #2d3139 !important;
                    }
                    .dashboard-dark-mode .apexcharts-canvas {
                      filter: invert(0.88) hue-rotate(180deg) brightness(1.1);
                    }
                    .dashboard-dark-mode .apexcharts-tooltip {
                      filter: invert(1) hue-rotate(180deg);
                    }
                    .dashboard-dark-mode .widget-drag-handle:not(.absolute) {
                      background-color: #22252b !important;
                      color: #cdd9e5 !important;
                    }
                    .dashboard-dark-mode .w-full.pb-2.z-10 {
                      color: #cdd9e5 !important;
                    }
                  `}</style>
                )}
                {dashboardHeader &&
                  (() => {
                    const headerBg = isDashboardDarkTheme
                      ? 'rgba(34,37,43,0.8)'
                      : dashboardHeaderBgColor;
                    const headerTextColor = isDashboardDarkTheme
                      ? '#cdd9e5'
                      : dashboardHeaderColor;
                    const subtitleColor = isDashboardDarkTheme
                      ? '#94a3b8'
                      : dashboardSubtitleColor;

                    return (
                      <div
                        className={`w-full px-6 py-4 flex items-center gap-4 border-b ${selectedElement === 'header' ? 'border-[#29b6f6] ring-2 ring-[#29b6f6] ring-inset' : 'border-white/10'} cursor-pointer transition-all`}
                        style={{
                          backgroundColor: headerBg,
                          backdropFilter: 'blur(4px)',
                          justifyContent: dashboardHeaderAlignment,
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedElement('header');
                          setActiveTabKey('design');
                        }}
                      >
                        {!hideBillboard && (
                          <>
                            <div
                              className={`flex items-center gap-4 flex-1 ${dashboardHeaderAlignment === 'center' ? 'justify-center' : dashboardHeaderAlignment === 'flex-end' ? 'justify-end' : 'justify-start'}`}
                            >
                              {dashboardLogoUrl ? (
                                <div
                                  className='flex items-center shrink-0'
                                  style={{ height: dashboardLogoSize }}
                                >
                                  <img
                                    src={getLogoUrl(dashboardLogoUrl)}
                                    alt='Logo'
                                    className='max-h-full object-contain'
                                    style={{
                                      maxWidth: dashboardLogoWidth,
                                    }}
                                  />
                                </div>
                              ) : (
                                <div
                                  className='w-12 h-12 rounded-full overflow-hidden flex items-center justify-center shrink-0 border border-white/20 shadow-sm'
                                  style={{
                                    backgroundColor: dashboardHeaderColor,
                                  }}
                                >
                                  {dashboardIcon === 'BiLayout' && (
                                    <BiLayout className='text-2xl text-white' />
                                  )}
                                  {dashboardIcon === 'BiChart' && (
                                    <BiBarChartAlt2 className='text-2xl text-white' />
                                  )}
                                  {dashboardIcon === 'BiTable' && (
                                    <BiTable className='text-2xl text-white' />
                                  )}
                                  {dashboardIcon === 'BiData' && (
                                    <BiData className='text-2xl text-white' />
                                  )}
                                  {dashboardIcon === 'BiLineChart' && (
                                    <BiLineChart className='text-2xl text-white' />
                                  )}
                                  {dashboardIcon === 'BiPieChartAlt2' && (
                                    <BiPieChartAlt2 className='text-2xl text-white' />
                                  )}
                                </div>
                              )}
                              <div className='flex flex-col'>
                                <h2
                                  className='m-0 uppercase tracking-wide'
                                  style={{
                                    color: headerTextColor,
                                    fontSize: dashboardHeaderFontSize,
                                    fontFamily: dashboardHeaderFontFamily,
                                    fontWeight:
                                      dashboardHeaderFontWeight === 'bold'
                                        ? 'bold'
                                        : 'normal',
                                    fontStyle:
                                      dashboardHeaderFontStyle === 'italic'
                                        ? 'italic'
                                        : 'normal',
                                  }}
                                >
                                  {dashboardHeader}
                                </h2>
                                {dashboardSubtitle && (
                                  <span
                                    className='opacity-80 block w-full'
                                    style={{
                                      fontSize: dashboardSubtitleFontSize,
                                      color: subtitleColor,
                                      fontWeight:
                                        dashboardSubtitleFontWeight === 'bold'
                                          ? 'bold'
                                          : '500',
                                      fontStyle:
                                        dashboardSubtitleFontStyle === 'italic'
                                          ? 'italic'
                                          : 'normal',
                                      textAlign:
                                        dashboardSubtitleAlignment as any,
                                    }}
                                  >
                                    {dashboardSubtitle}
                                  </span>
                                )}
                              </div>
                            </div>

                            {dashboardShowClock && (
                              <DashboardClock
                                format={dashboardClockFormat}
                                timezone={dashboardClockTimezone}
                                color={headerTextColor}
                              />
                            )}
                          </>
                        )}
                      </div>
                    );
                  })()}
                <style>{`
                  .is-text-widget .react-resizable-handle {
                    z-index: 30;
                  }
                  .dashboard-transparent-panels .layout .bg-white.group {
                    background-color: transparent !important;
                  }
                  .dashboard-transparent-panels .layout .bg-white.group > div > div.bg-white {
                    background-color: transparent !important;
                  }
                  .dashboard-no-shadows .layout .shadow-sm {
                    box-shadow: none !important;
                    box-shadow: var(--tw-ring-inset) 0 0 0 calc(0px + var(--tw-ring-offset-width)) var(--tw-ring-color) !important;
                  }
                  .dashboard-no-shadows .layout .ring-1 {
                    --tw-ring-color: transparent !important;
                  }
                `}</style>
                {currentLayoutConfig && mounted && (
                  <ResponsiveGrid
                    className='layout w-full h-full'
                    width={width}
                    layouts={{
                      lg: normalizedGridPositions,
                      md: normalizedGridPositions,
                      sm: normalizedGridPositions,
                      xs: normalizedGridPositions,
                      xxs: normalizedGridPositions,
                    }}
                    breakpoints={{
                      lg: 1200,
                      md: 996,
                      sm: 768,
                      xs: 480,
                      xxs: 0,
                    }}
                    cols={{ lg: 12, md: 12, sm: 12, xs: 12, xxs: 12 }}
                    rowHeight={60}
                    isDraggable={true}
                    draggableHandle='.drag-handle'
                    isResizable={true}
                    resizeHandles={['s', 'se', 'e', 'w']}
                    resizeHandle={(
                      axis: string,
                      ref: React.Ref<HTMLDivElement>,
                    ) =>
                      axis === 's' ? (
                        <div
                          ref={ref}
                          className='widget-resize-handle widget-resize-handle-s absolute bottom-0 left-1/2 z-100 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center'
                          title='Drag to resize height'
                        >
                          <span className='block w-8 h-1.5 rounded-full bg-slate-400/90 shadow-sm' />
                        </div>
                      ) : axis === 'e' ? (
                        <div
                          ref={ref}
                          className='widget-resize-handle widget-resize-handle-e absolute right-0 top-1/2 -translate-y-1/2 w-2 h-8 z-100 cursor-e-resize opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center'
                          title='Drag to resize width'
                        >
                          <span className='block w-1.5 h-8 rounded-full bg-slate-400/90 shadow-sm' />
                        </div>
                      ) : axis === 'w' ? (
                        <div
                          ref={ref}
                          className='widget-resize-handle widget-resize-handle-w absolute left-0 top-1/2 -translate-y-1/2 w-2 h-8 z-100 cursor-w-resize opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center'
                          title='Drag to resize width'
                        >
                          <span className='block w-1.5 h-8 rounded-full bg-slate-400/90 shadow-sm' />
                        </div>
                      ) : (
                        <div
                          ref={ref}
                          className='widget-resize-handle widget-resize-handle-se absolute bottom-0 right-0 w-8 h-8 z-100 cursor-se-resize opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center'
                          title='Drag to resize'
                        >
                          <svg
                            viewBox='0 0 10 10'
                            className='w-4 h-4 text-slate-500 drop-shadow'
                            fill='none'
                            stroke='currentColor'
                            strokeWidth='1.5'
                            strokeLinecap='round'
                          >
                            <line x1='3' y1='9' x2='9' y2='3' />
                            <line x1='6' y1='9' x2='9' y2='6' />
                            <line x1='9' y1='9' x2='9' y2='9' />
                          </svg>
                        </div>
                      )
                    }
                    compactor={verticalCompactor}
                    onLayoutChange={(newLayout: any) => {
                      setGridPositions((prev: any[]) =>
                        newLayout.map((item: any) => {
                          const existing = prev.find(
                            (p: any) => p.i === item.i,
                          );
                          return existing ? { ...existing, ...item } : item;
                        }),
                      );
                    }}
                  >
                    {normalizedGridPositions.map((panel: any) => {
                      const idx = Number(panel.i);
                      return (
                        <div
                          key={panel.i}
                          className={`group relative w-full h-full ${panel.isTextWidget ? 'is-text-widget' : ''} ${selectedElement === panel.i ? 'ring-2 ring-[#29b6f6] ring-inset rounded-md' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedElement(panel.i);
                            if (panel.isTextWidget) setActiveTabKey('design');
                          }}
                        >
                          {!panel.isTextWidget && (
                            <div className='absolute top-2 right-2 z-50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1'>
                              <span className='text-white text-[10px] bg-black/30 rounded px-1.5 py-0.5 select-none tabular-nums'>
                                {panel.w}×{panel.h}
                              </span>
                              <div
                                className='drag-handle cursor-move shadow-sm border border-gray-300 bg-white rounded-md w-7 h-7 flex items-center justify-center text-gray-500 hover:text-primary hover:bg-gray-50'
                                title='Drag to move card'
                              >
                                <i className='pi pi-arrows-alt' />
                              </div>
                              {selectedLayout === 'layout-custom' && (
                                <>
                                  <div
                                    className='cursor-pointer shadow-sm border border-blue-300 bg-white rounded-md w-7 h-7 flex items-center justify-center text-blue-500 hover:bg-blue-50'
                                    title='Clone panel'
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setGridPositions((prev: any[]) => {
                                        let newIdNum = 1;
                                        while (
                                          prev.some(
                                            (p) => p.i === String(newIdNum),
                                          )
                                        ) {
                                          newIdNum++;
                                        }
                                        const newPanel = {
                                          ...panel,
                                          i: String(newIdNum),
                                          y: panel.y + panel.h,
                                        };
                                        return [...prev, newPanel];
                                      });
                                    }}
                                  >
                                    <i className='pi pi-copy' />
                                  </div>
                                  <div
                                    className='cursor-pointer shadow-sm border border-red-300 bg-white rounded-md w-7 h-7 flex items-center justify-center text-red-500 hover:bg-red-50'
                                    title='Delete panel'
                                    onClick={() => {
                                      setGridPositions((prev: any[]) =>
                                        prev.filter(
                                          (p: any) => p.i !== panel.i,
                                        ),
                                      );
                                    }}
                                  >
                                    <i className='pi pi-trash' />
                                  </div>
                                </>
                              )}
                            </div>
                          )}
                          {panel.isTextWidget ? (
                            <div
                              className={`w-full h-full group relative flex items-center justify-center p-3 rounded-md cursor-pointer transition-all ${selectedElement === panel.i ? 'ring-2 ring-[#29b6f6] ring-inset' : ''}`}
                              style={{
                                backgroundColor: panel.bgColor || 'transparent',
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedElement(panel.i);
                                setActiveTabKey('design');
                              }}
                            >
                              {/* Dashed Border Visual - visible on hover OR when selected */}
                              <div
                                className={`absolute inset-0 border-[1.5px] border-dashed transition-colors pointer-events-none rounded-sm z-10 ${selectedElement === panel.i ? 'border-[#29b6f6]' : 'border-transparent group-hover:border-[#29b6f6]'}`}
                              />

                              {/* Single centered drag handle at top - doesn't block edge resize handles */}
                              <div
                                className={`absolute top-0 left-1/2 -translate-x-1/2 drag-handle cursor-move z-20 px-3 py-1 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity`}
                                title='Drag to move'
                              >
                                <span className='flex gap-0.5'>
                                  <span className='w-0.5 h-3 rounded-full bg-[#29b6f6]/70' />
                                  <span className='w-0.5 h-3 rounded-full bg-[#29b6f6]/70' />
                                  <span className='w-0.5 h-3 rounded-full bg-[#29b6f6]/70' />
                                </span>
                              </div>

                              {/* Visual Dots - visible on hover OR when selected */}
                              <div
                                className={`absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-[#29b6f6] rounded-full pointer-events-none z-30 transition-opacity ${selectedElement === panel.i ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                              />
                              <div
                                className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-[#29b6f6] rounded-full pointer-events-none z-30 transition-opacity ${selectedElement === panel.i ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                              />
                              <div
                                className={`absolute top-1/2 -left-1.5 -translate-y-1/2 w-3 h-3 bg-[#29b6f6] rounded-full pointer-events-none z-30 transition-opacity ${selectedElement === panel.i ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                              />
                              <div
                                className={`absolute top-1/2 -right-1.5 -translate-y-1/2 w-3 h-3 bg-[#29b6f6] rounded-full pointer-events-none z-30 transition-opacity ${selectedElement === panel.i ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                              />

                              {/* Text Area */}
                              <textarea
                                value={panel.textContent}
                                onChange={(e) => {
                                  setGridPositions((prev: any[]) =>
                                    prev.map((p: any) =>
                                      p.i === panel.i
                                        ? { ...p, textContent: e.target.value }
                                        : p,
                                    ),
                                  );
                                }}
                                className='w-full h-full p-2 resize-none border-none outline-none bg-transparent leading-relaxed z-10'
                                style={{
                                  color:
                                    panel.textColor ||
                                    (isDashboardDarkTheme
                                      ? '#cdd9e5'
                                      : '#334155'),
                                  fontSize: panel.fontSize
                                    ? `${panel.fontSize}px`
                                    : '16px',
                                  textAlign: panel.textAlign || 'center',
                                  fontWeight: panel.fontWeight || '500',
                                  fontStyle: panel.fontStyle || 'normal',
                                  fontFamily: panel.fontFamily || 'Inter',
                                  overflow: 'auto',
                                }}
                                placeholder='Type your text here...'
                              />

                              {/* Clone Button */}
                              {selectedLayout === 'layout-custom' && (
                                <div
                                  className={`absolute -top-3 right-5 cursor-pointer shadow-sm border border-blue-300 bg-white rounded-full w-6 h-6 flex items-center justify-center text-blue-500 hover:bg-blue-50 transition-opacity z-30 ${selectedElement === panel.i ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                                  title='Clone text'
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setGridPositions((prev: any[]) => {
                                      let newIdNum = 1;
                                      while (
                                        prev.some(
                                          (p) => p.i === String(newIdNum),
                                        )
                                      ) {
                                        newIdNum++;
                                      }
                                      const newPanel = {
                                        ...panel,
                                        i: String(newIdNum),
                                        y: panel.y + panel.h,
                                      };
                                      return [...prev, newPanel];
                                    });
                                  }}
                                >
                                  <i className='pi pi-copy text-[10px]' />
                                </div>
                              )}
                              {/* Delete Button */}
                              {selectedLayout === 'layout-custom' && (
                                <div
                                  className={`absolute -top-3 -right-3 cursor-pointer shadow-sm border border-red-300 bg-white rounded-full w-6 h-6 flex items-center justify-center text-red-500 hover:bg-red-50 transition-opacity z-30 ${selectedElement === panel.i ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                                  title='Delete text'
                                  onClick={() =>
                                    setGridPositions((prev: any[]) =>
                                      prev.filter((p: any) => p.i !== panel.i),
                                    )
                                  }
                                >
                                  <i className='pi pi-trash text-[10px]' />
                                </div>
                              )}
                            </div>
                          ) : panel.isImageWidget ? (
                            <div
                              className='w-full h-full flex items-center justify-center p-2 rounded-md border border-slate-100 bg-white shadow-sm overflow-hidden'
                              onClick={() => {
                                setSelectedElement(panel.i);
                                setActiveTabKey('design');
                              }}
                            >
                              {panel.imageUrl ? (
                                <img
                                  src={panel.imageUrl}
                                  className='w-full h-full object-contain pointer-events-none'
                                  alt='Dashboard Image'
                                />
                              ) : (
                                <div className='text-slate-400 flex flex-col items-center'>
                                  <BiImage className='text-3xl mb-2' />{' '}
                                  <span>No Image URL</span>
                                </div>
                              )}
                            </div>
                          ) : panel.isDividerWidget ? (
                            <div
                              className='w-full h-full flex items-center p-2'
                              onClick={() => {
                                setSelectedElement(panel.i);
                                setActiveTabKey('design');
                              }}
                            >
                              <div
                                className='w-full'
                                style={{
                                  borderTop: `${panel.dividerThickness}px ${panel.dividerStyle} ${panel.dividerColor}`,
                                }}
                              />
                            </div>
                          ) : (
                            renderPreviewPanel(
                              idx,
                              widgets,
                              customViews,
                              hideBillboard || panel.hideHeader,
                              globalGroupFilter,
                              isDashboardDarkTheme,
                            )
                          )}
                        </div>
                      );
                    })}
                  </ResponsiveGrid>
                )}
              </div>
            </div>
          </div>
        </div>
      </Card>

      {isDashboardDarkTheme && (
        <style>{`
          .preview-dark-modal .ant-modal-content {
            background-color: #111217 !important;
          }
          .preview-dark-modal .ant-modal-header {
            background-color: #111217 !important;
            border-bottom: 1px solid #2d3139 !important;
          }
          .preview-dark-modal .ant-modal-title {
            color: #cdd9e5 !important;
          }
          .preview-dark-modal .ant-modal-close {
            color: #a3aed0 !important;
          }
          .preview-dark-modal .ant-modal-close:hover {
            color: #ffffff !important;
            background-color: rgba(255, 255, 255, 0.1) !important;
          }
        `}</style>
      )}
      <Modal
        title='Dashboard Preview'
        open={isPreviewModalOpen}
        onCancel={() => setIsPreviewModalOpen(false)}
        footer={null}
        width='98%'
        style={{ top: 10, paddingBottom: 10 }}
        className={isDashboardDarkTheme ? 'preview-dark-modal' : ''}
        destroyOnClose
      >
        <div
          className={`${isDashboardDarkTheme ? 'bg-[#111217]' : 'bg-slate-50'} p-2 sm:p-4 rounded-lg w-full h-[88vh] overflow-hidden flex flex-col`}
        >
          <div className='flex-1 w-full h-full'>
            <PreviewGridModalContent
              gridPositions={gridPositions}
              currentLayoutConfig={currentLayoutConfig}
              widgets={widgets}
              customViews={customViews}
              mounted={mounted}
              globalGroupFilter={globalGroupFilter}
              dashboardBgColor={dashboardBgColor}
              dashboardBgImage={dashboardBgImage}
              dashboardIcon={dashboardIcon}
              dashboardHeader={dashboardHeader}
              dashboardHeaderColor={dashboardHeaderColor}
              dashboardSubtitleColor={dashboardSubtitleColor}
              dashboardHeaderBgColor={dashboardHeaderBgColor}
              dashboardHeaderFontSize={dashboardHeaderFontSize}
              dashboardSubtitleFontSize={dashboardSubtitleFontSize}
              dashboardHeaderAlignment={dashboardHeaderAlignment}
              dashboardHeaderFontFamily={dashboardHeaderFontFamily}
              dashboardHeaderFontWeight={dashboardHeaderFontWeight}
              dashboardHeaderFontStyle={dashboardHeaderFontStyle}
              dashboardSubtitleFontWeight={dashboardSubtitleFontWeight}
              dashboardSubtitleFontStyle={dashboardSubtitleFontStyle}
              dashboardSubtitleAlignment={dashboardSubtitleAlignment}
              dashboardLogoAlignment={dashboardLogoAlignment}
              dashboardShowClock={dashboardShowClock}
              dashboardClockFormat={dashboardClockFormat}
              dashboardClockTimezone={dashboardClockTimezone}
              dashboardLogoUrl={dashboardLogoUrl}
              dashboardLogoSize={dashboardLogoSize}
              dashboardLogoWidth={dashboardLogoWidth}
              dashboardSubtitle={dashboardSubtitle}
              hideBillboard={hideBillboard}
              isDashboardDarkTheme={isDashboardDarkTheme}
              transparentPanels={dashboardTransparentPanels}
              panelShadows={dashboardPanelShadows}
            />
          </div>
        </div>
      </Modal>
    </div>
      </div>
    </div>
  );
};

const PreviewGridModalContent = ({
  gridPositions,
  currentLayoutConfig,
  widgets,
  customViews,
  mounted,
  globalGroupFilter = 'All',
  dashboardBgColor = '#ffffff',
  dashboardBgImage = '',
  dashboardIcon = 'BiLayout',
  dashboardHeader = '',
  dashboardHeaderColor = '#1e293b',
  dashboardSubtitleColor = '#64748b',
  dashboardHeaderBgColor = 'rgba(255,255,255,0.9)',
  dashboardSubtitle = '',
  dashboardHeaderFontSize = 20,
  dashboardSubtitleFontSize = 14,
  dashboardHeaderAlignment = 'flex-start',
  dashboardHeaderFontFamily = 'Inter',
  dashboardHeaderFontWeight = 'bold',
  dashboardHeaderFontStyle = 'normal',
  dashboardSubtitleFontWeight = 'normal',
  dashboardSubtitleFontStyle = 'normal',
  dashboardSubtitleAlignment = 'left',
  dashboardLogoAlignment = 'flex-start',
  dashboardShowClock = false,
  dashboardClockFormat = '12h',
  dashboardClockTimezone = 'local',
  dashboardLogoUrl = '',
  dashboardLogoSize = 48,
  dashboardLogoWidth = 150,
  hideBillboard = false,
  isDashboardDarkTheme = false,
  transparentPanels = false,
  panelShadows = true,
}: any) => {
  const { width, containerRef } = useContainerWidth();
  const normalizedPreviewGridPositions = useMemo(() => {
    const contentPanels = gridPositions.filter(
      (panel: any) => !panel.isTextWidget,
    );
    const layoutWidth =
      contentPanels.length > 0
        ? Math.min(
            12,
            Math.max(
              1,
              ...contentPanels.map(
                (panel: any) => Number(panel?.x || 0) + Number(panel?.w || 0),
              ),
            ),
          )
        : 12;

    return gridPositions.map((panel: any) =>
      panel.isTextWidget
        ? { ...panel, h: Math.max(Number(panel?.h || 1), 1), minH: 1 }
        : panel,
    );
  }, [gridPositions]);
  return (
    <div
      ref={containerRef}
      className={`flex-1 w-full h-full overflow-auto flex flex-col relative ${isDashboardDarkTheme ? 'dashboard-dark-mode' : ''} ${transparentPanels ? 'dashboard-transparent-panels' : ''} ${!panelShadows ? 'dashboard-no-shadows' : ''}`}
      style={{
        backgroundColor: isDashboardDarkTheme
          ? '#111217'
          : dashboardBgColor || '#ffffff',
        backgroundImage: dashboardBgImage ? `url(${dashboardBgImage})` : 'none',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      {dashboardHeader &&
        (() => {
          const headerBg = isDashboardDarkTheme
            ? 'rgba(34,37,43,0.8)'
            : dashboardHeaderBgColor;
          const headerTextColor = isDashboardDarkTheme
            ? '#cdd9e5'
            : dashboardHeaderColor;
          const subtitleColor = isDashboardDarkTheme
            ? '#94a3b8'
            : dashboardSubtitleColor;

          return (
            <div
              className='w-full px-6 py-4 flex items-center gap-4 border-b border-white/10'
              style={{
                backgroundColor: headerBg,
                backdropFilter: 'blur(4px)',
                justifyContent: dashboardHeaderAlignment,
              }}
            >
              <div
                className={`flex items-center gap-4 flex-1 ${dashboardHeaderAlignment === 'center' ? 'justify-center' : dashboardHeaderAlignment === 'flex-end' ? 'justify-end' : 'justify-start'}`}
              >
                {dashboardLogoUrl ? (
                  <div
                    className='flex items-center shrink-0'
                    style={{ height: dashboardLogoSize }}
                  >
                    <img
                      src={getLogoUrl(dashboardLogoUrl)}
                      alt='Logo'
                      className='max-h-full object-contain'
                      style={{ maxWidth: dashboardLogoWidth }}
                    />
                  </div>
                ) : (
                  <div
                    className='w-12 h-12 rounded-full overflow-hidden flex items-center justify-center shrink-0 border border-white/20 shadow-sm'
                    style={{ backgroundColor: dashboardHeaderColor }}
                  >
                    {dashboardIcon === 'BiLayout' && (
                      <BiLayout className='text-2xl text-white' />
                    )}
                    {dashboardIcon === 'BiChart' && (
                      <BiBarChartAlt2 className='text-2xl text-white' />
                    )}
                    {dashboardIcon === 'BiTable' && (
                      <BiTable className='text-2xl text-white' />
                    )}
                    {dashboardIcon === 'BiData' && (
                      <BiData className='text-2xl text-white' />
                    )}
                    {dashboardIcon === 'BiLineChart' && (
                      <BiLineChart className='text-2xl text-white' />
                    )}
                    {dashboardIcon === 'BiPieChartAlt2' && (
                      <BiPieChartAlt2 className='text-2xl text-white' />
                    )}
                  </div>
                )}
                <div className='flex flex-col'>
                  <h2
                    className='m-0 uppercase tracking-wide'
                    style={{
                      color: headerTextColor,
                      fontSize: dashboardHeaderFontSize,
                      fontFamily: dashboardHeaderFontFamily,
                      fontWeight:
                        dashboardHeaderFontWeight === 'bold'
                          ? 'bold'
                          : 'normal',
                      fontStyle:
                        dashboardHeaderFontStyle === 'italic'
                          ? 'italic'
                          : 'normal',
                    }}
                  >
                    {dashboardHeader}
                  </h2>
                  {dashboardSubtitle && (
                    <span
                      className='opacity-80 block w-full'
                      style={{
                        fontSize: dashboardSubtitleFontSize,
                        color: subtitleColor,
                        fontWeight:
                          dashboardSubtitleFontWeight === 'bold'
                            ? 'bold'
                            : '500',
                        fontStyle:
                          dashboardSubtitleFontStyle === 'italic'
                            ? 'italic'
                            : 'normal',
                        textAlign: dashboardSubtitleAlignment as any,
                      }}
                    >
                      {dashboardSubtitle}
                    </span>
                  )}
                </div>
              </div>

              {dashboardShowClock && (
                <DashboardClock
                  format={dashboardClockFormat}
                  timezone={dashboardClockTimezone}
                  color={headerTextColor}
                />
              )}
            </div>
          );
        })()}
      {isDashboardDarkTheme && (
        <style>{`
          .dashboard-dark-mode .bg-white { background-color: #181b1f !important; color: #cdd9e5 !important; }
          .dashboard-dark-mode .bg-primary { background-color: #22252b !important; color: #cdd9e5 !important; }
          .dashboard-dark-mode .bg-slate-50, .dashboard-dark-mode .bg-indigo-50\\/30, .dashboard-dark-mode .bg-indigo-50\\/10 { background-color: #22252b !important; }
          .dashboard-dark-mode .bg-slate-50\\/80 { background-color: #2d3139 !important; }
          .dashboard-dark-mode .bg-slate-50\\/30 { background-color: #1c1f26 !important; }
          .dashboard-dark-mode .text-slate-800, .dashboard-dark-mode .text-slate-700, .dashboard-dark-mode .text-black, .dashboard-dark-mode .text-slate-600, .dashboard-dark-mode .text-slate-500, .dashboard-dark-mode .text-slate-400, .dashboard-dark-mode .text-gray-800, .dashboard-dark-mode .text-gray-700, .dashboard-dark-mode .text-gray-600, .dashboard-dark-mode .text-gray-500, .dashboard-dark-mode .text-gray-400, .dashboard-dark-mode .text-indigo-700 { color: #a3aed0 !important; }
          .dashboard-dark-mode .ring-slate-200 { --tw-ring-color: #2d3139 !important; box-shadow: var(--tw-ring-inset) 0 0 0 calc(1px + var(--tw-ring-offset-width)) var(--tw-ring-color) !important; }
          .dashboard-dark-mode .border-slate-100, .dashboard-dark-mode .border-slate-200, .dashboard-dark-mode .border-gray-100, .dashboard-dark-mode .border-gray-200 { border-color: #2d3139 !important; }
          .dashboard-dark-mode .divide-slate-100 > :not([hidden]) ~ :not([hidden]) { border-color: #2d3139 !important; }
          .dashboard-dark-mode .apexcharts-canvas { filter: invert(0.88) hue-rotate(180deg) brightness(1.1); }
          .dashboard-dark-mode .apexcharts-tooltip { filter: invert(1) hue-rotate(180deg); }
          .dashboard-dark-mode .widget-drag-handle:not(.absolute) { background-color: #22252b !important; color: #cdd9e5 !important; }
          .dashboard-dark-mode .w-full.pb-2.z-10 { color: #cdd9e5 !important; }
        `}</style>
      )}
      <style>{`
        .is-text-widget .widget-resize-handle-se svg { display: none !important; }
        .is-text-widget .widget-resize-handle-se {
          width: 12px !important;
          height: 12px !important;
          background-color: #29b6f6 !important;
          border-radius: 50% !important;
          bottom: -6px !important;
          right: -6px !important;
          border: none !important;
          box-shadow: none !important;
        }
        .is-text-widget .widget-resize-handle-s {
          width: 36px !important;
          height: 12px !important;
          left: 50% !important;
          right: auto !important;
          bottom: -6px !important;
          transform: translateX(-50%) !important;
          cursor: s-resize !important;
        }
      `}</style>
      {currentLayoutConfig && mounted && width > 0 && (
        <ResponsiveGrid
          className='layout w-full h-full'
          width={width}
          layouts={{
            lg: normalizedPreviewGridPositions,
            md: normalizedPreviewGridPositions,
            sm: normalizedPreviewGridPositions,
            xs: normalizedPreviewGridPositions,
            xxs: normalizedPreviewGridPositions,
          }}
          breakpoints={{ lg: 1200, md: 996, sm: 768, xs: 480, xxs: 0 }}
          cols={{ lg: 12, md: 12, sm: 12, xs: 12, xxs: 12 }}
          rowHeight={60}
          isDraggable={false}
          isResizable={false}
          margin={[16, 16]}
          useCSSTransforms={true}
        >
          {normalizedPreviewGridPositions.map((panel: any) => {
            const idx = Number(panel.i);
            return (
              <div key={panel.i} data-grid={panel} className='h-full'>
                {panel.isTextWidget ? (
                  <div
                    className='w-full h-full p-3 flex items-center overflow-auto whitespace-pre-wrap rounded-md'
                    style={{
                      textAlign: panel.textAlign || 'center',
                      fontWeight: panel.fontWeight || '500',
                      fontStyle: panel.fontStyle || 'normal',
                      fontFamily: panel.fontFamily || 'Inter',
                      color:
                        panel.textColor ||
                        (isDashboardDarkTheme ? '#cdd9e5' : '#334155'),
                      fontSize: panel.fontSize ? `${panel.fontSize}px` : '16px',
                      backgroundColor: panel.bgColor || 'transparent',
                      justifyContent:
                        panel.textAlign === 'left'
                          ? 'flex-start'
                          : panel.textAlign === 'right'
                            ? 'flex-end'
                            : 'center',
                    }}
                  >
                    {panel.textContent}
                  </div>
                ) : panel.isImageWidget ? (
                  <div className='w-full h-full flex items-center justify-center p-2 rounded-md border border-slate-100 bg-white shadow-sm overflow-hidden'>
                    {panel.imageUrl ? (
                      <img
                        src={panel.imageUrl}
                        className='w-full h-full object-contain pointer-events-none'
                        alt='Dashboard Image'
                      />
                    ) : (
                      <div className='text-slate-400 flex flex-col items-center'>
                        <BiImage className='text-3xl mb-2' />{' '}
                        <span>No Image URL</span>
                      </div>
                    )}
                  </div>
                ) : panel.isDividerWidget ? (
                  <div className='w-full h-full flex items-center p-2'>
                    <div
                      className='w-full'
                      style={{
                        borderTop: `${panel.dividerThickness}px ${panel.dividerStyle} ${panel.dividerColor}`,
                      }}
                    />
                  </div>
                ) : (
                  renderPreviewPanel(
                    idx,
                    widgets,
                    customViews,
                    hideBillboard || panel.hideHeader,
                    globalGroupFilter,
                    isDashboardDarkTheme,
                  )
                )}
              </div>
            );
          })}
        </ResponsiveGrid>
      )}
    </div>
  );
};

export default CreateDashboardPage;
