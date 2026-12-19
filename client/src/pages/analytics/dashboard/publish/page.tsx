import React, { useState, useMemo } from 'react';
import Chart from 'react-apexcharts';
import {
  Card,
  Button,
  Select,
  Tooltip,
  message,
  Pagination,
  Dropdown,
  Input,
} from 'antd';
import Swal from 'sweetalert2';
import {
  SyncOutlined,
  ClockCircleOutlined,
  IdcardOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
  SettingOutlined,
  BarChartOutlined,
  PieChartOutlined,
  LineChartOutlined,
  AreaChartOutlined,
  DashboardOutlined,
  FundOutlined,
  BellOutlined,
  NotificationOutlined,
  RiseOutlined,
  FallOutlined,
  MailOutlined,
  ShopOutlined,
  DatabaseOutlined,
  ApiOutlined,
  CustomerServiceOutlined,
  ContactsOutlined,
  AuditOutlined,
  ExperimentOutlined,
  FileTextOutlined,
  AppstoreOutlined,
  ClusterOutlined,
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
  MoreOutlined,
  EditOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  CarOutlined,
  BulbOutlined,
  SmileOutlined,
  CrownOutlined,
  FullscreenOutlined,
  FullscreenExitOutlined,
  CloseOutlined,
} from '@ant-design/icons';
import {
  BiLayout,
  BiChart,
  BiTable,
  BiLineChart,
  BiTachometer,
  BiPieChart,
  BiGridAlt,
  BiBarChart,
  BiImage,
  BiGlobe,
} from 'react-icons/bi';
import { Responsive as ResponsiveGridLayout } from 'react-grid-layout';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation } from '@apollo/client';
import {
  GET_CUSTOM_DASHBOARD_BY_ID,
  GET_CUSTOM_VIEWS,
  UPDATE_CUSTOM_DASHBOARD,
  GET_CUSTOM_DASHBOARDS,
  GET_DASHBOARD_FOLDERS,
} from '../../../../core/data/queries/analytics/custom-dashboards';
import { usePermission } from '../../../../hooks/use-permissions';
import CommonBreadcrumb from '../../../../common/breadcrumb';
import { all_routes as routes } from '../../../../feature-module/router/all_routes';
import { mockWebhookData, VIEW_PRESETS } from '../mockData';
import { GET_GENERAL_SETTINGS } from '../../../../core/data/queries/general-settings';
import { decryptConfig, getLogoUrl } from '../../../../utils/common-function';
import { GET_CONNECTORS as GET_CONNECTOR_OPTIONS } from '../../../../core/data/queries/application-server';
import panel from 'antd/es/date-picker/style/panel';
import SharedChartRenderer from '../components/SharedChartRenderer';
import { applyTransformationPipeline } from '../transformations/engine';
import type { TransformationStep } from '../transformations/types';

let liveAnalyticsData: any = { Agent: [], Skill: [], VDN: [], Campaign: [] };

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
];

const AVAILABLE_ICONS: Record<string, React.ComponentType<any>> = {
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
  BellOutlined,
  NotificationOutlined,
  RiseOutlined,
  FallOutlined,
  MailOutlined,
  ShopOutlined,
  DatabaseOutlined,
  ApiOutlined,
  CustomerServiceOutlined,
  ContactsOutlined,
  AuditOutlined,
  ExperimentOutlined,
  FileTextOutlined,
  AppstoreOutlined,
  ClusterOutlined,
  AreaChartOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  CarOutlined,
  BulbOutlined,
  SmileOutlined,
  CrownOutlined,
};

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
      <span className='text-xl tracking-wider leading-none'>{timeStr}</span>
    </div>
  );
};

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

  let numVal = Number(val);
  const isValNaN = isNaN(numVal);

  for (const rule of matchingRules) {
    let ruleVal = Number(rule.value);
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

const getSingleRowValue = (
  target: any,
  measure: string,
  transformations: any[] = [],
  columnAliases: any = {},
) => {
  if (!target) return 0;
  const binaryTransform = transformations.find((t: any) => {
    if (t.type === 'count') return false;
    const colName =
      t.alias ||
      `${columnAliases[t.leftColumn] || t.leftColumn} ${t.binaryOperator === '*' ? '×' : t.binaryOperator === '/' ? '÷' : t.binaryOperator} ${columnAliases[t.rightColumn] || t.rightColumn}`;
    return colName === measure;
  });
  if (binaryTransform) {
    const left = Number(target[binaryTransform.leftColumn]) || 0;
    const right = Number(target[binaryTransform.rightColumn]) || 0;
    if (binaryTransform.binaryOperator === '+') return left + right;
    if (binaryTransform.binaryOperator === '-') return left - right;
    if (binaryTransform.binaryOperator === '*') return left * right;
    if (binaryTransform.binaryOperator === '/')
      return right !== 0 ? left / right : 0;
  }
  return Number(target[measure]) || 0;
};

const getFilteredData = (
  dataType: string,
  filter: string | string[] = 'All',
) => {
  const normalizedType = dataType === 'Skillset' ? 'Skill' : dataType;
  let data = (liveAnalyticsData as any)[normalizedType] || [];
  if (filter && filter !== 'All' && filter.length > 0) {
    const filterArray = Array.isArray(filter) ? filter : [filter];
    if (!filterArray.includes('All')) {
      data = data.filter((row: any) => {
        const match = (val: any) => {
          if (!val) return false;
          if (Array.isArray(val)) {
            return val.some((v) => filterArray.includes(v));
          }
          return filterArray.includes(val);
        };
        return (
          match(row.agentgroup) || match(row.skillgroup) || match(row.vdngroup)
        );
      });
    }
  }
  return data;
};

const getDashboardInstanceLabel = (row: any) => {
  if (!row) return 'Preview';
  const rawLabel =
    row.agentgroup ||
    row.skillgroup ||
    row.vdngroup ||
    row.campaignname ||
    'Unknown';
  const label = Array.isArray(rawLabel) ? rawLabel.join(', ') : rawLabel;
  return Array.isArray(label) ? label.join(', ') : label;
};

const getScopedDashboardRows = (
  dataType: string,
  globalGroupFilter: string | string[],
  typeOfInstance: string,
  selectedInstances: string[],
) => {
  let rawData = getFilteredData(dataType, globalGroupFilter);

  if (typeOfInstance === 'Multiple') {
    if (selectedInstances.length === 0) return rawData;

    return rawData.filter((row: any) =>
      selectedInstances.includes(getDashboardInstanceLabel(row)),
    );
  }

  if (selectedInstances.length > 0) {
    const matchedRow = rawData.find((row: any) =>
      selectedInstances.includes(getDashboardInstanceLabel(row)),
    );
    return matchedRow ? [matchedRow] : [];
  }

  return rawData.length > 0 ? [rawData[0]] : [];
};

const getDashboardBarAxisLabel = (
  dataType: string,
  rows: any[],
  selectedInstances: string[],
) => {
  if (selectedInstances.length === 1) return selectedInstances[0];
  if (selectedInstances.length > 1)
    return `${selectedInstances.length} Selected`;
  if (rows.length === 0) return dataType || 'Preview';

  const uniqueLabels = Array.from(
    new Set(rows.map((row: any) => getDashboardInstanceLabel(row))),
  );

  if (uniqueLabels.length === 1) return uniqueLabels[0];

  return dataType || 'Preview';
};

const formatDuration = (val: any, format: string): string => {
  if (val === undefined || val === null || val === '') return '-';
  if (format === 'duration') {
    const totalSec = Math.round(Number(val));
    if (isNaN(totalSec)) return String(val);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return Array.isArray(val) ? val.join(', ') : String(val);
};

const applyValueMappingCell = (
  val: any,
  column: string,
  valueMappings: any[],
): { text: string; color: string } | null => {
  if (!valueMappings || !valueMappings.length) return null;
  const vm = valueMappings.find((v: any) => v.column === column);
  if (!vm) return null;
  const rawStr = String(val ?? '');
  const match = (vm.mappings || []).find(
    (m: any) => String(m.value) === rawStr,
  );
  if (!match) return null;
  return { text: match.displayText || rawStr, color: match.color || '' };
};

const DashboardTableWidget = ({
  dataType,
  globalGroupFilter,
  measures,
  columnAliases,
  columnFormats,
  valueMappings,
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
      <div className='shrink min-h-0 overflow-auto pointer-events-auto custom-table-scrollbar border-b border-slate-200'>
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
                      ? thresholdResult?.color
                      : 'transparent';
                    let cellTextColor = isText
                      ? thresholdResult?.color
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
                        {(() => {
                          const mapped = applyValueMappingCell(
                            val,
                            m,
                            valueMappings || [],
                          );
                          if (mapped)
                            return (
                              <span
                                style={
                                  mapped.color
                                    ? { color: mapped.color, fontWeight: 600 }
                                    : {}
                                }
                              >
                                {mapped.text}
                              </span>
                            );
                          return formatDuration(
                            val,
                            (columnFormats || {})[m] || 'default',
                          );
                        })()}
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
      <div className='px-4 py-2 flex items-center justify-between bg-slate-50 shrink-0'>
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
          className='!m-0'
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
      const columnFormats = parsed.columnFormats || {};
      const valueMappings = parsed.valueMappings || [];
      transformations = parsed.transformations || [];
      transformationPipeline = parsed.transformationPipeline || [];
      rowFilters = parsed.rowFilters || [];
      typeOfInstance = parsed.typeOfInstance || 'Multiple';
      selectedInstances = parsed.selectedInstances || [];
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
  } catch (e) {}

  if (measures.length === 0)
    measures = ['Sample Measure 1', 'Sample Measure 2'];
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
      if (parsed.customBgColor) customBgColor = parsed.customBgColor;
      if (parsed.customTextColor) customTextColor = parsed.customTextColor;
    }
  } catch (e) {}

  if (usePresetConfig && selectedPreset) {
    const typePresets = VIEW_PRESETS[type] || VIEW_PRESETS['Bar Chart'];
    const preset = typePresets.find((p) => p.id === selectedPreset);
    if (preset) activePresetColors = preset.colors;
  }

  let content = null;
  const getMeasureDisplayName = (measure?: string) => {
    if (!measure) return '';
    return columnAliases[measure] || measure;
  };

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
      subtitleFontSize={String(headingConfig?.subtitleFontSize || '')}
      subtitleColor={headingConfig?.subtitleColor}
      subtitleFontWeight={headingConfig?.subtitleFontWeight}
      subtitleFontStyle={headingConfig?.subtitleFontStyle}
      subtitleAlignment={headingConfig?.subtitleAlignment}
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
      {headingConfig && type !== 'Header' && (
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
          {headingConfig.subtitle && (
            <div
              className='opacity-80 block w-full'
              style={{
                fontSize: headingConfig.subtitleFontSize || '12px',
                color: headingConfig.subtitleColor || '#666',
                fontWeight: headingConfig.subtitleFontWeight || 'normal',
                fontStyle: headingConfig.subtitleFontStyle || 'normal',
                textAlign: headingConfig.subtitleAlignment || 'center',
                marginTop: '2px',
              }}
            >
              {headingConfig.subtitle}
            </div>
          )}
        </div>
      )}
      {content}
    </div>
  );
};

const renderPublishedPanel = (
  index: number,
  widgets?: Record<string, string>,
  customViews?: any[],
  hideHeader?: boolean,
  globalGroupFilter: string | string[] = 'All',
  darkMode?: boolean,
) => {
  const OLD_ID_TO_NAME: Record<string, string> = {
    '28': 'Detail_Agent_Report',
    '29': 'Detail_Skill_Report',
    '42': 'Summary_Total_Calls',
    '15': 'Summary_Answered_Calls',
    '31': 'Summary_Abandoned_Calls',
    '17': 'Summary_Waiting_Calls',
    '19': 'Summary_Call_Waiting_Time',
    '35': 'Summary_Average_ACD_Time',
    '11': 'Summary_Agents_Available',
    '12': 'Summary_Agent_NotReady',
    '13': 'Summary_Agent_OnCall',
    '37': 'Summary_Efficiency',
    '38': 'Summary_SLA',
    '33': 'Summary_Column_Chart',
  };

  const selectedViewId = widgets?.[index - 1]; // index is 1-based, widgets uses 0-based
  const fallbackName = selectedViewId
    ? OLD_ID_TO_NAME[selectedViewId as any]
    : null;
  const selectedView = selectedViewId
    ? customViews?.find((v) => v.id.toString() === String(selectedViewId)) ||
      customViews?.find((v) => v.name === String(selectedViewId)) ||
      (fallbackName
        ? customViews?.find((v) => v.name === fallbackName)
        : undefined)
    : null;

  return (
    <div
      className={`w-full h-full overflow-hidden relative group rounded-xl shadow-sm ring-1 transition-shadow ${darkMode ? 'bg-[#1e2130] ring-[#1e2130]' : 'bg-white ring-slate-200'}`}
    >
      {selectedView ? (
        <div className='absolute inset-0 flex flex-col'>
          {!hideHeader && (
            <div
              className={`w-full bg-primary text-white text-sm font-medium px-3 py-2 truncate z-10 shrink-0 flex items-center gap-2 select-none`}
            >
              <span className='w-1.5 h-1.5 rounded-full bg-white/80 shrink-0'></span>
              {selectedView.name}
            </div>
          )}
          <div
            className={`flex-1 w-full overflow-hidden flex flex-col p-2 ${darkMode ? 'bg-[#1e2130]' : 'bg-white'}`}
          >
            {renderWidgetContent(selectedView, globalGroupFilter, darkMode)}
          </div>
        </div>
      ) : (
        <div className='absolute inset-0 flex flex-col rounded-xl overflow-hidden'>
          <div className='flex-1 flex flex-col items-center justify-center gap-1 bg-slate-50/70 border-2 border-dashed border-slate-200 m-0.5 rounded-b-xl'>
            <span className='text-2xl font-semibold text-slate-300'>
              {index}
            </span>
            <span className='text-[10px] uppercase tracking-wide text-slate-300'>
              Empty panel
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default function PublishedDashboardWrapper() {
  const { workspaceId = '0', dashboardId: rawDashboardId } = useParams();
  const [searchParams] = useSearchParams();
  const folderId = searchParams.get('folderId');

  if (rawDashboardId === 'folder' && folderId) {
    return <FolderSliderView workspaceId={workspaceId} folderId={folderId} />;
  }

  return (
      <div className='page-wrapper'>
        <div className='content' style={{ height: 'calc(100vh - 60px)', display: 'flex', flexDirection: 'column' }}>
          <PublishedDashboardPage
            dashboardIdParam={rawDashboardId}
            workspaceIdParam={workspaceId}
          />
        </div>
      </div>
    );
}

function FolderSliderView({
  workspaceId,
  folderId,
}: {
  workspaceId: string;
  folderId: string;
}) {
  const { data: dashboardsData, loading: dLoading } = useQuery(
    GET_CUSTOM_DASHBOARDS,
    {
      variables: { workspaceId: Number(workspaceId) },
      fetchPolicy: 'network-only',
    },
  );
  const { data: foldersData, loading: fLoading } = useQuery(
    GET_DASHBOARD_FOLDERS,
    {
      variables: { workspaceId: Number(workspaceId) },
      fetchPolicy: 'network-only',
    },
  );

  const [currentIndex, setCurrentIndex] = useState(0);

  const folderDashboards = useMemo(() => {
    if (!dashboardsData) return [];
    return dashboardsData.getCustomDashboards.filter(
      (d: any) => d.folder_id === Number(folderId),
    );
  }, [dashboardsData, folderId]);

  const folderDetails = useMemo(() => {
    if (!foldersData) return null;
    return foldersData.getDashboardFolders.find(
      (f: any) => f.id === Number(folderId),
    );
  }, [foldersData, folderId]);

  React.useEffect(() => {
    if (!folderDetails || folderDashboards.length <= 1) return;
    const timerSeconds = folderDetails.slide_timer_seconds;
    if (timerSeconds === 0) return;
    const finalTimer = timerSeconds || 10;
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % folderDashboards.length);
    }, finalTimer * 1000);
    return () => clearInterval(timer);
  }, [folderDetails, folderDashboards.length]);

  if (dLoading || fLoading)
    return (
      <div className='p-8 text-center text-slate-500'>
        Loading Folder Dashboards...
      </div>
    );

  if (folderDashboards.length === 0) {
    return (
      <div className='p-8 text-center text-slate-500'>
        No dashboards found in this folder.
      </div>
    );
  }

  const handlePrev = () => {
    setCurrentIndex(
      (prev) => (prev - 1 + folderDashboards.length) % folderDashboards.length,
    );
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % folderDashboards.length);
  };

  const currentDashboard = folderDashboards[currentIndex];
  const isManualSlide =
    folderDetails?.slide_timer_seconds === 0 && folderDashboards.length > 1;

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <PublishedDashboardPage
        dashboardIdParam={String(currentDashboard.id)}
        workspaceIdParam={workspaceId}
        isManualSlide={isManualSlide}
        onPrev={handlePrev}
        onNext={handleNext}
      />
    </div>
  );
}

function PublishedDashboardPage({
  dashboardIdParam,
  workspaceIdParam,
  isManualSlide,
  onPrev,
  onNext,
}: {
  dashboardIdParam?: string;
  workspaceIdParam?: string;
  isManualSlide?: boolean;
  onPrev?: () => void;
  onNext?: () => void;
}) {
  const params = useParams();
  const workspaceId = workspaceIdParam || params.workspaceId || '0';
  const rawDashboardId = dashboardIdParam || params.dashboardId;
  const dashboardId = rawDashboardId?.startsWith('n')
    ? `-${rawDashboardId.slice(1)}`
    : rawDashboardId;
  const navigate = useNavigate();
  const { checkPermission } = usePermission();
  const isSuperAdmin = false;
  const canUpdateDashboard = checkPermission('UPDATE_CUSTOM_DASHBOARD');
  const [updateDashboard, { loading: savingLayout }] = useMutation(
    UPDATE_CUSTOM_DASHBOARD,
  );

  const [localLayout, setLocalLayout] = useState<any[]>([]);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [dataTrigger, setDataTrigger] = useState(0);

  const manualWsUrl =
    workspaceId === '0' && typeof window !== 'undefined'
      ? window.localStorage.getItem('superadminWsUrl')
      : null;

  const { data: generalSettingsData } = useQuery(GET_GENERAL_SETTINGS, {
    variables: { workspaceId: Number(workspaceId), type: 'workspace_settings' },
    skip: !workspaceId,
  });

  const websocketConnectorId = useMemo(() => {
    let config =
      generalSettingsData?.generalSettings?.find(
        (s: any) => s.type === 'workspace_settings',
      )?.config || {};
    config = decryptConfig(config);
    return config.websocket_connector_id
      ? Number(config.websocket_connector_id)
      : null;
  }, [generalSettingsData]);

  const { data: websocketConnectorsData } = useQuery(GET_CONNECTOR_OPTIONS, {
    variables: { workspaceId: Number(workspaceId), names: ['websocket'] },
    skip: !workspaceId || !websocketConnectorId,
  });

  const wsUrl = useMemo(() => {
    if (manualWsUrl) return manualWsUrl;
    if (!websocketConnectorsData || !websocketConnectorId) return null;
    const connector = websocketConnectorsData.connectorOptions.find(
      (c: any) => c.id === websocketConnectorId,
    );
    if (!connector || !connector.config) return null;
    let conf = decryptConfig(connector.config);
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
  }, [websocketConnectorsData, websocketConnectorId, manualWsUrl]);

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
        console.log('Attempting to connect to WebSocket:', wsUrl);
        ws.onopen = () => {
          console.log('Successfully connected to Analytics WebSocket:', wsUrl);
        };
        ws.onerror = (error) => {
          console.error('WebSocket connection error for:', wsUrl, error);
        };
        ws.onclose = (event) => {
          console.log('WebSocket connection closed:', event.code, event.reason);
        };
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
            console.error('Error parsing websocket data:', err);
          }
        };
        ws.onclose = () => {
          reconnectTimer = setTimeout(connect, 3000);
        };
      } catch (err) {
        console.error('WebSocket connection error:', err);
        reconnectTimer = setTimeout(connect, 3000);
      }
    };

    connect();

    return () => {
      clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, [wsUrl]);

  const [globalGroupFilter, setGlobalGroupFilter] = useState<string | string[]>(
    'All',
  );
  const [refreshInterval, setRefreshInterval] = useState<number | null>(() => {
    const saved = localStorage.getItem('dashboard_refresh_interval');
    return saved ? Number(saved) : null;
  });

  const handleRefreshChange = (val: number | null) => {
    setRefreshInterval(val);
    if (val === null) localStorage.removeItem('dashboard_refresh_interval');
    else localStorage.setItem('dashboard_refresh_interval', String(val));
  };

  const {
    data: dashboardData,
    loading: dashboardLoading,
    refetch: refetchDashboard,
  } = useQuery(GET_CUSTOM_DASHBOARD_BY_ID, {
    variables: { id: Number(dashboardId), workspaceId: Number(workspaceId) },
    skip: !dashboardId,
    fetchPolicy: 'no-cache',
  });

  const {
    data: viewsData,
    loading: viewsLoading,
    refetch: refetchViews,
  } = useQuery(GET_CUSTOM_VIEWS, {
    variables: {
      workspaceId: Number(workspaceId),
      dashboardId: Number(dashboardId),
    },
    fetchPolicy: 'no-cache',
  });

  const handleRefresh = () => {
    refetchDashboard();
    refetchViews();
  };

  React.useEffect(() => {
    if (!refreshInterval) return;
    const timer = setInterval(() => {
      handleRefresh();
    }, refreshInterval * 1000);
    return () => clearInterval(timer);
  }, [refreshInterval]);

  const dashboard = dashboardData?.getCustomDashboardById;
  const isLocked =
    (!isSuperAdmin || workspaceId !== '0') &&
    (dashboard?.is_default ||
      dashboard?.name?.toLowerCase().startsWith('def_') ||
      dashboard?.name?.toLowerCase().startsWith('default_cms_dashboard'));
  const customViews = viewsData?.getCustomViews || [];

  const layoutAndWidgets = useMemo(() => {
    if (!dashboard?.widgets) return { mapping: {}, layout: [], design: {} };
    try {
      const OLD_ID_TO_NAME: Record<string, string> = {
        '28': 'Detail_Agent_Report',
        '29': 'Detail_Skill_Report',
        '42': 'Summary_Total_Calls',
        '15': 'Summary_Answered_Calls',
        '31': 'Summary_Abandoned_Calls',
        '17': 'Summary_Waiting_Calls',
        '19': 'Summary_Call_Waiting_Time',
        '35': 'Summary_Average_ACD_Time',
        '11': 'Summary_Agents_Available',
        '12': 'Summary_Agent_NotReady',
        '13': 'Summary_Agent_OnCall',
        '37': 'Summary_Efficiency',
        '38': 'Summary_SLA',
        '33': 'Summary_Column_Chart',
      };
      const parsed = JSON.parse(dashboard.widgets);

      const mapOldIds = (mapping: any) => {
        const newMapping: any = {};
        for (const key in mapping) {
          const val = mapping[key];
          newMapping[key] = OLD_ID_TO_NAME[String(val)] || val;
        }
        return newMapping;
      };

      if (Array.isArray(parsed)) {
        const newMapping: Record<string, string> = {};
        parsed.forEach((w: any) => {
          if (w.slot && w.viewId) {
            let mappedId = String(w.viewId);
            if (isLocked && OLD_ID_TO_NAME[String(w.viewId)]) {
              mappedId = OLD_ID_TO_NAME[String(w.viewId)];
            }
            newMapping[String(Number(w.slot) - 1)] = mappedId;
          }
        });
        return { mapping: newMapping, layout: [], design: {} };
      }
      if (isLocked) {
        if (parsed && parsed.mapping) {
          parsed.mapping = mapOldIds(parsed.mapping);
        } else if (parsed && typeof parsed === 'object' && !parsed.layout) {
          return mapOldIds(parsed);
        }
      }
      return parsed;
    } catch (e) {
      return { mapping: {}, layout: [], design: {} };
    }
  }, [dashboard]);

  const widgets = layoutAndWidgets.mapping || {};
  const gridPositions = layoutAndWidgets.layout || [];
  const design = layoutAndWidgets.design || {};
  const activeGridLayout = localLayout.length > 0 ? localLayout : gridPositions;

  const normalizeDashboardLayout = React.useCallback((layout: any[] = []) => {
    const contentPanels = layout.filter((item: any) => !item.isTextWidget);
    const colsSource = contentPanels.length > 0 ? contentPanels : layout;
    const sourceCols = Math.min(
      12,
      Math.max(
        1,
        colsSource.reduce((max: number, item: any) => {
          const itemEndCol = Number(item?.x || 0) + Number(item?.w || 0);
          return Math.max(max, itemEndCol);
        }, 0),
      ),
    );

    return layout.map((item: any) => {
      if (item.isTextWidget) {
        return {
          ...item,
          h: Math.max(Number(item?.h || 1), 1),
          minH: 1,
          isResizable: false,
          isDraggable: false,
        };
      }

      if (sourceCols === 12) {
        return {
          ...item,
          isResizable: false,
          isDraggable: false,
        };
      }

      const scaledX = Math.round((Number(item?.x || 0) / sourceCols) * 12);
      const scaledW = Math.max(
        1,
        Math.round((Number(item?.w || 1) / sourceCols) * 12),
      );
      const nextX = Math.min(11, scaledX);
      const nextW = Math.max(1, Math.min(12 - nextX, scaledW));

      return {
        ...item,
        x: nextX,
        w: nextW,
        isResizable: false,
        isDraggable: false,
      };
    });
  }, []);

  const normalizedActiveGridLayout = useMemo(
    () => normalizeDashboardLayout(activeGridLayout),
    [activeGridLayout, normalizeDashboardLayout],
  );

  React.useEffect(() => {
    if (gridPositions && !hasUnsavedChanges) {
      setLocalLayout(gridPositions);
    }
  }, [gridPositions]);

  React.useEffect(() => {
    if (design?.globalGroupFilter && design.globalGroupFilter !== 'All') {
      setGlobalGroupFilter(design.globalGroupFilter);
    }
  }, [design?.globalGroupFilter]);

  const handleLayoutChange = (currentLayout: any[], allLayouts: any) => {
    if (!canUpdateDashboard) return;

    // We only want to compare the essential properties {i, x, y, w, h}
    const cleanCurrent = currentLayout.map((item) => ({
      i: item.i,
      x: item.x,
      y: item.y,
      w: item.w,
      h: item.h,
    }));
    const cleanOriginal = normalizeDashboardLayout(gridPositions).map(
      (item: any) => ({
        i: item.i,
        x: item.x,
        y: item.y,
        w: item.w,
        h: item.h,
      }),
    );

    if (JSON.stringify(cleanCurrent) !== JSON.stringify(cleanOriginal)) {
      setLocalLayout(currentLayout);
      setHasUnsavedChanges(true);
    } else {
      setHasUnsavedChanges(false);
    }
  };

  const handleSaveLayout = async () => {
    try {
      const updatedWidgets = {
        mapping: layoutAndWidgets.mapping,
        layout: localLayout,
        design: layoutAndWidgets.design,
      };

      await updateDashboard({
        variables: {
          id: Number(dashboardId),
          input: {
            workspace_id: Number(workspaceId),
            widgets: JSON.stringify(updatedWidgets),
          },
        },
      });
      message.success('Dashboard layout saved successfully!');
      setHasUnsavedChanges(false);
      refetchDashboard();
    } catch (err: any) {
      message.error(err.message || 'Failed to save layout');
    }
  };

  const handleExportJSON = () => {
    try {
      // Build a rich export object with dashboard metadata, layout, design, and resolved view data
      const resolvedWidgets = Object.entries(widgets).map(([slot, viewId]) => {
        const view = customViews.find((v: any) => v.id.toString() === viewId);
        let parsedMeasures: any = null;
        try {
          parsedMeasures = view?.measures ? JSON.parse(view.measures) : null;
        } catch (_) {}
        return {
          slot: Number(slot) + 1,
          viewId,
          viewName: view?.name || null,
          type_of_view: view?.type_of_view || null,
          type_of_data: view?.type_of_data || null,
          measures: parsedMeasures,
        };
      });

      const exportData = {
        exportedAt: new Date().toISOString(),
        dashboard: {
          id: dashboard.id,
          name: dashboard.name,
          description: dashboard.description,
        },
        design: layoutAndWidgets.design || {},
        layout: localLayout.length > 0 ? localLayout : gridPositions,
        widgets: resolvedWidgets,
      };

      const blob = new Blob([JSON.stringify(exportData, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `dashboard_${dashboard.name.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      message.success('Dashboard exported as JSON!');
    } catch (err: any) {
      message.error('Export failed: ' + err.message);
    }
  };

  const dashboardBgColor =
    design.bgColor || (design.darkTheme ? '#111217' : '#ffffff');
  const dashboardBgImage = design.bgImage || '';
  const dashboardIcon = design.icon || 'BiLayout';
  const dashboardLogoUrl = design.logoUrl || '';
  const dashboardLogoSize = design.logoSize || 48;
  const dashboardLogoWidth = design.logoWidth || 120;
  const dashboardHeader = design.headerText || '';
  const dashboardSubtitle = design.subtitleText || '';
  const dashboardHeaderColor = design.headerColor || '#1f2937';
  const dashboardHeaderBgColor =
    design.headerBgColor || 'rgba(255,255,255,0.9)';
  const dashboardHeaderFontSize = design.headerFontSize || 24;
  const dashboardHeaderFontFamily = design.headerFontFamily || 'Inter';
  const dashboardHeaderFontWeight = design.headerFontWeight || 'bold';
  const dashboardHeaderFontStyle = design.headerFontStyle || 'normal';
  const dashboardHeaderAlignment = design.headerAlignment || 'flex-start';
  const dashboardSubtitleFontWeight = design.subtitleFontWeight || 'normal';
  const dashboardSubtitleFontStyle = design.subtitleFontStyle || 'normal';
  const dashboardSubtitleAlignment = design.subtitleAlignment || 'left';
  const dashboardLogoAlignment = design.logoAlignment || 'flex-start';
  const dashboardShowClock = design.showClock || false;
  const dashboardClockFormat = design.clockFormat || '12h';
  const dashboardClockTimezone = design.clockTimezone || 'local';

  const containerRef = React.useRef<HTMLDivElement>(null);
  const fullscreenWrapperRef = React.useRef<HTMLDivElement>(null);
  const autoScrollPaused = React.useRef(false);
  const [mounted, setMounted] = useState(false);
  const [containerWidth, setContainerWidth] = useState(1200);
  const [isFullscreen, setIsFullscreen] = useState(true);
  const [maximizedPanelId, setMaximizedPanelId] = useState<string | null>(null);

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
  };

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    if (!mounted || !containerRef.current) return;

    // Use a small timeout to ensure layout is fully painted before getting initial width
    const timer = setTimeout(() => {
      if (containerRef.current) {
        const initialWidth = containerRef.current.getBoundingClientRect().width;
        if (initialWidth > 0) {
          setContainerWidth(Math.max(0, initialWidth - 16));
        }
      }
    }, 100);

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const width = entry.contentRect.width;
        if (width > 0) {
          setContainerWidth(Math.max(0, width - 16));
        }
      }
    });

    observer.observe(containerRef.current);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [mounted, dashboardLoading, viewsLoading, dashboard]);

  React.useEffect(() => {
    if (!design?.autoPageScroll || !containerRef.current) return;

    // autoScrollPaused is a persistent ref — survives effect re-runs caused by
    // containerWidth changes, so hover state is never accidentally reset.
    let interval: NodeJS.Timeout;

    // Wait for widgets to render before starting scroll
    const startTimeout = setTimeout(() => {
      const c = containerRef.current;
      if (!c) return;

      let waiting = false;

      interval = setInterval(() => {
        // Pause scroll when cursor is over the dashboard
        if (autoScrollPaused.current || waiting) return;

        // Don't scroll if content fits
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
      }, 30); // ~30 fps is smooth enough and less intensive
    }, 2000);

    return () => {
      clearTimeout(startTimeout);
      if (interval) clearInterval(interval);
    };
  }, [design?.autoPageScroll, mounted, containerWidth]);

  const availableGroups = useMemo(() => {
    const groups = new Set<string>();
    ['Agent', 'Skill', 'VDN', 'Campaign'].forEach((type) => {
      const data = (liveAnalyticsData as any)[type] || [];
      data.forEach((row: any) => {
        const addVal = (val: any) => {
          if (!val) return;
          if (Array.isArray(val)) val.forEach((v) => groups.add(v));
          else groups.add(val);
        };
        addVal(row.agentgroup);
        addVal(row.skillgroup);
        addVal(row.vdngroup);
        addVal(row.campaignname);
      });
    });
    return Array.from(groups).sort();
  }, [dataTrigger]);

  const isIframe =
    new URLSearchParams(window.location.search).get('iframe') === 'true';

  return (
    <div
      className={`bg-slate-50 flex flex-col overflow-hidden w-full h-full ${isFullscreen ? 'fixed inset-0 z-[9999] !w-[100vw] !h-[100vh]' : ''}`}
    >
      <div className='mt-2 overflow-hidden flex-1 flex flex-col min-h-0'>
        <div className='flex-1 flex flex-col w-full h-full relative p-0'>
          <div
            ref={fullscreenWrapperRef}
            className={`flex-1 min-h-0 flex overflow-hidden relative group ${design.darkTheme ? 'bg-[#111217]' : 'bg-slate-50'}`}
          >
            {isManualSlide && (
              <>
                <div
                  onClick={onPrev}
                  style={{
                    position: 'absolute',
                    top: '50%',
                    left: '20px',
                    transform: 'translateY(-50%)',
                    zIndex: 100,
                    cursor: 'pointer',
                    backgroundColor: 'rgba(0,0,0,0.5)',
                    color: 'white',
                    width: '36px',
                    height: '36px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '50%',
                    fontSize: '18px',
                    userSelect: 'none',
                  }}
                >
                  &#10094;
                </div>
                <div
                  onClick={onNext}
                  style={{
                    position: 'absolute',
                    top: '50%',
                    right: '20px',
                    transform: 'translateY(-50%)',
                    zIndex: 100,
                    cursor: 'pointer',
                    backgroundColor: 'rgba(0,0,0,0.5)',
                    color: 'white',
                    width: '36px',
                    height: '36px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '50%',
                    fontSize: '18px',
                    userSelect: 'none',
                  }}
                >
                  &#10095;
                </div>
              </>
            )}
            {(dashboardLoading || viewsLoading) ? (
              <div className='flex-1 w-full h-full flex items-center justify-center p-8 text-slate-500'>Loading Dashboard...</div>
            ) : !dashboard ? (
              <div className='flex-1 w-full h-full flex items-center justify-center p-8 text-slate-500'>Dashboard not found.</div>
            ) : (
              <div
                ref={containerRef}
                className={`flex-1 w-full h-full overflow-auto ring-0 flex flex-col relative ${design.darkTheme ? 'dashboard-dark-mode' : ''}`}
              style={{
                backgroundColor: design.darkTheme
                  ? '#111217'
                  : dashboardBgColor || '#ffffff',
                backgroundImage: dashboardBgImage
                  ? `url(${dashboardBgImage})`
                  : 'none',
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
              onMouseEnter={() => {
                autoScrollPaused.current = true;
              }}
              onMouseLeave={() => {
                autoScrollPaused.current = false;
              }}
            >
              {design.darkTheme && (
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
                  const renderLogo = () =>
                    dashboardLogoUrl ? (
                      <div
                        className='flex items-center shrink-0'
                        style={{
                          height: dashboardLogoSize,
                        }}
                      >
                        <img
                          src={getLogoUrl(dashboardLogoUrl)}
                          alt='Logo'
                          className={`max-h-full object-contain ${design.darkTheme ? 'rounded p-1 shadow-sm' : ''}`}
                          style={{
                            maxWidth: dashboardLogoWidth,
                            backgroundColor: design.darkTheme
                              ? '#ffffff'
                              : 'transparent',
                          }}
                        />
                      </div>
                    ) : (
                      <div
                        className='w-12 h-12 rounded-full overflow-hidden flex items-center justify-center shrink-0 border border-white/20 shadow-sm'
                        style={{ backgroundColor: dashboardHeaderColor }}
                      >
                        <>
                          {dashboardIcon === 'BiLayout' && (
                            <BiLayout
                              className='text-2xl'
                              style={{ color: '#fff' }}
                            />
                          )}
                          {dashboardIcon === 'BiChart' && (
                            <BiChart
                              className='text-2xl'
                              style={{ color: '#fff' }}
                            />
                          )}
                          {dashboardIcon === 'BiTable' && (
                            <BiTable
                              className='text-2xl'
                              style={{ color: '#fff' }}
                            />
                          )}
                          {dashboardIcon === 'BiLineChart' && (
                            <BiLineChart
                              className='text-2xl'
                              style={{ color: '#fff' }}
                            />
                          )}
                          {dashboardIcon === 'BiTachometer' && (
                            <BiTachometer
                              className='text-2xl'
                              style={{ color: '#fff' }}
                            />
                          )}
                          {dashboardIcon === 'BiGridAlt' && (
                            <BiGridAlt
                              className='text-2xl'
                              style={{ color: '#fff' }}
                            />
                          )}
                          {dashboardIcon === 'BiPieChart' && (
                            <BiPieChart
                              className='text-2xl'
                              style={{ color: '#fff' }}
                            />
                          )}
                          {dashboardIcon === 'BiBarChart' && (
                            <BiBarChart
                              className='text-2xl'
                              style={{ color: '#fff' }}
                            />
                          )}
                        </>
                      </div>
                    );
                  const headerBg = design.darkTheme
                    ? 'rgba(34, 37, 43, 0.9)'
                    : dashboardHeaderBgColor;
                  const headerTextColor = design.darkTheme
                    ? '#cdd9e5'
                    : dashboardHeaderColor;
                  const renderText = (align: string) => (
                    <div
                      className='flex flex-col'
                      style={{ textAlign: align as any }}
                    >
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
                            fontSize: Math.max(12, dashboardHeaderFontSize - 6),
                            color: headerTextColor,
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
                  );
                  return (
                    <div
                      className='w-full px-6 py-4 flex items-center justify-between border-b border-white/10 relative overflow-hidden'
                      style={{
                        backgroundColor: headerBg,
                        backdropFilter: 'blur(4px)',
                      }}
                    >
                      <div className='flex items-center justify-start gap-4 z-10 shrink-0'>
                        {(dashboardLogoAlignment === 'left' ||
                          dashboardLogoAlignment === 'flex-start') &&
                          renderLogo()}
                        {(dashboardHeaderAlignment === 'left' ||
                          dashboardHeaderAlignment === 'flex-start') &&
                          renderText('left')}
                      </div>
                      <div className='absolute left-1/2 -translate-x-1/2 flex items-center justify-center gap-4 z-0 whitespace-nowrap'>
                        {dashboardLogoAlignment === 'center' && renderLogo()}
                        {dashboardHeaderAlignment === 'center' &&
                          renderText('center')}
                      </div>
                      <div className='flex items-center justify-end gap-4 z-10 shrink-0 ml-auto text-right'>
                        {(dashboardLogoAlignment === 'right' ||
                          dashboardLogoAlignment === 'flex-end') &&
                          renderLogo()}
                        {(dashboardHeaderAlignment === 'right' ||
                          dashboardHeaderAlignment === 'flex-end') &&
                          renderText('right')}
                        {dashboardShowClock && (
                          <DashboardClock
                            format={dashboardClockFormat}
                            timezone={dashboardClockTimezone}
                            color={headerTextColor}
                          />
                        )}
                        {design.showFullscreenButton !== false && (
                          <button
                            onClick={toggleFullscreen}
                            className={`w-10 h-10 rounded border flex items-center justify-center transition-colors shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500`}
                            style={{ 
                              color: headerTextColor, 
                              fontSize: '20px',
                              borderColor: design.darkTheme ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.1)',
                              backgroundColor: design.darkTheme ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.8)'
                            }}
                            title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Enter Fullscreen'}
                          >
                            {isFullscreen ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}
              {mounted && containerWidth > 0 && (
                <ResponsiveGridLayout
                  className='layout w-full h-full'
                  width={containerWidth}
                  layouts={{
                    lg: normalizedActiveGridLayout,
                    md: normalizedActiveGridLayout,
                    sm: normalizedActiveGridLayout,
                    xs: normalizedActiveGridLayout,
                    xxs: normalizedActiveGridLayout,
                  }}
                  breakpoints={{ lg: 1200, md: 996, sm: 768, xs: 480, xxs: 0 }}
                  cols={{ lg: 12, md: 12, sm: 12, xs: 12, xxs: 12 }}
                  rowHeight={60}
                  {...({
                    isDraggable: false,
                    isResizable: false,
                  } as any)}
                  onLayoutChange={handleLayoutChange as any}
                  margin={[16, 16]}
                  useCSSTransforms={true}
                >
                  {normalizedActiveGridLayout.map((panel: any, idx: number) => {
                    const panelKey = String(panel.i || idx + 1);
                    return (
                      <div
                        key={panelKey}
                        data-grid={panel}
                        className={`h-full relative group ${maximizedPanelId === panelKey ? '!fixed !inset-0 !z-[1000] !w-full !h-full !transform-none bg-white dark:bg-[#111217] overflow-auto' : ''}`}
                      >
                        {!panel.isTextWidget &&
                          !panel.isImageWidget &&
                          !panel.isDividerWidget && (
                            <div className='absolute top-2 right-2 z-[60] flex items-center gap-2'>
                              {maximizedPanelId === panelKey ? (
                                <div
                                  className={`w-8 h-8 rounded ${design?.darkTheme ? 'bg-white/20 hover:bg-white/40' : 'bg-slate-900/30 hover:bg-slate-900/50'} backdrop-blur-md flex items-center justify-center cursor-pointer transition-colors shadow-sm`}
                                  onClick={() => {
                                    setMaximizedPanelId(null);
                                  }}
                                  title="Minimize Widget"
                                >
                                  <CloseOutlined
                                    className='text-white text-lg'
                                    style={{ color: '#ffffff' }}
                                  />
                                </div>
                              ) : (
                                <div className='hidden group-hover:flex items-center gap-2'>

                                  <Dropdown
                                    menu={{
                                  items: [
                                    {
                                      key: 'edit',
                                      label: 'Edit View',
                                      icon: <EditOutlined />,
                                      onClick: () => {
                                        const selectedViewIdRaw =
                                          widgets?.[Number(panelKey) - 1];
                                        const actualView = selectedViewIdRaw
                                          ? customViews?.find(
                                              (v: any) =>
                                                v.id.toString() ===
                                                  String(selectedViewIdRaw) ||
                                                v.name ===
                                                  String(selectedViewIdRaw),
                                            )
                                          : null;
                                        const actualViewId = actualView
                                          ? actualView.id.toString()
                                          : selectedViewIdRaw;

                                        if (actualViewId) {
                                          navigate(
                                            routes.analyticsViewEdit
                                              ?.replace(
                                                ':dashboardId',
                                                dashboardId || '',
                                              )
                                              .replace(
                                                ':viewId',
                                                actualViewId,
                                              ),
                                          );
                                        }
                                      },
                                    },
                                  ],
                                }}
                                trigger={['click', 'hover']}
                                placement='bottomRight'
                              >
                                <div
                                  className={`w-8 h-8 rounded ${design?.darkTheme ? 'bg-white/20 hover:bg-white/40' : 'bg-slate-900/30 hover:bg-slate-900/50'} backdrop-blur-md flex items-center justify-center cursor-pointer transition-colors shadow-sm`}
                                >
                                  <MoreOutlined
                                    className='text-white text-lg'
                                    style={{ color: '#ffffff' }}
                                  />
                                </div>
                              </Dropdown>
                                </div>
                              )}
                            </div>
                          )}
                        {panel.isTextWidget ? (
                          <div
                            className='w-full h-full flex items-center p-3 overflow-auto whitespace-pre-wrap'
                            style={{
                              color:
                                panel.textColor ||
                                (design?.darkTheme ? '#cdd9e5' : '#334155'),
                              fontSize: panel.fontSize
                                ? `${panel.fontSize}px`
                                : '16px',
                              textAlign: panel.textAlign || 'center',
                              fontWeight: panel.fontWeight || '500',
                              fontStyle: panel.fontStyle || 'normal',
                              fontFamily: panel.fontFamily || 'Inter',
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
                                src={getLogoUrl(panel.imageUrl)}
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
                          renderPublishedPanel(
                            Number(panelKey),
                            widgets,
                            customViews,
                            dashboard.hide_billboard || panel.hideHeader,
                            globalGroupFilter,
                            design.darkTheme,
                          )
                        )}
                      </div>
                    );
                  })}
                </ResponsiveGridLayout>
              )}
            </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
