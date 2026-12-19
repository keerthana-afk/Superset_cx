import LiveClockPreview from '../../../../../common/LiveClockPreview';
import React, { useState, useMemo, useEffect } from 'react';
import Chart from 'react-apexcharts';
import {
  Slider,
  Card,
  Input,
  Button,
  Select,
  Checkbox,
  Radio,
  InputNumber,
  Row,
  Col,
  Popover,
  Tabs,
  Switch,
  AutoComplete,
  message,
} from 'antd';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useQuery, useMutation } from '@apollo/client';
import { UPLOAD_WORKSPACE_LOGO } from '../../../../../core/data/queries/general-settings';
import {
  CREATE_CUSTOM_VIEW,
  GET_CUSTOM_VIEWS,
  GET_VIEW_FOLDERS,
} from '../../../../../core/data/queries/analytics/custom-dashboards';
import { GET_CONNECTORS } from '../../../../../core/data/queries/application-server';
import CommonBreadcrumb from '../../../../../common/breadcrumb';
import { all_routes as routes } from '../../../../../feature-module/router/all_routes';
import {
  CloseOutlined,
  AlignLeftOutlined,
  AlignCenterOutlined,
  AlignRightOutlined,
  BoldOutlined,
  ItalicOutlined,
  SettingOutlined,
  PlusOutlined,
  BarChartOutlined,
  PieChartOutlined,
  FontSizeOutlined,

  TableOutlined,
  LineChartOutlined,
  AreaChartOutlined,
  DashboardOutlined,
  ClockCircleOutlined,
  IdcardOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
  FundOutlined,
  DeleteOutlined,
  PictureOutlined,
  UploadOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  CarOutlined,
  BulbOutlined,
  SmileOutlined,
  CrownOutlined,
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
  CheckCircleOutlined,
  WarningOutlined,
  CarOutlined,
  BulbOutlined,
  SmileOutlined,
  CrownOutlined,
};

import { mockWebhookData } from '../../mockData';
import { applyTransformationPipeline } from '../../transformations/engine';
import type { TransformationStep, ReduceCalc } from '../../transformations/types';
import { TRANSFORMATION_STEP_OPTIONS } from '../../transformations/types';
import { GET_GENERAL_SETTINGS } from '../../../../../core/data/queries/general-settings';
import { decryptConfig, getLogoUrl } from '../../../../../utils/common-function';
import SharedChartRenderer from '../../components/SharedChartRenderer';

let liveAnalyticsData: any = { Agent: [], Skill: [], VDN: [], Campaign: [] };

const Option = Select.Option;

type ThresholdRule = {
  measure: string;
  operator: '==' | '!=' | '>' | '<' | '>=' | '<=';
  value: string;
  bgColor: string;
  target?: 'background' | 'text';
};
type RowFilter = {
  column: string;
  operator: '==' | '!=' | '>' | '<' | '>=' | '<=';
  value: string;
};

type ValueMapping = {
  id: string;
  column: string;
  mappings: Array<{ value: string; displayText: string; color: string }>;
};

type TransformCondition = {
  operator: '>=' | '==' | '<=' | '>' | '<' | '!=';
  value: string;
};

type TransformationRule = {
  id: string;
  type?: 'binary' | 'count' | 'countColumnOnly' | 'topBottomN';
  leftColumn: string;
  binaryOperator: '+' | '-' | '*' | '/';
  rightColumn: string;
  alias: string;
  conditions: TransformCondition[];
  countColumn?: string;
  countValue?: string;
  replaceAll?: boolean;
  topBottomN?: boolean;
  topBottomColumn?: string;
  topN?: number;
  topColor?: string;
  bottomN?: number;
  bottomColor?: string;
};

const VIEW_PRESETS: Record<
  string,
  Array<{ id: string; name: string; desc: string; colors: string[] }>
> = {
  'Bar Chart': [
    {
      id: 'ocean',
      name: 'Ocean Depth',
      desc: 'Navy + Teal + Sky',
      colors: ['#1e3a5f', '#0e9f8c', '#38bdf8', '#f0f4ff'],
    },
    {
      id: 'forest',
      name: 'Forest Grove',
      desc: 'Emerald + Sage + Linen',
      colors: ['#065f46', '#34d399', '#a7f3d0', '#f0fdf4'],
    },
    {
      id: 'sunset',
      name: 'Sunset Glow',
      desc: 'Amber + Orange + Red',
      colors: ['#b45309', '#f97316', '#fbbf24', '#fff7ed'],
    },
    {
      id: 'corporate',
      name: 'Corporate Blue',
      desc: 'Steel + Indigo + White',
      colors: ['#1e40af', '#6366f1', '#a5b4fc', '#f5f7ff'],
    },
    {
      id: 'berry',
      name: 'Berry Burst',
      desc: 'Violet + Pink + Lavender',
      colors: ['#6b21a8', '#ec4899', '#f9a8d4', '#fdf4ff'],
    },
    {
      id: 'mono',
      name: 'Zinc Industrial',
      desc: 'Monochrome Zinc',
      colors: ['#18181b', '#52525b', '#a1a1aa', '#f4f4f5'],
    },
  ],
  'Column Chart': [
    {
      id: 'ocean',
      name: 'Ocean Depth',
      desc: 'Navy + Teal + Sky',
      colors: ['#1e3a5f', '#0e9f8c', '#38bdf8', '#f0f4ff'],
    },
    {
      id: 'forest',
      name: 'Emerald Grove',
      desc: 'Emerald + Sage',
      colors: ['#065f46', '#34d399', '#a7f3d0', '#f0fdf4'],
    },
    {
      id: 'warmth',
      name: 'Warm Horizon',
      desc: 'Amber + Coral',
      colors: ['#92400e', '#f59e0b', '#fb923c', '#fff7ed'],
    },
    {
      id: 'arctic',
      name: 'Arctic Minimal',
      desc: 'Electric Indigo + Pure',
      colors: ['#3730a3', '#818cf8', '#c7d2fe', '#f8faff'],
    },
    {
      id: 'earth',
      name: 'Earth Tone',
      desc: 'Brown + Sand + Cream',
      colors: ['#78350f', '#d97706', '#fde68a', '#fefce8'],
    },
    {
      id: 'neon',
      name: 'SaaS Cloud',
      desc: 'Vivid Blue + Pale Blue',
      colors: ['#1d4ed8', '#60a5fa', '#bfdbfe', '#eff6ff'],
    },
  ],
  'Pie Chart': [
    {
      id: 'vivid',
      name: 'Vivid Spectrum',
      desc: '6-color rainbow palette',
      colors: [
        '#ef4444',
        '#f97316',
        '#eab308',
        '#22c55e',
        '#3b82f6',
        '#8b5cf6',
      ],
    },
    {
      id: 'pastel',
      name: 'Pastel Dream',
      desc: 'Soft muted tones',
      colors: [
        '#fca5a5',
        '#fdba74',
        '#fde047',
        '#86efac',
        '#93c5fd',
        '#c4b5fd',
      ],
    },
    {
      id: 'earth2',
      name: 'Earth Tones',
      desc: 'Natural warm shades',
      colors: [
        '#92400e',
        '#b45309',
        '#d97706',
        '#65a30d',
        '#0f766e',
        '#1d4ed8',
      ],
    },
    {
      id: 'mono2',
      name: 'Monochrome',
      desc: 'Greyscale shades',
      colors: [
        '#111827',
        '#374151',
        '#6b7280',
        '#9ca3af',
        '#d1d5db',
        '#f3f4f6',
      ],
    },
    {
      id: 'cool',
      name: 'Cool Blues',
      desc: 'Ocean + Ice tones',
      colors: [
        '#0c4a6e',
        '#0369a1',
        '#0284c7',
        '#38bdf8',
        '#7dd3fc',
        '#bae6fd',
      ],
    },
    {
      id: 'warm',
      name: 'Warm Sunset',
      desc: 'Fire + Gold tones',
      colors: [
        '#7f1d1d',
        '#dc2626',
        '#f97316',
        '#facc15',
        '#fde68a',
        '#fff7ed',
      ],
    },
  ],
  Table: [
    {
      id: 'ocean',
      name: 'Ocean Depth',
      desc: 'Navy + Teal + Sky',
      colors: ['#1e3a5f', '#0e9f8c', '#38bdf8', '#f0f4ff'],
    },
    {
      id: 'forest',
      name: 'Forest Grove',
      desc: 'Emerald + Sage + Linen',
      colors: ['#065f46', '#34d399', '#a7f3d0', '#f0fdf4'],
    },
    {
      id: 'sunset',
      name: 'Sunset Glow',
      desc: 'Amber + Orange + Red',
      colors: ['#b45309', '#f97316', '#fbbf24', '#fff7ed'],
    },
    {
      id: 'corporate',
      name: 'Corporate Blue',
      desc: 'Steel + Indigo + White',
      colors: ['#1e40af', '#6366f1', '#a5b4fc', '#f5f7ff'],
    },
    {
      id: 'berry',
      name: 'Berry Burst',
      desc: 'Violet + Pink + Lavender',
      colors: ['#6b21a8', '#ec4899', '#f9a8d4', '#fdf4ff'],
    },
    {
      id: 'mono',
      name: 'Zinc Industrial',
      desc: 'Monochrome Zinc',
      colors: ['#18181b', '#52525b', '#a1a1aa', '#f4f4f5'],
    },
  ],
  BillBoard: [
    {
      id: 'dark2',
      name: 'Deep Ocean Ink',
      desc: 'Arctic Steel Accent',
      colors: ['#0f172a', '#1e40af', '#38bdf8', '#ffffff'],
    },
    {
      id: 'espresso',
      name: 'Espresso Slate',
      desc: 'Copper Mist Accent',
      colors: ['#292524', '#a16207', '#d97706', '#fafaf9'],
    },
    {
      id: 'storm',
      name: 'Storm Navy',
      desc: 'Horizon Aqua Accent',
      colors: ['#1e3a5f', '#0891b2', '#67e8f9', '#f0f9ff'],
    },
    {
      id: 'mint',
      name: 'Emerald Grove',
      desc: 'Sage Green + Linen',
      colors: ['#064e3b', '#059669', '#6ee7b7', '#f0fdf4'],
    },
    {
      id: 'corp2',
      name: 'Corporate Blue',
      desc: 'Standard Banking Blue',
      colors: ['#1e3a8a', '#3b82f6', '#bfdbfe', '#f0f4ff'],
    },
    {
      id: 'zinc2',
      name: 'Zinc Industrial',
      desc: 'Monochrome Zinc',
      colors: ['#18181b', '#52525b', '#d4d4d8', '#fafafa'],
    },
  ],
  'Gauge Chart': [
    {
      id: 'ocean',
      name: 'Ocean Depth',
      desc: 'Navy + Teal + Sky',
      colors: ['#1e3a5f', '#0e9f8c', '#38bdf8', '#f0f4ff'],
    },
    {
      id: 'forest',
      name: 'Forest Grove',
      desc: 'Emerald + Sage + Linen',
      colors: ['#065f46', '#34d399', '#a7f3d0', '#f0fdf4'],
    },
    {
      id: 'sunset',
      name: 'Sunset Glow',
      desc: 'Amber + Orange + Red',
      colors: ['#b45309', '#f97316', '#fbbf24', '#fff7ed'],
    },
    {
      id: 'corporate',
      name: 'Corporate Blue',
      desc: 'Steel + Indigo + White',
      colors: ['#1e40af', '#6366f1', '#a5b4fc', '#f5f7ff'],
    },
    {
      id: 'berry',
      name: 'Berry Burst',
      desc: 'Violet + Pink + Lavender',
      colors: ['#6b21a8', '#ec4899', '#f9a8d4', '#fdf4ff'],
    },
    {
      id: 'mono',
      name: 'Zinc Industrial',
      desc: 'Monochrome Zinc',
      colors: ['#18181b', '#52525b', '#a1a1aa', '#f4f4f5'],
    },
  ],
  'Metric Card': [
    {
      id: 'ocean',
      name: 'Ocean Depth',
      desc: 'Navy + Teal + Sky',
      colors: ['#1e3a5f', '#0e9f8c', '#38bdf8', '#f0f4ff'],
    },
    {
      id: 'forest',
      name: 'Forest Grove',
      desc: 'Emerald + Sage + Linen',
      colors: ['#065f46', '#34d399', '#a7f3d0', '#f0fdf4'],
    },
    {
      id: 'sunset',
      name: 'Sunset Glow',
      desc: 'Amber + Orange + Red',
      colors: ['#b45309', '#f97316', '#fbbf24', '#fff7ed'],
    },
    {
      id: 'corporate',
      name: 'Corporate Blue',
      desc: 'Steel + Indigo + White',
      colors: ['#1e40af', '#6366f1', '#a5b4fc', '#f5f7ff'],
    },
    {
      id: 'berry',
      name: 'Berry Burst',
      desc: 'Violet + Pink + Lavender',
      colors: ['#6b21a8', '#ec4899', '#f9a8d4', '#fdf4ff'],
    },
    {
      id: 'mono',
      name: 'Zinc Industrial',
      desc: 'Monochrome Zinc',
      colors: ['#18181b', '#52525b', '#a1a1aa', '#f4f4f5'],
    },
  ],
  'Timing Chart': [
    {
      id: 'midnight',
      name: 'Midnight Clock',
      desc: 'Deep Navy + White',
      colors: ['#0f172a', '#1e293b', '#ffffff', '#38bdf8'],
    },
    {
      id: 'obsidian',
      name: 'Obsidian Pulse',
      desc: 'Pure Black + Cyan',
      colors: ['#000000', '#111827', '#ffffff', '#22d3ee'],
    },
    {
      id: 'storm',
      name: 'Storm Navy',
      desc: 'Steel Blue + Ice White',
      colors: ['#1e3a5f', '#1e40af', '#ffffff', '#67e8f9'],
    },
    {
      id: 'emerald',
      name: 'Emerald Dark',
      desc: 'Forest + Mint Green',
      colors: ['#064e3b', '#065f46', '#ffffff', '#6ee7b7'],
    },
    {
      id: 'ember',
      name: 'Ember Glow',
      desc: 'Dark Red + Amber',
      colors: ['#1c0a00', '#7f1d1d', '#ffffff', '#fbbf24'],
    },
    {
      id: 'slate',
      name: 'Slate Minimal',
      desc: 'Cool Grey + White',
      colors: ['#1e293b', '#334155', '#ffffff', '#94a3b8'],
    },
  ],
  'Line Chart': [
    {
      id: 'ocean',
      name: 'Ocean Depth',
      desc: 'Navy + Teal + Sky',
      colors: ['#1e3a5f', '#0e9f8c', '#38bdf8', '#f0f4ff'],
    },
    {
      id: 'forest',
      name: 'Forest Grove',
      desc: 'Emerald + Sage + Linen',
      colors: ['#065f46', '#34d399', '#a7f3d0', '#f0fdf4'],
    },
    {
      id: 'sunset',
      name: 'Sunset Glow',
      desc: 'Amber + Orange + Red',
      colors: ['#b45309', '#f97316', '#fbbf24', '#fff7ed'],
    },
    {
      id: 'corporate',
      name: 'Corporate Blue',
      desc: 'Steel + Indigo + White',
      colors: ['#1e40af', '#6366f1', '#a5b4fc', '#f5f7ff'],
    },
    {
      id: 'berry',
      name: 'Berry Burst',
      desc: 'Violet + Pink + Lavender',
      colors: ['#6b21a8', '#ec4899', '#f9a8d4', '#fdf4ff'],
    },
    {
      id: 'mono',
      name: 'Zinc Industrial',
      desc: 'Monochrome Zinc',
      colors: ['#18181b', '#52525b', '#a1a1aa', '#f4f4f5'],
    },
  ],
  'Area Chart': [
    {
      id: 'ocean',
      name: 'Ocean Depth',
      desc: 'Navy + Teal + Sky',
      colors: ['#1e3a5f', '#0e9f8c', '#38bdf8', '#f0f4ff'],
    },
    {
      id: 'forest',
      name: 'Emerald Grove',
      desc: 'Emerald + Sage',
      colors: ['#065f46', '#34d399', '#a7f3d0', '#f0fdf4'],
    },
    {
      id: 'warmth',
      name: 'Warm Horizon',
      desc: 'Amber + Coral',
      colors: ['#92400e', '#f59e0b', '#fb923c', '#fff7ed'],
    },
    {
      id: 'arctic',
      name: 'Arctic Minimal',
      desc: 'Electric Indigo + Pure',
      colors: ['#3730a3', '#818cf8', '#c7d2fe', '#f8faff'],
    },
    {
      id: 'earth',
      name: 'Earth Tone',
      desc: 'Brown + Sand + Cream',
      colors: ['#78350f', '#d97706', '#fde68a', '#fefce8'],
    },
    {
      id: 'neon',
      name: 'SaaS Cloud',
      desc: 'Vivid Blue + Pale Blue',
      colors: ['#1d4ed8', '#60a5fa', '#bfdbfe', '#eff6ff'],
    },
  ],
  'Donut Chart': [
    {
      id: 'vivid',
      name: 'Vivid Spectrum',
      desc: '6-color rainbow palette',
      colors: [
        '#ef4444',
        '#f97316',
        '#eab308',
        '#22c55e',
        '#3b82f6',
        '#8b5cf6',
      ],
    },
    {
      id: 'pastel',
      name: 'Pastel Dream',
      desc: 'Soft muted tones',
      colors: [
        '#fca5a5',
        '#fdba74',
        '#fde047',
        '#86efac',
        '#93c5fd',
        '#c4b5fd',
      ],
    },
    {
      id: 'earth2',
      name: 'Earth Tones',
      desc: 'Natural warm shades',
      colors: [
        '#92400e',
        '#b45309',
        '#d97706',
        '#65a30d',
        '#0f766e',
        '#1d4ed8',
      ],
    },
    {
      id: 'mono2',
      name: 'Monochrome',
      desc: 'Greyscale shades',
      colors: [
        '#111827',
        '#374151',
        '#6b7280',
        '#9ca3af',
        '#d1d5db',
        '#f3f4f6',
      ],
    },
    {
      id: 'cool',
      name: 'Cool Blues',
      desc: 'Ocean + Ice tones',
      colors: [
        '#0c4a6e',
        '#0369a1',
        '#0284c7',
        '#38bdf8',
        '#7dd3fc',
        '#bae6fd',
      ],
    },
    {
      id: 'warm',
      name: 'Warm Sunset',
      desc: 'Fire + Gold tones',
      colors: [
        '#7f1d1d',
        '#dc2626',
        '#f97316',
        '#facc15',
        '#fde68a',
        '#fff7ed',
      ],
    },
  ],
};

const CreateViewPage: React.FC = () => {
  const workspaceId = '0';
  const manualWsUrl =
    typeof window !== 'undefined'
      ? window.localStorage.getItem('superadminWsUrl')
      : null;
  const [uploadLogo, { loading: uploadingLogo }] = useMutation(
    UPLOAD_WORKSPACE_LOGO,
  );
  const navigate = useNavigate();
  const location = useLocation();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [folderId, setFolderId] = useState<number | null>(location.state?.folderId || null);

  const { data: foldersData, loading: foldersLoading } = useQuery(
    GET_VIEW_FOLDERS,
    {
      variables: { workspaceId: Number(workspaceId) },
      fetchPolicy: 'cache-and-network',
    },
  );

  const [gaugeTitle, setGaugeTitle] = useState('');
  const [heading, setHeading] = useState('');
  const [headingFont, setHeadingFont] = useState('Inter');
  const [headingSize, setHeadingSize] = useState('16px');
  const [headingColor, setHeadingColor] = useState('#333333');
  const [headingAlign, setHeadingAlign] = useState<string>('center');
  const [headingWeight, setHeadingWeight] = useState<string>('normal');
  const [headingStyle, setHeadingStyle] = useState<string>('normal');

  const [subtitle, setSubtitle] = useState('');
  const [subtitleColor, setSubtitleColor] = useState('#64748b');
  const [headerBgColor, setHeaderBgColor] = useState('rgba(255,255,255,0.9)');
  const [marqueeSettingsOpen, setMarqueeSettingsOpen] = useState(false);
  const [marqueeInterval, setMarqueeInterval] = useState<number>(3);
  const [marqueeDirection, setMarqueeDirection] = useState<string>('left');
  const [marqueeBanners, setMarqueeBanners] = useState<any[]>([
    {
      id: Date.now().toString(),
      type: 'text',
      text: 'New Announcement',
      fontSize: 14,
      iconUrl: '',
      bgColor: '#3B82F6',
      textColor: '#FFFFFF',
    },
  ]);
  const [clockEnabled, setClockEnabled] = useState<boolean>(true);
  const [clockFormat, setClockFormat] = useState<string>('12-Hour');
  const [clockTimezone, setClockTimezone] = useState<string>('Local Time');
  const [subtitleFontSize, setSubtitleFontSize] = useState<number>(14);
  const [subtitleFontWeight, setSubtitleFontWeight] = useState('normal');
  const [subtitleFontStyle, setSubtitleFontStyle] = useState('normal');
  const [subtitleAlignment, setSubtitleAlignment] = useState('left');
  const [logoUrl, setLogoUrl] = useState('');
  const [logoSize, setLogoSize] = useState<number>(48);
  const [logoWidth, setLogoWidth] = useState<number>(150);
  const [logoAlignment, setLogoAlignment] = useState('flex-start');
  const [dashboardIcon, setDashboardIcon] = useState('BiLayout');

  const [metricIcon, setMetricIcon] = useState('ClockCircleOutlined');
  const [iconSettingsOpen, setIconSettingsOpen] = useState(false);
  const [textContent, setTextContent] = useState('');
  const [selectedViewType, setSelectedViewType] = useState<string>('Select');
  const [selectedDataType, setSelectedDataType] = useState<string>('Select');
  const [typeOfInstance, setTypeOfInstance] = useState<string>('Multiple');
  const [selectedInstances, setSelectedInstances] = useState<string[]>([]);
  const [showIndividualInstances, setShowIndividualInstances] =
    useState<boolean>(false);
  const [selectedMeasures, setSelectedMeasures] = useState<string[]>([]);
  const [chartFilter, setChartFilter] = useState<string | null>(null);
  const [colorPaletteOpen, setColorPaletteOpen] = useState(false);
  const [headingPaletteOpen, setHeadingPaletteOpen] = useState(true);
  const [usePresetConfig, setUsePresetConfig] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  const [customBgColor, setCustomBgColor] = useState<string>('');
  const [customTextColor, setCustomTextColor] = useState<string>('');
  const [dragColumnIndex, setDragColumnIndex] = useState<number | null>(null);
  const [dragOverColumnIndex, setDragOverColumnIndex] = useState<number | null>(
    null,
  );
  const [timingChartUnit, setTimingChartUnit] = useState<string>('Seconds');
  const [thresholds, setThresholds] = useState<ThresholdRule[]>([]);
  const [rowFilters, setRowFilters] = useState<RowFilter[]>([]);
  const [valueMappings, setValueMappings] = useState<ValueMapping[]>([]);
  const [valueMappingModal, setValueMappingModal] = useState<string | null>(
    null,
  );
  const [localMappings, setLocalMappings] = useState<
    Array<{ value: string; displayText: string; color: string }>
  >([]);
  const [previewGroupFilter, setPreviewGroupFilter] = useState<string>('All');
  const [measureSearch, setMeasureSearch] = useState<string>('');
  const [columnAliases, setColumnAliases] = useState<Record<string, string>>(
    {},
  );
  const [columnFormats, setColumnFormats] = useState<
    Record<string, 'duration' | 'default'>
  >({});
  const [transformationPipeline, setTransformationPipeline] = useState<
    TransformationStep[]
  >([]);
  const [transformations, setTransformations] = useState<TransformationRule[]>(
    [],
  );
  const [showTableFooter, setShowTableFooter] = useState<boolean>(true);
  const [showIndexColumn, setShowIndexColumn] = useState<boolean>(true);
  const [tablePageSize, setTablePageSize] = useState<number>(5);
  const [tableAutoSlideSeconds, setTableAutoSlideSeconds] = useState<number>(0);
  const [previewCurrentPage, setPreviewCurrentPage] = useState(1);

  const [dataTrigger, setDataTrigger] = useState(0);

  const handleAliasChange = (measure: string, alias: string) => {
    setColumnAliases((prev) => ({
      ...prev,
      [measure]: alias,
    }));
  };

  const toggleColumnFormat = (measure: string) => {
    setColumnFormats((prev) => ({
      ...prev,
      [measure]: prev[measure] === 'duration' ? 'default' : 'duration',
    }));
  };

  const applyValueMapping = (
    measure: string,
    val: any,
  ): { text: string; color: string } | null => {
    const vm = valueMappings.find((v) => v.column === measure);
    if (!vm) return null;
    const rawStr = String(val ?? '');
    const match = vm.mappings.find((m) => String(m.value) === rawStr);
    if (!match) return null;
    return { text: match.displayText || rawStr, color: match.color || '' };
  };

  const formatCellValue = (val: any, measure: string): string => {
    if (val === undefined || val === null || val === '') return '-';
    const mapped = applyValueMapping(measure, val);
    if (mapped) return mapped.text;
    if (columnFormats[measure] === 'duration') {
      const totalSec = Math.round(Number(val));
      if (isNaN(totalSec)) return String(val);
      const h = Math.floor(totalSec / 3600);
      const m = Math.floor((totalSec % 3600) / 60);
      const s = totalSec % 60;
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    return Array.isArray(val) ? val.join(', ') : String(val);
  };

  // Derive group list for preview filter based on the selected data type
  const previewGroupOptions = useMemo(() => {
    const data = liveAnalyticsData[selectedDataType] || [];
    const groups = new Set<string>();
    data.forEach((row: any) => {
      const g = row.agentgroup || row.skillgroup || row.vdngroup;
      if (g) groups.add(g);
    });
    return Array.from(groups).sort();
  }, [selectedDataType, dataTrigger]);

  // Filtered preview data based on group filter
  const { rows: filteredPreviewData, columns: pipelineColumns } = useMemo(() => {
    let data = liveAnalyticsData[selectedDataType] || [];
    if (previewGroupFilter !== 'All') {
      data = data.filter(
        (row: any) =>
          row.agentgroup === previewGroupFilter ||
          row.skillgroup === previewGroupFilter ||
          row.vdngroup === previewGroupFilter,
      );
    }

    if (selectedViewType === 'Table' && rowFilters && rowFilters.length > 0) {
      data = data.filter((row: any) => {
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

    if (transformations && transformations.length > 0) {
      data = data.map((row: any) => {
        const newRow = { ...row };
        transformations.forEach((transform) => {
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
              rowVal !== undefined &&
              rowVal !== null &&
              String(rowVal).trim() !== ''
                ? 1
                : 0;

            if (!colName) {
              colName = `Count of ${columnAliases[transform.countColumn || ''] || transform.countColumn}`;
            }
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
            else if (transform.binaryOperator === '-')
              result = leftVal - rightVal;
            else if (transform.binaryOperator === '*')
              result = leftVal * rightVal;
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

    const pipelineResult = applyTransformationPipeline(
      data,
      transformationPipeline,
      liveAnalyticsData,
    );
    return { rows: pipelineResult.rows, columns: pipelineResult.columns };
  }, [
    selectedDataType,
    previewGroupFilter,
    transformations,
    transformationPipeline,
    columnAliases,
    dataTrigger,
  ]);

  useEffect(() => {
    if (
      selectedViewType !== 'Table' ||
      !tableAutoSlideSeconds ||
      tableAutoSlideSeconds === 0
    )
      return;
    const interval = setInterval(() => {
      setPreviewCurrentPage((prev) => {
        const maxPage = Math.ceil(
          (filteredPreviewData?.length || 0) / tablePageSize,
        );
        if (maxPage <= 1) return 1;
        return prev >= maxPage ? 1 : prev + 1;
      });
    }, tableAutoSlideSeconds * 1000);
    return () => clearInterval(interval);
  }, [
    selectedViewType,
    tableAutoSlideSeconds,
    tablePageSize,
    filteredPreviewData,
  ]);

  // Get active colors based on selected preset
  const activePresetColors = useMemo(() => {
    if (usePresetConfig && selectedPreset && selectedViewType) {
      const presets = VIEW_PRESETS[selectedViewType] || [];
      const preset = presets.find(
        (p: { id: string; name: string; desc: string; colors: string[] }) =>
          p.id === selectedPreset,
      );
      if (preset) return preset.colors;
    }
    return [
      '#73c2a8',
      '#0c8756',
      '#f27329',
      '#3781f5',
      '#8a5df6',
      '#9c7300',
      '#3b3b3b',
    ];
  }, [usePresetConfig, selectedPreset, selectedViewType]);

  const handleColumnDragStart = (index: number) => {
    setDragColumnIndex(index);
  };
  const handleColumnDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    setDragOverColumnIndex(index);
  };
  const handleColumnDrop = (targetIndex: number) => {
    if (dragColumnIndex === null || dragColumnIndex === targetIndex) return;
    const newOrder = [...selectedMeasures];
    const [moved] = newOrder.splice(dragColumnIndex, 1);
    newOrder.splice(targetIndex, 0, moved);
    setSelectedMeasures(newOrder);
    setDragColumnIndex(null);
    setDragOverColumnIndex(null);
  };
  const handleColumnDragEnd = () => {
    setDragColumnIndex(null);
    setDragOverColumnIndex(null);
  };

  const [websocketConnector, setWebsocketConnector] = useState<string | null>(
    null,
  );

  const { data: websocketConnectorsData } = useQuery(GET_CONNECTORS, {
    fetchPolicy: 'network-only'
  });

  const websocketConnectors = (websocketConnectorsData?.connectors || []).filter((c: any) => c.name === 'websocket_connector');

  const { data: generalSettingsData } = useQuery(GET_GENERAL_SETTINGS, {
    variables: { type: 'BI_TOOLS' },
    fetchPolicy: 'network-only'
  });

  const globalWebsocketConnectorId = useMemo(() => {
    const wsidItem = generalSettingsData?.generalSettings?.find(
      (s: any) => s.field === 'WEBSOCKET_CONNECTOR_ID',
    );
    return wsidItem?.value ? Number(wsidItem.value) : null;
  }, [generalSettingsData]);

  // Use the explicitly selected connector for this view, otherwise fallback to global
  const activeConnectorId = websocketConnector || globalWebsocketConnectorId;

  const wsUrl = useMemo(() => {
    if (manualWsUrl) return manualWsUrl;
    console.log('websocketConnectorsData:', websocketConnectorsData);
    console.log('activeConnectorId:', activeConnectorId);
    if (!activeConnectorId) return null;
    const connector = websocketConnectors.find(
      (c: any) => c.id == activeConnectorId,
    );
    if (!connector || !connector.config) return null;
    let conf = decryptConfig(connector.config);
    console.log('Parsed connector config:', conf);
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
  }, [websocketConnectors, activeConnectorId, manualWsUrl]);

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
            console.log('WebSocket message received:', rawSocketData);
            liveAnalyticsData = {
              Agent: Object.values(rawSocketData.agent || {}),
              Skill: Object.values(rawSocketData.skill || {}),
              VDN: Object.values(rawSocketData.vdn || {}),
              Campaign: Object.values(rawSocketData.campaign || {}),
            };
            setDataTrigger((t) => t + 1);
          } catch (err) {}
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

  const dataTypesList = React.useMemo(() => {
    return ['Select', 'Agent', 'Skill', 'VDN'];
  }, []);

  const handleViewTypeChange = (value: string) => {
    setSelectedViewType(value);
    setSelectedDataType('Select');
    setSelectedMeasures([]);
  };

  const handleDataTypeChange = (value: string) => {
    setSelectedDataType(value);
    setSelectedMeasures([]);
    setSelectedInstances([]);
    setChartFilter(null);
    setPreviewGroupFilter('All');
  };

  const [createView, { loading: saving }] = useMutation(CREATE_CUSTOM_VIEW, {
    onCompleted: () => {
      navigate(routes.analyticsViewManager);
    },
    onError: (error: any) => {
      console.error('Failed to save view', error);
      message.error(error.message);
    },
  });

  const evaluateThreshold = (
    measure: string,
    val: any,
  ): { bg?: string; text?: string } | null => {
    if (!thresholds || thresholds.length === 0) return null;
    const matchingRules = thresholds.filter(
      (r) => r.measure === measure && r.value !== '',
    );
    if (matchingRules.length === 0) return null;

    const numVal = Number(val);
    const isValNaN = isNaN(numVal);

    let bg: string | undefined;
    let text: string | undefined;

    for (const rule of matchingRules) {
      const ruleVal = Number(rule.value);
      const target = rule.target || 'background';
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
      }
    }

    if (!bg && !text) return null;
    return { bg, text };
  };

  
  const { data: customViewsData } = useQuery(GET_CUSTOM_VIEWS, {
    variables: { workspaceId: Number(workspaceId) },
    fetchPolicy: 'cache-and-network',
  });

  const handleSave = () => {
    if (
      !name.trim() ||
      selectedViewType === 'Select' ||
      (selectedViewType !== 'Text Panel' &&
        selectedViewType !== 'Header' &&
        selectedViewType !== 'Clock' &&
        selectedViewType !== 'Marquee' &&
        selectedDataType === 'Select')
    ) {
      return; // Basic validation
    }
    const trimmedName = name.trim().toLowerCase();
    const isDuplicate = (customViewsData?.getCustomViews || []).some(
      (v: any) => v.name?.trim().toLowerCase() === trimmedName
    );
    if (isDuplicate) {
      message.error('View name already exists. Please choose a unique name.');
      return;
    }


    createView({
      variables: {
        input: {
          workspace_id: Number(workspaceId),
          name,
          description,
          folder_id: folderId,
          type_of_view: selectedViewType,
          type_of_data: selectedDataType,
          websocket_connector: websocketConnector
            ? Number(websocketConnector)
            : null,
          measures: JSON.stringify({
            selected: selectedMeasures,
            usePresetConfig,
            selectedPreset,
            customBgColor,
            customTextColor,
            timingChartUnit,
            thresholds,
            valueMappings,
            columnAliases,
            columnFormats,
            transformations,
            transformationPipeline,
            rowFilters,
            showTableFooter,
            showIndexColumn,
            tablePageSize,
            tableAutoSlideSeconds,
            typeOfInstance,
            selectedInstances,
            showIndividualInstances,
            metricIcon,
            gaugeTitle,
            marqueeInterval,
            marqueeDirection,
            marqueeBanners,
            heading: heading
              ? {
                  text: heading,
                  fontFamily: headingFont,
                  fontSize: headingSize,
                  color: headingColor,
                  textAlign: headingAlign as any,
                  fontWeight: headingWeight as any,
                  fontStyle: headingStyle as any,

                  subtitle: subtitle,
                  subtitleColor: subtitleColor,
                  bgColor: headerBgColor,
                  subtitleFontSize: subtitleFontSize,
                  subtitleFontWeight: subtitleFontWeight,
                  subtitleFontStyle: subtitleFontStyle,
                  subtitleAlignment: subtitleAlignment,
                  logoUrl: logoUrl,
                  logoSize: logoSize,
                  logoWidth: logoWidth,
                  logoAlignment: logoAlignment,
                  clockFormat: clockFormat,
                  clockTimezone: clockTimezone,
                  dashboardIcon: dashboardIcon,
                }
              : null,
          }),
          is_default: false,
        },
      },
    });
  };

  // Derive available columns dynamically from the live WebSocket data
  const liveMeasures = useMemo(() => {
    const rows: any[] = (liveAnalyticsData as any)[selectedDataType] || [];
    if (rows.length === 0) return [];
    const keys = new Set<string>();
    rows.forEach((row: any) => Object.keys(row).forEach((k) => keys.add(k)));
    return Array.from(keys);
  }, [selectedDataType, dataTrigger]);

  const allMeasures = [
    ...new Set([
      ...liveMeasures,
      ...transformations.map(
        (transform) =>
          transform.alias ||
          (transform.type === 'count'
            ? `Count of ${columnAliases[transform.countColumn || ''] || transform.countColumn} = ${transform.countValue}`
            : transform.type === 'countColumnOnly'
              ? `Count of ${columnAliases[transform.countColumn || ''] || transform.countColumn}`
              : `${columnAliases[transform.leftColumn] || transform.leftColumn} ${transform.binaryOperator === '*' ? '×' : transform.binaryOperator === '/' ? '÷' : transform.binaryOperator} ${columnAliases[transform.rightColumn] || transform.rightColumn}`),
      ),
      ...pipelineColumns,
    ]),
  ]
    .filter((measure) => {
      if (
        [
          'Bar Chart',
          'Column Chart',
          'Pie Chart',
          'Gauge Chart',
          'Line Chart',
          'Area Chart',
          'Donut Chart',
        ].includes(selectedViewType)
      ) {
        const charVaryingColumns = [
          'agentname',
          'username',
          'employee_id',
          'email_id',
          'agentteams',
          'agent_aux_reason',
          'skillname',
          'skillgroup',
          'vdnname',
          'vdngroup',
        ];
        return !charVaryingColumns.includes(measure);
      }
      return true;
    })
    .filter((measure) =>
      measure.toLowerCase().includes(measureSearch.toLowerCase()),
    )
    .sort((a, b) => {
      const aSelected = selectedMeasures.includes(a);
      const bSelected = selectedMeasures.includes(b);
      if (aSelected && !bSelected) return -1;
      if (!aSelected && bSelected) return 1;
      return 0;
    });

  const measureSelectOptions = allMeasures.map((m) => ({
    value: m,
    label: columnAliases[m] || m,
  }));

  const bucketOptions = ['Agent', 'Skill', 'VDN', 'Campaign']
    .filter((b) => b !== selectedDataType)
    .map((b) => ({ value: b, label: b }));

  const defaultPipelineStepFor = (
    type: TransformationStep['type'],
  ): TransformationStep => {
    const id = `step-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    switch (type) {
      case 'reduce':
        return { id, type, fields: [], calc: 'sum' };
      case 'filterByValue':
        return { id, type, mode: 'include', matchAll: true, conditions: [] };
      case 'filterFieldsByName':
        return { id, type, mode: 'include', useRegex: false, fields: [] };
      case 'organizeFields':
        return { id, type, order: [], hidden: [], renames: {} };
      case 'renameByRegex':
        return { id, type, pattern: '', replacement: '', applyToAllFields: true };
      case 'sortBy':
        return { id, type, field: '', desc: false };
      case 'groupBy':
        return { id, type, groupFields: [], calculations: [] };
      case 'limit':
        return { id, type, count: 10 };
      case 'formatString':
        return { id, type, field: '', format: 'upper' };
      case 'formatTime':
        return { id, type, field: '', format: 'YYYY-MM-DD HH:mm:ss' };
      case 'convertFieldType':
        return { id, type, field: '', targetType: 'number' };
      case 'concatenateFields':
        return { id, type, secondaryBuckets: [] };
      case 'rowsToFields':
        return { id, type, keyField: '', valueField: '' };
      case 'transpose':
        return { id, type };
      case 'joinByField':
        return {
          id,
          type,
          secondaryBucket: (bucketOptions[0]?.value || 'Skill') as any,
          joinField: '',
          mode: 'inner',
        };
      case 'joinByLabels':
        return {
          id,
          type,
          secondaryBucket: (bucketOptions[0]?.value || 'Skill') as any,
          labelField: 'agentgroup',
        };
      case 'merge':
        return { id, type, secondaryBuckets: [] };
      case 'seriesToRows':
        return { id, type, secondaryBuckets: [], sourceLabelField: 'source' };
      case 'configFromResults':
        return {
          id,
          type,
          sourceBucket: (bucketOptions[0]?.value || 'Skill') as any,
          matchField: '',
          copyFields: [],
        };
      default:
        return { id, type: 'sortBy', field: '', desc: false };
    }
  };

  const updatePipelineStep = (idx: number, patch: Record<string, any>) => {
    setTransformationPipeline((prev) =>
      prev.map((s, i) => (i === idx ? ({ ...s, ...patch } as TransformationStep) : s)),
    );
  };

  const movePipelineStep = (idx: number, dir: -1 | 1) => {
    setTransformationPipeline((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const removePipelineStep = (idx: number) => {
    setTransformationPipeline((prev) => prev.filter((_, i) => i !== idx));
  };

  const smallLabelClass =
    'text-[10px] font-semibold text-slate-500 uppercase tracking-wide';

  const renderPipelineStepFields = (step: TransformationStep, idx: number) => {
    const set = (patch: Record<string, any>) => updatePipelineStep(idx, patch);
    switch (step.type) {
      case 'reduce':
        return (
          <div className='flex flex-col gap-2'>
            <div className='flex flex-col gap-1'>
              <span className={smallLabelClass}>Fields</span>
              <Select
                mode='multiple'
                size='small'
                value={step.fields}
                options={measureSelectOptions}
                onChange={(val) => set({ fields: val })}
                placeholder='Select one or more fields'
              />
            </div>
            <div className='flex flex-col gap-1'>
              <span className={smallLabelClass}>Calculation</span>
              <Select
                size='small'
                value={step.calc}
                onChange={(val) => set({ calc: val })}
                options={[
                  'sum', 'mean', 'min', 'max', 'count', 'first', 'last', 'range', 'diff', 'stdDev',
                ].map((c) => ({ value: c, label: c }))}
              />
            </div>
            {step.fields.length === 1 && (
              <div className='flex flex-col gap-1'>
                <span className={smallLabelClass}>Result Column Alias</span>
                <Input
                  size='small'
                  value={step.alias || ''}
                  onChange={(e) => set({ alias: e.target.value })}
                  placeholder='e.g. Total Calls'
                />
              </div>
            )}
          </div>
        );
      case 'filterByValue':
        return (
          <div className='flex flex-col gap-2'>
            <div className='flex items-center gap-2'>
              <Select
                size='small'
                value={step.mode}
                onChange={(val) => set({ mode: val })}
                options={[
                  { value: 'include', label: 'Include rows that match' },
                  { value: 'exclude', label: 'Exclude rows that match' },
                ]}
              />
              <Select
                size='small'
                value={step.matchAll}
                onChange={(val) => set({ matchAll: val })}
                options={[
                  { value: true, label: 'ALL conditions' },
                  { value: false, label: 'ANY condition' },
                ]}
              />
            </div>
            {step.conditions.map((cond, cIdx) => (
              <div key={cIdx} className='flex items-center gap-1 bg-white border border-slate-200 rounded p-1'>
                <Select
                  size='small'
                  className='flex-1'
                  value={cond.field}
                  options={measureSelectOptions}
                  onChange={(val) => {
                    const conditions = [...step.conditions];
                    conditions[cIdx] = { ...conditions[cIdx], field: val };
                    set({ conditions });
                  }}
                  placeholder='Field'
                />
                <Select
                  size='small'
                  value={cond.operator}
                  onChange={(val) => {
                    const conditions = [...step.conditions];
                    conditions[cIdx] = { ...conditions[cIdx], operator: val };
                    set({ conditions });
                  }}
                  options={['==', '!=', '>', '<', '>=', '<=', 'contains', 'notContains'].map((o) => ({ value: o, label: o }))}
                />
                <Input
                  size='small'
                  className='flex-1'
                  value={cond.value}
                  onChange={(e) => {
                    const conditions = [...step.conditions];
                    conditions[cIdx] = { ...conditions[cIdx], value: e.target.value };
                    set({ conditions });
                  }}
                  placeholder='Value'
                />
                <Button
                  type='text'
                  danger
                  size='small'
                  icon={<CloseOutlined />}
                  onClick={() => {
                    const conditions = step.conditions.filter((_, i) => i !== cIdx);
                    set({ conditions });
                  }}
                />
              </div>
            ))}
            <Button
              size='small'
              type='dashed'
              onClick={() =>
                set({ conditions: [...step.conditions, { field: '', operator: '==', value: '' }] })
              }
            >
              + Add Condition
            </Button>
          </div>
        );
      case 'filterFieldsByName':
        return (
          <div className='flex flex-col gap-2'>
            <div className='flex items-center gap-2'>
              <Select
                size='small'
                value={step.mode}
                onChange={(val) => set({ mode: val })}
                options={[
                  { value: 'include', label: 'Show only' },
                  { value: 'exclude', label: 'Hide' },
                ]}
              />
              <Select
                size='small'
                value={step.useRegex}
                onChange={(val) => set({ useRegex: val })}
                options={[
                  { value: false, label: 'Pick fields' },
                  { value: true, label: 'Regex pattern' },
                ]}
              />
            </div>
            {step.useRegex ? (
              <Input
                size='small'
                value={step.pattern || ''}
                onChange={(e) => set({ pattern: e.target.value })}
                placeholder='e.g. ^agent'
              />
            ) : (
              <Select
                mode='multiple'
                size='small'
                value={step.fields}
                options={measureSelectOptions}
                onChange={(val) => set({ fields: val })}
                placeholder='Select fields'
              />
            )}
          </div>
        );
      case 'organizeFields':
        return (
          <div className='flex flex-col gap-2'>
            <div className='flex flex-col gap-1'>
              <span className={smallLabelClass}>Field order</span>
              <Select
                mode='multiple'
                size='small'
                value={step.order}
                options={measureSelectOptions}
                onChange={(val) => set({ order: val })}
                placeholder='Select fields in display order'
              />
            </div>
            <div className='flex flex-col gap-1'>
              <span className={smallLabelClass}>Hidden fields</span>
              <Select
                mode='multiple'
                size='small'
                value={step.hidden}
                options={measureSelectOptions}
                onChange={(val) => set({ hidden: val })}
                placeholder='Fields to hide'
              />
            </div>
          </div>
        );
      case 'renameByRegex':
        return (
          <div className='flex flex-col gap-2'>
            <div className='flex items-center gap-2'>
              <Select
                size='small'
                value={step.applyToAllFields}
                onChange={(val) => set({ applyToAllFields: val })}
                options={[
                  { value: true, label: 'Apply to all fields' },
                  { value: false, label: 'Apply to one field' },
                ]}
              />
              {!step.applyToAllFields && (
                <Select
                  size='small'
                  className='flex-1'
                  value={step.field}
                  options={measureSelectOptions}
                  onChange={(val) => set({ field: val })}
                  placeholder='Field'
                />
              )}
            </div>
            <Input
              size='small'
              value={step.pattern}
              onChange={(e) => set({ pattern: e.target.value })}
              placeholder='Match pattern (regex), e.g. ^agent_'
            />
            <Input
              size='small'
              value={step.replacement}
              onChange={(e) => set({ replacement: e.target.value })}
              placeholder='Replacement text'
            />
          </div>
        );
      case 'sortBy':
        return (
          <div className='flex items-center gap-2'>
            <Select
              size='small'
              className='flex-1'
              value={step.field}
              options={measureSelectOptions}
              onChange={(val) => set({ field: val })}
              placeholder='Field'
            />
            <Select
              size='small'
              value={step.desc}
              onChange={(val) => set({ desc: val })}
              options={[
                { value: false, label: 'Ascending' },
                { value: true, label: 'Descending' },
              ]}
            />
          </div>
        );
      case 'groupBy':
        return (
          <div className='flex flex-col gap-2'>
            <div className='flex flex-col gap-1'>
              <span className={smallLabelClass}>Group by fields</span>
              <Select
                mode='multiple'
                size='small'
                value={step.groupFields}
                options={measureSelectOptions}
                onChange={(val) => set({ groupFields: val })}
              />
            </div>
            {step.calculations.map((calc, calcIdx) => (
              <div key={calcIdx} className='flex items-center gap-1 bg-white border border-slate-200 rounded p-1'>
                <Select
                  size='small'
                  className='flex-1'
                  value={calc.field}
                  options={measureSelectOptions}
                  onChange={(val) => {
                    const calculations = [...step.calculations];
                    calculations[calcIdx] = { ...calculations[calcIdx], field: val };
                    set({ calculations });
                  }}
                  placeholder='Field'
                />
                <Select
                  size='small'
                  value={calc.calc}
                  onChange={(val) => {
                    const calculations = [...step.calculations];
                    calculations[calcIdx] = { ...calculations[calcIdx], calc: val };
                    set({ calculations });
                  }}
                  options={[
                    'sum', 'mean', 'min', 'max', 'count', 'first', 'last', 'range', 'diff', 'stdDev',
                  ].map((c) => ({ value: c, label: c }))}
                />
                <Button
                  type='text'
                  danger
                  size='small'
                  icon={<CloseOutlined />}
                  onClick={() => {
                    const calculations = step.calculations.filter((_, i) => i !== calcIdx);
                    set({ calculations });
                  }}
                />
              </div>
            ))}
            <Button
              size='small'
              type='dashed'
              onClick={() =>
                set({ calculations: [...step.calculations, { field: '', calc: 'sum' as ReduceCalc }] })
              }
            >
              + Add Calculation
            </Button>
          </div>
        );
      case 'limit':
        return (
          <input
            type='number'
            className='border border-slate-200 rounded px-2 py-1 text-sm w-full'
            value={step.count}
            onChange={(e) => set({ count: Number(e.target.value) })}
            placeholder='e.g. 10 (or -10 for last 10 rows)'
          />
        );
      case 'formatString':
        return (
          <div className='flex flex-col gap-2'>
            <Select
              size='small'
              value={step.field}
              options={measureSelectOptions}
              onChange={(val) => set({ field: val })}
              placeholder='Field'
            />
            <Select
              size='small'
              value={step.format}
              onChange={(val) => set({ format: val })}
              options={['upper', 'lower', 'title', 'camel', 'snake', 'kebab', 'trim', 'substring'].map((f) => ({ value: f, label: f }))}
            />
            {step.format === 'substring' && (
              <div className='flex items-center gap-2'>
                <input
                  type='number'
                  className='border border-slate-200 rounded px-2 py-1 text-sm w-full'
                  value={step.substringStart ?? 0}
                  onChange={(e) => set({ substringStart: Number(e.target.value) })}
                  placeholder='Start'
                />
                <input
                  type='number'
                  className='border border-slate-200 rounded px-2 py-1 text-sm w-full'
                  value={step.substringEnd ?? ''}
                  onChange={(e) => set({ substringEnd: e.target.value === '' ? undefined : Number(e.target.value) })}
                  placeholder='End'
                />
              </div>
            )}
          </div>
        );
      case 'formatTime':
        return (
          <div className='flex flex-col gap-2'>
            <Select
              size='small'
              value={step.field}
              options={measureSelectOptions}
              onChange={(val) => set({ field: val })}
              placeholder='Field'
            />
            <Input
              size='small'
              value={step.format}
              onChange={(e) => set({ format: e.target.value })}
              placeholder='YYYY-MM-DD HH:mm:ss'
            />
          </div>
        );
      case 'convertFieldType':
        return (
          <div className='flex items-center gap-2'>
            <Select
              size='small'
              className='flex-1'
              value={step.field}
              options={measureSelectOptions}
              onChange={(val) => set({ field: val })}
              placeholder='Field'
            />
            <Select
              size='small'
              value={step.targetType}
              onChange={(val) => set({ targetType: val })}
              options={['number', 'string', 'boolean', 'time'].map((t) => ({ value: t, label: t }))}
            />
          </div>
        );
      case 'rowsToFields':
        return (
          <div className='flex flex-col gap-2'>
            <Select
              size='small'
              value={step.keyField}
              options={measureSelectOptions}
              onChange={(val) => set({ keyField: val })}
              placeholder='Key field (becomes column names)'
            />
            <Select
              size='small'
              value={step.valueField}
              options={measureSelectOptions}
              onChange={(val) => set({ valueField: val })}
              placeholder='Value field (becomes column values)'
            />
          </div>
        );
      case 'transpose':
        return (
          <span className='text-xs text-slate-500'>
            Flips the current rows and columns - no additional configuration needed.
          </span>
        );
      case 'concatenateFields':
        return (
          <Select
            mode='multiple'
            size='small'
            value={step.secondaryBuckets}
            options={bucketOptions}
            onChange={(val) => set({ secondaryBuckets: val })}
            placeholder='Stack rows from these live buckets'
          />
        );
      case 'joinByField':
        return (
          <div className='flex flex-col gap-2'>
            <Select
              size='small'
              value={step.secondaryBucket}
              options={bucketOptions}
              onChange={(val) => set({ secondaryBucket: val })}
            />
            <Input
              size='small'
              value={step.joinField}
              onChange={(e) => set({ joinField: e.target.value })}
              placeholder='Field shared by both sources, e.g. agentgroup'
            />
            <Select
              size='small'
              value={step.mode}
              onChange={(val) => set({ mode: val })}
              options={[
                { value: 'inner', label: 'Inner join (only matching rows)' },
                { value: 'outer', label: 'Outer join (keep all rows)' },
              ]}
            />
          </div>
        );
      case 'joinByLabels':
        return (
          <div className='flex flex-col gap-2'>
            <Select
              size='small'
              value={step.secondaryBucket}
              options={bucketOptions}
              onChange={(val) => set({ secondaryBucket: val })}
            />
            <Input
              size='small'
              value={step.labelField}
              onChange={(e) => set({ labelField: e.target.value })}
              placeholder='Shared label field, e.g. agentgroup'
            />
          </div>
        );
      case 'merge':
        return (
          <Select
            mode='multiple'
            size='small'
            value={step.secondaryBuckets}
            options={bucketOptions}
            onChange={(val) => set({ secondaryBuckets: val })}
            placeholder='Merge in rows from these live buckets'
          />
        );
      case 'seriesToRows':
        return (
          <div className='flex flex-col gap-2'>
            <Select
              mode='multiple'
              size='small'
              value={step.secondaryBuckets}
              options={bucketOptions}
              onChange={(val) => set({ secondaryBuckets: val })}
              placeholder='Combine rows from these live buckets'
            />
            <Input
              size='small'
              value={step.sourceLabelField}
              onChange={(e) => set({ sourceLabelField: e.target.value })}
              placeholder="Column name to tag each row's source (default: source)"
            />
          </div>
        );
      case 'configFromResults':
        return (
          <div className='flex flex-col gap-2'>
            <Select
              size='small'
              value={step.sourceBucket}
              options={bucketOptions}
              onChange={(val) => set({ sourceBucket: val })}
            />
            <Input
              size='small'
              value={step.matchField}
              onChange={(e) => set({ matchField: e.target.value })}
              placeholder='Field to match rows by, e.g. agentname'
            />
            <Select
              mode='multiple'
              size='small'
              value={step.copyFields}
              options={measureSelectOptions}
              onChange={(val) => set({ copyFields: val })}
              placeholder='Fields to copy in'
            />
          </div>
        );
      default:
        return null;
    }
  };

  const toggleMeasure = (measure: string) => {
    setSelectedMeasures((prev) => {
      if (
        selectedViewType === 'Pie Chart' ||
        selectedViewType === 'Donut Chart'
      ) {
        return prev.includes(measure) ? [] : [measure];
      }
      return prev.includes(measure)
        ? prev.filter((m) => m !== measure)
        : [...prev, measure];
    });
  };

  const designPopupContent = (
    <div className='w-[320px] max-h-[320px] overflow-y-auto overscroll-contain space-y-4 p-1 block'>
      {/* ── Icon Settings ── */}
      {selectedViewType === 'Metric Card' && (
        <div className='border border-slate-200 rounded-lg'>
          <div
            onClick={() => setIconSettingsOpen((o) => !o)}
            className='flex items-center justify-between p-3 bg-slate-100 hover:bg-slate-200 cursor-pointer rounded-t-lg transition-colors border-b border-slate-200'
            style={{ minHeight: '44px' }}
          >
            <div className='text-sm font-bold text-slate-700 flex items-center gap-2'>
              <IdcardOutlined className='text-emerald-500' />
              Icon Settings
            </div>
            <div className='flex items-center gap-2'>
              <svg
                className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${iconSettingsOpen ? 'rotate-180' : ''}`}
                fill='none'
                viewBox='0 0 24 24'
                stroke='currentColor'
                strokeWidth={2}
              >
                <path
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  d='M19 9l-7 7-7-7'
                />
              </svg>
            </div>
          </div>
          {iconSettingsOpen && (
            <div className='bg-white p-3 space-y-3'>
              <label className='block text-[11px] font-medium text-slate-500 mb-1'>
                Select Icon
              </label>
              <Select
                showSearch
                className='w-full'
                value={metricIcon}
                onChange={setMetricIcon}
                options={Object.keys(AVAILABLE_ICONS).map((iconName) => ({
                  value: iconName,
                  label: (
                    <div className='flex items-center gap-2'>
                      {React.createElement(AVAILABLE_ICONS[iconName])}
                      <span>{iconName.replace('Outlined', '')}</span>
                    </div>
                  ),
                }))}
              />
            </div>
          )}
        </div>
      )}
      {/* ── Heading Style ── */}
      <div className='border border-slate-200 rounded-lg'>
        <div
          onClick={() => setHeadingPaletteOpen((o) => !o)}
          className='flex items-center justify-between p-3 bg-slate-100 hover:bg-slate-200 cursor-pointer rounded-t-lg transition-colors border-b border-slate-200'
          style={{ minHeight: '44px' }}
        >
          <div className='text-sm font-bold text-slate-700 flex items-center gap-2'>
            <svg
              className='w-4 h-4 text-indigo-500'
              fill='none'
              viewBox='0 0 24 24'
              stroke='currentColor'
              strokeWidth={2}
            >
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                d='M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z'
              />
            </svg>
            Heading Style
          </div>
          <div className='flex items-center gap-2'>
            <svg
              className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${headingPaletteOpen ? 'rotate-180' : ''}`}
              fill='none'
              viewBox='0 0 24 24'
              stroke='currentColor'
              strokeWidth={2}
            >
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                d='M19 9l-7 7-7-7'
              />
            </svg>
          </div>
        </div>

        {headingPaletteOpen && (
          <div className='bg-white p-3 space-y-3'>
            <div className='flex gap-3'>
              <div className='flex-1'>
                <label className='block text-[11px] font-medium text-slate-500 mb-1'>
                  Font Family
                </label>
                <Select
                  className='w-full'
                  size='small'
                  value={headingFont}
                  onChange={setHeadingFont}
                  options={[
                    { value: 'Inter', label: 'Inter' },
                    { value: 'Roboto', label: 'Roboto' },
                    { value: 'Arial', label: 'Arial' },
                    { value: 'Helvetica', label: 'Helvetica' },
                    { value: 'Times New Roman', label: 'Times New Roman' },
                    { value: 'Courier New', label: 'Courier New' },
                  ]}
                  showSearch
                  optionFilterProp='children'
                />
              </div>
              <div className='flex-1'>
                <label className='block text-[11px] font-medium text-slate-500 mb-1'>
                  Font Size
                </label>
                <Select
                  className='w-full'
                  size='small'
                  value={headingSize}
                  onChange={setHeadingSize}
                  options={[
                    { value: '12px', label: '12px' },
                    { value: '14px', label: '14px' },
                    { value: '16px', label: '16px' },
                    { value: '18px', label: '18px' },
                    { value: '20px', label: '20px' },
                    { value: '24px', label: '24px' },
                    { value: '28px', label: '28px' },
                    { value: '32px', label: '32px' },
                  ]}
                  showSearch
                  optionFilterProp='children'
                />
              </div>
            </div>

            <div className='flex items-center justify-between gap-3'>
              <div className='flex gap-2'>
                <div>
                  <label className='block text-[11px] font-medium text-slate-500 mb-1'>
                    Style
                  </label>
                  <div className='flex gap-1'>
                    <Button
                      size='small'
                      type={headingWeight === 'bold' ? 'primary' : 'default'}
                      icon={<BoldOutlined />}
                      onClick={() =>
                        setHeadingWeight((w) =>
                          w === 'bold' ? 'normal' : 'bold',
                        )
                      }
                    />
                    <Button
                      size='small'
                      type={headingStyle === 'italic' ? 'primary' : 'default'}
                      icon={<ItalicOutlined />}
                      onClick={() =>
                        setHeadingStyle((s) =>
                          s === 'italic' ? 'normal' : 'italic',
                        )
                      }
                    />
                  </div>
                </div>
                <div>
                  <label className='block text-[11px] font-medium text-slate-500 mb-1'>
                    Align
                  </label>
                  <div className='flex gap-1'>
                    <Button
                      size='small'
                      type={headingAlign === 'left' ? 'primary' : 'default'}
                      icon={<AlignLeftOutlined />}
                      onClick={() => setHeadingAlign('left')}
                    />
                    <Button
                      size='small'
                      type={headingAlign === 'center' ? 'primary' : 'default'}
                      icon={<AlignCenterOutlined />}
                      onClick={() => setHeadingAlign('center')}
                    />
                    <Button
                      size='small'
                      type={headingAlign === 'right' ? 'primary' : 'default'}
                      icon={<AlignRightOutlined />}
                      onClick={() => setHeadingAlign('right')}
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className='block text-[11px] font-medium text-slate-500 mb-1 text-right'>
                  Color
                </label>
                <div className='flex items-center gap-2'>
                  <span className='text-[10px] text-slate-400 font-mono'>
                    {headingColor}
                  </span>
                  <input
                    type='color'
                    className='h-6 w-8 border-none p-0 cursor-pointer rounded overflow-hidden'
                    value={headingColor}
                    onChange={(e) => setHeadingColor(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Preset Configurations ── */}
      <div className='border border-slate-200 rounded-lg overflow-hidden'>
        <div className='flex items-center justify-between px-3 py-2 bg-slate-50'>
          <span className='text-[11px] font-semibold uppercase tracking-wide text-slate-600 flex items-center gap-2'>
            <svg
              className='w-3.5 h-3.5 text-violet-500'
              fill='none'
              viewBox='0 0 24 24'
              stroke='currentColor'
              strokeWidth={2}
            >
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                d='M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01'
              />
            </svg>
            Use Preset Configurations
          </span>
          <button
            type='button'
            onClick={() => {
              setUsePresetConfig((v) => !v);
              setSelectedPreset(null);
            }}
            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none ${usePresetConfig ? 'bg-indigo-600' : 'bg-slate-300'}`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${usePresetConfig ? 'translate-x-4' : 'translate-x-1'}`}
            />
          </button>
        </div>

        {usePresetConfig && (
          <div className='bg-white p-3'>
            {(() => {
              const presets =
                VIEW_PRESETS[selectedViewType] ||
                Object.values(VIEW_PRESETS)[0];
              if (!presets)
                return (
                  <p className='text-xs text-slate-400 text-center py-2'>
                    Select a view type first
                  </p>
                );
              return (
                <div className='max-h-[220px] overflow-y-auto overscroll-contain pr-1'>
                  <div className='grid grid-cols-2 gap-2'>
                    {presets.map(
                      (p: {
                        id: string;
                        name: string;
                        desc: string;
                        colors: string[];
                      }) => (
                        <button
                          key={p.id}
                          type='button'
                          onClick={() =>
                            setSelectedPreset((prev) =>
                              prev === p.id ? null : p.id,
                            )
                          }
                          className={`flex items-center gap-2 p-2 rounded-lg border-2 text-left transition-all hover:shadow-sm ${
                            selectedPreset === p.id
                              ? 'border-indigo-500 bg-indigo-50'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className='flex gap-0.5 shrink-0'>
                            {p.colors.slice(0, 4).map((c, i) => (
                              <span
                                key={i}
                                className='w-4 h-8 rounded-sm first:rounded-l-md last:rounded-r-md'
                                style={{ backgroundColor: c }}
                              />
                            ))}
                          </div>
                          <div className='min-w-0'>
                            <div className='text-[11px] font-semibold text-slate-700 truncate'>
                              {p.name}
                            </div>
                            <div className='text-[10px] text-slate-400 truncate'>
                              {p.desc}
                            </div>
                          </div>
                        </button>
                      ),
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </div>

      {/* ── Custom Widget Background ── */}
      <div className='border border-slate-200 rounded-lg overflow-hidden shrink-0'>
        <div className='flex items-center justify-between px-3 py-2 bg-slate-50'>
          <span className='text-[11px] font-semibold uppercase tracking-wide text-slate-600 flex items-center gap-2'>
            <svg
              className='w-3.5 h-3.5 text-blue-500'
              fill='none'
              viewBox='0 0 24 24'
              stroke='currentColor'
              strokeWidth={2}
            >
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                d='M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z'
              />
            </svg>
            Custom Widget Background Color
          </span>
          <button
            type='button'
            onClick={() => {
              setCustomBgColor((v) => (v ? '' : '#ffffff'));
            }}
            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none ${customBgColor ? 'bg-indigo-600' : 'bg-slate-300'}`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${customBgColor ? 'translate-x-4' : 'translate-x-1'}`}
            />
          </button>
        </div>
        {customBgColor && (
          <div className='bg-white p-3 flex items-center justify-between'>
            <span className='text-[11px] text-slate-500 font-medium'>
              Select Color
            </span>
            <div className='flex items-center gap-2'>
              <span className='text-[10px] text-slate-400 font-mono'>
                {customBgColor}
              </span>
              <input
                type='color'
                className='h-6 w-8 border-none p-0 cursor-pointer rounded overflow-hidden'
                value={customBgColor}
                onChange={(e) => setCustomBgColor(e.target.value)}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );

  const thresholdPopupContent = (() => {
    const groupedRules = thresholds.reduce(
      (acc, rule, idx) => {
        if (!acc[rule.measure]) acc[rule.measure] = [];
        acc[rule.measure].push({ ...rule, originalIndex: idx });
        return acc;
      },
      {} as Record<
        string,
        ((typeof thresholds)[0] & { originalIndex: number })[]
      >,
    );

    return (
      <div className='w-[320px] p-2 bg-white rounded flex flex-col gap-3'>
        <div className='flex items-center justify-between pb-2 border-b border-gray-100'>
          <h4 className='font-semibold text-gray-700 m-0 text-sm'>
            Threshold Rules
          </h4>
          <Button
            size='small'
            type='dashed'
            onClick={() =>
              setThresholds([
                ...thresholds,
                {
                  measure: selectedMeasures[0] || '',
                  operator: '==',
                  value: '',
                  bgColor: '#ef4444',
                  target: 'background',
                },
              ])
            }
          >
            + Add Rule
          </Button>
        </div>
        {thresholds.length === 0 ? (
          <div className='text-xs text-gray-400 text-center py-4'>
            No rules configured.
          </div>
        ) : (
          <div className='max-h-[350px] overflow-y-auto pr-1 flex flex-col gap-4'>
            {Object.entries(groupedRules).map(([measure, rules], groupIdx) => (
              <div
                key={groupIdx}
                className='flex flex-col gap-2 p-2 bg-slate-50 border border-slate-200 rounded shadow-sm'
              >
                <div className='flex justify-between items-center pb-1 border-b border-slate-200'>
                  <div className='flex items-center gap-2'>
                    <span className='text-[10px] font-semibold text-slate-500 uppercase tracking-wide'>
                      Column:
                    </span>
                    <Select
                      size='small'
                      className='w-[120px]'
                      value={measure}
                      onChange={(newMeasure) => {
                        const newT = [...thresholds];
                        rules.forEach((r) => {
                          newT[r.originalIndex].measure = newMeasure;
                        });
                        setThresholds(newT);
                      }}
                      options={selectedMeasures.map((m) => ({
                        value: m,
                        label: columnAliases[m] || m,
                      }))}
                    />
                  </div>
                  <Button
                    type='text'
                    danger
                    icon={<CloseOutlined />}
                    size='small'
                    title='Delete Column Rules'
                    onClick={() => {
                      const indicesToRemove = new Set(
                        rules.map((r) => r.originalIndex),
                      );
                      setThresholds(
                        thresholds.filter((_, i) => !indicesToRemove.has(i)),
                      );
                    }}
                  />
                </div>

                {rules.map((rule, idxInGroup) => (
                  <div
                    key={idxInGroup}
                    className='bg-white border border-slate-100 p-2 rounded relative'
                  >
                    <Button
                      type='text'
                      danger
                      icon={<CloseOutlined />}
                      className='absolute top-1 right-1'
                      size='small'
                      onClick={() =>
                        setThresholds(
                          thresholds.filter((_, i) => i !== rule.originalIndex),
                        )
                      }
                    />
                    <div className='text-[10px] font-semibold text-slate-500 uppercase tracking-wide mb-1'>
                      Condition
                    </div>
                    <div className='flex gap-2 mb-2 pr-6'>
                      <Select
                        size='small'
                        className='w-[70px]'
                        value={rule.operator}
                        onChange={(val: any) => {
                          const newT = [...thresholds];
                          newT[rule.originalIndex].operator = val;
                          setThresholds(newT);
                        }}
                        options={
                          [
                            { value: '>=', label: '>=' },
                            { value: '==', label: '==' },
                            { value: '<=', label: '<=' },
                          ].filter(Boolean) as any
                        }
                      />
                      <Input
                        size='small'
                        placeholder='Value'
                        value={rule.value}
                        onChange={(e) => {
                          const newT = [...thresholds];
                          newT[rule.originalIndex].value = e.target.value;
                          setThresholds(newT);
                        }}
                      />
                    </div>
                    <div className='flex gap-2 items-center mb-2'>
                      <div className='text-[10px] font-semibold text-slate-500 uppercase tracking-wide'>
                        Target
                      </div>
                      <Select
                        size='small'
                        className='w-[110px]'
                        value={rule.target || 'background'}
                        onChange={(val: 'background' | 'text') => {
                          const newT = [...thresholds];
                          newT[rule.originalIndex].target = val;
                          setThresholds(newT);
                        }}
                        options={
                          [
                            { value: 'background', label: 'Background' },
                            { value: 'text', label: 'Text' },
                          ].filter(Boolean) as any
                        }
                      />
                    </div>
                    <div className='flex gap-2 items-center'>
                      <div className='text-[10px] font-semibold text-slate-500 uppercase tracking-wide'>
                        Color
                      </div>
                      <input
                        type='color'
                        className='w-5 h-5 p-0 border-0 rounded cursor-pointer'
                        value={rule.bgColor}
                        onChange={(e) => {
                          const newT = [...thresholds];
                          newT[rule.originalIndex].bgColor = e.target.value;
                          setThresholds(newT);
                        }}
                      />
                      <Input
                        size='small'
                        className='flex-1 font-mono text-xs'
                        value={rule.bgColor}
                        onChange={(e) => {
                          const newT = [...thresholds];
                          newT[rule.originalIndex].bgColor = e.target.value;
                          setThresholds(newT);
                        }}
                      />
                    </div>
                  </div>
                ))}

                <Button
                  size='small'
                  type='dashed'
                  className='mt-1'
                  onClick={() =>
                    setThresholds([
                      ...thresholds,
                      {
                        measure: measure,
                        operator: '==',
                        value: '',
                        bgColor: '#ef4444',
                        target: 'background',
                      },
                    ])
                  }
                >
                  + Add Condition
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  })();

  const measureColors: Record<string, string> = {
    'Percent Complete (%)': '#6BBE9C',
    'Filtered Contacts': '#188653',
    'Processed Contacts': '#F36F2B',
    'Un-Attempted Contacts': '#3B82F6',
    'Callback Scheduled': '#8B5CF6',
    Answered: '#6BBE9C',
    Abandoned: '#F36F2B',
    Voicemail: '#3B82F6',
    Busy: '#8B5CF6',
    Failed: '#EF4444',
    'Active Calls': '#6BBE9C',
    'Max Wait Time': '#F36F2B',
    'Available Agents': '#3B82F6',
    'Talk Time': '#6BBE9C',
    'Hold Time': '#F36F2B',
    'Wrap-up Time': '#3B82F6',
    Transfers: '#8B5CF6',
  };

  return (
    <div className='page-wrapper'>
      <div className='content'>
        <div className='bg-slate-50 min-h-screen -m-4 p-4 md:-m-6 md:p-6'>
      <div className='w-full'>
        <CommonBreadcrumb
          data={[
            {
              title: 'Analytics',
            },
            {
              title: 'View Manager',
              link: routes.analyticsViewManager,
            },
            { title: 'Create View' },
          ]}
          title='Create View'
          rightContent={
            <div className='flex gap-2 items-center'>
              <Button
                onClick={() => navigate(routes.analyticsViewManager)}
                className='border-gray-300 text-blue-500'
              >
                Cancel
              </Button>
              <Button
                type='primary'
                className='bg-blue-400 border-none hover:bg-blue-500'
                onClick={handleSave}
                loading={saving}
                disabled={
                  !name.trim() ||
                  selectedViewType === 'Select' ||
                  (selectedViewType !== 'Text Panel' &&
                    selectedViewType !== 'Header' &&
                    selectedViewType !== 'Clock' &&
                    selectedViewType !== 'Marquee' &&
                    selectedDataType === 'Select')
                }
              >
                Save
              </Button>
            </div>
          }
        />
      </div>

      <Card
        className='rounded-2xl border-0 p-0 mt-4! shadow-xl shadow-slate-200/60 overflow-hidden'
        styles={{ body: { padding: 0 } }}
        bodyStyle={{ padding: 0 }}
      >
        <div className='flex flex-col lg:flex-row gap-0 h-[calc(100vh-100px)] min-h-[560px] relative'>
          {/* Left Column - Configuration */}
          <div className='w-[340px] shrink-0 flex flex-col bg-white border-r border-slate-100 overflow-y-auto overflow-x-hidden'>
            <Tabs
              defaultActiveKey='general'
              className='[&_.ant-tabs-tab-btn]:!font-bold [&_.ant-tabs-tab-btn]:!text-[13px] [&_.ant-tabs-tab-active_.ant-tabs-tab-btn]:!text-indigo-600 [&_.ant-tabs-ink-bar]:!bg-indigo-600 mb-2 w-full flex-1 flex flex-col view-config-tabs [&_.ant-tabs-nav]:!sticky [&_.ant-tabs-nav]:!top-0 [&_.ant-tabs-nav]:!bg-white [&_.ant-tabs-nav]:!z-20 [&_.ant-tabs-nav]:!pt-4 [&_.ant-tabs-nav]:!px-2 [&_.ant-tabs-nav]:!m-0 [&_.ant-tabs-content-holder]:!px-4 [&_.ant-tabs-content-holder]:!pb-4 [&_.ant-tabs-tab]:!px-2 [&_.ant-tabs-tab]:!m-0'
              items={
                [
                  {
                    key: 'general',
                    label: 'General',
                    children: (
                      <div className='flex flex-col gap-4 pt-2'>
                        <div>
                          <label className='block text-sm font-medium text-gray-700 mb-1'>
                            Name <span className='text-red-500'>*</span>
                          </label>
                          <Input
                            size='large'
                            placeholder='Name'
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                          />
                        </div>

                        <div>
                          <label className='block text-sm font-medium text-gray-700 mb-1'>
                            Description <span className='text-red-500'>*</span>
                          </label>
                          <Input.TextArea
                            size='large'
                            placeholder='Description'
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                          />
                        </div>

                        <div className='flex flex-col gap-1 mt-4'>
                          <span className='font-medium text-slate-700'>
                            Folder (Optional)
                          </span>
                          <Select
                            allowClear
                            placeholder='Select a folder'
                            value={folderId}
                            onChange={(val) => setFolderId(val)}
                            loading={foldersLoading}
                            options={(foldersData?.getViewFolders || []).map(
                              (f: any) => ({
                                value: parseInt(f.id, 10),
                                label: f.name,
                              }),
                            )}
                          />
                        </div>

                        {selectedViewType === 'Gauge Chart' && (
                          <div>
                            <label className='block text-sm font-medium text-gray-700 mb-1'>
                              Chart Title
                            </label>
                            <Input
                              size='large'
                              placeholder='e.g. Skill Name'
                              value={gaugeTitle}
                              onChange={(e) => setGaugeTitle(e.target.value)}
                            />
                          </div>
                        )}

                        <div>
                          <label className='block text-sm font-medium text-gray-700 mb-1'>
                            Type of View <span className='text-red-500'>*</span>
                          </label>
                          <Select
                            size='large'
                            className='w-full'
                            value={selectedViewType}
                            onChange={handleViewTypeChange}
                            options={
                              [
                                { value: 'Select', label: 'Select' },
                                {
                                  value: 'Bar Chart',
                                  label: (
                                    <div className='flex items-center gap-2'>
                                      <BarChartOutlined className='text-blue-500' />{' '}
                                      <span>Bar Chart</span>
                                    </div>
                                  ),
                                },
                                {
                                  value: 'Column Chart',
                                  label: (
                                    <div className='flex items-center gap-2'>
                                      <BarChartOutlined className='text-indigo-500' />{' '}
                                      <span>Column Chart</span>
                                    </div>
                                  ),
                                },
                                {
                                  value: 'Line Chart',
                                  label: (
                                    <div className='flex items-center gap-2'>
                                      <LineChartOutlined className='text-green-500' />{' '}
                                      <span>Line Chart</span>
                                    </div>
                                  ),
                                },
                                {
                                  value: 'Area Chart',
                                  label: (
                                    <div className='flex items-center gap-2'>
                                      <AreaChartOutlined className='text-teal-500' />{' '}
                                      <span>Area Chart</span>
                                    </div>
                                  ),
                                },
                                {
                                  value: 'Pie Chart',
                                  label: (
                                    <div className='flex items-center gap-2'>
                                      <PieChartOutlined className='text-[#0e5c44]' />{' '}
                                      <span>Pie Chart</span>
                                    </div>
                                  ),
                                },
                                {
                                  value: 'Donut Chart',
                                  label: (
                                    <div className='flex items-center gap-2'>
                                      <PieChartOutlined className='text-red-500' />{' '}
                                      <span>Donut Chart</span>
                                    </div>
                                  ),
                                },
                                {
                                  value: 'BillBoard',
                                  label: (
                                    <div className='flex items-center gap-2'>
                                      <FundOutlined className='text-purple-500' />{' '}
                                      <span>BillBoard</span>
                                    </div>
                                  ),
                                },
                                {
                                  value: 'Gauge Chart',
                                  label: (
                                    <div className='flex items-center gap-2'>
                                      <DashboardOutlined className='text-pink-500' />{' '}
                                      <span>Gauge Chart</span>
                                    </div>
                                  ),
                                },
                                {
                                  value: 'Metric Card',
                                  label: (
                                    <div className='flex items-center gap-2'>
                                      <IdcardOutlined className='text-emerald-500' />{' '}
                                      <span>Metric Card</span>
                                    </div>
                                  ),
                                },
                                {
                                  value: 'Timing Chart',
                                  label: (
                                    <div className='flex items-center gap-2'>
                                      <ClockCircleOutlined className='text-cyan-500' />{' '}
                                      <span>Timing Chart</span>
                                    </div>
                                  ),
                                },
                                {
                                  value: 'Table',
                                  label: (
                                    <div className='flex items-center gap-2'>
                                      <TableOutlined className='text-slate-500' />{' '}
                                      <span>Table</span>
                                    </div>
                                  ),
                                },
                                {
                                  value: 'Header',
                                  label: (
                                    <div className='flex items-center gap-2'>
                                      <IdcardOutlined className='text-gray-500' />{' '}
                                      <span>Header</span>
                                    </div>
                                  ),
                                },
                                {
                                  value: 'Marquee',
                                  label: (
                                    <div className='flex items-center gap-2'>
                                      <SoundOutlined className='text-slate-500' />{' '}
                                      <span>Marquee</span>
                                    </div>
                                  ),
                                },
                                {
                                  value: 'Clock',
                                  label: (
                                    <div className='flex items-center gap-2'>
                                      <ClockCircleOutlined className='text-blue-500' />{' '}
                                      <span>Clock</span>
                                    </div>
                                  ),
                                },
                              ].filter(Boolean) as any
                            }
                          />
                        </div>

                        {selectedViewType !== 'Text Panel' &&
                          selectedViewType !== 'Header' &&
                          selectedViewType !== 'Marquee' &&
                          selectedViewType !== 'Clock' && (
                            <div>
                              <label className='block text-sm font-medium text-gray-700 mb-1'>
                                Type of Data{' '}
                                <span className='text-red-500'>*</span>
                              </label>
                              <Select
                                size='large'
                                className='w-full'
                                value={selectedDataType}
                                onChange={handleDataTypeChange}
                                options={dataTypesList.map((type) => ({
                                  value: type,
                                  label: type,
                                }))}
                              />
                            </div>
                          )}

                        {selectedViewType === 'Metric Card' && (
                          <div className='mt-4'>
                            <label className='block text-sm font-medium text-gray-700 mb-1'>
                              Select Icon
                            </label>
                            <Select
                              showSearch
                              size='large'
                              className='w-full'
                              value={metricIcon}
                              onChange={setMetricIcon}
                              options={Object.keys(AVAILABLE_ICONS).map((iconName) => ({
                                value: iconName,
                                label: (
                                  <div className='flex items-center gap-2'>
                                    {React.createElement(AVAILABLE_ICONS[iconName])}
                                    <span>{iconName.replace('Outlined', '')}</span>
                                  </div>
                                ),
                              }))}
                            />
                          </div>
                        )}

                        {(selectedViewType === 'Bar Chart' ||
                          selectedViewType === 'Column Chart') &&
                          selectedDataType !== 'Select' && (
                            <div className='mt-4'>
                              <label className='block text-sm font-medium text-gray-700 mb-1'>
                                Group By Instance{' '}
                                <span className='text-red-500'>*</span>
                              </label>
                              <Radio.Group
                                value={showIndividualInstances}
                                onChange={(e) =>
                                  setShowIndividualInstances(e.target.value)
                                }
                              >
                                <Radio value={false}>Common</Radio>
                                <Radio value={true}>
                                  {selectedDataType} Name
                                </Radio>
                              </Radio.Group>
                            </div>
                          )}



                        {selectedViewType === 'Timing Chart' &&
                          selectedDataType !== 'Select' && (
                            <div>
                              <label className='block text-sm font-medium text-gray-700 mb-1'>
                                Data Time Unit{' '}
                                <span className='text-red-500'>*</span>
                              </label>
                              <Select
                                size='large'
                                className='w-full'
                                value={timingChartUnit}
                                onChange={setTimingChartUnit}
                                options={[
                                  {
                                    value: 'Duration (Milliseconds)',
                                    label: 'Duration (Milliseconds)',
                                  },
                                  {
                                    value: 'Duration (Seconds)',
                                    label: 'Duration (Seconds)',
                                  },
                                  {
                                    value: 'Duration (Minutes)',
                                    label: 'Duration (Minutes)',
                                  },
                                  {
                                    value: 'Duration (Hours)',
                                    label: 'Duration (Hours)',
                                  },
                                  {
                                    value: 'Timestamp (Seconds - 24h)',
                                    label: 'Timestamp (Seconds - 24h)',
                                  },
                                  {
                                    value: 'Timestamp (Seconds - 12h)',
                                    label: 'Timestamp (Seconds - 12h)',
                                  },
                                  {
                                    value: 'Timestamp (Milliseconds - 24h)',
                                    label: 'Timestamp (Milliseconds - 24h)',
                                  },
                                  {
                                    value: 'Timestamp (Milliseconds - 12h)',
                                    label: 'Timestamp (Milliseconds - 12h)',
                                  },
                                ]}
                                showSearch
                                optionFilterProp='children'
                              />
                            </div>
                          )}

                        {selectedViewType === 'Text Panel' && (
                          <div className='flex flex-col gap-3 bg-white p-3 rounded-lg border border-slate-200 shadow-sm'>
                            <h3 className='text-sm font-bold text-slate-800'>
                              Text Content
                            </h3>
                            <Input.TextArea
                              rows={10}
                              value={textContent}
                              onChange={(e) => setTextContent(e.target.value)}
                              placeholder='Enter your text here...'
                            />
                          </div>
                        )}

                        {selectedViewType === 'Table' && (
                          <>
                            <div className='flex gap-6 mt-2'>
                              <div>
                                <label className='block text-sm font-medium text-gray-700 mb-1'>
                                  Show Total Row
                                </label>
                                <Switch
                                  checked={showTableFooter}
                                  onChange={setShowTableFooter}
                                />
                              </div>
                              <div>
                                <label className='block text-sm font-medium text-gray-700 mb-1'>
                                  Show # Column
                                </label>
                                <Switch
                                  checked={showIndexColumn}
                                  onChange={setShowIndexColumn}
                                />
                              </div>
                            </div>
                            <div className='mt-4'>
                              <label className='block text-sm font-medium text-gray-700 mb-1'>
                                Pagination Size
                              </label>
                              <Select
                                size='large'
                                className='w-full'
                                value={tablePageSize}
                                onChange={setTablePageSize}
                                options={
                                  [
                                    { value: 5, label: '5' },
                                    { value: 10, label: '10' },
                                    { value: 15, label: '15' },
                                    { value: 20, label: '20' },
                                    { value: 50, label: '50' },
                                    { value: 100, label: '100' },
                                  ].filter(Boolean) as any
                                }
                              />
                            </div>
                            <div className='mt-4'>
                              <label className='block text-sm font-medium text-gray-700 mb-1'>
                                Auto Page Slide Interval
                              </label>
                              <Select
                                size='large'
                                className='w-full'
                                value={tableAutoSlideSeconds}
                                onChange={setTableAutoSlideSeconds}
                                options={
                                  [
                                    { value: 0, label: 'Disabled' },
                                    { value: 3, label: '3 Seconds' },
                                    { value: 4, label: '4 Seconds' },
                                    { value: 5, label: '5 Seconds' },
                                    { value: 10, label: '10 Seconds' },
                                  ].filter(Boolean) as any
                                }
                              />
                            </div>
                          </>
                        )}
                      </div>
                    ),
                  },
                  selectedViewType === 'Header' ||
                  selectedViewType === 'Marquee' ||
                  selectedViewType === 'Clock'
                    ? (null as any)
                    : {
                        key: 'columns',
                        label: 'Datas',
                        children: (
                          <div className='flex flex-col gap-4 pt-2 max-h-[calc(100vh-270px)] overflow-y-auto pr-1'>
                            {selectedViewType === 'Header' ||
                            selectedViewType === 'Marquee' ||
                            selectedViewType === 'Clock' ? (
                              <div className='text-xs text-gray-400 text-center py-8 bg-slate-50 rounded-lg border border-dashed border-slate-200'>
                                Data selection is not applicable for a Header
                                view.
                              </div>
                            ) : selectedDataType === 'Select' ? (
                              <div className='text-xs text-gray-400 text-center py-8 bg-slate-50 rounded-lg border border-dashed border-slate-200'>
                                Please select a Type of Data under General
                                config to configure columns.
                              </div>
                            ) : (
                              <div className='flex flex-col gap-4'>
                                <div>
                                  <label className='block text-sm font-medium text-gray-700 mb-1.5'>
                                    Search
                                  </label>
                                  <Input
                                    size='large'
                                    placeholder='Search Measures'
                                    value={measureSearch}
                                    onChange={(e) =>
                                      setMeasureSearch(e.target.value)
                                    }
                                    allowClear
                                    className='rounded-lg'
                                  />
                                </div>

                                <div className='flex flex-col gap-2.5 max-h-[350px] overflow-y-auto pr-1'>
                                  {allMeasures.map((measure) => (
                                    <div
                                      key={measure}
                                      className='flex items-center gap-2'
                                    >
                                      <Checkbox
                                        checked={selectedMeasures.includes(
                                          measure,
                                        )}
                                        onChange={() => toggleMeasure(measure)}
                                        className={
                                          selectedMeasures.includes(measure)
                                            ? 'font-semibold text-primary'
                                            : 'text-slate-600'
                                        }
                                      >
                                        {measure}
                                      </Checkbox>
                                      {selectedMeasures.includes(measure) && (
                                        <>
                                          <Input
                                            size='small'
                                            placeholder='Rename...'
                                            value={columnAliases[measure] || ''}
                                            onChange={(e) =>
                                              handleAliasChange(
                                                measure,
                                                e.target.value,
                                              )
                                            }
                                            allowClear
                                            className='ml-auto w-20 text-xs rounded border-slate-300'
                                            style={{
                                              minWidth: 70,
                                              maxWidth: 100,
                                            }}
                                          />
                                          {[
                                            'Gauge Chart',
                                            'Metric Card',
                                            'Timing Chart',
                                            'Table',
                                            'BillBoard',
                                          ].includes(selectedViewType) &&
                                            (measure
                                              .toLowerCase()
                                              .includes('time') ||
                                              measure
                                                .toLowerCase()
                                                .includes('duration') ||
                                              measure
                                                .toLowerCase()
                                                .includes('oldest_call')) && (
                                              <button
                                                type='button'
                                                title={
                                                  columnFormats[measure] ===
                                                  'duration'
                                                    ? 'Format: hh:mm:ss — click to remove'
                                                    : 'Set as duration (hh:mm:ss)'
                                                }
                                                onClick={() =>
                                                  toggleColumnFormat(measure)
                                                }
                                                className={`shrink-0 w-6 h-6 flex items-center justify-center rounded border text-xs transition-all ${
                                                  columnFormats[measure] ===
                                                  'duration'
                                                    ? 'bg-indigo-600 border-indigo-700 text-white'
                                                    : 'bg-white border-slate-300 text-slate-400 hover:border-indigo-400 hover:text-indigo-500'
                                                }`}
                                              >
                                                ⏱
                                              </button>
                                            )}
                                        </>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        ),
                      },
                  {
                    key: 'heading',
                    label: 'Design',
                    children: (
                      <div className='flex flex-col gap-4 pt-2'>
                        {/* Live Clock Configuration */}
                        {selectedViewType === 'Clock' && (
                          <div className='flex flex-col gap-3 bg-white p-3 rounded-lg border border-slate-200 shadow-sm mt-4'>
                            <div className='flex items-center justify-between border-b border-slate-100 pb-2'>
                              <h3 className='text-sm font-bold text-slate-800 flex items-center gap-2'>
                                Live Clock
                              </h3>
                              <Switch
                                size='small'
                                checked={clockEnabled}
                                onChange={setClockEnabled}
                              />
                            </div>

                            <div className='flex flex-col gap-1.5 mt-2'>
                              <label className='text-[11px] font-semibold text-slate-600'>
                                Time Format
                              </label>
                              <div className='flex border border-slate-200 rounded-md overflow-hidden w-max'>
                                <div
                                  className={`px-3 py-1 cursor-pointer text-xs transition-colors ${clockFormat === '12-Hour' ? 'bg-indigo-50 text-indigo-700 border-r border-slate-200' : 'bg-white text-slate-500 hover:bg-slate-50 border-r border-slate-200'}`}
                                  onClick={() => setClockFormat('12-Hour')}
                                >
                                  12-Hour
                                </div>
                                <div
                                  className={`px-3 py-1 cursor-pointer text-xs transition-colors ${clockFormat === '24-Hour' ? 'bg-indigo-50 text-indigo-700' : 'bg-white text-slate-500 hover:bg-slate-50'}`}
                                  onClick={() => setClockFormat('24-Hour')}
                                >
                                  24-Hour
                                </div>
                              </div>
                            </div>

                            <div className='flex flex-col gap-1.5 mt-2'>
                              <label className='text-[11px] font-semibold text-slate-600'>
                                Timezone
                              </label>
                              <Select
                                size='middle'
                                className='w-full'
                                value={clockTimezone}
                                onChange={setClockTimezone}
                                options={[
                                  { label: 'Local Time', value: 'Local Time' },
                                  { label: 'UTC', value: 'UTC' },
                                  {
                                    label: 'America/New_York',
                                    value: 'America/New_York',
                                  },
                                  {
                                    label: 'Europe/London',
                                    value: 'Europe/London',
                                  },
                                  {
                                    label: 'Asia/Kolkata',
                                    value: 'Asia/Kolkata',
                                  },
                                  { label: 'Asia/Tokyo', value: 'Asia/Tokyo' },
                                ]}
                              />
                            </div>
                          </div>
                        )}

                        {selectedViewType === 'Marquee' && (
                          <div className='flex flex-col gap-3 bg-white p-3 rounded-lg border border-slate-200 shadow-sm mt-4 relative'>
                            <div className='flex items-center justify-between border-b border-slate-100 pb-2'>
                              <h3 className='text-sm font-bold text-slate-800 flex items-center gap-2'>
                                Marquee Configuration
                              </h3>
                              <Popover
                                trigger='click'
                                placement='leftTop'
                                overlayInnerStyle={{
                                  padding: 16,
                                  borderRadius: 8,
                                  boxShadow:
                                    '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
                                  width: 450,
                                  maxHeight: '80vh',
                                  overflowY: 'auto',
                                }}
                                content={
                                  <div className='flex flex-col w-full'>
                                    <h3 className='text-[11px] font-bold text-slate-600 uppercase tracking-widest mb-3'>
                                      Marquee Options
                                    </h3>

                                    <div className='flex flex-col gap-4'>
                                      <div className='flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-sm'>
                                        <span className='text-sm font-medium text-slate-700'>
                                          Auto-scroll Interval (seconds)
                                        </span>
                                        <div className='flex items-center gap-4'>
                                          <Slider
                                            min={1}
                                            max={10}
                                            value={marqueeInterval}
                                            onChange={setMarqueeInterval}
                                            className='w-32'
                                          />
                                          <span className='text-sm font-bold text-indigo-600 w-6'>
                                            {marqueeInterval}s
                                          </span>
                                        </div>
                                      </div>
                                      <div className='flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-sm'>
                                        <span className='text-sm font-medium text-slate-700'>
                                          Scroll Direction
                                        </span>
                                        <Select
                                          value={marqueeDirection}
                                          onChange={setMarqueeDirection}
                                          className='w-32'
                                        >
                                          <Option value='left'>Left Scroll</Option>
                                          <Option value='right'>Right Scroll</Option>
                                          <Option value='up'>Top to Bottom</Option>
                                          <Option value='down'>Bottom to Top</Option>
                                          <Option value='carousel'>Carousel</Option>
                                        </Select>
                                      </div>
                                      <div className='flex items-center justify-between'>
                                        <h3 className='text-sm font-bold text-slate-800'>
                                          Slides
                                        </h3>
                                      </div>
                                      <div className='flex flex-col gap-4'>
                                        {marqueeBanners.map((banner, index) => (
                                          <div
                                            key={banner.id}
                                            className='flex flex-col border border-slate-200 rounded-lg overflow-hidden shadow-sm'
                                          >
                                            <div className='flex items-center justify-between bg-slate-50 px-3 py-2 border-b border-slate-200'>
                                              <div className='flex items-center gap-2'>
                                                <span className='text-xs font-bold text-indigo-600 uppercase tracking-wide'>
                                                  Slide {index + 1}
                                                </span>
                                                <span className='text-sm font-medium text-slate-700 ml-2'>
                                                  Text Banner
                                                </span>
                                              </div>
                                              <div className='flex items-center gap-1'>
                                                <Button
                                                  type='text'
                                                  size='small'
                                                  icon={<ArrowUpOutlined />}
                                                  disabled={index === 0}
                                                  onClick={() => {
                                                    const newBanners = [
                                                      ...marqueeBanners,
                                                    ];
                                                    const temp =
                                                      newBanners[index - 1];
                                                    newBanners[index - 1] =
                                                      newBanners[index];
                                                    newBanners[index] = temp;
                                                    setMarqueeBanners(
                                                      newBanners,
                                                    );
                                                  }}
                                                />
                                                <Button
                                                  type='text'
                                                  size='small'
                                                  icon={<ArrowDownOutlined />}
                                                  disabled={
                                                    index ===
                                                    marqueeBanners.length - 1
                                                  }
                                                  onClick={() => {
                                                    const newBanners = [
                                                      ...marqueeBanners,
                                                    ];
                                                    const temp =
                                                      newBanners[index + 1];
                                                    newBanners[index + 1] =
                                                      newBanners[index];
                                                    newBanners[index] = temp;
                                                    setMarqueeBanners(
                                                      newBanners,
                                                    );
                                                  }}
                                                />
                                                <div className='w-px h-4 bg-slate-300 mx-2'></div>
                                                <Button
                                                  type='text'
                                                  size='small'
                                                  danger
                                                  icon={<DeleteOutlined />}
                                                  onClick={() => {
                                                    setMarqueeBanners(
                                                      marqueeBanners.filter(
                                                        (_, i) => i !== index,
                                                      ),
                                                    );
                                                  }}
                                                />
                                              </div>
                                            </div>
                                            <div className='p-4 bg-white flex flex-col gap-4'>
                                              <div className='flex flex-col gap-1.5'>
                                                <label className='text-xs font-semibold text-slate-700'>
                                                  Banner Text
                                                </label>
                                                <div className='relative w-full'>
                                                  {banner.iconUrl && (
                                                    <img
                                                      src={banner.iconUrl}
                                                      alt='icon'
                                                      className='absolute left-3 top-2 w-5 h-5 object-contain z-10'
                                                    />
                                                  )}
                                                  <Input.TextArea
                                                    value={banner.text}
                                                    autoSize={{
                                                      minRows: 2,
                                                      maxRows: 6,
                                                    }}
                                                    onChange={(e) => {
                                                      const newBanners = [
                                                        ...marqueeBanners,
                                                      ];
                                                      newBanners[index].text =
                                                        e.target.value;
                                                      setMarqueeBanners(
                                                        newBanners,
                                                      );
                                                    }}
                                                    className='rounded-md'
                                                    style={{
                                                      paddingLeft: banner.iconUrl ? '36px' : undefined
                                                    }}
                                                  />
                                                </div>
                                              </div>
                                              <div className='flex gap-4'>
                                                <div className='flex flex-col gap-1.5 w-24'>
                                                  <label className='text-xs font-semibold text-slate-700'>
                                                    Format
                                                  </label>
                                                  <Input
                                                    type='number'
                                                    value={banner.fontSize}
                                                    onChange={(e) => {
                                                      const newBanners = [
                                                        ...marqueeBanners,
                                                      ];
                                                      newBanners[
                                                        index
                                                      ].fontSize = Number(
                                                        e.target.value,
                                                      );
                                                      setMarqueeBanners(
                                                        newBanners,
                                                      );
                                                    }}
                                                    suffix={
                                                      <span className='text-xs text-slate-400'>
                                                        px
                                                      </span>
                                                    }
                                                    className='rounded-md'
                                                  />
                                                </div>
                                                <div className='flex flex-col gap-1.5 flex-1'>
                                                  <label className='text-xs font-semibold text-slate-700'>
                                                    Icon (Optional)
                                                  </label>
                                                  {banner.iconUrl ? (
                                                    <div className='border border-slate-200 rounded-md p-1 flex items-center justify-between'>
                                                      <div className='flex items-center gap-2 overflow-hidden'>
                                                        <img
                                                          src={banner.iconUrl}
                                                          alt='icon'
                                                          className='w-6 h-6 object-contain rounded bg-slate-100'
                                                        />
                                                        <span className='text-[10px] text-slate-500 truncate'>
                                                          Uploaded
                                                        </span>
                                                      </div>
                                                      <Button
                                                        type='text'
                                                        size='small'
                                                        icon={
                                                          <CloseOutlined className='text-[10px]' />
                                                        }
                                                        onClick={() => {
                                                          const newBanners = [
                                                            ...marqueeBanners,
                                                          ];
                                                          newBanners[index].iconUrl =
                                                            '';
                                                          setMarqueeBanners(
                                                            newBanners,
                                                          );
                                                        }}
                                                      />
                                                    </div>
                                                  ) : (
                                                    <div
                                                      className='border border-slate-200 rounded-md p-[5px] flex items-center justify-between cursor-pointer hover:border-indigo-400 transition-colors'
                                                      onClick={() => {
                                                        const input =
                                                          document.createElement(
                                                            'input',
                                                          );
                                                        input.type = 'file';
                                                        input.accept = 'image/*';
                                                        input.onchange = (e) => {
                                                          const file = (
                                                            e.target as any
                                                          ).files[0];
                                                          if (!file) return;
                                                          const reader =
                                                            new FileReader();
                                                          reader.onload = async (
                                                            e2,
                                                          ) => {
                                                            const base64 = (
                                                              e2.target as any
                                                            ).result;
                                                            try {
                                                              const res =
                                                                await uploadLogo({
                                                                  variables: {
                                                                    workspace_id:
                                                                      Number(
                                                                        workspaceId,
                                                                      ),
                                                                    file_name:
                                                                      file.name,
                                                                    base64,
                                                                    content_type:
                                                                      file.type ||
                                                                      'image/png',
                                                                  },
                                                                });
                                                              if (
                                                                res.data
                                                                  ?.uploadWorkspaceLogo
                                                                  ?.success
                                                              ) {
                                                                const newBanners =
                                                                  [
                                                                    ...marqueeBanners,
                                                                  ];
                                                                newBanners[
                                                                  index
                                                                ].iconUrl =
                                                                  res.data.uploadWorkspaceLogo.path;
                                                                setMarqueeBanners(
                                                                  newBanners,
                                                                );
                                                              }
                                                            } catch (err) {}
                                                          };
                                                          reader.readAsDataURL(
                                                            file,
                                                          );
                                                        };
                                                        input.click();
                                                      }}
                                                    >
                                                      <span className='text-xs text-slate-500 truncate w-24 overflow-hidden text-ellipsis whitespace-nowrap'>
                                                        Upload Image
                                                      </span>
                                                      <UploadOutlined className='text-slate-400 text-xs' />
                                                    </div>
                                                  )}
                                                </div>
                                                <div className='flex flex-col gap-1.5 w-28'>
                                                  <label className='text-xs font-semibold text-slate-700'>
                                                    Alignment
                                                  </label>
                                                  <Select
                                                    value={
                                                      banner.textAlign || 'left'
                                                    }
                                                    onChange={(val) => {
                                                      const newBanners = [
                                                        ...marqueeBanners,
                                                      ];
                                                      newBanners[
                                                        index
                                                      ].textAlign = val;
                                                      setMarqueeBanners(
                                                        newBanners,
                                                      );
                                                    }}
                                                  >
                                                    <Select.Option value='left'>
                                                      Left
                                                    </Select.Option>
                                                    <Select.Option value='center'>
                                                      Center
                                                    </Select.Option>
                                                    <Select.Option value='right'>
                                                      Right
                                                    </Select.Option>
                                                  </Select>
                                                </div>
                                              </div>
                                              <div className='flex gap-4'>
                                                <div className='flex flex-col gap-1.5 flex-1'>
                                                  <label className='text-[10px] font-bold text-slate-400 uppercase'>
                                                    Background
                                                  </label>
                                                  <div className='flex items-center gap-2 border border-slate-200 rounded-md p-1 px-3'>
                                                    <input
                                                      type='color'
                                                      className='w-6 h-6 rounded cursor-pointer border-0 p-0 bg-transparent'
                                                      value={banner.bgColor}
                                                      onChange={(e) => {
                                                        const newBanners = [
                                                          ...marqueeBanners,
                                                        ];
                                                        newBanners[
                                                          index
                                                        ].bgColor =
                                                          e.target.value;
                                                        setMarqueeBanners(
                                                          newBanners,
                                                        );
                                                      }}
                                                    />
                                                    <span className='text-xs font-medium text-slate-600'>
                                                      {banner.bgColor.toUpperCase()}
                                                    </span>
                                                  </div>
                                                </div>
                                                <div className='flex flex-col gap-1.5 flex-1'>
                                                  <label className='text-[10px] font-bold text-slate-400 uppercase'>
                                                    Text Color
                                                  </label>
                                                  <div className='flex items-center gap-2 border border-slate-200 rounded-md p-1 px-3'>
                                                    <input
                                                      type='color'
                                                      className='w-6 h-6 rounded cursor-pointer border-0 p-0 bg-transparent'
                                                      value={banner.textColor}
                                                      onChange={(e) => {
                                                        const newBanners = [
                                                          ...marqueeBanners,
                                                        ];
                                                        newBanners[
                                                          index
                                                        ].textColor =
                                                          e.target.value;
                                                        setMarqueeBanners(
                                                          newBanners,
                                                        );
                                                      }}
                                                    />
                                                    <span className='text-xs font-medium text-slate-600'>
                                                      {banner.textColor.toUpperCase()}
                                                    </span>
                                                  </div>
                                                </div>
                                              </div>
                                            </div>
                                          </div>
                                        ))}
                                        {marqueeDirection === 'carousel' && (
                                            <Button
                                              type='dashed'
                                              block
                                              icon={<PlusOutlined />}
                                              onClick={() => {
                                                setMarqueeBanners([
                                                  ...marqueeBanners,
                                                  {
                                                    id: Date.now().toString(),
                                                    type: 'text',
                                                    text: 'New Banner',
                                                    fontSize: 14,
                                                    bgColor: '#596888',
                                                    textColor: '#FFFFFF',
                                                    textAlign: 'center'
                                                  }
                                                ]);
                                              }}
                                              className='mt-2 border-indigo-200 text-indigo-600 hover:text-indigo-700 hover:border-indigo-300'
                                            >
                                              Add Banner
                                            </Button>
                                          )}
                                      </div>
                                    </div>
                                  </div>
                                }
                              >
                                <Button
                                  size='middle'
                                  type='text'
                                  className='text-slate-500 hover:text-slate-800 hover:bg-slate-100 p-2 flex items-center justify-center bg-slate-50 border border-slate-200'
                                  icon={<SettingOutlined />}
                                />
                              </Popover>
                            </div>
                            <div className='flex flex-col gap-1 mt-2 text-sm text-slate-600'>
                              <span className='font-medium'>
                                {marqueeBanners.length} Banner(s) configured.
                              </span>
                              <span className='text-xs'>
                                Auto-scroll interval: {marqueeInterval}s
                              </span>
                            </div>
                          </div>
                        )}
                        {/* Header Configuration */}
                        <div className='flex flex-col gap-3 bg-white p-3 rounded-lg border border-slate-200 shadow-sm mt-4 relative'>
                          <div className='flex items-center justify-between border-b border-slate-100 pb-2'>
                            <h3 className='text-sm font-bold text-slate-800 flex items-center gap-2'>
                              Header Configuration
                            </h3>
                            <Popover
                              trigger='click'
                              placement='leftTop'
                              overlayInnerStyle={{
                                padding: 16,
                                borderRadius: 8,
                                boxShadow:
                                  '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
                                width: 280,
                              }}
                              content={
                                <div className='flex flex-col'>
                                  <h3 className='text-[11px] font-bold text-slate-600 uppercase tracking-widest mb-3'>
                                    Styling Options
                                  </h3>

                                  <div className='flex gap-2 mb-3'>
                                    <div className='flex-1'>
                                      <label className='block text-[10px] font-bold text-slate-500 uppercase mb-1'>
                                        Font Family
                                      </label>
                                      <Select
                                        size='small'
                                        className='w-full'
                                        value={headingFont}
                                        onChange={setHeadingFont}
                                        options={
                                          [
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
                                          ].filter(Boolean) as any
                                        }
                                      />
                                    </div>
                                    <div className='w-[80px]'>
                                      <label className='block text-[10px] font-bold text-slate-500 uppercase mb-1'>
                                        Font Size
                                      </label>
                                      <Select
                                        size='small'
                                        className='w-full'
                                        value={parseInt(headingSize) || 16}
                                        onChange={(v) =>
                                          setHeadingSize(v + 'px')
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

                                  <div className='flex items-end justify-between mb-4'>
                                    <div className='flex gap-2'>
                                      <div>
                                        <label className='block text-[10px] font-bold text-slate-500 uppercase mb-1'>
                                          Style
                                        </label>
                                        <div className='flex'>
                                          <Button
                                            size='small'
                                            className='rounded-r-none w-8 flex items-center justify-center'
                                            type={
                                              headingWeight === 'bold'
                                                ? 'primary'
                                                : 'default'
                                            }
                                            onClick={() =>
                                              setHeadingWeight((w: string) =>
                                                w === 'bold'
                                                  ? 'normal'
                                                  : 'bold',
                                              )
                                            }
                                          >
                                            <span className='font-bold text-xs'>
                                              B
                                            </span>
                                          </Button>
                                          <Button
                                            size='small'
                                            className='rounded-l-none w-8 border-l-0 flex items-center justify-center'
                                            type={
                                              headingStyle === 'italic'
                                                ? 'primary'
                                                : 'default'
                                            }
                                            onClick={() =>
                                              setHeadingStyle((s: string) =>
                                                s === 'italic'
                                                  ? 'normal'
                                                  : 'italic',
                                              )
                                            }
                                          >
                                            <span className='italic font-serif text-xs'>
                                              I
                                            </span>
                                          </Button>
                                        </div>
                                      </div>
                                      <div>
                                        <label className='block text-[10px] font-bold text-slate-500 uppercase mb-1'>
                                          Align
                                        </label>
                                        <div className='flex'>
                                          <Button
                                            size='small'
                                            className='rounded-r-none w-8 flex items-center justify-center'
                                            type={
                                              headingAlign === 'left'
                                                ? 'primary'
                                                : 'default'
                                            }
                                            onClick={() =>
                                              setHeadingAlign('left')
                                            }
                                          >
                                            <AlignLeftOutlined className='text-xs' />
                                          </Button>
                                          <Button
                                            size='small'
                                            className='rounded-none w-8 border-l-0 border-r-0 flex items-center justify-center'
                                            type={
                                              headingAlign === 'center'
                                                ? 'primary'
                                                : 'default'
                                            }
                                            onClick={() =>
                                              setHeadingAlign('center')
                                            }
                                          >
                                            <AlignCenterOutlined className='text-xs' />
                                          </Button>
                                          <Button
                                            size='small'
                                            className='rounded-l-none w-8 flex items-center justify-center'
                                            type={
                                              headingAlign === 'right'
                                                ? 'primary'
                                                : 'default'
                                            }
                                            onClick={() =>
                                              setHeadingAlign('right')
                                            }
                                          >
                                            <AlignRightOutlined className='text-xs' />
                                          </Button>
                                        </div>
                                      </div>
                                    </div>
                                    <div>
                                      <label className='block text-[10px] font-bold text-slate-500 uppercase mb-1 text-center'>
                                        Color
                                      </label>
                                      <div className='flex items-center gap-1 justify-center'>
                                        <span className='text-[9px] font-mono text-slate-400'>
                                          {headingColor}
                                        </span>
                                        <input
                                          type='color'
                                          value={headingColor}
                                          onChange={(e) =>
                                            setHeadingColor(e.target.value)
                                          }
                                          className='w-5 h-5 p-0 border-0 cursor-pointer rounded'
                                        />
                                      </div>
                                    </div>
                                  </div>

                                  <div className='border-t border-slate-100 pt-3 mb-4'>
                                    <h3 className='text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-2'>
                                      Subtitle
                                    </h3>

                                    <div className='flex items-end justify-between'>
                                      <div className='flex gap-2'>
                                        <div>
                                          <label className='block text-[10px] font-bold text-slate-500 uppercase mb-1'>
                                            Style
                                          </label>
                                          <div className='flex'>
                                            <Button
                                              size='small'
                                              className='rounded-r-none w-8 flex items-center justify-center'
                                              type={
                                                subtitleFontWeight === 'bold'
                                                  ? 'primary'
                                                  : 'default'
                                              }
                                              onClick={() =>
                                                setSubtitleFontWeight(
                                                  (w: string) =>
                                                    w === 'bold'
                                                      ? 'normal'
                                                      : 'bold',
                                                )
                                              }
                                            >
                                              <span className='font-bold text-xs'>
                                                B
                                              </span>
                                            </Button>
                                            <Button
                                              size='small'
                                              className='rounded-l-none w-8 border-l-0 flex items-center justify-center'
                                              type={
                                                subtitleFontStyle === 'italic'
                                                  ? 'primary'
                                                  : 'default'
                                              }
                                              onClick={() =>
                                                setSubtitleFontStyle(
                                                  (s: string) =>
                                                    s === 'italic'
                                                      ? 'normal'
                                                      : 'italic',
                                                )
                                              }
                                            >
                                              <span className='italic font-serif text-xs'>
                                                I
                                              </span>
                                            </Button>
                                          </div>
                                        </div>
                                        <div>
                                          <label className='block text-[10px] font-bold text-slate-500 uppercase mb-1'>
                                            Align
                                          </label>
                                          <div className='flex'>
                                            <Button
                                              size='small'
                                              className='rounded-r-none w-8 flex items-center justify-center'
                                              type={
                                                subtitleAlignment === 'left'
                                                  ? 'primary'
                                                  : 'default'
                                              }
                                              onClick={() =>
                                                setSubtitleAlignment('left')
                                              }
                                            >
                                              <AlignLeftOutlined className='text-xs' />
                                            </Button>
                                            <Button
                                              size='small'
                                              className='rounded-none w-8 border-l-0 border-r-0 flex items-center justify-center'
                                              type={
                                                subtitleAlignment === 'center'
                                                  ? 'primary'
                                                  : 'default'
                                              }
                                              onClick={() =>
                                                setSubtitleAlignment('center')
                                              }
                                            >
                                              <AlignCenterOutlined className='text-xs' />
                                            </Button>
                                            <Button
                                              size='small'
                                              className='rounded-l-none w-8 flex items-center justify-center'
                                              type={
                                                subtitleAlignment === 'right'
                                                  ? 'primary'
                                                  : 'default'
                                              }
                                              onClick={() =>
                                                setSubtitleAlignment('right')
                                              }
                                            >
                                              <AlignRightOutlined className='text-xs' />
                                            </Button>
                                          </div>
                                        </div>
                                      </div>
                                    </div>

                                    <div className='flex items-end justify-between mt-3'>
                                      <div className='w-[80px]'>
                                        <label className='block text-[10px] font-bold text-slate-500 uppercase mb-1'>
                                          Size
                                        </label>
                                        <Select
                                          size='small'
                                          className='w-full'
                                          value={
                                            parseInt(
                                              String(subtitleFontSize),
                                            ) || 14
                                          }
                                          onChange={(v) =>
                                            setSubtitleFontSize(v)
                                          }
                                          options={[
                                            10, 12, 14, 16, 18, 20, 24,
                                          ].map((s) => ({
                                            label: `${s}px`,
                                            value: s,
                                          }))}
                                        />
                                      </div>
                                      <div>
                                        <label className='block text-[10px] font-bold text-slate-500 uppercase mb-1 text-center'>
                                          Color
                                        </label>
                                        <div className='flex items-center gap-1 justify-center'>
                                          <span className='text-[9px] font-mono text-slate-400'>
                                            {subtitleColor}
                                          </span>
                                          <input
                                            type='color'
                                            value={subtitleColor}
                                            onChange={(e) =>
                                              setSubtitleColor(e.target.value)
                                            }
                                            className='w-5 h-5 p-0 border-0 cursor-pointer rounded'
                                          />
                                        </div>
                                      </div>
                                    </div>
                                  </div>

                                  <div className='border-t border-slate-100 pt-3 flex flex-col gap-1'>
                                    <label className='text-[10px] font-bold text-slate-500 uppercase'>
                                      Background
                                    </label>
                                    <div className='flex items-center gap-2'>
                                      <div className='w-5 h-5 border border-slate-300 rounded overflow-hidden flex-shrink-0'>
                                        <input
                                          type='color'
                                          value={
                                            headerBgColor.startsWith('#')
                                              ? headerBgColor
                                              : '#ffffff'
                                          }
                                          onChange={(e) =>
                                            setHeaderBgColor(e.target.value)
                                          }
                                          className='w-8 h-8 -ml-1 -mt-1 p-0 border-0 cursor-pointer'
                                        />
                                      </div>
                                      <span className='text-[11px] font-mono text-slate-500'>
                                        {headerBgColor}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              }
                            >
                              <Button
                                size='middle'
                                type='text'
                                className='text-slate-500 hover:text-slate-800 hover:bg-slate-100 p-2 flex items-center justify-center bg-slate-50 border border-slate-200'
                                icon={<SettingOutlined />}
                              />
                            </Popover>
                          </div>

                          <div className='flex flex-col gap-1.5 mt-2'>
                            <label className='text-xs font-semibold text-slate-600'>
                              Header Title
                            </label>
                            <Input
                              size='middle'
                              placeholder='Header Title'
                              value={heading}
                              onChange={(e) => setHeading(e.target.value)}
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
                              value={subtitle}
                              onChange={(e) => setSubtitle(e.target.value)}
                              className='rounded-md'
                            />
                          </div>
                        </div>

                        {/* Logo & Icon */}
                        {selectedViewType === 'Header' && (
                          <div className='flex flex-col gap-3 bg-white p-3 rounded-lg border border-slate-200 shadow-sm mt-4'>
                            <h3 className='text-sm font-bold text-slate-800 border-b border-slate-100 pb-2 flex items-center gap-2'>
                              Logo & Icon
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
                                options={
                                  [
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
                                  ].filter(Boolean) as any
                                }
                              />
                            </div>
                            <div className='flex flex-col gap-1.5'>
                              <div className='flex items-center justify-between'>
                                <label className='text-xs font-semibold text-slate-600'>
                                  Custom Logo
                                </label>
                                {logoUrl && (
                                  <Button
                                    type='text'
                                    size='small'
                                    danger
                                    className='text-[10px] h-5 py-0 px-1'
                                    onClick={() => setLogoUrl('')}
                                  >
                                    Remove
                                  </Button>
                                )}
                              </div>
                              {!logoUrl ? (
                                <div
                                  className='w-full h-10 border border-dashed border-slate-300 rounded flex items-center justify-center p-1 bg-white cursor-pointer hover:bg-slate-50'
                                  onClick={() => {
                                    const input =
                                      document.createElement('input');
                                    input.type = 'file';
                                    input.accept = 'image/*';
                                    input.onchange = (e) => {
                                      const file = (e.target as any).files[0];
                                      if (!file) return;
                                      const reader = new FileReader();
                                      reader.onload = async (e2) => {
                                        const base64 = (e2.target as any)
                                          .result;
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
                                            setLogoUrl(
                                              res.data.uploadWorkspaceLogo.path,
                                            );
                                          }
                                        } catch (err) {}
                                      };
                                      reader.readAsDataURL(file);
                                    };
                                    input.click();
                                  }}
                                >
                                  <span className='text-xs font-medium text-slate-500'>
                                    Click to Upload Logo
                                  </span>
                                </div>
                              ) : (
                                <div className='flex flex-col gap-3 mt-1 border border-slate-100 rounded-md p-2 bg-slate-50'>
                                  <div className='w-full h-16 border border-dashed border-slate-300 rounded flex items-center justify-center p-1 bg-white'>
                                    <img
                                      src={getLogoUrl(logoUrl)}
                                      alt='Logo Preview'
                                      className='max-w-full max-h-full object-contain'
                                    />
                                  </div>
                                </div>
                              )}
                            </div>
                            <div className='flex flex-col gap-1.5 mt-1'>
                              <label className='text-xs font-semibold text-slate-600'>
                                Logo Alignment
                              </label>
                              <Radio.Group
                                value={logoAlignment}
                                onChange={(e) =>
                                  setLogoAlignment(e.target.value)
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
                        )}
                        {selectedViewType !== 'Header' &&
                          selectedViewType !== 'Marquee' && (
                            <>
                              <div className='flex flex-col gap-3 bg-white p-3 rounded-lg border border-slate-200 shadow-sm'>
                                <div className='flex items-center justify-between'>
                                  <h3 className='text-sm font-bold text-slate-800'>
                                    Preset Color Config
                                  </h3>
                                  <Switch
                                    size='small'
                                    checked={usePresetConfig}
                                    onChange={(checked) => {
                                      setUsePresetConfig(checked);
                                      if (checked && selectedViewType) {
                                        const presets =
                                          VIEW_PRESETS[selectedViewType] || [];
                                        if (
                                          presets.length > 0 &&
                                          !selectedPreset
                                        ) {
                                          setSelectedPreset(presets[0].id);
                                        }
                                      }
                                    }}
                                  />
                                </div>

                                {usePresetConfig && selectedViewType && (
                                  <div className='mt-1 border-t border-slate-100 pt-3'>
                                    <label className='block text-[11px] font-medium text-slate-500 mb-1'>
                                      Select Preset
                                    </label>
                                    <Select
                                      className='w-full'
                                      size='small'
                                      value={selectedPreset}
                                      onChange={setSelectedPreset}
                                      options={(
                                        VIEW_PRESETS[selectedViewType] || []
                                      ).map(
                                        (p: {
                                          id: string;
                                          name: string;
                                          desc: string;
                                          colors: string[];
                                        }) => ({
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
                                                      style={{
                                                        backgroundColor: c,
                                                      }}
                                                    />
                                                  ))}
                                              </div>
                                            </div>
                                          ),
                                        }),
                                      )}
                                    />
                                  </div>
                                )}
                              </div>

                              {selectedViewType !== 'Table' && (
                                <>
                                  <div className='flex flex-col gap-3 bg-white p-3 rounded-lg border border-slate-200 shadow-sm'>
                                    <div className='flex items-center justify-between'>
                                      <h3 className='text-sm font-bold text-slate-800'>
                                        Custom Background Color
                                      </h3>
                                      <Switch
                                        size='small'
                                        checked={!!customBgColor}
                                        onChange={(checked) => {
                                          setCustomBgColor(
                                            checked ? '#ffffff' : '',
                                          );
                                        }}
                                      />
                                    </div>

                                    {customBgColor && (
                                      <div className='flex items-center justify-between mt-1 border-t border-slate-100 pt-3'>
                                        <span className='text-[11px] text-slate-500 font-medium'>
                                          Select Color
                                        </span>
                                        <div className='flex items-center gap-2'>
                                          <span className='text-[10px] text-slate-400 font-mono'>
                                            {customBgColor}
                                          </span>
                                          <input
                                            type='color'
                                            className='h-6 w-8 border-none p-0 cursor-pointer rounded overflow-hidden'
                                            value={customBgColor}
                                            onChange={(e) =>
                                              setCustomBgColor(e.target.value)
                                            }
                                          />
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                  <div className='flex flex-col gap-3 bg-white p-3 rounded-lg border border-slate-200 shadow-sm'>
                                    <div className='flex items-center justify-between'>
                                      <h3 className='text-sm font-bold text-slate-800'>
                                        Custom Text Color
                                      </h3>
                                      <Switch
                                        size='small'
                                        checked={!!customTextColor}
                                        onChange={(checked) => {
                                          setCustomTextColor(
                                            checked ? '#1f2937' : '',
                                          );
                                        }}
                                      />
                                    </div>

                                    {customTextColor && (
                                      <div className='flex items-center justify-between mt-1 border-t border-slate-100 pt-3'>
                                        <span className='text-[11px] text-slate-500 font-medium'>
                                          Select Color
                                        </span>
                                        <div className='flex items-center gap-2'>
                                          <span className='text-[10px] text-slate-400 font-mono'>
                                            {customTextColor}
                                          </span>
                                          <input
                                            type='color'
                                            className='h-6 w-8 border-none p-0 cursor-pointer rounded overflow-hidden'
                                            value={customTextColor}
                                            onChange={(e) =>
                                              setCustomTextColor(e.target.value)
                                            }
                                          />
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </>
                              )}
                            </>
                          )}
                      </div>
                    ),
                  },
                  selectedViewType !== 'Table'
                    ? (null as any)
                    : {
                        key: 'filters',
                        label: 'Filters',
                        children: (
                            <div className='flex flex-col gap-4 pt-2'>
                              <div className='flex items-center justify-between'>
                                <span className='text-xs font-bold text-slate-700 uppercase tracking-wider'>
                                  Row Filters
                                </span>
                                <Button
                                  size='small'
                                  type='dashed'
                                  onClick={() =>
                                    setRowFilters([
                                      ...rowFilters,
                                      { column: '', operator: '==', value: '' },
                                    ])
                                  }
                                  className='text-xs flex items-center gap-1 hover:border-blue-500 hover:text-blue-600'
                                >
                                  <svg
                                    className='w-3 h-3'
                                    fill='none'
                                    stroke='currentColor'
                                    viewBox='0 0 24 24'
                                  >
                                    <path
                                      strokeLinecap='round'
                                      strokeLinejoin='round'
                                      strokeWidth='2'
                                      d='M12 4v16m8-8H4'
                                    ></path>
                                  </svg>
                                  Add Filter
                                </Button>
                              </div>
                              <div className='flex flex-col gap-3'>
                                {rowFilters.map((filter, index) => (
                                  <div
                                    key={index}
                                    className='flex flex-wrap items-center gap-3 p-3 bg-white border border-slate-200 rounded-lg shadow-sm hover:border-blue-300 transition-colors'
                                  >
                                    <span className='text-xs font-medium text-slate-400 w-4 text-center'>
                                      #{index + 1}
                                    </span>
                                    <div className='flex items-center gap-2 flex-1 min-w-[200px]'>
                                      <span className='text-[10px] font-semibold text-slate-500 uppercase tracking-wider w-16 shrink-0'>
                                        Column:
                                      </span>
                                      <Select
                                        size='small'
                                        placeholder='Select column'
                                        value={filter.column || undefined}
                                        onChange={(val) => {
                                          const newFilters = [...rowFilters];
                                          newFilters[index].column = val;
                                          setRowFilters(newFilters);
                                        }}
                                        className='flex-1'
                                      >
                                        {liveAnalyticsData[
                                          selectedDataType
                                        ]?.[0]
                                          ? Object.keys(
                                              liveAnalyticsData[
                                                selectedDataType
                                              ][0],
                                            ).map((col) => (
                                              <Select.Option
                                                key={col}
                                                value={col}
                                              >
                                                {columnAliases[col] || col}
                                              </Select.Option>
                                            ))
                                          : null}
                                      </Select>
                                    </div>

                                    <div className='flex items-center gap-2 w-[160px]'>
                                      <span className='text-[10px] font-semibold text-slate-500 uppercase tracking-wider shrink-0'>
                                        Condition:
                                      </span>
                                      <Select
                                        size='small'
                                        value={filter.operator}
                                        onChange={(val) => {
                                          const newFilters = [...rowFilters];
                                          newFilters[index].operator = val;
                                          setRowFilters(newFilters);
                                        }}
                                        className='w-20'
                                      >
                                        <Select.Option value='=='>
                                          ==
                                        </Select.Option>
                                        <Select.Option value='!='>
                                          !=
                                        </Select.Option>
                                        <Select.Option value='>'>
                                          &gt;
                                        </Select.Option>
                                        <Select.Option value='<'>
                                          &lt;
                                        </Select.Option>
                                        <Select.Option value='>='>
                                          &gt;=
                                        </Select.Option>
                                        <Select.Option value='<='>
                                          &lt;=
                                        </Select.Option>
                                      </Select>
                                    </div>

                                    <div className='flex items-center gap-2 flex-1 min-w-[150px]'>
                                      <span className='text-[10px] font-semibold text-slate-500 uppercase tracking-wider w-12 shrink-0'>
                                        Value:
                                      </span>
                                      <Input
                                        size='small'
                                        placeholder='Filter value'
                                        value={filter.value}
                                        onChange={(e) => {
                                          const newFilters = [...rowFilters];
                                          newFilters[index].value =
                                            e.target.value;
                                          setRowFilters(newFilters);
                                        }}
                                        className='flex-1 text-xs'
                                      />
                                    </div>
                                    <Button
                                      type='text'
                                      danger
                                      icon={
                                        <svg
                                          className='w-4 h-4'
                                          fill='none'
                                          stroke='currentColor'
                                          viewBox='0 0 24 24'
                                        >
                                          <path
                                            strokeLinecap='round'
                                            strokeLinejoin='round'
                                            strokeWidth='2'
                                            d='M6 18L18 6M6 6l12 12'
                                          ></path>
                                        </svg>
                                      }
                                      onClick={() => {
                                        const newFilters = [...rowFilters];
                                        newFilters.splice(index, 1);
                                        setRowFilters(newFilters);
                                      }}
                                      className='flex items-center justify-center'
                                    />
                                  </div>
                                ))}
                                {rowFilters.length === 0 && (
                                  <div className='text-xs text-gray-400 text-center py-6 bg-slate-50 rounded-lg border border-dashed border-slate-200'>
                                    No row filters configured.
                                  </div>
                                )}
                              </div>
                            </div>
                          ),
                      },
                  selectedViewType === 'Header' ||
                  selectedViewType === 'Marquee' ||
                  selectedViewType === 'Clock'
                    ? (null as any)
                    : {
                        key: 'thresholds',
                        label: 'Thresholds',
                        children: (
                          <div className='flex flex-col gap-4 pt-2'>
                            {selectedViewType === 'Header' ||
                            selectedViewType === 'Marquee' ||
                            selectedViewType === 'Clock' ? (
                              <div className='text-xs text-gray-400 text-center py-8 bg-slate-50 rounded-lg border border-dashed border-slate-200'>
                                Thresholds are not applicable for a Header view.
                              </div>
                            ) : (
                              <>
                                <div className='flex items-center justify-between'>
                                  <span className='text-xs font-bold text-slate-700 uppercase tracking-wider'>
                                    Threshold Rules
                                  </span>
                                  <Button
                                    size='small'
                                    type='dashed'
                                    onClick={() =>
                                      setThresholds([
                                        ...thresholds,
                                        {
                                          measure: selectedMeasures[0] || '',
                                          operator: '==',
                                          value: '',
                                          bgColor: '#ef4444',
                                          target: 'background',
                                        },
                                      ])
                                    }
                                  >
                                    + Add Rule
                                  </Button>
                                </div>

                                {thresholds.length === 0 ? (
                                  <div className='text-xs text-gray-400 text-center py-8 bg-slate-50 rounded-lg border border-dashed border-slate-200'>
                                    No rules configured.
                                  </div>
                                ) : (
                                  <div className='flex flex-col gap-4 overflow-y-auto max-h-[calc(100vh-270px)] pr-1'>
                                    {(() => {
                                      const groupedRules = thresholds.reduce(
                                        (acc, rule, idx) => {
                                          if (!acc[rule.measure])
                                            acc[rule.measure] = [];
                                          acc[rule.measure].push({
                                            ...rule,
                                            originalIndex: idx,
                                          });
                                          return acc;
                                        },
                                        {} as Record<
                                          string,
                                          ((typeof thresholds)[0] & {
                                            originalIndex: number;
                                          })[]
                                        >,
                                      );

                                      return Object.entries(groupedRules).map(
                                        ([measure, rules], groupIdx) => (
                                          <div
                                            key={groupIdx}
                                            className='flex flex-col gap-2 p-2 bg-slate-50 border border-slate-200 rounded shadow-sm'
                                          >
                                            <div className='flex justify-between items-center pb-1 border-b border-slate-200'>
                                              <div className='flex items-center gap-1.5 flex-1'>
                                                <span className='text-[10px] font-semibold text-slate-500 uppercase tracking-wide'>
                                                  Column:
                                                </span>
                                                <Select
                                                  size='small'
                                                  className='w-[120px] max-w-[130px]'
                                                  value={measure}
                                                  onChange={(newMeasure) => {
                                                    const newT = [
                                                      ...thresholds,
                                                    ];
                                                    rules.forEach((r) => {
                                                      newT[
                                                        r.originalIndex
                                                      ].measure = newMeasure;
                                                    });
                                                    setThresholds(newT);
                                                  }}
                                                  options={selectedMeasures.map(
                                                    (m) => ({
                                                      value: m,
                                                      label:
                                                        columnAliases[m] || m,
                                                    }),
                                                  )}
                                                />
                                              </div>
                                              <Button
                                                type='text'
                                                danger
                                                icon={<CloseOutlined />}
                                                size='small'
                                                title='Delete Column Rules'
                                                onClick={() => {
                                                  const indicesToRemove =
                                                    new Set(
                                                      rules.map(
                                                        (r) => r.originalIndex,
                                                      ),
                                                    );
                                                  setThresholds(
                                                    thresholds.filter(
                                                      (_, i) =>
                                                        !indicesToRemove.has(i),
                                                    ),
                                                  );
                                                }}
                                              />
                                            </div>

                                            {rules.map((rule, idxInGroup) => (
                                              <div
                                                key={idxInGroup}
                                                className='bg-white border border-slate-100 p-2 rounded relative'
                                              >
                                                <Button
                                                  type='text'
                                                  danger
                                                  icon={<CloseOutlined />}
                                                  className='absolute top-1 right-1'
                                                  size='small'
                                                  onClick={() =>
                                                    setThresholds(
                                                      thresholds.filter(
                                                        (_, i) =>
                                                          i !==
                                                          rule.originalIndex,
                                                      ),
                                                    )
                                                  }
                                                />
                                                <div className='text-[10px] font-semibold text-slate-500 uppercase tracking-wide mb-1'>
                                                  Condition
                                                </div>
                                                <div className='flex gap-2 mb-2 pr-6'>
                                                  <Select
                                                    size='small'
                                                    className='w-[70px]'
                                                    value={rule.operator}
                                                    onChange={(val: any) => {
                                                      const newT = [
                                                        ...thresholds,
                                                      ];
                                                      newT[
                                                        rule.originalIndex
                                                      ].operator = val;
                                                      setThresholds(newT);
                                                    }}
                                                    options={
                                                      [
                                                        {
                                                          value: '>=',
                                                          label: '>=',
                                                        },
                                                        {
                                                          value: '==',
                                                          label: '==',
                                                        },
                                                        {
                                                          value: '<=',
                                                          label: '<=',
                                                        },
                                                      ].filter(Boolean) as any
                                                    }
                                                  />
                                                  <Input
                                                    size='small'
                                                    placeholder='Value'
                                                    value={rule.value}
                                                    onChange={(e) => {
                                                      const newT = [
                                                        ...thresholds,
                                                      ];
                                                      newT[
                                                        rule.originalIndex
                                                      ].value = e.target.value;
                                                      setThresholds(newT);
                                                    }}
                                                  />
                                                </div>
                                                <div className='flex gap-2 items-center mb-2'>
                                                  <div className='text-[10px] font-semibold text-slate-500 uppercase tracking-wide'>
                                                    Target
                                                  </div>
                                                  <Select
                                                    size='small'
                                                    className='w-[110px]'
                                                    value={
                                                      rule.target ||
                                                      'background'
                                                    }
                                                    onChange={(
                                                      val:
                                                        | 'background'
                                                        | 'text',
                                                    ) => {
                                                      const newT = [
                                                        ...thresholds,
                                                      ];
                                                      newT[
                                                        rule.originalIndex
                                                      ].target = val;
                                                      setThresholds(newT);
                                                    }}
                                                    options={
                                                      [
                                                        {
                                                          value: 'background',
                                                          label: 'Background',
                                                        },
                                                        {
                                                          value: 'text',
                                                          label: 'Text',
                                                        },
                                                      ].filter(Boolean) as any
                                                    }
                                                  />
                                                </div>
                                                <div className='flex gap-2 items-center'>
                                                  <div className='text-[10px] font-semibold text-slate-500 uppercase tracking-wide'>
                                                    Color
                                                  </div>
                                                  <input
                                                    type='color'
                                                    className='h-6 w-8 border-none p-0 cursor-pointer rounded overflow-hidden'
                                                    value={rule.bgColor}
                                                    onChange={(e) => {
                                                      const newT = [
                                                        ...thresholds,
                                                      ];
                                                      newT[
                                                        rule.originalIndex
                                                      ].bgColor =
                                                        e.target.value;
                                                      setThresholds(newT);
                                                    }}
                                                  />
                                                </div>
                                              </div>
                                            ))}
                                          </div>
                                        ),
                                      );
                                    })()}
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        ),
                      },
                  selectedViewType === 'Header' ||
                  selectedViewType === 'Marquee' ||
                  selectedViewType === 'Clock'
                    ? (null as any)
                    : {
                        key: 'transformation',
                        label: 'Transformation',
                        children: (
                          <div className='flex flex-col gap-4 pt-2'>
                            {selectedViewType === 'Header' ||
                            selectedViewType === 'Marquee' ||
                            selectedViewType === 'Clock' ? (
                              <div className='text-xs text-gray-400 text-center py-8 bg-slate-50 rounded-lg border border-dashed border-slate-200'>
                                Transformations are not applicable for a Header
                                view.
                              </div>
                            ) : (
                              <>
                                <div className='flex items-center justify-between'>
                                  <span className='text-xs font-bold text-slate-700 uppercase tracking-wider'>
                                    Calculations
                                  </span>
                                  <Button
                                    size='small'
                                    type='dashed'
                                    onClick={() =>
                                      setTransformations((prev) => [
                                        ...prev,
                                        {
                                          id: `t_${Date.now()}`,
                                          type: 'binary',
                                          leftColumn: '',
                                          binaryOperator: '+',
                                          rightColumn: '',
                                          alias: '',
                                          conditions: [],
                                        },
                                      ])
                                    }
                                  >
                                    + Add Operation
                                  </Button>
                                </div>

                                {transformations.length === 0 ? (
                                  <div className='text-xs text-gray-400 text-center py-8 bg-slate-50 rounded-lg border border-dashed border-slate-200'>
                                    No transformations configured.
                                  </div>
                                ) : (
                                  <div className='flex flex-col gap-4 overflow-y-auto max-h-[calc(100vh-220px)] pb-4 pr-1'>
                                    {transformations.map((rule, ruleIdx) => (
                                      <div
                                        key={rule.id}
                                        className='flex flex-col gap-3 p-3 pb-3 bg-slate-50 border border-slate-200 rounded-lg shadow-sm'
                                      >
                                        {/* Header */}
                                        <div className='flex items-center justify-between pb-1 border-b border-slate-200'>
                                          <span className='text-[10px] font-bold text-indigo-600 uppercase tracking-wider'>
                                            Operation #{ruleIdx + 1}
                                          </span>
                                          <Button
                                            type='text'
                                            danger
                                            icon={<CloseOutlined />}
                                            size='small'
                                            onClick={() =>
                                              setTransformations((prev) =>
                                                prev.filter(
                                                  (_, i) => i !== ruleIdx,
                                                ),
                                              )
                                            }
                                          />
                                        </div>

                                        {/* Type Selection */}
                                        <div className='flex flex-col gap-1 mt-1'>
                                          <span className='text-[10px] font-semibold text-slate-500 uppercase tracking-wide'>
                                            Calculation Type
                                          </span>
                                          <Select
                                            size='small'
                                            className='w-full'
                                            value={rule.type || 'binary'}
                                            onChange={(val) =>
                                              setTransformations((prev) => {
                                                const next = [...prev];
                                                next[ruleIdx] = {
                                                  ...next[ruleIdx],
                                                  type: val,
                                                };
                                                return next;
                                              })
                                            }
                                            options={
                                              [
                                                {
                                                  value: 'binary',
                                                  label: 'Binary Operation',
                                                },
                                                {
                                                  value: 'count',
                                                  label: 'Count Calculation',
                                                },
                                                {
                                                  value: 'countColumnOnly',
                                                  label: 'Count (Column Only)',
                                                },
                                                selectedViewType === 'Table'
                                                  ? {
                                                      value: 'topBottomN',
                                                      label:
                                                        'Top/Bottom N Highlight',
                                                    }
                                                  : null,
                                              ].filter(Boolean) as any
                                            }
                                          />
                                        </div>

                                        {rule.type === 'binary' ||
                                        !rule.type ? (
                                          <>
                                            {/* Binary Operator Row */}
                                            <div className='flex flex-col gap-1'>
                                              <span className='text-[10px] font-semibold text-slate-500 uppercase tracking-wide'>
                                                Binary Operator
                                              </span>
                                              <div className='flex flex-col gap-2 bg-white border border-slate-200 rounded-lg p-2'>
                                                {/* Left column */}
                                                <AutoComplete
                                                  size='small'
                                                  className='w-full'
                                                  value={rule.leftColumn}
                                                  onChange={(val) =>
                                                    setTransformations(
                                                      (prev) => {
                                                        const next = [...prev];
                                                        next[ruleIdx] = {
                                                          ...next[ruleIdx],
                                                          leftColumn: val,
                                                        };
                                                        return next;
                                                      },
                                                    )
                                                  }
                                                  options={(selectedViewType ===
                                                  'Gauge Chart'
                                                    ? selectedMeasures
                                                    : allMeasures
                                                  )
                                                    .filter((m) => {
                                                      if (
                                                        !filteredPreviewData ||
                                                        !filteredPreviewData.length
                                                      )
                                                        return true;
                                                      const val =
                                                        filteredPreviewData[0][
                                                          m
                                                        ];
                                                      if (
                                                        typeof val === 'number'
                                                      )
                                                        return true;
                                                      if (
                                                        typeof val ===
                                                          'string' &&
                                                        val.trim() !== '' &&
                                                        !isNaN(Number(val))
                                                      )
                                                        return true;
                                                      return false;
                                                    })
                                                    .map((m) => ({
                                                      value: m,
                                                      label:
                                                        columnAliases[m] || m,
                                                    }))}
                                                  filterOption={(
                                                    inputValue,
                                                    option,
                                                  ) =>
                                                    (option?.label ?? '')
                                                      .toString()
                                                      .toLowerCase()
                                                      .includes(
                                                        inputValue.toLowerCase(),
                                                      ) ||
                                                    (option?.value ?? '')
                                                      .toString()
                                                      .toLowerCase()
                                                      .includes(
                                                        inputValue.toLowerCase(),
                                                      )
                                                  }
                                                  placeholder='Column A or number (e.g. 100)'
                                                />
                                                {/* Operator */}
                                                <Select
                                                  size='small'
                                                  className='w-full'
                                                  value={rule.binaryOperator}
                                                  onChange={(val) =>
                                                    setTransformations(
                                                      (prev) => {
                                                        const next = [...prev];
                                                        next[ruleIdx] = {
                                                          ...next[ruleIdx],
                                                          binaryOperator: val,
                                                        };
                                                        return next;
                                                      },
                                                    )
                                                  }
                                                  options={[
                                                    { value: '+', label: '+' },
                                                    { value: '-', label: '-' },
                                                    { value: '*', label: '×' },
                                                    { value: '/', label: '÷' },
                                                  ]}
                                                  placeholder='Operator'
                                                />
                                                {/* Right column */}
                                                <AutoComplete
                                                  size='small'
                                                  className='w-full'
                                                  value={rule.rightColumn}
                                                  onChange={(val) =>
                                                    setTransformations(
                                                      (prev) => {
                                                        const next = [...prev];
                                                        next[ruleIdx] = {
                                                          ...next[ruleIdx],
                                                          rightColumn: val,
                                                        };
                                                        return next;
                                                      },
                                                    )
                                                  }
                                                  options={(selectedViewType ===
                                                  'Gauge Chart'
                                                    ? selectedMeasures
                                                    : allMeasures
                                                  )
                                                    .filter((m) => {
                                                      if (
                                                        !filteredPreviewData ||
                                                        !filteredPreviewData.length
                                                      )
                                                        return true;
                                                      const val =
                                                        filteredPreviewData[0][
                                                          m
                                                        ];
                                                      if (
                                                        typeof val === 'number'
                                                      )
                                                        return true;
                                                      if (
                                                        typeof val ===
                                                          'string' &&
                                                        val.trim() !== '' &&
                                                        !isNaN(Number(val))
                                                      )
                                                        return true;
                                                      return false;
                                                    })
                                                    .map((m) => ({
                                                      value: m,
                                                      label:
                                                        columnAliases[m] || m,
                                                    }))}
                                                  filterOption={(
                                                    inputValue,
                                                    option,
                                                  ) =>
                                                    (option?.label ?? '')
                                                      .toString()
                                                      .toLowerCase()
                                                      .includes(
                                                        inputValue.toLowerCase(),
                                                      ) ||
                                                    (option?.value ?? '')
                                                      .toString()
                                                      .toLowerCase()
                                                      .includes(
                                                        inputValue.toLowerCase(),
                                                      )
                                                  }
                                                  placeholder='Column B or number (e.g. 100)'
                                                />
                                              </div>
                                            </div>
                                          </>
                                        ) : rule.type === 'topBottomN' &&
                                          selectedViewType === 'Table' ? (
                                          <div className='flex flex-col gap-3 mt-2 p-3 bg-white border border-slate-200 rounded-lg'>
                                            <div className='flex flex-col gap-1'>
                                              <span className='text-[10px] font-semibold text-slate-500 uppercase tracking-wide'>
                                                Target Column
                                              </span>
                                              <Select
                                                size='small'
                                                className='w-full'
                                                value={rule.topBottomColumn}
                                                onChange={(val) =>
                                                  setTransformations((prev) => {
                                                    const next = [...prev];
                                                    next[ruleIdx] = {
                                                      ...next[ruleIdx],
                                                      topBottomColumn: val,
                                                    };
                                                    return next;
                                                  })
                                                }
                                                options={selectedMeasures.map(
                                                  (m) => ({
                                                    value: m,
                                                    label:
                                                      columnAliases[m] || m,
                                                  }),
                                                )}
                                                placeholder='Select a column to highlight'
                                              />
                                            </div>
                                            <div className='flex gap-4'>
                                              <div className='flex-1 flex flex-col gap-1'>
                                                <span className='text-[10px] font-semibold text-slate-500 uppercase tracking-wide'>
                                                  Highest N Values
                                                </span>
                                                <Input
                                                  type='number'
                                                  size='small'
                                                  value={rule.topN}
                                                  onChange={(e) =>
                                                    setTransformations(
                                                      (prev) => {
                                                        const next = [...prev];
                                                        next[ruleIdx] = {
                                                          ...next[ruleIdx],
                                                          topN:
                                                            Number(
                                                              e.target.value,
                                                            ) || 0,
                                                        };
                                                        return next;
                                                      },
                                                    )
                                                  }
                                                  placeholder='e.g. 2'
                                                />
                                              </div>
                                              <div className='flex-1 flex flex-col gap-1'>
                                                <span className='text-[10px] font-semibold text-slate-500 uppercase tracking-wide'>
                                                  Color
                                                </span>
                                                <div className='flex items-center gap-2'>
                                                  <input
                                                    type='color'
                                                    className='w-6 h-6 p-0 border-0 rounded cursor-pointer'
                                                    value={
                                                      rule.topColor || '#22c55e'
                                                    }
                                                    onChange={(e) =>
                                                      setTransformations(
                                                        (prev) => {
                                                          const next = [
                                                            ...prev,
                                                          ];
                                                          next[ruleIdx] = {
                                                            ...next[ruleIdx],
                                                            topColor:
                                                              e.target.value,
                                                          };
                                                          return next;
                                                        },
                                                      )
                                                    }
                                                  />
                                                </div>
                                              </div>
                                            </div>
                                            <div className='flex gap-4'>
                                              <div className='flex-1 flex flex-col gap-1'>
                                                <span className='text-[10px] font-semibold text-slate-500 uppercase tracking-wide'>
                                                  Lowest N Values
                                                </span>
                                                <Input
                                                  type='number'
                                                  size='small'
                                                  value={rule.bottomN}
                                                  onChange={(e) =>
                                                    setTransformations(
                                                      (prev) => {
                                                        const next = [...prev];
                                                        next[ruleIdx] = {
                                                          ...next[ruleIdx],
                                                          bottomN:
                                                            Number(
                                                              e.target.value,
                                                            ) || 0,
                                                        };
                                                        return next;
                                                      },
                                                    )
                                                  }
                                                  placeholder='e.g. 2'
                                                />
                                              </div>
                                              <div className='flex-1 flex flex-col gap-1'>
                                                <span className='text-[10px] font-semibold text-slate-500 uppercase tracking-wide'>
                                                  Color
                                                </span>
                                                <div className='flex items-center gap-2'>
                                                  <input
                                                    type='color'
                                                    className='w-6 h-6 p-0 border-0 rounded cursor-pointer'
                                                    value={
                                                      rule.bottomColor ||
                                                      '#ef4444'
                                                    }
                                                    onChange={(e) =>
                                                      setTransformations(
                                                        (prev) => {
                                                          const next = [
                                                            ...prev,
                                                          ];
                                                          next[ruleIdx] = {
                                                            ...next[ruleIdx],
                                                            bottomColor:
                                                              e.target.value,
                                                          };
                                                          return next;
                                                        },
                                                      )
                                                    }
                                                  />
                                                </div>
                                              </div>
                                            </div>
                                          </div>
                                        ) : rule.type === 'count' ? (
                                          <div className='flex flex-col gap-1 mt-1'>
                                            <span className='text-[10px] font-semibold text-slate-500 uppercase tracking-wide'>
                                              Count Target
                                            </span>
                                            <div className='flex flex-col gap-2 bg-white border border-slate-200 rounded-lg p-2'>
                                              <Select
                                                size='small'
                                                className='w-full'
                                                value={rule.countColumn}
                                                onChange={(val) => {
                                                  const oldName = `Count of ${columnAliases[rule.countColumn || ''] || rule.countColumn} = ${rule.countValue}`;
                                                  const newName = `Count of ${columnAliases[val || ''] || val} = ${rule.countValue}`;
                                                  setTransformations((prev) => {
                                                    const next = [...prev];
                                                    next[ruleIdx] = {
                                                      ...next[ruleIdx],
                                                      countColumn: val,
                                                    };
                                                    return next;
                                                  });
                                                  if (rule.countValue) {
                                                    setSelectedMeasures(
                                                      (prev) => {
                                                        if (
                                                          rule.countColumn &&
                                                          prev.includes(oldName)
                                                        ) {
                                                          return prev.map(
                                                            (m) =>
                                                              m === oldName
                                                                ? newName
                                                                : m,
                                                          );
                                                        } else if (
                                                          !prev.includes(
                                                            newName,
                                                          )
                                                        ) {
                                                          return [
                                                            ...prev,
                                                            newName,
                                                          ];
                                                        }
                                                        return prev;
                                                      },
                                                    );
                                                  }
                                                }}
                                                options={liveMeasures.map(
                                                  (col) => ({
                                                    value: col,
                                                    label:
                                                      columnAliases[col] || col,
                                                  }),
                                                )}
                                                placeholder='Select Column'
                                              />
                                              <Select
                                                size='small'
                                                className='w-full'
                                                value={rule.countValue}
                                                onChange={(val) => {
                                                  const oldName = `Count of ${columnAliases[rule.countColumn || ''] || rule.countColumn} = ${rule.countValue}`;
                                                  const newName = `Count of ${columnAliases[rule.countColumn || ''] || rule.countColumn} = ${val}`;
                                                  setTransformations((prev) => {
                                                    const next = [...prev];
                                                    next[ruleIdx] = {
                                                      ...next[ruleIdx],
                                                      countValue: val,
                                                    };
                                                    return next;
                                                  });
                                                  setSelectedMeasures(
                                                    (prev) => {
                                                      // Always replace old name with new name regardless of whether old value existed
                                                      if (
                                                        prev.includes(oldName)
                                                      ) {
                                                        return prev.map((m) =>
                                                          m === oldName
                                                            ? newName
                                                            : m,
                                                        );
                                                      } else {
                                                        // Replace any existing count measure for this column, or add new one
                                                        const countPrefix = `Count of ${columnAliases[rule.countColumn || ''] || rule.countColumn} = `;
                                                        const hasAnyCount =
                                                          prev.some((m) =>
                                                            m.startsWith(
                                                              countPrefix,
                                                            ),
                                                          );
                                                        if (hasAnyCount) {
                                                          return prev.map(
                                                            (m) =>
                                                              m.startsWith(
                                                                countPrefix,
                                                              )
                                                                ? newName
                                                                : m,
                                                          );
                                                        } else if (
                                                          !prev.includes(
                                                            newName,
                                                          )
                                                        ) {
                                                          return [
                                                            ...prev,
                                                            newName,
                                                          ];
                                                        }
                                                        return prev;
                                                      }
                                                    },
                                                  );
                                                }}
                                                options={Array.from(
                                                  new Set(
                                                    (
                                                      (
                                                        liveAnalyticsData as any
                                                      )[
                                                        selectedDataType ===
                                                        'Skillset'
                                                          ? 'Skill'
                                                          : selectedDataType
                                                      ] || []
                                                    )
                                                      .map(
                                                        (r: any) =>
                                                          r[
                                                            rule.countColumn ||
                                                              ''
                                                          ],
                                                      )
                                                      .filter(
                                                        (v: any) =>
                                                          v !== undefined &&
                                                          v !== null &&
                                                          String(v).trim() !==
                                                            '',
                                                      ),
                                                  ),
                                                ).map((v) => ({
                                                  value: String(v),
                                                  label: String(v),
                                                }))}
                                                placeholder='Value to count'
                                              />
                                            </div>
                                          </div>
                                        ) : rule.type ===
                                          'countColumnOnly' ? (
                                          <div className='flex flex-col gap-1 mt-1'>
                                            <span className='text-[10px] font-semibold text-slate-500 uppercase tracking-wide'>
                                              Count Target
                                            </span>
                                            <div className='flex flex-col gap-2 bg-white border border-slate-200 rounded-lg p-2'>
                                              <Select
                                                size='small'
                                                className='w-full'
                                                value={rule.countColumn}
                                                onChange={(val) => {
                                                  const oldName = `Count of ${columnAliases[rule.countColumn || ''] || rule.countColumn}`;
                                                  const newName = `Count of ${columnAliases[val || ''] || val}`;
                                                  setTransformations((prev) => {
                                                    const next = [...prev];
                                                    next[ruleIdx] = {
                                                      ...next[ruleIdx],
                                                      countColumn: val,
                                                    };
                                                    return next;
                                                  });
                                                  setSelectedMeasures(
                                                    (prev) => {
                                                      if (
                                                        rule.countColumn &&
                                                        prev.includes(oldName)
                                                      ) {
                                                        return prev.map((m) =>
                                                          m === oldName
                                                            ? newName
                                                            : m,
                                                        );
                                                      } else if (
                                                        !prev.includes(newName)
                                                      ) {
                                                        return [
                                                          ...prev,
                                                          newName,
                                                        ];
                                                      }
                                                      return prev;
                                                    },
                                                  );
                                                }}
                                                options={liveMeasures.map(
                                                  (col) => ({
                                                    value: col,
                                                    label:
                                                      columnAliases[col] ||
                                                      col,
                                                  }),
                                                )}
                                                placeholder='Select Column'
                                              />
                                            </div>
                                          </div>
                                        ) : rule.type === 'topBottomN' ? (
                                          <div className='flex flex-col gap-2 mt-1'>
                                            <div className='flex flex-col gap-1'>
                                              <span className='text-[10px] font-semibold text-slate-500 uppercase tracking-wide'>
                                                Target Column
                                              </span>
                                              <Select
                                                size='small'
                                                className='w-full'
                                                value={rule.topBottomColumn}
                                                onChange={(val) =>
                                                  setTransformations((prev) => {
                                                    const next = [...prev];
                                                    next[ruleIdx] = {
                                                      ...next[ruleIdx],
                                                      topBottomColumn: val,
                                                    };
                                                    return next;
                                                  })
                                                }
                                                options={liveMeasures.map(
                                                  (col) => ({
                                                    value: col,
                                                    label:
                                                      columnAliases[col] || col,
                                                  }),
                                                )}
                                              />
                                            </div>
                                            <div className='grid grid-cols-2 gap-2'>
                                              <div className='flex flex-col gap-1'>
                                                <span className='text-[10px] font-semibold text-slate-500 uppercase tracking-wide'>
                                                  Highest N Values
                                                </span>
                                                <Input
                                                  type='number'
                                                  size='small'
                                                  value={rule.topN}
                                                  onChange={(e) =>
                                                    setTransformations(
                                                      (prev) => {
                                                        const next = [...prev];
                                                        next[ruleIdx] = {
                                                          ...next[ruleIdx],
                                                          topN: Number(
                                                            e.target.value,
                                                          ),
                                                        };
                                                        return next;
                                                      },
                                                    )
                                                  }
                                                />
                                              </div>
                                              <div className='flex flex-col gap-1'>
                                                <span className='text-[10px] font-semibold text-slate-500 uppercase tracking-wide'>
                                                  Highlight Color
                                                </span>
                                                <Input
                                                  type='color'
                                                  size='small'
                                                  value={
                                                    rule.topColor || '#4ade80'
                                                  }
                                                  onChange={(e) =>
                                                    setTransformations(
                                                      (prev) => {
                                                        const next = [...prev];
                                                        next[ruleIdx] = {
                                                          ...next[ruleIdx],
                                                          topColor:
                                                            e.target.value,
                                                        };
                                                        return next;
                                                      },
                                                    )
                                                  }
                                                  className='h-6 w-full p-0 border-0'
                                                />
                                              </div>
                                            </div>
                                            <div className='grid grid-cols-2 gap-2'>
                                              <div className='flex flex-col gap-1'>
                                                <span className='text-[10px] font-semibold text-slate-500 uppercase tracking-wide'>
                                                  Lowest N Values
                                                </span>
                                                <Input
                                                  type='number'
                                                  size='small'
                                                  value={rule.bottomN}
                                                  onChange={(e) =>
                                                    setTransformations(
                                                      (prev) => {
                                                        const next = [...prev];
                                                        next[ruleIdx] = {
                                                          ...next[ruleIdx],
                                                          bottomN: Number(
                                                            e.target.value,
                                                          ),
                                                        };
                                                        return next;
                                                      },
                                                    )
                                                  }
                                                />
                                              </div>
                                              <div className='flex flex-col gap-1'>
                                                <span className='text-[10px] font-semibold text-slate-500 uppercase tracking-wide'>
                                                  Highlight Color
                                                </span>
                                                <Input
                                                  type='color'
                                                  size='small'
                                                  value={
                                                    rule.bottomColor ||
                                                    '#f87171'
                                                  }
                                                  onChange={(e) =>
                                                    setTransformations(
                                                      (prev) => {
                                                        const next = [...prev];
                                                        next[ruleIdx] = {
                                                          ...next[ruleIdx],
                                                          bottomColor:
                                                            e.target.value,
                                                        };
                                                        return next;
                                                      },
                                                    )
                                                  }
                                                  className='h-6 w-full p-0 border-0'
                                                />
                                              </div>
                                            </div>
                                          </div>
                                        ) : null}

                                        {/* Alias */}
                                        {(rule.type === 'binary' ||
                                          !rule.type) && (
                                          <div className='flex flex-col gap-1'>
                                            <span className='text-[10px] font-semibold text-slate-500 uppercase tracking-wide'>
                                              Result Column Alias
                                            </span>
                                            <Input
                                              size='small'
                                              placeholder={`e.g. ${columnAliases[rule.leftColumn] || rule.leftColumn} ${rule.binaryOperator === '*' ? '×' : rule.binaryOperator === '/' ? '÷' : rule.binaryOperator} ${columnAliases[rule.rightColumn] || rule.rightColumn}`}
                                              value={rule.alias}
                                              onChange={(e) =>
                                                setTransformations((prev) => {
                                                  const next = [...prev];
                                                  next[ruleIdx] = {
                                                    ...next[ruleIdx],
                                                    alias: e.target.value,
                                                  };
                                                  return next;
                                                })
                                              }
                                              allowClear
                                            />
                                          </div>
                                        )}

                                        {/* Replace all fields — Grafana-style row */}
                                        <div
                                          style={{
                                            marginTop: 8,
                                            paddingTop: 8,
                                            borderTop: '1px solid #e2e8f0',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                          }}
                                        >
                                          <div
                                            style={{
                                              display: 'flex',
                                              flexDirection: 'column',
                                            }}
                                          >
                                            <span
                                              style={{
                                                fontSize: 11,
                                                fontWeight: 500,
                                                color: '#475569',
                                              }}
                                            >
                                              Replace all fields
                                            </span>
                                            <span
                                              style={{
                                                fontSize: 9,
                                                color: '#94a3b8',
                                              }}
                                            >
                                              Use only this result as the
                                              display value
                                            </span>
                                          </div>

                                          <button
                                            type='button'
                                            role='switch'
                                            aria-checked={!!rule.replaceAll}
                                            onClick={() =>
                                              setTransformations((prev) =>
                                                prev.map((t, i) => ({
                                                  ...t,
                                                  replaceAll:
                                                    i === ruleIdx
                                                      ? !rule.replaceAll
                                                      : false,
                                                })),
                                              )
                                            }
                                            style={{
                                              position: 'relative',
                                              display: 'inline-flex',
                                              alignItems: 'center',
                                              width: 42,
                                              height: 22,
                                              borderRadius: 11,
                                              border: 'none',
                                              cursor: 'pointer',
                                              transition:
                                                'background-color 0.2s',
                                              backgroundColor: rule.replaceAll
                                                ? '#6ccfbe'
                                                : '#cbd5e1',
                                              flexShrink: 0,
                                              padding: 0,
                                            }}
                                          >
                                            <span
                                              style={{
                                                display: 'inline-block',
                                                width: 18,
                                                height: 18,
                                                borderRadius: '50%',
                                                backgroundColor: '#fff',
                                                boxShadow:
                                                  '0 1px 3px rgba(0,0,0,0.3)',
                                                transition: 'transform 0.2s',
                                                transform: rule.replaceAll
                                                  ? 'translateX(22px)'
                                                  : 'translateX(2px)',
                                              }}
                                            />
                                          </button>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </>
                            )}

                            {/* Data Transformations pipeline - Grafana-style ordered steps that
                                reshape, filter, sort, or combine this view's data. Runs after the
                                Calculations above, and is a strict no-op for views saved before
                                this feature existed. */}
                            <div className='mt-6 pt-4 border-t border-slate-200'>
                              <div className='flex items-center justify-between mb-1'>
                                <span className={smallLabelClass}>Data Transformations</span>
                                <Button
                                  type='dashed'
                                  size='small'
                                  onClick={() =>
                                    setTransformationPipeline((prev) => [
                                      ...prev,
                                      defaultPipelineStepFor('filterByValue'),
                                    ])
                                  }
                                >
                                  + Add Transformation
                                </Button>
                              </div>
                              <p className='text-[10px] text-slate-400 mb-2'>
                                Reshape, filter, sort, group, or combine this view's data. Steps run in order, each on the output of the one before it.
                              </p>
                              {transformationPipeline.length === 0 ? (
                                <div className='border border-dashed border-slate-300 rounded-lg p-4 text-center text-xs text-slate-400'>
                                  No data transformations added yet.
                                </div>
                              ) : (
                                <div className='flex flex-col gap-2'>
                                  {transformationPipeline.map((step, stepIdx) => (
                                    <div
                                      key={step.id}
                                      className='bg-slate-50 border border-slate-200 rounded-lg shadow-sm p-3 relative'
                                    >
                                      <div className='flex items-center justify-between mb-2'>
                                        <span className='text-xs font-semibold text-slate-600'>
                                          Step {stepIdx + 1}
                                        </span>
                                        <div className='flex items-center gap-1'>
                                          <Button
                                            type='text'
                                            size='small'
                                            disabled={stepIdx === 0}
                                            onClick={() => movePipelineStep(stepIdx, -1)}
                                          >
                                            ↑
                                          </Button>
                                          <Button
                                            type='text'
                                            size='small'
                                            disabled={stepIdx === transformationPipeline.length - 1}
                                            onClick={() => movePipelineStep(stepIdx, 1)}
                                          >
                                            ↓
                                          </Button>
                                          <Button
                                            type='text'
                                            danger
                                            size='small'
                                            icon={<CloseOutlined />}
                                            onClick={() => removePipelineStep(stepIdx)}
                                          />
                                        </div>
                                      </div>
                                      <div className='flex flex-col gap-1 mb-2'>
                                        <span className={smallLabelClass}>Transformation Type</span>
                                        <Select
                                          size='small'
                                          value={step.type}
                                          onChange={(val) =>
                                            setTransformationPipeline((prev) =>
                                              prev.map((s, i) =>
                                                i === stepIdx ? defaultPipelineStepFor(val) : s,
                                              ),
                                            )
                                          }
                                          options={TRANSFORMATION_STEP_OPTIONS.map((o) => ({
                                            value: o.value,
                                            label: o.label,
                                          }))}
                                        />
                                      </div>
                                      {renderPipelineStepFields(step, stepIdx)}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        ),
                      },
                  selectedViewType === 'Header' ||
                  selectedViewType === 'Marquee' ||
                  selectedViewType === 'Clock'
                    ? (null as any)
                    : {
                        key: 'valuemappings',
                        label: 'Value Mappings',
                        children: (
                          <div className='flex flex-col gap-3 pt-2'>
                            <>
                              <div className='flex items-center justify-between'>
                                <span className='text-xs font-bold text-slate-700 uppercase tracking-wider'>
                                  Column Overrides
                                </span>
                                <Button
                                  size='small'
                                  type='dashed'
                                  onClick={() => {
                                    const newId = `vm_${Date.now()}`;
                                    setValueMappings((prev) => [
                                      ...prev,
                                      {
                                        id: newId,
                                        column: selectedMeasures[0] || '',
                                        mappings: [],
                                      },
                                    ]);
                                  }}
                                >
                                  + Add Override
                                </Button>
                              </div>

                              {valueMappings.length === 0 ? (
                                <div className='text-xs text-gray-400 text-center py-6 bg-slate-50 rounded-lg border border-dashed border-slate-200'>
                                  No overrides yet. Click &ldquo;Add
                                  Override&rdquo; to begin.
                                </div>
                              ) : (
                                <div className='flex flex-col gap-3'>
                                  {valueMappings.map((vm, vmIdx) => (
                                    <div
                                      key={vm.id}
                                      className='border border-slate-200 rounded-lg overflow-hidden'
                                    >
                                      <div className='flex items-center justify-between px-3 py-2 bg-slate-50 border-b border-slate-200'>
                                        <span className='text-[11px] font-semibold text-slate-600'>
                                          Override {vmIdx + 1}
                                        </span>
                                        <button
                                          type='button'
                                          onClick={() =>
                                            setValueMappings((prev) =>
                                              prev.filter(
                                                (_, i) => i !== vmIdx,
                                              ),
                                            )
                                          }
                                          className='text-slate-400 hover:text-red-500 text-xs'
                                        >
                                          ✕
                                        </button>
                                      </div>

                                      <div className='p-3 flex flex-col gap-2 bg-white'>
                                        <div>
                                          <span className='text-[10px] font-semibold text-slate-500 uppercase tracking-wide block mb-1'>
                                            Fields with name
                                          </span>
                                          <Select
                                            size='small'
                                            className='w-full'
                                            value={vm.column}
                                            onChange={(val) =>
                                              setValueMappings((prev) => {
                                                const next = [...prev];
                                                next[vmIdx] = {
                                                  ...next[vmIdx],
                                                  column: val,
                                                };
                                                return next;
                                              })
                                            }
                                            options={selectedMeasures.map(
                                              (m) => ({
                                                value: m,
                                                label: columnAliases[m]
                                                  ? `${columnAliases[m]} (${m})`
                                                  : m,
                                              }),
                                            )}
                                            placeholder='Select column'
                                          />
                                        </div>

                                        <div>
                                          <div className='flex items-center justify-between mb-1'>
                                            <span className='text-[10px] font-semibold text-slate-500 uppercase tracking-wide'>
                                              Value Mappings
                                            </span>
                                            {vm.mappings.length > 0 && (
                                              <button
                                                type='button'
                                                onClick={() => {
                                                  let existing = vm.mappings;
                                                  if (existing.length === 0) {
                                                    const data =
                                                      liveAnalyticsData[
                                                        selectedDataType
                                                      ] || [];
                                                    const uniqueValues =
                                                      Array.from(
                                                        new Set(
                                                          data.map(
                                                            (row: any) =>
                                                              row[vm.column],
                                                          ),
                                                        ),
                                                      ).filter(
                                                        (val) =>
                                                          val !== undefined &&
                                                          val !== null &&
                                                          val !== '',
                                                      );
                                                    existing = uniqueValues.map(
                                                      (val) => ({
                                                        value: String(val),
                                                        displayText: '',
                                                        color: '',
                                                      }),
                                                    );
                                                  }
                                                  setLocalMappings(
                                                    JSON.parse(
                                                      JSON.stringify(existing),
                                                    ),
                                                  );
                                                  setValueMappingModal(vm.id);
                                                }}
                                                className='text-[10px] text-indigo-500 hover:text-indigo-700 font-medium underline'
                                              >
                                                Edit value mappings
                                              </button>
                                            )}
                                          </div>

                                          {vm.mappings.length === 0 ? (
                                            <button
                                              type='button'
                                              onClick={() => {
                                                let existing = vm.mappings;
                                                if (existing.length === 0) {
                                                  const data =
                                                    liveAnalyticsData[
                                                      selectedDataType
                                                    ] || [];
                                                  const uniqueValues =
                                                    Array.from(
                                                      new Set(
                                                        data.map(
                                                          (row: any) =>
                                                            row[vm.column],
                                                        ),
                                                      ),
                                                    ).filter(
                                                      (val) =>
                                                        val !== undefined &&
                                                        val !== null &&
                                                        val !== '',
                                                    );
                                                  existing = uniqueValues.map(
                                                    (val) => ({
                                                      value: String(val),
                                                      displayText: '',
                                                      color: '',
                                                    }),
                                                  );
                                                }
                                                setLocalMappings(
                                                  JSON.parse(
                                                    JSON.stringify(existing),
                                                  ),
                                                );
                                                setValueMappingModal(vm.id);
                                              }}
                                              className='w-full py-2 text-xs text-indigo-500 border border-dashed border-indigo-300 rounded hover:bg-indigo-50 transition-colors'
                                            >
                                              + Add value mappings
                                            </button>
                                          ) : (
                                            <div className='text-[10px] text-slate-500 bg-slate-50 rounded p-2 max-h-24 overflow-y-auto'>
                                              {vm.mappings.map((mp, mpIdx) => (
                                                <div
                                                  key={mpIdx}
                                                  className='flex items-center gap-2 py-0.5'
                                                >
                                                  <span className='font-mono text-slate-400'>
                                                    {mp.value}
                                                  </span>
                                                  <span className='text-slate-300'>
                                                    →
                                                  </span>
                                                  <span
                                                    className='font-medium'
                                                    style={{
                                                      color:
                                                        mp.color || 'inherit',
                                                    }}
                                                  >
                                                    {mp.displayText}
                                                  </span>
                                                </div>
                                              ))}
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {valueMappingModal &&
                                (() => {
                                  const vm = valueMappings.find(
                                    (v) => v.id === valueMappingModal,
                                  );
                                  if (!vm) return null;
                                  const vmIdx = valueMappings.findIndex(
                                    (v) => v.id === valueMappingModal,
                                  );
                                  return (
                                    <div className='fixed inset-0 z-50 flex items-center justify-center bg-black/50'>
                                      <div className='bg-white rounded-xl shadow-2xl w-full max-w-2xl mx-4 overflow-hidden'>
                                        <div className='flex items-center justify-between px-6 py-4 border-b border-slate-200'>
                                          <span className='text-base font-semibold text-slate-800'>
                                            Value mappings
                                          </span>
                                          <button
                                            type='button'
                                            onClick={() =>
                                              setValueMappingModal(null)
                                            }
                                            className='text-slate-400 hover:text-slate-600 text-xl font-bold'
                                          >
                                            ×
                                          </button>
                                        </div>
                                        <div className='px-6 py-4 max-h-[65vh] overflow-y-auto'>
                                          <div className='grid grid-cols-[auto_1fr_1fr_auto_auto] gap-3 items-center text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-3 pb-2 border-b border-slate-100'>
                                            <span></span>
                                            <span>Condition (Value)</span>
                                            <span>Display text</span>
                                            <span>Color</span>
                                            <span></span>
                                          </div>
                                          {localMappings.map((mp, mpIdx) => (
                                            <div
                                              key={mpIdx}
                                              className='grid grid-cols-[auto_1fr_1fr_auto_auto] gap-3 items-center mb-2'
                                            >
                                              <span className='text-[10px] text-slate-400 font-semibold'>
                                                Value
                                              </span>
                                              <Input
                                                size='small'
                                                placeholder='e.g. 1'
                                                value={mp.value}
                                                onChange={(e) => {
                                                  const n = [...localMappings];
                                                  n[mpIdx] = {
                                                    ...n[mpIdx],
                                                    value: e.target.value,
                                                  };
                                                  setLocalMappings(n);
                                                }}
                                              />
                                              <Input
                                                size='small'
                                                placeholder='Display text'
                                                value={mp.displayText}
                                                onChange={(e) => {
                                                  const n = [...localMappings];
                                                  n[mpIdx] = {
                                                    ...n[mpIdx],
                                                    displayText: e.target.value,
                                                  };
                                                  setLocalMappings(n);
                                                }}
                                              />
                                              <div className='flex items-center gap-1'>
                                                <input
                                                  type='color'
                                                  className='h-6 w-8 border-none p-0 cursor-pointer rounded'
                                                  value={mp.color || '#6366f1'}
                                                  onChange={(e) => {
                                                    const n = [
                                                      ...localMappings,
                                                    ];
                                                    n[mpIdx] = {
                                                      ...n[mpIdx],
                                                      color: e.target.value,
                                                    };
                                                    setLocalMappings(n);
                                                  }}
                                                />
                                                <span className='text-[9px] text-slate-400 font-mono'>
                                                  {mp.color || ''}
                                                </span>
                                              </div>
                                              <button
                                                type='button'
                                                onClick={() =>
                                                  setLocalMappings((prev) =>
                                                    prev.filter(
                                                      (_, i) => i !== mpIdx,
                                                    ),
                                                  )
                                                }
                                                className='text-slate-300 hover:text-red-500'
                                              >
                                                🗑
                                              </button>
                                            </div>
                                          ))}
                                          <button
                                            type='button'
                                            onClick={() =>
                                              setLocalMappings((prev) => [
                                                ...prev,
                                                {
                                                  value: '',
                                                  displayText: '',
                                                  color: '',
                                                },
                                              ])
                                            }
                                            className='mt-2 w-full py-2 text-xs text-indigo-500 border border-dashed border-indigo-300 rounded hover:bg-indigo-50 transition-colors'
                                          >
                                            + Add a new mapping
                                          </button>
                                        </div>
                                        <div className='flex justify-end gap-3 px-6 py-4 border-t border-slate-200 bg-slate-50'>
                                          <Button
                                            onClick={() =>
                                              setValueMappingModal(null)
                                            }
                                          >
                                            Cancel
                                          </Button>
                                          <Button
                                            type='primary'
                                            onClick={() => {
                                              setValueMappings((prev) => {
                                                const next = [...prev];
                                                next[vmIdx] = {
                                                  ...next[vmIdx],
                                                  mappings: localMappings,
                                                };
                                                return next;
                                              });
                                              setValueMappingModal(null);
                                            }}
                                          >
                                            Update
                                          </Button>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })()}
                            </>
                          </div>
                        ),
                      },
                ].filter(Boolean) as any
              }
            />
          </div>

          {/* Right Column - Preview Area */}
          <div className='flex-1 min-w-0 p-6 flex flex-col bg-slate-50 relative overflow-y-auto overflow-x-hidden'>
            {/* Group Filter for Preview */}
            {selectedDataType !== 'Select' &&
              previewGroupOptions.length > 0 && (
                <div className='flex items-center gap-2 mb-3 pb-3 border-b border-blue-200'>
                  <span className='text-xs font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap'>
                    Filter Preview:
                  </span>
                  <Select
                    size='small'
                    value={previewGroupFilter}
                    onChange={(val) => setPreviewGroupFilter(val)}
                    style={{ minWidth: 160 }}
                    options={[
                      { label: 'All Groups', value: 'All' },
                      ...previewGroupOptions.map((g: string) => ({
                        label: g,
                        value: g,
                      })),
                    ]}
                    placeholder='Filter by Group'
                  />
                  {previewGroupFilter !== 'All' && (
                    <button
                      type='button'
                      className='text-xs text-blue-500 hover:text-blue-700 underline'
                      onClick={() => setPreviewGroupFilter('All')}
                    >
                      Clear
                    </button>
                  )}
                </div>
              )}
            {selectedMeasures.length === 0 &&
            selectedViewType !== 'Header' &&
            selectedViewType !== 'Clock' &&
            selectedViewType !== 'Marquee' ? (
              <div className='flex-1 flex flex-col items-center justify-center text-gray-500'>
                <div className='grid grid-cols-2 gap-1 mb-3'>
                  <div className='w-6 h-6 border-2 border-gray-400 rounded-sm'></div>
                  <div className='w-6 h-6 border-2 border-gray-400 rounded-sm'></div>
                  <div className='w-6 h-6 border-2 border-gray-400 rounded-sm'></div>
                  <div className='w-6 h-6 border-2 border-gray-400 rounded-sm'></div>
                </div>
                <span className='text-sm font-medium text-gray-600'>
                  Select measures to create new view
                </span>
              </div>
            ) : (
              <div className='w-full h-full flex flex-col min-h-0'>
                {heading && selectedViewType !== 'Header' && (
                  <div className='w-full shrink-0 flex flex-col mb-1'>
                    <h3
                      className='m-0 uppercase tracking-wide'
                      style={{
                        fontFamily: headingFont,
                        fontSize: headingSize,
                        color: headingColor,
                        textAlign: (headingAlign as any) || 'center',
                        fontWeight: (headingWeight as any) || 'normal',
                        fontStyle: (headingStyle as any) || 'normal',
                      }}
                    >
                      {heading}
                    </h3>
                    {subtitle && (
                      <span
                        className='opacity-80 block w-full'
                        style={{
                          fontSize: subtitleFontSize || '12px',
                          color: subtitleColor || '#666',
                          fontWeight: (subtitleFontWeight as any) || 'normal',
                          fontStyle: (subtitleFontStyle as any) || 'normal',
                          textAlign: (subtitleAlignment as any) || 'center',
                        }}
                      >
                        {subtitle}
                      </span>
                    )}
                  </div>
                )}
                <div className='flex-1 w-full min-h-0 relative flex flex-col'>
                  <SharedChartRenderer
                    selectedViewType={selectedViewType}
                    selectedDataType={selectedDataType}
                    selectedMeasures={selectedMeasures}
                    liveAnalyticsData={liveAnalyticsData}
                    rawData={filteredPreviewData}
                    selectedInstances={selectedInstances}
                    showIndividualInstances={showIndividualInstances}
                    typeOfInstance={typeOfInstance}
                    usePresetConfig={usePresetConfig}
                    activePresetColors={activePresetColors}
                    measureColors={measureColors}
                    customBgColor={customBgColor}
                    customTextColor={customTextColor}
                    columnAliases={columnAliases}
                    thresholds={thresholds}
                    transformations={transformations}
                    valueMappings={valueMappings}
                    metricIcon={metricIcon}
                    darkMode={false}
                    clockEnabled={clockEnabled}
                    clockFormat={clockFormat}
                    clockTimezone={clockTimezone}
                    marqueeBanners={marqueeBanners}
                    marqueeDirection={marqueeDirection}
                    marqueeInterval={marqueeInterval}
                    headerBgColor={headerBgColor}
                    heading={heading}
                    subtitle={subtitle}
                    headingAlign={headingAlign}
                    headingWeight={headingWeight}
                    headingStyle={headingStyle}
                    headingColor={headingColor}
                    headingSize={headingSize}
                    headingFont={headingFont}
                    subtitleFontSize={String(subtitleFontSize)}
                    subtitleColor={subtitleColor}
                    subtitleFontWeight={subtitleFontWeight}
                    subtitleFontStyle={subtitleFontStyle}
                    subtitleAlignment={subtitleAlignment}
                    textContent={textContent}
                    showIndexColumn={showIndexColumn}
                    tablePageSize={tablePageSize}
                    tableAutoSlideSeconds={tableAutoSlideSeconds}
                    rowFilters={rowFilters}
                    logoUrl={logoUrl}
                    logoWidth={logoWidth}
                    logoSize={logoSize}
                    gaugeTitle={gaugeTitle}
                    timingChartUnit={timingChartUnit}
                    showTableFooter={showTableFooter}
                    groupFilter={previewGroupFilter}
                    applyValueMapping={applyValueMapping}
                    formatCellValue={formatCellValue}
                    handleColumnDragStart={handleColumnDragStart}
                    handleColumnDrop={handleColumnDrop}
                  />
                </div>
              </div>
            )}

            {/* Selected Tags below chart */}
            <div className='mt-4 flex justify-between items-start shrink-0 max-h-32 overflow-y-auto'>
              <div className='flex flex-wrap gap-2'>
                {selectedMeasures.map((measure) => (
                  <div
                    key={measure}
                    className='flex items-center gap-1 border border-blue-200 bg-blue-50 text-blue-600 px-3 py-1 rounded text-sm'
                  >
                    {columnAliases[measure] || measure}
                    <CloseOutlined
                      className='text-xs ml-1 cursor-pointer hover:text-blue-800'
                      onClick={() => toggleMeasure(measure)}
                    />
                  </div>
                ))}
              </div>
              <Button
                type='text'
                className='text-gray-500 hover:text-red-500 font-medium p-0 bg-transparent! hover:bg-transparent!'
                style={{ background: 'transparent' }}
                onClick={() => setSelectedMeasures([])}
              >
                Clear All
              </Button>
            </div>
          </div>
        </div>
      </Card>
    </div>
      </div>
    </div>
  );
};

export default CreateViewPage;
