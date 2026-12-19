import React, { useState } from 'react';
import Chart from 'react-apexcharts';

import {
  ArrowUpOutlined,
  ArrowDownOutlined,
  ClockCircleOutlined,
  UserOutlined,
  TeamOutlined,
  PhoneOutlined,
  MessageOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  DashboardOutlined,
  TrophyOutlined,
  StarOutlined,
  GlobalOutlined,
  BankOutlined,
  ShopOutlined,
  CarOutlined,
  RocketOutlined,
  ThunderboltOutlined,
  FireOutlined,
  BulbOutlined,
  SmileOutlined,
  CrownOutlined,
  IdcardOutlined,
  PieChartOutlined,
  LineChartOutlined,
  BarChartOutlined,
  FundOutlined,
  VideoCameraOutlined,
  CloudOutlined,
  SafetyOutlined,
  HeartOutlined,
  WalletOutlined,
  ShoppingCartOutlined,
  HomeOutlined,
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
} from '@ant-design/icons';
import LiveClockPreview from '../../../../common/LiveClockPreview';
import { Select } from 'antd';

const AVAILABLE_ICONS: Record<string, React.FC<any>> = {
  ClockCircleOutlined,
  UserOutlined,
  TeamOutlined,
  PhoneOutlined,
  MessageOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  DashboardOutlined,
  TrophyOutlined,
  StarOutlined,
  GlobalOutlined,
  BankOutlined,
  ShopOutlined,
  CarOutlined,
  RocketOutlined,
  ThunderboltOutlined,
  FireOutlined,
  BulbOutlined,
  SmileOutlined,
  CrownOutlined,
  IdcardOutlined,
  PieChartOutlined,
  LineChartOutlined,
  BarChartOutlined,
  FundOutlined,
  VideoCameraOutlined,
  CloudOutlined,
  SafetyOutlined,
  HeartOutlined,
  WalletOutlined,
  ShoppingCartOutlined,
  HomeOutlined,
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
};

export interface SharedChartRendererProps {
  selectedViewType: string;
  selectedDataType: string;
  selectedMeasures: string[];
  liveAnalyticsData: any;
  rawData: any[]; // The already filtered data
  selectedInstances: string[];
  showIndividualInstances: boolean;
  typeOfInstance: string;
  usePresetConfig: boolean;
  activePresetColors: string[];
  measureColors: Record<string, string>;
  customBgColor: string;
  customTextColor: string;
  columnAliases: Record<string, string>;
  thresholds: any[];
  transformations: any[];
  valueMappings: any[];
  metricIcon: string;
  darkMode: boolean;
  clockEnabled?: boolean;
  clockFormat?: string;
  clockTimezone?: string;
  marqueeBanners?: any[];
  marqueeDirection?: string;
  marqueeInterval?: number;
  headerBgColor?: string;
  heading?: string;
  subtitle?: string;
  headingAlign?: string;
  headingWeight?: string;
  headingStyle?: string;
  headingColor?: string;
  headingSize?: string;
  headingFont?: string;
  subtitleFontSize?: string;
  subtitleColor?: string;
  subtitleFontWeight?: string;
  subtitleFontStyle?: string;
  subtitleAlignment?: string;
  textContent?: string;
  showIndexColumn?: boolean;
  tablePageSize?: number;
  tableAutoSlideSeconds?: number;
  rowFilters?: any[];
  logoUrl?: string;
  logoWidth?: number;
  logoSize?: number;
  logoAlignment?: string;
  gaugeTitle?: string;
  timingChartUnit?: string;
  showTableFooter?: boolean;
  groupFilter?: string;
  applyValueMapping?: (measure: string, val: any) => any;
  formatCellValue?: (val: any, measure: string) => string;
  handleColumnDragStart?: (idx: number) => void;
  handleColumnDrop?: (idx: number) => void;
}

export const SharedChartRenderer: React.FC<SharedChartRendererProps> = ({
  selectedViewType,
  selectedDataType,
  selectedMeasures,
  liveAnalyticsData,
  rawData,
  selectedInstances,
  showIndividualInstances,
  typeOfInstance,
  usePresetConfig,
  activePresetColors,
  measureColors,
  customBgColor,
  customTextColor,
  columnAliases,
  thresholds,
  transformations,
  valueMappings,
  metricIcon,
  darkMode,
  clockEnabled,
  clockFormat,
  clockTimezone,
  marqueeBanners = [],
  marqueeDirection,
  marqueeInterval = 5,
  headerBgColor,
  heading,
  subtitle,
  headingAlign,
  headingWeight,
  headingStyle,
  headingColor,
  headingSize,
  headingFont,
  subtitleFontSize,
  subtitleColor,
  subtitleFontWeight,
  subtitleFontStyle,
  subtitleAlignment,
  textContent,
  showIndexColumn,
  tablePageSize = 5,
  tableAutoSlideSeconds = 0,
  rowFilters,
  logoUrl,
  logoWidth,
  logoSize,
  logoAlignment = 'flex-start',
  gaugeTitle,
  timingChartUnit = 'Seconds',
  showTableFooter,
  groupFilter = 'All',
  applyValueMapping = (m, v) => v,
  formatCellValue = (v, m) => String(v),
  handleColumnDragStart = () => {},
  handleColumnDrop = () => {},
}) => {
  const evaluateThreshold = (
    measure: string,
    val: any,
  ): { bg?: string; text?: string; color?: string; target?: string } | null => {
    if (!thresholds || thresholds.length === 0) return null;
    const matchingRules = thresholds.filter(
      (r: any) => r.measure === measure && r.value !== '',
    );
    if (matchingRules.length === 0) return null;

    const numVal = Number(val);
    const isValNaN = isNaN(numVal);

    let bg: string | undefined;
    let text: string | undefined;
    let color: string | undefined;
    let target: string | undefined;

    for (const rule of matchingRules) {
      const ruleVal = Number(rule.value);
      target = rule.target || 'background';
      let matched = false;

      if (isValNaN || isNaN(ruleVal)) {
        if (rule.operator === '==') {
          matched = String(val) === String(rule.value);
        } else if (rule.operator === '!=') {
          matched = String(val) !== String(rule.value);
        }
      } else {
        if (rule.operator === '==') {
          matched = numVal === ruleVal;
        } else if (rule.operator === '!=') {
          matched = numVal !== ruleVal;
        } else if (rule.operator === '>') {
          matched = numVal > ruleVal;
        } else if (rule.operator === '<') {
          matched = numVal < ruleVal;
        } else if (rule.operator === '>=') {
          matched = numVal >= ruleVal;
        } else if (rule.operator === '<=') {
          matched = numVal <= ruleVal;
        }
      }

      if (matched) {
        if (target === 'background' && !bg) bg = rule.bgColor;
        if (target === 'text' && !text) text = rule.bgColor;
        if (!color) color = rule.bgColor;
      }
    }

    if (!bg && !text && !color) return null;
    return { bg, text, color, target };
  };

  const getMeasureDisplayName = (measure: string) =>
    columnAliases[measure] || measure;
  const filteredPreviewData = rawData;
  const sourceData = rawData;
  const [chartFilter, setChartFilter] = useState('');
  const [previewCurrentPage, setPreviewCurrentPage] = useState(1);
  const dragColumnIndex = null;
  const dragOverColumnIndex = null;
  const handleColumnDragOver = (e: any, idx: number) => {
    e.preventDefault();
  };
  const handleColumnDragEnd = () => {};

  const { tableFinalData, topBottomThresholds } = React.useMemo(() => {
    if (selectedViewType !== 'Table') return { tableFinalData: [], topBottomThresholds: {} };
    let data = filteredPreviewData;
    if (chartFilter) {
      data = data.filter(
        (r: any) =>
          chartFilter ===
          (r.agentgroup ||
            r.skillgroup ||
            r.vdngroup ||
            r.campaignname),
      );
    }
    const thresholdsConfig: Record<string, any> = {};
    const topBottomTransforms = transformations.filter((t: any) => t.type === 'topBottomN' && t.topBottomColumn);
    
    if (topBottomTransforms.length > 0) {
      const keptRows = new Set<any>();
      
      topBottomTransforms.forEach((t: any) => {
        const targetCol = t.topBottomColumn;
        
        const validRows = data.filter((r: any) => !isNaN(Number(r[targetCol])));
        validRows.sort((a: any, b: any) => Number(b[targetCol]) - Number(a[targetCol]));
        
        let minTop, maxBottom;
        
        if (t.topN && t.topN > 0 && validRows.length > 0) {
          const topRows = validRows.slice(0, t.topN);
          topRows.forEach((r: any) => keptRows.add(r));
          minTop = Number(topRows[topRows.length - 1][targetCol]);
        }
        
        if (t.bottomN && t.bottomN > 0 && validRows.length > 0) {
          const bottomRows = validRows.slice(Math.max(validRows.length - t.bottomN, 0));
          bottomRows.forEach((r: any) => keptRows.add(r));
          maxBottom = Number(bottomRows[0][targetCol]);
        }
        
        thresholdsConfig[targetCol] = { 
          minTop, 
          maxBottom,
          topColor: t.topColor || '#4ade80',
          bottomColor: t.bottomColor || '#f87171',
        };
      });

      data = data.filter((r: any) => keptRows.has(r));
    }
    return { tableFinalData: data, topBottomThresholds: thresholdsConfig };
  }, [filteredPreviewData, chartFilter, transformations, selectedViewType]);

  const totalPages = tablePageSize > 0 ? Math.ceil(tableFinalData.length / tablePageSize) : 1;
  const totalPagesRef = React.useRef(totalPages);
  
  React.useEffect(() => {
    totalPagesRef.current = totalPages;
  }, [totalPages]);

  React.useEffect(() => {
    if (selectedViewType === 'Table' && tableAutoSlideSeconds && tableAutoSlideSeconds > 0) {
      const interval = setInterval(() => {
        setPreviewCurrentPage(prev => (prev >= totalPagesRef.current ? 1 : prev + 1));
      }, tableAutoSlideSeconds * 1000);
      return () => clearInterval(interval);
    }
  }, [selectedViewType, tableAutoSlideSeconds]);


  return (
    <>
      {selectedViewType === 'Clock' ? (
        <div 
          className='flex-1 w-full h-full flex flex-col relative overflow-hidden transition-all rounded-xl shadow-sm border mt-4'
          style={{
            backgroundColor:
              customBgColor ||
              (usePresetConfig
                ? activePresetColors[0] || (darkMode ? '#181b1f' : '#ffffff')
                : darkMode
                  ? '#181b1f'
                  : '#ffffff'),
            borderColor: usePresetConfig
              ? activePresetColors[1] || (darkMode ? '#2d3139' : '#e5e7eb')
              : darkMode
                ? '#2d3139'
                : '#e5e7eb',
          }}
        >
          <div className='flex-1 w-full h-full flex items-center justify-start p-4'>
            {clockEnabled !== false ? (
              <LiveClockPreview
                format={clockFormat || '12-Hour'}
                tz={clockTimezone || 'Local Time'}
                style={{
                  color: customTextColor
                    ? customTextColor
                    : usePresetConfig
                      ? activePresetColors[1] || (darkMode ? '#cdd9e5' : '#1f2937')
                      : darkMode ? '#cdd9e5' : '#1f2937'
                }}
              />
            ) : (
              <div className='text-gray-400'>Live Clock is disabled</div>
            )}
          </div>
        </div>
      ) : selectedViewType === 'Marquee' ? (
        <div
          className='w-full h-full flex flex-col relative overflow-hidden transition-all rounded-xl shadow-sm'
          style={{
            backgroundColor:
              marqueeBanners[0]?.bgColor ||
              headerBgColor ||
              'rgba(255,255,255,0.9)',
          }}
        >
          {marqueeBanners.length > 0 ? (
            marqueeDirection === 'carousel' ? (
              <div
                className='w-full h-full flex overflow-hidden relative items-center justify-center'
                style={{ containerType: 'size' }}
              >
                <div className='flex items-center justify-center w-full h-full relative'>
                  {marqueeBanners.map((banner: any, i: number) => (
                    <div
                      key={i}
                      className='absolute inset-0 flex items-center justify-center'
                      style={{
                        opacity: marqueeBanners.length > 1 ? 0 : 1,
                        animation:
                          marqueeBanners.length > 1
                            ? `carousel-switch ${marqueeBanners.length * marqueeInterval}s infinite`
                            : 'none',
                        animationDelay: `${i * marqueeInterval}s`,
                        backgroundColor: banner.bgColor || 'transparent',
                      }}
                    >
                      <div
                        className='flex items-center gap-6 shrink-0 p-8 w-full justify-center'
                        style={{ color: banner.textColor || '#FFFFFF' }}
                      >
                        {banner.iconUrl && (
                          <img
                            src={banner.iconUrl}
                            alt='icon'
                            className='object-contain'
                            style={{
                              height: banner.fontSize
                                ? banner.fontSize * 2
                                : 48,
                            }}
                          />
                        )}
                        {banner.type === 'text' ? (
                          <span
                            style={{
                              fontSize: banner.fontSize
                                ? banner.fontSize * 1.5
                                : 24,
                              fontWeight: 'bold',
                              whiteSpace: 'pre-wrap',
                              textAlign: banner.textAlign || 'center',
                              lineHeight: '1.4',
                            }}
                          >
                            {banner.text}
                          </span>
                        ) : (
                          <img
                            src={banner.text}
                            alt='banner'
                            style={{
                              height: banner.fontSize
                                ? banner.fontSize + 40
                                : 80,
                              objectFit: 'contain',
                            }}
                          />
                        )}
                      </div>
                    </div>
                  ))}
                  {marqueeBanners.length > 1 && (
                    <style>{`
                                @keyframes carousel-switch {
                                  0%, ${100 / marqueeBanners.length - 0.001}% { opacity: 1; visibility: visible; }
                                  ${100 / marqueeBanners.length}%, 100% { opacity: 0; visibility: hidden; }
                                }
                              `}</style>
                  )}
                </div>
              </div>
            ) : (
              <div
                className={`w-full h-full flex overflow-hidden relative ${marqueeDirection === 'up' || marqueeDirection === 'down' ? 'flex-col items-center' : 'flex-row items-center'}`}
                style={{ containerType: 'size' }}
              >
                <div
                  className={`flex ${marqueeDirection === 'up' || marqueeDirection === 'down' ? 'flex-col items-center w-full h-max' : 'flex-row items-center w-max h-full'}`}
                  style={{
                    animation: `marquee-scroll ${(1 + Math.max(marqueeBanners.length, marqueeBanners.reduce((acc: number, b: any) => acc + (b.type === 'text' && b.text ? String(b.text).length : 20), 0) / 80)) * marqueeInterval}s linear infinite`,
                  }}
                >
                  <div
                    className={`flex ${marqueeDirection === 'up' || marqueeDirection === 'down' ? 'flex-col items-center w-full gap-32 pb-32' : 'flex-row items-center h-full gap-32 pr-32'}`}
                    style={{
                      minWidth:
                        marqueeDirection === 'up' || marqueeDirection === 'down'
                          ? undefined
                          : '100cqw',
                      minHeight:
                        marqueeDirection === 'up' || marqueeDirection === 'down'
                          ? '100cqh'
                          : undefined,
                    }}
                  >
                    {marqueeBanners.map((banner: any, i: number) => (
                      <div
                        key={i}
                        className={`flex items-center gap-6 shrink-0 ${marqueeDirection === 'up' || marqueeDirection === 'down' ? 'py-8' : 'px-8'}`}
                        style={{ color: banner.textColor || '#FFFFFF' }}
                      >
                        {banner.iconUrl && (
                          <img
                            src={banner.iconUrl}
                            alt='icon'
                            className='object-contain'
                            style={{
                              height: banner.fontSize
                                ? banner.fontSize * 2
                                : 48,
                            }}
                          />
                        )}
                        {banner.type === 'text' ? (
                          <span
                            style={{
                              fontSize: banner.fontSize
                                ? banner.fontSize * 1.5
                                : 24,
                              fontWeight: 'bold',
                              whiteSpace:
                                marqueeDirection === 'up' ||
                                marqueeDirection === 'down'
                                  ? 'normal'
                                  : 'pre',
                              textAlign: banner.textAlign || 'left',
                              lineHeight: '1.4',
                            }}
                          >
                            {banner.text}
                          </span>
                        ) : (
                          <img
                            src={banner.text}
                            alt='banner'
                            style={{
                              height: banner.fontSize
                                ? banner.fontSize + 40
                                : 80,
                              objectFit: 'contain',
                            }}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                  <div
                    className={`flex ${marqueeDirection === 'up' || marqueeDirection === 'down' ? 'flex-col items-center w-full gap-32 pb-32' : 'flex-row items-center h-full gap-32 pr-32'}`}
                    style={{
                      minWidth:
                        marqueeDirection === 'up' || marqueeDirection === 'down'
                          ? undefined
                          : '100cqw',
                      minHeight:
                        marqueeDirection === 'up' || marqueeDirection === 'down'
                          ? '100cqh'
                          : undefined,
                    }}
                    aria-hidden='true'
                  >
                    {marqueeBanners.map((banner: any, i: number) => (
                      <div
                        key={`dup-${i}`}
                        className={`flex items-center gap-6 shrink-0 ${marqueeDirection === 'up' || marqueeDirection === 'down' ? 'py-8' : 'px-8'}`}
                        style={{ color: banner.textColor || '#FFFFFF' }}
                      >
                        {banner.iconUrl && (
                          <img
                            src={banner.iconUrl}
                            alt='icon'
                            className='object-contain'
                            style={{
                              height: banner.fontSize
                                ? banner.fontSize * 2
                                : 48,
                            }}
                          />
                        )}
                        {banner.type === 'text' ? (
                          <span
                            style={{
                              fontSize: banner.fontSize
                                ? banner.fontSize * 1.5
                                : 24,
                              fontWeight: 'bold',
                              whiteSpace:
                                marqueeDirection === 'up' ||
                                marqueeDirection === 'down'
                                  ? 'normal'
                                  : 'pre',
                              textAlign: banner.textAlign || 'left',
                              lineHeight: '1.4',
                            }}
                          >
                            {banner.text}
                          </span>
                        ) : (
                          <img
                            src={banner.text}
                            alt='banner'
                            style={{
                              height: banner.fontSize
                                ? banner.fontSize + 40
                                : 80,
                              objectFit: 'contain',
                            }}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
                <style>{`
                          @keyframes marquee-scroll {
                            0% { transform: ${marqueeDirection === 'up' || marqueeDirection === 'down' ? 'translateY' : 'translateX'}(${marqueeDirection === 'right' || marqueeDirection === 'up' ? '-50%' : '0'}); }
                            100% { transform: ${marqueeDirection === 'up' || marqueeDirection === 'down' ? 'translateY' : 'translateX'}(${marqueeDirection === 'right' || marqueeDirection === 'up' ? '0' : '-50%'}); }
                          }
                        `}</style>
              </div>
            )
          ) : (
            <div className='w-full h-full flex items-center justify-center text-slate-400'>
              No announcements configured
            </div>
          )}
        </div>
      ) : selectedViewType === 'Header' ? (
        <div
          className='flex-1 w-full h-full flex flex-col relative overflow-hidden transition-all rounded-xl shadow-sm mt-4'
          style={{ backgroundColor: headerBgColor }}
        >
          <div className='flex-1 w-full p-4 flex items-center justify-between relative'>
            <div className='flex items-center justify-start gap-4 z-10 shrink-0'>
              {(logoAlignment === 'left' || logoAlignment === 'flex-start') &&
                logoUrl && (
                  <img
                    src={logoUrl}
                    alt='Logo'
                    style={{
                      width: logoWidth,
                      height: logoSize,
                      objectFit: 'contain' as any,
                    }}
                  />
                )}
              {(headingAlign === 'left' || headingAlign === 'flex-start') && (
                <div className='flex flex-col' style={{ textAlign: 'left' }}>
                  <h2
                    className='m-0 uppercase tracking-wide'
                    style={{
                      color: headingColor,
                      fontSize: headingSize,
                      fontFamily: headingFont,
                      fontWeight: headingWeight as any,
                      fontStyle: headingStyle as any,
                    }}
                  >
                    {heading}
                  </h2>
                  {subtitle && (
                    <span
                      className='opacity-80 block w-full'
                      style={{
                        fontSize: subtitleFontSize,
                        color: subtitleColor,
                        fontWeight: subtitleFontWeight as any,
                        fontStyle: subtitleFontStyle as any,
                        textAlign: subtitleAlignment as any,
                      }}
                    >
                      {subtitle}
                    </span>
                  )}
                </div>
              )}
            </div>
            <div className='absolute left-1/2 -translate-x-1/2 flex items-center justify-center gap-4 z-0 whitespace-nowrap'>
              {logoAlignment === 'center' && logoUrl && (
                <img
                  src={logoUrl}
                  alt='Logo'
                  style={{
                    width: logoWidth,
                    height: logoSize,
                    objectFit: 'contain' as any,
                  }}
                />
              )}
              {headingAlign === 'center' && (
                <div className='flex flex-col' style={{ textAlign: 'center' }}>
                  <h2
                    className='m-0 uppercase tracking-wide'
                    style={{
                      color: headingColor,
                      fontSize: headingSize,
                      fontFamily: headingFont,
                      fontWeight: headingWeight as any,
                      fontStyle: headingStyle as any,
                    }}
                  >
                    {heading}
                  </h2>
                  {subtitle && (
                    <span
                      className='opacity-80 block w-full'
                      style={{
                        fontSize: subtitleFontSize,
                        color: subtitleColor,
                        fontWeight: subtitleFontWeight as any,
                        fontStyle: subtitleFontStyle as any,
                        textAlign: subtitleAlignment as any,
                      }}
                    >
                      {subtitle}
                    </span>
                  )}
                </div>
              )}
            </div>
            <div className='flex items-center justify-end gap-4 z-10 shrink-0 ml-auto text-right'>
              {(logoAlignment === 'right' || logoAlignment === 'flex-end') &&
                logoUrl && (
                  <img
                    src={logoUrl}
                    alt='Logo'
                    style={{
                      width: logoWidth,
                      height: logoSize,
                      objectFit: 'contain' as any,
                    }}
                  />
                )}
              {(headingAlign === 'right' || headingAlign === 'flex-end') && (
                <div className='flex flex-col' style={{ textAlign: 'right' }}>
                  <h2
                    className='m-0 uppercase tracking-wide'
                    style={{
                      color: headingColor,
                      fontSize: headingSize,
                      fontFamily: headingFont,
                      fontWeight: headingWeight as any,
                      fontStyle: headingStyle as any,
                    }}
                  >
                    {heading}
                  </h2>
                  {subtitle && (
                    <span
                      className='opacity-80 block w-full'
                      style={{
                        fontSize: subtitleFontSize,
                        color: subtitleColor,
                        fontWeight: subtitleFontWeight as any,
                        fontStyle: subtitleFontStyle as any,
                        textAlign: subtitleAlignment as any,
                      }}
                    >
                      {subtitle}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : selectedViewType === 'Metric Card' ? (
        <div className='flex-1 w-full h-full flex items-center justify-center p-4 bg-gray-50 border mt-4 rounded relative overflow-hidden'>
          {(() => {
            const measure = selectedMeasures[0];
            // Get raw source data (bypasses per-row 0/1 transformation)
            const rawSourceData: any[] =
              (liveAnalyticsData as any)[
                selectedDataType === 'Skillset' ? 'Skill' : selectedDataType
              ] || [];
            const sourceData =
              groupFilter !== 'All'
                ? rawSourceData.filter(
                    (row: any) =>
                      row.agentgroup === groupFilter ||
                      row.skillgroup === groupFilter ||
                      row.vdngroup === groupFilter,
                  )
                : rawSourceData;
            const rawData = filteredPreviewData;
            // Check for a "Replace All" active transform — it overrides the measure entirely
            const replaceAllTransform = transformations.find(
              (t) => t.replaceAll,
            );
            const effectiveMeasure = replaceAllTransform
              ? replaceAllTransform.alias ||
                (replaceAllTransform.type === 'count'
                  ? `Count of ${columnAliases[replaceAllTransform.countColumn || ''] || replaceAllTransform.countColumn} = ${replaceAllTransform.countValue}`
                  : `${columnAliases[replaceAllTransform.leftColumn] || replaceAllTransform.leftColumn} ${replaceAllTransform.binaryOperator === '*' ? '×' : replaceAllTransform.binaryOperator === '/' ? '÷' : replaceAllTransform.binaryOperator} ${columnAliases[replaceAllTransform.rightColumn] || replaceAllTransform.rightColumn}`)
              : measure;
            const displayMeasureName =
              effectiveMeasure || selectedDataType || 'Metric';

            let sum = 0;
            if (typeOfInstance === 'Multiple') {
              const globalRow: any = {};
              // 1. Sum all base numeric columns
              sourceData.forEach((row: any) => {
                const label =
                  row.agentgroup ||
                  row.skillgroup ||
                  row.vdngroup ||
                  row.campaignname ||
                  'Unknown';
                if (
                  selectedInstances.length === 0 ||
                  selectedInstances.includes(label)
                ) {
                  Object.keys(row).forEach((k) => {
                    if (
                      typeof row[k] === 'number' ||
                      (!isNaN(Number(row[k])) && String(row[k]).trim() !== '')
                    ) {
                      globalRow[k] = (globalRow[k] || 0) + Number(row[k]);
                    }
                  });
                }
              });

              // 2. Apply count transformations
              transformations.forEach((t) => {
                if (t.type === 'count') {
                  const targetVal = String(t.countValue ?? '');
                  const col = t.countColumn || '';
                  const colName =
                    t.alias ||
                    `Count of ${columnAliases[t.countColumn || ''] || t.countColumn} = ${t.countValue}`;
                  const count = sourceData.filter((row: any) => {
                    const label =
                      row.agentgroup ||
                      row.skillgroup ||
                      row.vdngroup ||
                      row.campaignname ||
                      'Unknown';
                    if (
                      selectedInstances.length > 0 &&
                      !selectedInstances.includes(label)
                    )
                      return false;
                    return String(row[col] ?? '') === targetVal;
                  }).length;
                  globalRow[colName] = count;
                }
              });

              // 3. Apply binary transformations sequentially
              transformations.forEach((t) => {
                if (t.type !== 'count') {
                  const colName =
                    t.alias ||
                    `${columnAliases[t.leftColumn] || t.leftColumn} ${t.binaryOperator === '*' ? '×' : t.binaryOperator === '/' ? '÷' : t.binaryOperator} ${columnAliases[t.rightColumn] || t.rightColumn}`;
                  const leftVal =
                    globalRow[t.leftColumn] !== undefined
                      ? Number(globalRow[t.leftColumn])
                      : !isNaN(Number(t.leftColumn))
                        ? Number(t.leftColumn)
                        : 0;
                  const rightVal =
                    globalRow[t.rightColumn] !== undefined
                      ? Number(globalRow[t.rightColumn])
                      : !isNaN(Number(t.rightColumn))
                        ? Number(t.rightColumn)
                        : 0;
                  let res = 0;
                  if (t.binaryOperator === '+') res = leftVal + rightVal;
                  else if (t.binaryOperator === '-') res = leftVal - rightVal;
                  else if (t.binaryOperator === '*') res = leftVal * rightVal;
                  else if (t.binaryOperator === '/')
                    res = rightVal !== 0 ? leftVal / rightVal : 0;
                  globalRow[colName] = res;
                }
              });

              sum = Number(globalRow[effectiveMeasure]) || 0;
            } else {
              // Single row lookup
              if (selectedInstances.length > 0) {
                const target = rawData.find((row: any) => {
                  const label =
                    row.agentgroup ||
                    row.skillgroup ||
                    row.vdngroup ||
                    row.campaignname ||
                    'Unknown';
                  return selectedInstances.includes(label);
                });
                sum = Number(target?.[effectiveMeasure]) || 0;
              } else {
                sum = Number(rawData[0]?.[effectiveMeasure]) || 0;
              }
            }

            let formattedSum: any = sum;
            if (sum > 999) {
              formattedSum = sum.toLocaleString();
            }
            const percentage = ((sum % 20) + 5).toFixed(2);
            const isPositive = sum % 2 === 0;

            return (
              <div
                className='w-[320px] h-[140px] flex flex-col justify-between p-4 rounded-xl shadow-sm border border-gray-100 bg-white'
                style={{
                  backgroundColor:
                    customBgColor ||
                    (usePresetConfig
                      ? activePresetColors[0] ||
                        (darkMode ? '#181b1f' : '#ffffff')
                      : darkMode
                        ? '#181b1f'
                        : '#ffffff'),
                }}
              >
                <div className='flex justify-between items-start w-full'>
                  <span
                    className='text-sm font-medium truncate max-w-[70%]'
                    style={{
                      color: usePresetConfig
                        ? activePresetColors[3] || '#4b5563'
                        : '#4b5563',
                    }}
                  >
                    {getMeasureDisplayName(measure) ||
                      selectedDataType ||
                      'Metric'}
                  </span>
                  <span
                    className={`text-xs font-semibold flex items-center gap-1 ${isPositive ? 'text-emerald-500' : 'text-rose-500'}`}
                  >
                    {isPositive ? <ArrowUpOutlined /> : <ArrowDownOutlined />}{' '}
                    {percentage}%
                  </span>
                </div>
                <div className='flex justify-between items-end w-full'>
                  <div
                    className='flex items-center justify-center w-10 h-10 rounded-full bg-opacity-10'
                    style={{
                      backgroundColor: usePresetConfig
                        ? activePresetColors[1] + '20' || '#10b98120'
                        : '#10b98120',
                    }}
                  >
                    {React.createElement(
                      AVAILABLE_ICONS[metricIcon] || ClockCircleOutlined,
                      {
                        className: 'text-xl',
                        style: {
                          color: usePresetConfig
                            ? activePresetColors[1] || '#10b981'
                            : '#10b981',
                        },
                      },
                    )}
                  </div>
                  <span
                    className='text-4xl font-bold tracking-tight text-right truncate max-w-[70%]'
                    style={{
                      color: customTextColor
                        ? customTextColor
                        : usePresetConfig
                          ? activePresetColors[3] || '#111827'
                          : '#111827',
                    }}
                  >
                    {formattedSum}
                  </span>
                </div>
              </div>
            );
          })()}
        </div>
      ) : selectedViewType === 'Gauge Chart' ? (
        <div
          className='flex-1 w-full flex items-center justify-center border mt-4 rounded relative'
          style={{
            backgroundColor:
              customBgColor ||
              (usePresetConfig
                ? activePresetColors[0] || (darkMode ? '#181b1f' : '#ffffff')
                : darkMode
                  ? '#181b1f'
                  : '#ffffff'),
            borderColor: usePresetConfig
              ? activePresetColors[1] || (darkMode ? '#2d3139' : '#e5e7eb')
              : darkMode
                ? '#2d3139'
                : '#e5e7eb',
          }}
        >
          {/* Gauge Chart SVG */}
          {(() => {
            const measure = selectedMeasures[0];
            // Get raw source data (bypasses per-row 0/1 transformation)
            const rawSourceData: any[] =
              (liveAnalyticsData as any)[
                selectedDataType === 'Skillset' ? 'Skill' : selectedDataType
              ] || [];
            const sourceData =
              groupFilter !== 'All'
                ? rawSourceData.filter(
                    (row: any) =>
                      row.agentgroup === groupFilter ||
                      row.skillgroup === groupFilter ||
                      row.vdngroup === groupFilter,
                  )
                : rawSourceData;
            const rawData = filteredPreviewData;
            // Check for a "Replace All" active transform — it overrides the measure entirely
            const replaceAllTransform = transformations.find(
              (t) => t.replaceAll,
            );
            const effectiveMeasure = replaceAllTransform
              ? replaceAllTransform.alias ||
                (replaceAllTransform.type === 'count'
                  ? `Count of ${columnAliases[replaceAllTransform.countColumn || ''] || replaceAllTransform.countColumn} = ${replaceAllTransform.countValue}`
                  : `${columnAliases[replaceAllTransform.leftColumn] || replaceAllTransform.leftColumn} ${replaceAllTransform.binaryOperator === '*' ? '×' : replaceAllTransform.binaryOperator === '/' ? '÷' : replaceAllTransform.binaryOperator} ${columnAliases[replaceAllTransform.rightColumn] || replaceAllTransform.rightColumn}`)
              : measure;
            const displayMeasureName =
              effectiveMeasure || selectedDataType || 'Metric';

            let sum = 0;
            if (typeOfInstance === 'Multiple') {
              const globalRow: any = {};
              // 1. Sum all base numeric columns
              sourceData.forEach((row: any) => {
                const label =
                  row.agentgroup ||
                  row.skillgroup ||
                  row.vdngroup ||
                  row.campaignname ||
                  'Unknown';
                if (
                  selectedInstances.length === 0 ||
                  selectedInstances.includes(label)
                ) {
                  Object.keys(row).forEach((k) => {
                    if (
                      typeof row[k] === 'number' ||
                      (!isNaN(Number(row[k])) && String(row[k]).trim() !== '')
                    ) {
                      globalRow[k] = (globalRow[k] || 0) + Number(row[k]);
                    }
                  });
                }
              });

              // 2. Apply count transformations
              transformations.forEach((t) => {
                if (t.type === 'count') {
                  const targetVal = String(t.countValue ?? '');
                  const col = t.countColumn || '';
                  const colName =
                    t.alias ||
                    `Count of ${columnAliases[t.countColumn || ''] || t.countColumn} = ${t.countValue}`;
                  const count = sourceData.filter((row: any) => {
                    const label =
                      row.agentgroup ||
                      row.skillgroup ||
                      row.vdngroup ||
                      row.campaignname ||
                      'Unknown';
                    if (
                      selectedInstances.length > 0 &&
                      !selectedInstances.includes(label)
                    )
                      return false;
                    return String(row[col] ?? '') === targetVal;
                  }).length;
                  globalRow[colName] = count;
                }
              });

              // 3. Apply binary transformations sequentially
              transformations.forEach((t) => {
                if (t.type !== 'count') {
                  const colName =
                    t.alias ||
                    `${columnAliases[t.leftColumn] || t.leftColumn} ${t.binaryOperator === '*' ? '×' : t.binaryOperator === '/' ? '÷' : t.binaryOperator} ${columnAliases[t.rightColumn] || t.rightColumn}`;
                  const leftVal =
                    globalRow[t.leftColumn] !== undefined
                      ? Number(globalRow[t.leftColumn])
                      : !isNaN(Number(t.leftColumn))
                        ? Number(t.leftColumn)
                        : 0;
                  const rightVal =
                    globalRow[t.rightColumn] !== undefined
                      ? Number(globalRow[t.rightColumn])
                      : !isNaN(Number(t.rightColumn))
                        ? Number(t.rightColumn)
                        : 0;
                  let res = 0;
                  if (t.binaryOperator === '+') res = leftVal + rightVal;
                  else if (t.binaryOperator === '-') res = leftVal - rightVal;
                  else if (t.binaryOperator === '*') res = leftVal * rightVal;
                  else if (t.binaryOperator === '/')
                    res = rightVal !== 0 ? leftVal / rightVal : 0;
                  globalRow[colName] = res;
                }
              });

              sum = Number(globalRow[effectiveMeasure]) || 0;
            } else {
              // Single row lookup
              if (selectedInstances.length > 0) {
                const target = rawData.find((row: any) => {
                  const label =
                    row.agentgroup ||
                    row.skillgroup ||
                    row.vdngroup ||
                    row.campaignname ||
                    'Unknown';
                  return selectedInstances.includes(label);
                });
                sum = Number(target?.[effectiveMeasure]) || 0;
              } else {
                sum = Number(rawData[0]?.[effectiveMeasure]) || 0;
              }
            }

            return (
              <div className='relative w-full h-full flex flex-col items-center justify-center p-4 min-h-[250px]'>
                {(() => {
                  const thresholdResult = evaluateThreshold(measure, sum);
                  const isBg =
                    thresholdResult && thresholdResult?.bg !== undefined;
                  const isText =
                    thresholdResult && thresholdResult?.text !== undefined;
                  const activeColor = thresholdResult
                    ? thresholdResult?.bg || thresholdResult?.text
                    : undefined;
                  return (
                    <>
                      <div className='absolute top-4 left-4 flex flex-col'>
                        <div className='flex items-center gap-2'>
                          <span
                            className='text-sm font-semibold truncate max-w-[140px]'
                            style={{
                              color: usePresetConfig
                                ? activePresetColors[3] || (darkMode ? '#cdd9e5' : '#1f2937')
                                : darkMode ? '#cdd9e5' : '#1f2937',
                            }}
                          >
                            {gaugeTitle ||
                              selectedInstances[0] ||
                              (selectedDataType !== 'Select'
                                ? selectedDataType
                                : 'Preview')}
                          </span>
                          <div className='w-2.5 h-2.5 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]'></div>
                        </div>
                      </div>

                      <div className='relative w-[95%] max-w-[550px] aspect-[5/3] mt-6'>
                        <svg
                          viewBox='0 0 100 60'
                          className='w-full h-full overflow-visible drop-shadow-md'
                        >
                          <defs>
                            <linearGradient
                              id='gaugeColors'
                              x1='0%'
                              y1='0%'
                              x2='100%'
                              y2='0%'
                            >
                              <stop offset='0%' stopColor='#ef4444' />
                              <stop offset='65%' stopColor='#ef4444' />
                              <stop offset='65.1%' stopColor='#eab308' />
                              <stop offset='85%' stopColor='#eab308' />
                              <stop offset='85.1%' stopColor='#22c55e' />
                              <stop offset='100%' stopColor='#22c55e' />
                            </linearGradient>
                          </defs>
                          {/* Inner thick dark track */}
                          <path
                            d='M 15 50 A 35 35 0 0 1 85 50'
                            fill='none'
                            stroke={
                              usePresetConfig
                                ? activePresetColors[2] || '#e5e7eb'
                                : '#f3f4f6'
                            }
                            strokeWidth='14'
                            strokeLinecap='butt'
                          />
                          {/* Inner thick colored track */}
                          <path
                            d='M 15 50 A 35 35 0 0 1 85 50'
                            fill='none'
                            stroke={activeColor || 'url(#gaugeColors)'}
                            strokeWidth='14'
                            strokeLinecap='butt'
                            strokeDasharray={109.95}
                            strokeDashoffset={
                              109.95 -
                              (Math.min(Math.max(sum, 0), 100) / 100) * 109.95
                            }
                            className='transition-all duration-1000 ease-out'
                          />
                          {/* Outer thin colored track */}
                          <path
                            d='M 5 50 A 45 45 0 0 1 95 50'
                            fill='none'
                            stroke={activeColor || 'url(#gaugeColors)'}
                            strokeWidth='2'
                            strokeLinecap='round'
                            strokeDasharray={141.37}
                            strokeDashoffset={
                              141.37 -
                              (Math.min(Math.max(sum, 0), 100) / 100) * 141.37
                            }
                            className='transition-all duration-1000 ease-out'
                          />
                          <text
                            x='50'
                            y='45'
                            textAnchor='middle'
                            fontWeight='700'
                            style={{
                              fontSize:
                                String(
                                  Number.isInteger(sum)
                                    ? sum
                                    : parseFloat(sum.toFixed(1)),
                                ).length > 4
                                  ? '10px'
                                  : '12px',
                              fill: activeColor
                                ? activeColor
                                : customTextColor
                                  ? customTextColor
                                  : usePresetConfig
                                    ? activePresetColors[1] || (darkMode ? '#cdd9e5' : '#1f2937')
                                    : darkMode ? '#cdd9e5' : '#1f2937',
                            }}
                          >
                            {Number.isInteger(sum)
                              ? sum
                              : parseFloat(sum.toFixed(1))}
                          </text>

                        </svg>
                      </div>
                    </>
                  );
                })()}
              </div>
            );
          })()}
        </div>
      ) : selectedViewType === 'Timing Chart' ? (
        <div
          className='flex-1 w-full flex items-center justify-center border mt-4 rounded relative'
          style={{
            backgroundColor:
              customBgColor ||
              (usePresetConfig
                ? activePresetColors[0] || '#0f172a'
                : '#0f172a'),
            borderColor: usePresetConfig
              ? activePresetColors[1] || '#1e293b'
              : '#1e293b',
          }}
        >
          {(() => {
            const measure = selectedMeasures[0];
            const rawData = filteredPreviewData;

            const replaceAllTransform = transformations.find(
              (t) => t.replaceAll,
            );
            const effectiveMeasure = replaceAllTransform
              ? replaceAllTransform.alias ||
                (replaceAllTransform.type === 'count'
                  ? `Count of ${columnAliases[replaceAllTransform.countColumn || ''] || replaceAllTransform.countColumn} = ${replaceAllTransform.countValue}`
                  : `${columnAliases[replaceAllTransform.leftColumn] || replaceAllTransform.leftColumn} ${replaceAllTransform.binaryOperator === '*' ? '×' : replaceAllTransform.binaryOperator === '/' ? '÷' : replaceAllTransform.binaryOperator} ${columnAliases[replaceAllTransform.rightColumn] || replaceAllTransform.rightColumn}`)
              : measure;

            const binaryTransform = transformations.find((t) => {
              if (t.type === 'count') return false;
              const colName =
                t.alias ||
                `${columnAliases[t.leftColumn] || t.leftColumn} ${t.binaryOperator === '*' ? '×' : t.binaryOperator === '/' ? '÷' : t.binaryOperator} ${columnAliases[t.rightColumn] || t.rightColumn}`;
              return colName === effectiveMeasure;
            });

            let rawValue = 0;
            if (binaryTransform && typeOfInstance === 'Multiple') {
              let leftSum = 0;
              let rightSum = 0;
              rawData.forEach(
                (row: {
                  [x: string]: any;
                  agentgroup: any;
                  skillgroup: any;
                  vdngroup: any;
                  campaignname: any;
                }) => {
                  const label =
                    row.agentgroup ||
                    row.skillgroup ||
                    row.vdngroup ||
                    row.campaignname ||
                    'Unknown';
                  if (
                    selectedInstances.length === 0 ||
                    selectedInstances.includes(label)
                  ) {
                    leftSum += Number(row[binaryTransform.leftColumn]) || 0;
                    rightSum += Number(row[binaryTransform.rightColumn]) || 0;
                  }
                },
              );
              if (binaryTransform.binaryOperator === '+')
                rawValue = leftSum + rightSum;
              else if (binaryTransform.binaryOperator === '-')
                rawValue = leftSum - rightSum;
              else if (binaryTransform.binaryOperator === '*')
                rawValue = leftSum * rightSum;
              else if (binaryTransform.binaryOperator === '/')
                rawValue = rightSum !== 0 ? leftSum / rightSum : 0;
            } else if (typeOfInstance === 'Multiple') {
              rawData.forEach(
                (row: {
                  [x: string]: any;
                  agentgroup: any;
                  skillgroup: any;
                  vdngroup: any;
                  campaignname: any;
                }) => {
                  const label =
                    row.agentgroup ||
                    row.skillgroup ||
                    row.vdngroup ||
                    row.campaignname ||
                    'Unknown';
                  if (
                    selectedInstances.length === 0 ||
                    selectedInstances.includes(label)
                  ) {
                    rawValue += Number(row[effectiveMeasure]) || 0;
                  }
                },
              );
            } else {
              if (selectedInstances.length > 0) {
                const target = rawData.find(
                  (row: {
                    agentgroup: any;
                    skillgroup: any;
                    vdngroup: any;
                    campaignname: any;
                  }) => {
                    const label =
                      row.agentgroup ||
                      row.skillgroup ||
                      row.vdngroup ||
                      row.campaignname ||
                      'Unknown';
                    return selectedInstances.includes(label);
                  },
                );
                rawValue = Number(target?.[effectiveMeasure]) || 0;
              } else {
                rawValue = Number(rawData[0]?.[effectiveMeasure]) || 0;
              }
            }

            let hh = '00';
            let mm = '00';
            let ss = '00';
            let timeStr = '00:00:00';

            if (timingChartUnit.startsWith('Timestamp')) {
              // Handle Timestamp to Time of Day conversion
              const isMillis = timingChartUnit.includes('Milliseconds');
              const is12h = timingChartUnit.includes('12h');
              const date = new Date(isMillis ? rawValue : rawValue * 1000);

              let rawH = date.getUTCHours();
              mm = String(date.getUTCMinutes()).padStart(2, '0');
              ss = String(date.getUTCSeconds()).padStart(2, '0');

              if (is12h) {
                const ampm = rawH >= 12 ? 'PM' : 'AM';
                rawH = rawH % 12;
                rawH = rawH ? rawH : 12; // the hour '0' should be '12'
                hh = String(rawH).padStart(2, '0');
                timeStr = `${hh}:${mm}:${ss} ${ampm}`;
              } else {
                hh = String(rawH).padStart(2, '0');
                timeStr = `${hh}:${mm}:${ss}`;
              }
            } else {
              // Handle Duration conversion
              let totalSeconds = 0;
              if (
                timingChartUnit === 'Duration (Milliseconds)' ||
                timingChartUnit === 'Milliseconds'
              ) {
                totalSeconds = Math.floor(rawValue / 1000);
              } else if (
                timingChartUnit === 'Duration (Seconds)' ||
                timingChartUnit === 'Seconds'
              ) {
                totalSeconds = Math.floor(rawValue);
              } else if (
                timingChartUnit === 'Duration (Minutes)' ||
                timingChartUnit === 'Minutes'
              ) {
                totalSeconds = Math.floor(rawValue * 60);
              } else if (
                timingChartUnit === 'Duration (Hours)' ||
                timingChartUnit === 'Hours'
              ) {
                totalSeconds = Math.floor(rawValue * 3600);
              }

              hh = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
              mm = String(Math.floor((totalSeconds % 3600) / 60)).padStart(
                2,
                '0',
              );
              ss = String(totalSeconds % 60).padStart(2, '0');
              timeStr = `${hh}:${mm}:${ss}`;
            }
            const textColor = customTextColor
              ? customTextColor
              : usePresetConfig
                ? activePresetColors[2] || '#ffffff'
                : '#ffffff';
            const accentColor = usePresetConfig
              ? activePresetColors[3] || '#38bdf8'
              : '#38bdf8';
            const thresholdResult = evaluateThreshold(measure, rawValue);
            const isBg = thresholdResult && thresholdResult?.bg !== undefined;
            const isText =
              thresholdResult && thresholdResult?.text !== undefined;
            return (
              <>
                {isBg && (
                  <div
                    className='absolute inset-0 z-0 rounded'
                    style={{ backgroundColor: thresholdResult?.bg }}
                  ></div>
                )}
                <div
                  className='relative w-full h-full flex flex-col items-center justify-center p-4 min-h-[80px] z-10 overflow-hidden'
                  style={{ containerType: 'size' }}
                >
                  <span
                    className='font-bold tabular-nums w-full text-center'
                    style={{
                      fontSize: 'clamp(1.5rem, min(15cqw, 35cqh), 4.5rem)',
                      letterSpacing: '0.05em',
                      color: isText
                        ? thresholdResult?.text
                        : isBg
                          ? '#ffffff'
                          : textColor,
                      fontFamily: 'monospace',
                      textShadow: isBg ? 'none' : `0 0 20px ${accentColor}40`,
                    }}
                  >
                    {timeStr}
                  </span>

                </div>
              </>
            );
          })()}
        </div>
      ) : selectedViewType === 'BillBoard' ? (
        <div
          className='flex-1 w-full flex flex-col items-center justify-center border mt-4 rounded relative transition-colors'
          style={{
            backgroundColor:
              customBgColor ||
              (usePresetConfig
                ? activePresetColors[0] || (darkMode ? '#181b1f' : '#ffffff')
                : darkMode
                  ? '#181b1f'
                  : '#ffffff'),
            borderColor: usePresetConfig
              ? activePresetColors[1] || (darkMode ? '#2d3139' : '#e5e7eb')
              : darkMode
                ? '#2d3139'
                : '#e5e7eb',
          }}
        >
          {(() => {
            const measure = selectedMeasures[0];
            if (!measure)
              return (
                <span className='text-[80px] font-semibold text-gray-800'>
                  0
                </span>
              );
            // Get raw source data (bypasses per-row 0/1 transformation)
            const rawSourceData: any[] =
              (liveAnalyticsData as any)[
                selectedDataType === 'Skillset' ? 'Skill' : selectedDataType
              ] || [];
            const sourceData =
              groupFilter !== 'All'
                ? rawSourceData.filter(
                    (row: any) =>
                      row.agentgroup === groupFilter ||
                      row.skillgroup === groupFilter ||
                      row.vdngroup === groupFilter,
                  )
                : rawSourceData;
            const rawData = filteredPreviewData;

            const replaceAllTransform = transformations.find(
              (t) => t.replaceAll,
            );
            const effectiveMeasure = replaceAllTransform
              ? replaceAllTransform.alias ||
                (replaceAllTransform.type === 'count'
                  ? `Count of ${columnAliases[replaceAllTransform.countColumn || ''] || replaceAllTransform.countColumn} = ${replaceAllTransform.countValue}`
                  : `${columnAliases[replaceAllTransform.leftColumn] || replaceAllTransform.leftColumn} ${replaceAllTransform.binaryOperator === '*' ? '×' : replaceAllTransform.binaryOperator === '/' ? '÷' : replaceAllTransform.binaryOperator} ${columnAliases[replaceAllTransform.rightColumn] || replaceAllTransform.rightColumn}`)
              : measure;

            // Detect count transformation
            const countTransform =
              transformations.find((t) => {
                if (t.type !== 'count') return false;
                const colName =
                  t.alias ||
                  `Count of ${columnAliases[t.countColumn || ''] || t.countColumn} = ${t.countValue}`;
                return colName === effectiveMeasure;
              }) ||
              transformations.find(
                (t) => t.type === 'count' && t.countColumn && t.countValue,
              ) ||
              null;

            const binaryTransform = transformations.find((t) => {
              if (t.type === 'count') return false;
              const colName =
                t.alias ||
                `${columnAliases[t.leftColumn] || t.leftColumn} ${t.binaryOperator === '*' ? '×' : t.binaryOperator === '/' ? '÷' : t.binaryOperator} ${columnAliases[t.rightColumn] || t.rightColumn}`;
              return colName === effectiveMeasure;
            });

            let val = '0';
            if (countTransform) {
              const targetVal = String(countTransform.countValue ?? '');
              const col = countTransform.countColumn || '';
              const count = sourceData.filter((row: any) => {
                const label =
                  row.agentgroup ||
                  row.skillgroup ||
                  row.vdngroup ||
                  row.campaignname ||
                  'Unknown';
                if (
                  selectedInstances.length > 0 &&
                  !selectedInstances.includes(label)
                )
                  return false;
                return String(row[col] ?? '') === targetVal;
              }).length;
              val = String(count);
            } else if (binaryTransform && typeOfInstance === 'Multiple') {
              let leftSum = 0;
              let rightSum = 0;
              rawData.forEach(
                (row: {
                  [x: string]: any;
                  agentgroup: any;
                  skillgroup: any;
                  vdngroup: any;
                  campaignname: any;
                }) => {
                  const label =
                    row.agentgroup ||
                    row.skillgroup ||
                    row.vdngroup ||
                    row.campaignname ||
                    'Unknown';
                  if (
                    selectedInstances.length === 0 ||
                    selectedInstances.includes(label)
                  ) {
                    leftSum += Number(row[binaryTransform.leftColumn]) || 0;
                    rightSum += Number(row[binaryTransform.rightColumn]) || 0;
                  }
                },
              );
              let sum = 0;
              if (binaryTransform.binaryOperator === '+')
                sum = leftSum + rightSum;
              else if (binaryTransform.binaryOperator === '-')
                sum = leftSum - rightSum;
              else if (binaryTransform.binaryOperator === '*')
                sum = leftSum * rightSum;
              else if (binaryTransform.binaryOperator === '/')
                sum = rightSum !== 0 ? leftSum / rightSum : 0;
              val = String(sum);
            } else if (typeOfInstance === 'Multiple') {
              let sum = 0;
              rawData.forEach(
                (row: {
                  [x: string]: any;
                  agentgroup: any;
                  skillgroup: any;
                  vdngroup: any;
                  campaignname: any;
                }) => {
                  const label =
                    row.agentgroup ||
                    row.skillgroup ||
                    row.vdngroup ||
                    row.campaignname ||
                    'Unknown';
                  if (
                    selectedInstances.length === 0 ||
                    selectedInstances.includes(label)
                  ) {
                    sum += Number(row[effectiveMeasure]) || 0;
                  }
                },
              );
              val = String(sum);
            } else {
              if (selectedInstances.length > 0) {
                const target = rawData.find(
                  (row: {
                    agentgroup: any;
                    skillgroup: any;
                    vdngroup: any;
                    campaignname: any;
                  }) => {
                    const label =
                      row.agentgroup ||
                      row.skillgroup ||
                      row.vdngroup ||
                      row.campaignname ||
                      'Unknown';
                    return selectedInstances.includes(label);
                  },
                );
                val = String(target?.[effectiveMeasure] || '0');
              } else {
                val = String(rawData[0]?.[effectiveMeasure] || '0');
              }
            }
            const thresholdResult = evaluateThreshold(measure, val);
            const isBg = thresholdResult && thresholdResult?.bg !== undefined;
            const isText =
              thresholdResult && thresholdResult?.text !== undefined;

            return (
              <>
                {isBg && (
                  <div
                    className='absolute inset-0 z-0 rounded'
                    style={{ backgroundColor: thresholdResult?.bg }}
                  ></div>
                )}
                <span
                  className='text-[80px] font-semibold relative z-10'
                  style={{
                    color: isText
                      ? thresholdResult?.text
                      : customTextColor
                        ? customTextColor
                        : isBg
                          ? '#ffffff'
                          : usePresetConfig
                            ? activePresetColors[1] || '#1f2937'
                            : '#1f2937',
                  }}
                >
                  {val}
                </span>
              </>
            );
          })()}
        </div>
      ) : selectedViewType === 'Pie Chart' ||
        selectedViewType === 'Donut Chart' ? (
        <div 
          className='flex-1 w-full flex flex-col relative items-center justify-center border border-gray-200 border-opacity-50 dark:border-[#2d3139] mt-4 rounded'
          style={{ backgroundColor: customBgColor || undefined }}
        >
          {(() => {
            const measure = selectedMeasures[0];
            const rawData = filteredPreviewData;
            let pieData = rawData.map(
              (row: {
                [x: string]: any;
                agentgroup: any;
                skillgroup: any;
                vdngroup: any;
                campaignname: any;
              }) => ({
                label:
                  row.agentgroup ||
                  row.skillgroup ||
                  row.vdngroup ||
                  row.campaignname ||
                  'Unknown',
                val: measure ? Number(row[measure]) || 0 : 0,
              }),
            );

            const filterOptions = Array.from(
              new Set(pieData.map((d: { label: any }) => d.label)),
            ).map((label) => ({
              label,
              value: label,
            }));

            if (chartFilter) {
              pieData = pieData.filter(
                (d: { label: string }) => d.label === chartFilter,
              );
            }

            const total = pieData.reduce(
              (acc: any, item: { val: any }) => acc + item.val,
              0,
            );
            const series = pieData.map((d: { val: any }) => d.val);
            const labels = pieData.map((d: { label: any }) => d.label);

            const colors = pieData.map((item: { val: any }, i: number) => {
              const thresholdResult = evaluateThreshold(measure, item.val);
              return thresholdResult && thresholdResult?.bg
                ? thresholdResult?.bg
                : activePresetColors[i % activePresetColors.length];
            });

            const options: any = {
              chart: {
                type: selectedViewType === 'Pie Chart' ? 'pie' : 'donut',
                animations: {
                  enabled: true,
                  dynamicAnimation: { speed: 350 },
                },
                toolbar: { show: false },
                background: 'transparent',
              },
              labels: labels,
              colors: colors.length > 0 ? colors : activePresetColors,
              legend: {
                show: true,
                position: 'bottom',
                offsetY: 0,
                fontSize: '13px',
                fontFamily: 'inherit',
                markers: { width: 10, height: 10, radius: 5 },
                itemMargin: { horizontal: 10, vertical: 5 },
                labels: { colors: customTextColor || '#374151' },
              },
              plotOptions: {
                pie: {
                  donut: {
                    size: '65%',
                    labels: {
                      show: selectedViewType === 'Donut Chart',
                      name: {
                        show: true,
                        fontSize: '14px',
                        color: customTextColor || '#64748b',
                      },
                      value: {
                        show: true,
                        fontSize: '18px',
                        fontWeight: 600,
                        color: customTextColor || '#334155',
                        formatter: (val: any) => val,
                      },
                      total: {
                        show: true,
                        showAlways: false,
                        label: measure
                          ? (columnAliases[measure] || measure).slice(0, 15)
                          : 'Total',
                        fontSize: '12px',
                        color: customTextColor || '#64748b',
                        formatter: function (w: any) {
                          return w.globals.seriesTotals.reduce(
                            (a: any, b: any) => a + b,
                            0,
                          );
                        },
                      },
                    },
                  },
                },
              },
              dataLabels: { enabled: false },
              tooltip: {
                enabled: true,
                theme: 'light',
                y: { formatter: (val: any) => val },
              },
              stroke: { width: 1, colors: ['#ffffff'] },
            };

            return (
              <>
                <div className='absolute right-4 top-4 text-right z-10'>
                  <div 
                    className='text-xs text-gray-500 mb-1'
                    style={{ color: customTextColor || undefined }}
                  >
                    Filter by{' '}
                    {selectedDataType !== 'Select'
                      ? selectedDataType
                      : 'Measure'}
                  </div>
                  <Select
                    size='small'
                    className='w-32'
                    placeholder='Search'
                    allowClear
                    options={filterOptions}
                    value={chartFilter}
                    onChange={setChartFilter}
                    showSearch
                    optionFilterProp='children'
                  />
                </div>

                <div className='w-full h-full min-h-[400px] flex items-center justify-center p-4'>
                  {series.length > 0 && total > 0 ? (
                    <Chart
                      options={options}
                      series={series}
                      type={selectedViewType === 'Pie Chart' ? 'pie' : 'donut'}
                      width='100%'
                      height='100%'
                    />
                  ) : (
                    <div className='text-sm font-medium text-gray-500'>
                      No data available
                    </div>
                  )}
                </div>
              </>
            );
          })()}
        </div>
      ) : selectedViewType === 'Text Panel' ? (
        <div
          className='w-full h-full flex p-4 text-slate-700 whitespace-pre-wrap overflow-auto text-base'
          style={{
            textAlign: headingAlign as any,
            fontWeight: headingWeight as any,
            fontStyle: headingStyle as any,
            color: headingColor,
            fontSize: headingSize,
          }}
        >
          {textContent || 'Enter text in the configuration panel'}
        </div>
      ) : selectedViewType === 'Table' ? (
        <div className='flex-1 w-full max-w-full flex flex-col items-start overflow-hidden'>
          <div className='flex-1 w-full max-w-full overflow-auto border border-gray-200 border-opacity-50 dark:border-[#2d3139] mt-4 rounded'>
            <table className='w-full text-sm text-left text-gray-500'>
            <thead
              className='text-xs uppercase border-b'
              style={{
                backgroundColor: usePresetConfig
                  ? activePresetColors[0] ||
                    (darkMode ? '#181b1f' : darkMode ? '#181b1f' : '#f9fafb')
                  : darkMode
                    ? '#181b1f'
                    : '#f9fafb',
                color: usePresetConfig
                  ? '#ffffff'
                  : darkMode
                    ? '#a3aed0'
                    : '#374151',
              }}
            >
              <tr>
                {showIndexColumn && (
                  <th
                    className='px-6 py-4 whitespace-nowrap text-left'
                    style={{
                      backgroundColor: usePresetConfig
                        ? activePresetColors[0] ||
                          (darkMode
                            ? '#181b1f'
                            : darkMode
                              ? '#181b1f'
                              : '#f9fafb')
                        : darkMode
                          ? '#181b1f'
                          : '#f9fafb',
                      color: usePresetConfig
                        ? '#ffffff'
                        : darkMode
                          ? '#a3aed0'
                          : '#374151',
                    }}
                  >
                    #
                  </th>
                )}
                {selectedMeasures.map((measure, colIdx) => (
                  <th
                    key={measure}
                    draggable
                    onDragStart={() => handleColumnDragStart(colIdx)}
                    onDragOver={(e) => handleColumnDragOver(e, colIdx)}
                    onDrop={() => handleColumnDrop(colIdx)}
                    onDragEnd={handleColumnDragEnd}
                    style={{
                      backgroundColor: usePresetConfig
                        ? activePresetColors[0] ||
                          (darkMode
                            ? '#181b1f'
                            : darkMode
                              ? '#181b1f'
                              : '#f9fafb')
                        : darkMode
                          ? '#181b1f'
                          : '#f9fafb',
                    }}
                    className={`px-6 py-4 whitespace-nowrap text-left cursor-grab select-none transition-all ${
                      dragOverColumnIndex === colIdx &&
                      dragColumnIndex !== colIdx
                        ? usePresetConfig
                          ? '!bg-black/20 border-l-2 border-white'
                          : '!bg-blue-100 border-l-2 border-blue-500'
                        : dragColumnIndex === colIdx
                          ? usePresetConfig
                            ? 'opacity-40 !bg-black/40'
                            : 'opacity-40 !bg-yellow-50'
                          : usePresetConfig
                            ? 'hover:!bg-black/20'
                            : 'hover:!bg-gray-100'
                    }`}
                    title='Drag to reorder column'
                  >
                    <span
                      className='flex items-center justify-start gap-1'
                      style={{
                        color: usePresetConfig
                          ? '#ffffff'
                          : darkMode
                            ? '#a3aed0'
                            : '#374151',
                      }}
                    >
                      <svg
                        className='w-3 h-3 text-gray-400 shrink-0'
                        fill='currentColor'
                        viewBox='0 0 20 20'
                      >
                        <path d='M7 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM7 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM7 14a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z' />
                      </svg>
                      {columnAliases[measure] || measure}
                    </span>
                  </th>
                ))}
                {transformations
                  .filter(
                    (t: any) =>
                      t.showInTable !== false &&
                      t.type !== 'topBottomN' &&
                      (t.type === 'count'
                        ? t.countColumn && t.countValue
                        : t.leftColumn && t.rightColumn),
                  )
                  .map((t: any) => (
                    <th
                      key={t.id}
                      className='px-6 py-4 whitespace-nowrap text-left text-indigo-700 bg-indigo-50/50'
                      style={{
                        backgroundColor: usePresetConfig
                          ? activePresetColors[0] ||
                            (darkMode
                              ? '#181b1f'
                              : darkMode
                                ? '#181b1f'
                                : '#f9fafb')
                          : darkMode
                            ? '#181b1f'
                            : '#f9fafb',
                        color: usePresetConfig ? '#ffffff' : undefined,
                      }}
                    >
                      {t.alias ||
                        (t.type === 'count'
                          ? `Count of ${columnAliases[t.countColumn || ''] || t.countColumn} = ${t.countValue}`
                          : `${columnAliases[t.leftColumn] || t.leftColumn} ${t.binaryOperator === '*' ? '×' : t.binaryOperator === '/' ? '÷' : t.binaryOperator} ${columnAliases[t.rightColumn] || t.rightColumn}`)}
                    </th>
                  ))}
              </tr>
            </thead>
            <tbody>
              {(() => {
                const startIndex = (previewCurrentPage - 1) * tablePageSize;
                const paginatedData =
                  tablePageSize > 0
                    ? tableFinalData.slice(startIndex, startIndex + tablePageSize)
                    : tableFinalData;
                return paginatedData.map(
                  (
                    rowObj: {
                      [x: string]: any;
                      agentgroup: any;
                      skillgroup: any;
                      vdngroup: any;
                      campaignname: any;
                    },
                    index: number,
                  ) => {
                    const globalIndex = startIndex + index;
                    return (
                      <tr
                        key={index}
                        className={`border-b`}
                        style={{
                          backgroundColor: usePresetConfig
                            ? index % 2 === 0
                              ? darkMode
                                ? '#22252a'
                                : '#ffffff'
                              : activePresetColors[3] ||
                                (darkMode ? '#181b1f' : '#f9fafb')
                            : index % 2 === 0
                              ? darkMode
                                ? '#22252a'
                                : '#ffffff'
                              : darkMode
                                ? '#181b1f'
                                : '#f9fafb',
                        }}
                      >
                        {showIndexColumn && (
                          <td
                            className='px-6 py-4 font-medium text-left'
                            style={{
                              color: usePresetConfig ? '#374151' : 'inherit',
                            }}
                          >
                            {globalIndex + 1}
                          </td>
                        )}
                        {selectedMeasures.map((measure) => {
                          const val = rowObj[measure];
                          const displayVal = val !== undefined ? val : '-';
                          const thresholdResult = evaluateThreshold(
                            measure,
                            val,
                          );
                          let isBg =
                            thresholdResult &&
                            thresholdResult?.bg !== undefined;
                          const isText =
                            thresholdResult &&
                            thresholdResult?.text !== undefined;
                          let cellBgColor: string | undefined =
                            thresholdResult?.bg || 'transparent';

                          const tbRule = topBottomThresholds[measure];
                          if (tbRule && val !== undefined) {
                            const numVal = Number(val);
                            if (!isNaN(numVal)) {
                              if (
                                tbRule.minTop !== undefined &&
                                numVal >= tbRule.minTop
                              ) {
                                cellBgColor = tbRule.topColor;
                                isBg = true;
                              } else if (
                                tbRule.maxBottom !== undefined &&
                                numVal <= tbRule.maxBottom
                              ) {
                                cellBgColor = tbRule.bottomColor;
                                isBg = true;
                              }
                            }
                          }

                          return (
                            <td
                              key={measure}
                              className='px-6 py-4 text-left transition-colors'
                              style={{
                                color: isText
                                  ? thresholdResult?.text
                                  : isBg
                                    ? '#ffffff'
                                    : usePresetConfig
                                      ? '#374151'
                                      : 'inherit',
                                backgroundColor: cellBgColor,
                              }}
                            >
                              {(() => {
                                const mapped = applyValueMapping(measure, val);
                                const fmtVal = formatCellValue(val, measure);
                                return (
                                  <span
                                    style={
                                      mapped?.color
                                        ? {
                                            color: mapped.color,
                                            fontWeight: 600,
                                          }
                                        : {}
                                    }
                                  >
                                    {fmtVal}
                                  </span>
                                );
                              })()}
                            </td>
                          );
                        })}
                        {transformations
                          .filter(
                            (t: any) =>
                              t.showInTable !== false &&
                              t.type !== 'topBottomN' &&
                              (t.type === 'count'
                                ? t.countColumn && t.countValue
                                : t.leftColumn && t.rightColumn),
                          )
                          .map((transform: any) => {
                            const colName =
                              transform.alias ||
                              (transform.type === 'count'
                                ? `Count of ${columnAliases[transform.countColumn || ''] || transform.countColumn} = ${transform.countValue}`
                                : `${columnAliases[transform.leftColumn] || transform.leftColumn} ${transform.binaryOperator === '*' ? '×' : transform.binaryOperator === '/' ? '÷' : transform.binaryOperator} ${columnAliases[transform.rightColumn] || transform.rightColumn}`);
                            const val = rowObj[colName];
                            const displayVal = val !== undefined ? val : '-';
                            return (
                              <td
                                key={transform.id}
                                className='px-6 py-4 text-left font-medium text-indigo-800 bg-indigo-50/50'
                              >
                                {String(displayVal)}
                              </td>
                            );
                          })}
                      </tr>
                    );
                  },
                );
              })()}
            </tbody>
            {showTableFooter && (
              <tfoot>
                <tr
                  style={{
                    backgroundColor: usePresetConfig
                      ? activePresetColors[0] || '#1e3a5f'
                      : '#f3f4f6',
                    borderTop: '2px solid #d1d5db',
                  }}
                >
                  {showIndexColumn && (
                    <td
                      className='px-6 py-3 text-left font-bold text-xs uppercase tracking-wide'
                      style={{
                        color: usePresetConfig
                          ? '#ffffff'
                          : darkMode
                            ? '#a3aed0'
                            : '#374151',
                      }}
                    >
                      Total
                    </td>
                  )}
                  {selectedMeasures.map((measure) => {
                    const visibleRows = filteredPreviewData.filter(
                      (rowObj: {
                        agentgroup: any;
                        skillgroup: any;
                        vdngroup: any;
                        campaignname: any;
                      }) =>
                        !chartFilter ||
                        chartFilter ===
                          (rowObj.agentgroup ||
                            rowObj.skillgroup ||
                            rowObj.vdngroup ||
                            rowObj.campaignname),
                    );
                    const validNumericRows = visibleRows.filter(
                      (row: { [x: string]: any }) => {
                        const v = row[measure];
                        return (
                          v !== undefined &&
                          v !== '-' &&
                          v !== '' &&
                          !isNaN(Number(v)) &&
                          typeof v !== 'boolean'
                        );
                      },
                    );
                    const isNumeric = validNumericRows.length > 0;
                    const total = isNumeric
                      ? validNumericRows.reduce(
                          (acc: number, row: { [x: string]: any }) =>
                            acc + (Number(row[measure]) || 0),
                          0,
                        )
                      : null;
                    return (
                      <td
                        key={measure}
                        className='px-6 py-3 text-left font-bold text-sm'
                        style={{
                          color: usePresetConfig ? '#ffffff' : '#111827',
                        }}
                      >
                        {total !== null ? total : '—'}
                      </td>
                    );
                  })}
                  {transformations
                    .filter(
                      (t: any) =>
                         t.showInTable !== false &&
                        t.type !== 'topBottomN' &&
                        (t.type === 'count'
                          ? t.countColumn && t.countValue
                          : t.leftColumn && t.rightColumn),
                    )
                    .map((transform: any) => {
                      const visibleRows = filteredPreviewData.filter(
                        (rowObj: {
                          agentgroup: any;
                          skillgroup: any;
                          vdngroup: any;
                          campaignname: any;
                        }) =>
                          !chartFilter ||
                          chartFilter ===
                            (rowObj.agentgroup ||
                              rowObj.skillgroup ||
                              rowObj.vdngroup ||
                              rowObj.campaignname),
                      );
                      const colName =
                        transform.alias ||
                        `${columnAliases[transform.leftColumn] || transform.leftColumn} ${transform.binaryOperator === '*' ? '×' : transform.binaryOperator === '/' ? '÷' : transform.binaryOperator} ${columnAliases[transform.rightColumn] || transform.rightColumn}`;
                      const total = visibleRows.reduce(
                        (acc: number, row: { [x: string]: any }) =>
                          acc + (Number(row[colName]) || 0),
                        0,
                      );
                      const formattedTotal = Number.isInteger(total)
                        ? total
                        : Number(total.toFixed(2));
                      return (
                        <td
                          key={transform.id}
                          className='px-6 py-3 text-left font-bold text-sm text-indigo-800 bg-indigo-50/50'
                        >
                          {formattedTotal}
                        </td>
                      );
                    })}
                </tr>
              </tfoot>
            )}
          </table>
          </div>
          {totalPages > 1 && (
            <div className='flex items-center justify-between p-3 mt-2 bg-white dark:bg-[#181b1f] border border-gray-200 dark:border-[#2d3139] rounded shadow-sm shrink-0'>
              <span className='text-sm text-gray-700 dark:text-gray-300'>
                Showing page <span className='font-semibold'>{previewCurrentPage}</span> of <span className='font-semibold'>{totalPages}</span>
              </span>
              <div className='flex items-center gap-2'>
                <button
                  onClick={() => setPreviewCurrentPage(p => Math.max(1, p - 1))}
                  disabled={previewCurrentPage === 1}
                  className='px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed dark:bg-[#22252b] dark:text-gray-300 dark:border-[#374151] dark:hover:bg-[#2d3139] transition-colors'
                >
                  Previous
                </button>
                <button
                  onClick={() => setPreviewCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={previewCurrentPage === totalPages}
                  className='px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed dark:bg-[#22252b] dark:text-gray-300 dark:border-[#374151] dark:hover:bg-[#2d3139] transition-colors'
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      ) : selectedViewType === 'Line Chart' ||
        selectedViewType === 'Area Chart' ? (
        <div 
          className='flex-1 relative flex flex-col'
          style={{ backgroundColor: customBgColor || undefined }}
        >
          {/* Chart Legend */}
          <div className='flex flex-wrap justify-center gap-x-6 gap-y-2 mb-6 px-4 mt-2'>
            {selectedMeasures.map((measure, idx) => {
              const colors = activePresetColors;
              const dotColor = usePresetConfig
                ? colors[idx % colors.length]
                : measureColors[measure] || colors[idx % colors.length];
              return (
                <div key={measure} className='flex items-center gap-2'>
                  <div
                    className='w-3 h-3 rounded-full shrink-0'
                    style={{ backgroundColor: dotColor }}
                  ></div>
                  <span
                    className='text-[11px] font-medium text-gray-700 break-all line-clamp-1'
                    title={columnAliases[measure] || measure}
                    style={{ color: customTextColor || undefined }}
                  >
                    {columnAliases[measure] || measure}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Chart Plot Area */}
          <div className='flex-1 relative flex mt-2 pl-2 pr-6 pb-8 min-h-0'>
            {(() => {
              const allVals = selectedMeasures.flatMap((m) =>
                filteredPreviewData.map((row: any) => Number(row[m]) || 0),
              );
              const maxDataVal = allVals.length > 0 ? Math.max(...allVals) : 10;
              const niceMax = Math.max(Math.ceil(maxDataVal / 4) * 4, 4);
              const yLabels = [
                niceMax,
                niceMax * 0.75,
                niceMax * 0.5,
                niceMax * 0.25,
                0,
              ].map((v) => Math.round(v));

              return (
                <>
                  {/* Y-axis */}
                  <div
                    className='w-12 flex flex-col justify-between items-end pr-3 text-[10px] font-medium text-gray-500 shrink-0'
                    style={{ paddingBottom: '1px' }}
                  >
                    {yLabels.map((l, i) => (
                      <span key={i} style={{ color: customTextColor || undefined }}>{l}</span>
                    ))}
                  </div>

                  <div className='flex-1 relative border-l border-b border-gray-200 border-opacity-50 dark:border-[#2d3139]'>
                    {/* Grid Lines */}
                    {[0, 25, 50, 75].map((pct) => (
                      <div
                        key={pct}
                        className='absolute left-0 right-0 border-t border-gray-100 border-dashed'
                        style={{ top: `${pct}%` }}
                      ></div>
                    ))}

                    {/* SVG for lines/areas */}
                    <svg
                      viewBox='0 0 100 100'
                      preserveAspectRatio='none'
                      className='absolute inset-0 w-full h-full overflow-visible'
                    >
                      {selectedMeasures.map((measure, idx) => {
                        const colors = activePresetColors;
                        const strokeColor = usePresetConfig
                          ? colors[idx % colors.length]
                          : measureColors[measure] ||
                            colors[idx % colors.length];

                        const points = filteredPreviewData.map(
                          (row: any, i: number) => {
                            const val = Number(row[measure]) || 0;
                            const y =
                              100 - (Math.min(val, niceMax) / niceMax) * 100;
                            const x =
                              filteredPreviewData.length > 1
                                ? (i / (filteredPreviewData.length - 1)) * 100
                                : 50;
                            return { x, y };
                          },
                        );

                        if (points.length === 0) return null;

                        const d = `M ${points.map((p: { x: any; y: any }) => `${p.x} ${p.y}`).join(' L ')}`;
                        const areaD = `M ${points[0].x} 100 L ${points.map((p: { x: any; y: any }) => `${p.x} ${p.y}`).join(' L ')} L ${points[points.length - 1].x} 100 Z`;

                        return (
                          <g key={measure}>
                            {selectedViewType === 'Area Chart' && (
                              <path
                                d={areaD}
                                fill={strokeColor}
                                fillOpacity='0.15'
                              />
                            )}
                            <path
                              d={d}
                              fill='none'
                              stroke={strokeColor}
                              strokeWidth='2'
                              vectorEffect='non-scaling-stroke'
                            />
                          </g>
                        );
                      })}
                    </svg>

                    {/* HTML Divs for Dots to prevent SVG scaling distortion */}
                    <div className='absolute inset-0 overflow-visible pointer-events-none'>
                      {selectedMeasures.map((measure, idx) => {
                        const colors = activePresetColors;
                        const strokeColor = usePresetConfig
                          ? colors[idx % colors.length]
                          : measureColors[measure] ||
                            colors[idx % colors.length];
                        return filteredPreviewData.map(
                          (row: any, i: number) => {
                            const val = Number(row[measure]) || 0;
                            const y =
                              100 - (Math.min(val, niceMax) / niceMax) * 100;
                            const x =
                              filteredPreviewData.length > 1
                                ? (i / (filteredPreviewData.length - 1)) * 100
                                : 50;
                            return (
                              <div
                                key={`${measure}-${i}`}
                                className='absolute rounded-full shadow-sm'
                                style={{
                                  left: `${x}%`,
                                  top: `${y}%`,
                                  width: '8px',
                                  height: '8px',
                                  backgroundColor: '#ffffff',
                                  border: `2px solid ${strokeColor}`,
                                  transform: 'translate(-50%, -50%)',
                                  zIndex: 10,
                                }}
                              />
                            );
                          },
                        );
                      })}
                    </div>

                    {/* X-axis Labels */}
                    <div className='absolute bottom-[-24px] left-0 right-0'>
                      {filteredPreviewData.map((row: any, i: number) => {
                        const x =
                          filteredPreviewData.length > 1
                            ? (i / (filteredPreviewData.length - 1)) * 100
                            : 50;
                        const label =
                          row.agentgroup ||
                          row.skillgroup ||
                          row.vdngroup ||
                          row.campaignname ||
                          `Row ${i + 1}`;
                        
                        // Prevent overlapping by showing a maximum of ~8 evenly spaced labels
                        const step = Math.ceil(filteredPreviewData.length / 8);
                        if (i % step !== 0 && i !== filteredPreviewData.length - 1) return null;

                        return (
                          <div
                            key={i}
                            className='absolute text-[9px] text-gray-500 whitespace-nowrap transform -translate-x-1/2 truncate'
                            style={{ left: `${x}%`, maxWidth: '60px', color: customTextColor || undefined }}
                            title={label}
                          >
                            {label}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      ) : selectedViewType === 'Column Chart' ? (
        <div
          className='flex-1 relative flex flex-col min-h-0'
          style={{ backgroundColor: customBgColor || undefined }}
        >
          {showIndividualInstances ? (
            <div className='absolute inset-0 p-4 flex flex-col overflow-hidden'>
              {(() => {
                const rawSourceData =
                  (liveAnalyticsData as any)[
                    selectedDataType === 'Skillset' ? 'Skill' : selectedDataType
                  ] || [];
                const sourceData =
                  groupFilter !== 'All'
                    ? rawSourceData.filter(
                        (r: any) =>
                          r.agentgroup === groupFilter ||
                          r.skillgroup === groupFilter ||
                          r.vdngroup === groupFilter,
                      )
                    : rawSourceData;
                const groupKey =
                  selectedDataType === 'Agent'
                    ? 'agentname'
                    : selectedDataType === 'Skill'
                      ? 'skillname'
                      : 'vdnname';
                const groupedData: Record<
                  string,
                  { label: string; values: number[] }
                > = {};
                sourceData.forEach((row: any) => {
                  const label =
                    row[groupKey] ||
                    row.agentgroup ||
                    row.skillgroup ||
                    row.vdngroup ||
                    row.campaignname ||
                    'Unknown';
                  if (!groupedData[label])
                    groupedData[label] = {
                      label,
                      values: selectedMeasures.map(() => 0),
                    };
                  selectedMeasures.forEach((measure, mIdx) => {
                    groupedData[label].values[mIdx] +=
                      Number(row[measure]) || 0;
                  });
                });
                const chartData = Object.values(groupedData);

                const series = selectedMeasures.map((measure, idx) => {
                  const colors = activePresetColors;
                  const strokeColor = usePresetConfig
                    ? colors[idx % colors.length]
                    : measureColors[measure] || colors[idx % colors.length];
                  return {
                    name: columnAliases[measure] || measure,
                    color: strokeColor,
                    data: chartData.map((entity) => entity.values[idx]),
                  };
                });
                const categories = chartData.map((entity) => entity.label);
                const options: any = {
                  chart: {
                    type: 'bar',
                    toolbar: { show: false },
                    background: 'transparent',
                  },
                  plotOptions: {
                    bar: {
                      horizontal: false,
                      columnWidth: '55%',
                      borderRadius: 2,
                    },
                  },
                  dataLabels: {
                    enabled: true,
                    offsetY: -20,
                    style: {
                      fontSize: '10px',
                      colors: [customTextColor || '#304758'],
                    },
                    formatter: (val: any) => val,
                  },
                  stroke: {
                    show: true,
                    width: 2,
                    colors: ['transparent'],
                  },
                  xaxis: {
                    categories,
                    labels: {
                      rotate: -35,
                      rotateAlways: categories.length > 8,
                      hideOverlappingLabels: true,
                      trim: true,
                      maxHeight: 90,
                      style: {
                        colors: customTextColor || '#64748b',
                        fontSize: '10px',
                      },
                      formatter: (val: string) =>
                        val && val.length > 14 ? val.slice(0, 14) + '…' : val,
                    },
                  },
                  yaxis: {
                    labels: { style: { colors: customTextColor || '#64748b' } },
                  },
                  fill: { opacity: 1 },
                  tooltip: { y: { formatter: (val: any) => val } },
                  legend: {
                    show: true,
                    position: 'top',
                    markers: { width: 10, height: 10, radius: 5 },
                    labels: { colors: customTextColor || '#374151' },
                  },
                };
                return (
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      minHeight: 0,
                      flexShrink: 0,
                    }}
                  >
                    <Chart
                      options={options}
                      series={series}
                      type='bar'
                      width='100%'
                      height='100%'
                    />
                  </div>
                );
              })()}
            </div>
          ) : (
            <>
              {/* Chart Legend */}
              <div className='flex flex-wrap justify-center gap-x-6 gap-y-2 mb-8 px-4'>
                {selectedMeasures.map((measure, idx) => {
                  const colors = activePresetColors;
                  const dotColor = usePresetConfig
                    ? colors[idx % colors.length]
                    : measureColors[measure] || colors[idx % colors.length];
                  return (
                    <div key={measure} className='flex items-center gap-2'>
                      <div
                        className='w-3 h-3 rounded-full shrink-0'
                        style={{ backgroundColor: dotColor }}
                      ></div>
                      <span
                        className='text-sm font-medium text-gray-800 break-all line-clamp-1'
                        title={columnAliases[measure] || measure}
                      >
                        {columnAliases[measure] || measure}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Chart Plot Area - Column Chart (disaggregated by entity name) */}
              <div className='flex-1 relative flex mt-4'>
                {(() => {
                  const groupKey =
                    selectedDataType === 'Agent'
                      ? 'agentname'
                      : selectedDataType === 'Skill'
                        ? 'skillname'
                        : 'vdnname';
                  const groupedData: Record<
                    string,
                    { label: string; values: number[] }
                  > = {};
                  filteredPreviewData.forEach((row: any) => {
                    const label =
                      row[groupKey] ||
                      row.agentgroup ||
                      row.skillgroup ||
                      row.vdngroup ||
                      'Unknown';
                    if (!groupedData[label])
                      groupedData[label] = {
                        label,
                        values: selectedMeasures.map(() => 0),
                      };
                    selectedMeasures.forEach((measure, mIdx) => {
                      groupedData[label].values[mIdx] +=
                        Number(row[measure]) || 0;
                    });
                  });
                  const chartData = Object.values(groupedData);
                  const allVals = chartData.flatMap((d) => d.values);
                  const maxDataVal =
                    allVals.length > 0 ? Math.max(...allVals, 0) : 100;
                  const niceMax = Math.max(Math.ceil(maxDataVal / 4) * 4, 4);
                  const yLabels = [
                    niceMax,
                    Math.round(niceMax * 0.75),
                    Math.round(niceMax * 0.5),
                    Math.round(niceMax * 0.25),
                    0,
                  ];

                  return (
                    <>
                      {/* Y-axis */}
                      <div className='w-12 flex flex-col justify-between items-end pr-4 text-xs font-medium text-gray-700 pb-[30px] pt-1.5'>
                        {yLabels.map((l, i) => (
                          <span
                            key={i}
                            style={{ color: customTextColor || undefined }}
                          >
                            {l}
                          </span>
                        ))}
                      </div>

                      {/* Chart Area */}
                      <div className='flex-1 relative border-l border-b border-gray-200 border-opacity-50 dark:border-[#2d3139] flex items-end mb-[30px] px-4 min-h-0 gap-2 overflow-x-auto'>
                        {/* Grid Lines */}
                        <div className='absolute left-0 right-0 top-[0%] border-t border-gray-100'></div>
                        <div className='absolute left-0 right-0 top-[25%] border-t border-gray-100'></div>
                        <div className='absolute left-0 right-0 top-[50%] border-t border-gray-100'></div>
                        <div className='absolute left-0 right-0 top-[75%] border-t border-gray-100'></div>

                        {/* Per-entity grouped bar columns */}
                        {chartData.map((entity, entityIdx) => (
                          <div
                            key={entityIdx}
                            className='relative z-10 flex flex-col items-center flex-1 shrink-0'
                            style={{
                              height: '100%',
                              minWidth: `${Math.max(selectedMeasures.length * 18 + 8, 40)}px`,
                            }}
                          >
                            {/* Bars group */}
                            <div className='flex-1 w-full flex items-end justify-center gap-0.5 pt-2'>
                              {selectedMeasures.map((measure, mIdx) => {
                                const numVal = entity.values[mIdx];
                                const height =
                                  niceMax > 0
                                    ? Math.min(
                                        Math.max((numVal / niceMax) * 100, 0),
                                        100,
                                      )
                                    : 0;
                                const colors = activePresetColors;
                                let bgColor = usePresetConfig
                                  ? colors[mIdx % colors.length]
                                  : measureColors[measure] ||
                                    colors[mIdx % colors.length];
                                let textColor = '#000000';
                                const thresholdResult = evaluateThreshold(
                                  measure,
                                  numVal,
                                );
                                if (thresholdResult) {
                                  if (thresholdResult?.text !== undefined)
                                    textColor = thresholdResult?.text;
                                  if (thresholdResult?.bg !== undefined)
                                    bgColor = thresholdResult?.bg;
                                }
                                return (
                                  <div
                                    key={mIdx}
                                    className='relative flex flex-col justify-end items-center flex-1 h-full'
                                    title={`${entity.label} - ${columnAliases[measure] || measure}: ${numVal}`}
                                  >
                                    <span
                                      className='text-[9px] font-semibold mb-0.5 text-center leading-none'
                                      style={{ color: textColor }}
                                    >
                                      {numVal}
                                    </span>
                                    <div
                                      className='w-full rounded-t-sm'
                                      style={{
                                        height: `${height}%`,
                                        backgroundColor: bgColor,
                                      }}
                                    ></div>
                                  </div>
                                );
                              })}
                            </div>
                            {/* X-axis label */}
                            <div
                              className='text-[10px] text-gray-600 font-medium text-center mt-1 truncate w-full px-0.5'
                              title={entity.label}
                              style={{ color: customTextColor || undefined }}
                            >
                              {entity.label}
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  );
                })()}
              </div>
            </>
          )}
        </div>
      ) : (
        <div
          className='flex-1 relative flex flex-col min-h-0'
          style={{ backgroundColor: customBgColor || undefined }}
        >
          {showIndividualInstances ? (
            <div className='absolute inset-0 p-4 flex flex-col overflow-y-auto overflow-x-hidden'>
              {(() => {
                const rawSourceData =
                  (liveAnalyticsData as any)[
                    selectedDataType === 'Skillset' ? 'Skill' : selectedDataType
                  ] || [];
                const sourceData =
                  groupFilter !== 'All'
                    ? rawSourceData.filter(
                        (r: any) =>
                          r.agentgroup === groupFilter ||
                          r.skillgroup === groupFilter ||
                          r.vdngroup === groupFilter,
                      )
                    : rawSourceData;
                const groupKey =
                  selectedDataType === 'Agent'
                    ? 'agentname'
                    : selectedDataType === 'Skill'
                      ? 'skillname'
                      : 'vdnname';
                const groupedData: Record<
                  string,
                  { label: string; values: number[] }
                > = {};
                sourceData.forEach((row: any) => {
                  const label =
                    row[groupKey] ||
                    row.agentgroup ||
                    row.skillgroup ||
                    row.vdngroup ||
                    row.campaignname ||
                    'Unknown';
                  if (!groupedData[label])
                    groupedData[label] = {
                      label,
                      values: selectedMeasures.map(() => 0),
                    };
                  selectedMeasures.forEach((measure, mIdx) => {
                    groupedData[label].values[mIdx] +=
                      Number(row[measure]) || 0;
                  });
                });
                const chartData = Object.values(groupedData);

                const series = selectedMeasures.map((measure, idx) => {
                  const colors = activePresetColors;
                  const strokeColor = usePresetConfig
                    ? colors[idx % colors.length]
                    : measureColors[measure] || colors[idx % colors.length];
                  return {
                    name: columnAliases[measure] || measure,
                    color: strokeColor,
                    data: chartData.map((entity) => entity.values[idx]),
                  };
                });
                const categories = chartData.map((entity) => entity.label);
                const options: any = {
                  chart: {
                    type: 'bar',
                    toolbar: { show: false },
                    background: 'transparent',
                    redrawOnWindowResize: true,
                  },
                  plotOptions: {
                    bar: {
                      horizontal: true,
                      barHeight: '65%',
                      dataLabels: { position: 'top' },
                      borderRadius: 2,
                    },
                  },
                  dataLabels: {
                    enabled: true,
                    offsetX: 20,
                    style: {
                      fontSize: '10px',
                      colors: [customTextColor || '#304758'],
                    },
                    formatter: (val: any) => val,
                  },
                  stroke: {
                    show: true,
                    width: 2,
                    colors: ['transparent'],
                  },
                  xaxis: {
                    categories,
                    labels: { style: { colors: customTextColor || '#64748b' } },
                  },
                  yaxis: {
                    labels: {
                      maxWidth: 130,
                      style: {
                        colors: customTextColor || '#64748b',
                        fontSize: '10px',
                      },
                      formatter: (val: string) =>
                        val && val.length > 16 ? val.slice(0, 16) + '…' : val,
                    },
                  },
                  fill: { opacity: 1 },
                  tooltip: { y: { formatter: (val: any) => val } },
                  legend: {
                    show: true,
                    position: 'top',
                    markers: { width: 10, height: 10, radius: 5 },
                    labels: { colors: customTextColor || '#374151' },
                  },
                };
                const chartHeight = Math.max(400, categories.length * 60 + 60);
                return (
                  <div
                    style={{
                      height: `${chartHeight}px`,
                      width: '100%',
                      flexShrink: 0,
                    }}
                  >
                    <Chart
                      options={options}
                      series={series}
                      type='bar'
                      width='100%'
                      height='100%'
                    />
                  </div>
                );
              })()}
            </div>
          ) : (
            <>
              {/* Chart Legend */}
              <div className='flex flex-wrap justify-center gap-x-6 gap-y-2 mb-8 px-4'>
                {selectedMeasures.map((measure, idx) => {
                  const colors = activePresetColors;
                  const dotColor = usePresetConfig
                    ? colors[idx % colors.length]
                    : measureColors[measure] || colors[idx % colors.length];
                  return (
                    <div key={measure} className='flex items-center gap-2'>
                      <div
                        className='w-3 h-3 rounded-full shrink-0'
                        style={{ backgroundColor: dotColor }}
                      ></div>
                      <span
                        className='text-sm font-medium text-gray-800 break-all line-clamp-1'
                        title={columnAliases[measure] || measure}
                      >
                        {columnAliases[measure] || measure}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Chart Plot Area */}
              <div className='flex-1 relative flex'>
                {/* Y-axis Label */}
                <div className='w-24 flex items-center justify-end pr-4 border-r border-gray-200 border-opacity-50 dark:border-[#2d3139]'>
                  <span
                    className='text-xs text-gray-700 font-medium truncate'
                    style={{ color: customTextColor || undefined }}
                  >
                    {(() => {
                      const item = filteredPreviewData[0];
                      if (!item) return 'Preview';
                      return (
                        item.agentgroup ||
                        item.skillgroup ||
                        item.vdngroup ||
                        item.campaignname ||
                        'Preview'
                      );
                    })()}
                  </span>
                </div>

                {/* Chart Area */}
                <div className='flex-1 relative flex flex-col justify-center gap-2 pl-4 pb-8'>
                  {(() => {
                    // Calculate max value for X-axis scaling
                    const maxVal = Math.max(
                      ...selectedMeasures.map((m) => {
                        const val = filteredPreviewData.reduce(
                          (acc: number, row: any) =>
                            acc + (Number(row[m]) || 0),
                          0,
                        );
                        return isNaN(val) ? 0 : val;
                      }),
                      10, // minimum max value
                    );

                    // Round maxVal up to a nice number (e.g. nearest 10, 100, etc) if desired,
                    // or just use maxVal directly. Let's just use maxVal for exact scaling.
                    const niceMax =
                      maxVal > 10 ? Math.ceil(maxVal / 10) * 10 : maxVal;
                    return (
                      <>
                        {/* Grid Lines */}
                        {Array.from({ length: 11 }).map((_, i) => (
                          <div
                            key={i}
                            className='absolute top-0 bottom-8 border-l border-gray-200 border-opacity-50 dark:border-[#2d3139]'
                            style={{
                              left: `calc(${i * 10}% + 1rem)`,
                            }}
                          ></div>
                        ))}

                        {/* Bars */}
                        <div className='relative z-10 flex flex-col gap-1 py-2 w-[90%]'>
                          {selectedMeasures.map(
                            (measure: string, idx: number) => {
                              // Sum across ALL group rows
                              const totalVal = filteredPreviewData.reduce(
                                (acc: number, row: any) =>
                                  acc + (Number(row[measure]) || 0),
                                0,
                              );
                              const numVal = isNaN(totalVal) ? 0 : totalVal;
                              const width =
                                (Math.max(numVal, 0) / niceMax) * 100;
                              const displayVal = numVal;

                              const colors = activePresetColors;
                              let bgColor = usePresetConfig
                                ? colors[idx % colors.length]
                                : measureColors[measure] ||
                                  colors[idx % colors.length];
                              let textColor = '#000000';
                              const thresholdResult = evaluateThreshold(
                                measure,
                                displayVal,
                              );
                              if (thresholdResult) {
                                if (thresholdResult?.text !== undefined) {
                                  textColor = thresholdResult?.text;
                                }
                                if (thresholdResult?.bg !== undefined) {
                                  bgColor = thresholdResult?.bg;
                                }
                              }
                              const isThick = idx === 0;

                              return (
                                <div
                                  key={idx}
                                  className='relative flex items-center'
                                  style={{
                                    height: isThick ? '2.5rem' : '1.5rem',
                                    width: `${Math.min(width, 100)}%`,
                                    backgroundColor: bgColor,
                                  }}
                                >
                                  <span
                                    className='absolute -right-10 text-[10px] font-semibold'
                                    style={{ color: textColor }}
                                  >
                                    {displayVal}
                                  </span>
                                </div>
                              );
                            },
                          )}
                        </div>

                        {/* X-axis Labels */}
                        <div className='absolute bottom-0 left-4 right-0 flex justify-between w-[90%]'>
                          {Array.from({ length: 11 }).map((_, i) => (
                            <div
                              key={i}
                              className='text-[10px] text-black font-medium w-6 text-center -ml-3'
                            >
                              {Math.round((niceMax / 10) * i)}
                            </div>
                          ))}
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
};
export default SharedChartRenderer;

