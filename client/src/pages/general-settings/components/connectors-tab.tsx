import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
const MySwal = withReactContent(Swal);
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Button,
  Typography,
  Alert,
  Tooltip,
  Tag,
  Input,
  Select,
} from 'antd';
import {
  InfoCircleOutlined,
  FolderOutlined,
  FolderOpenOutlined,
  ArrowLeftOutlined,
} from '@ant-design/icons';
import { useFormContext } from 'react-hook-form';
import { useLazyQuery } from '@apollo/client';
import {
  FiCheck,
  FiX,
  FiLoader,
  FiArrowRight,
  FiPlus,
  FiTrash2,
  FiSettings,
  FiSearch,
} from 'react-icons/fi';
import { GripVertical } from 'lucide-react';

import { Switch } from 'antd';
import { Controller, FormProvider, useForm } from 'react-hook-form';
import { useQuery, useMutation } from '@apollo/client';
import { toast } from 'react-toastify';
import { TEST_APP_SERVER_CONNECTION, UPSERT_APP_SERVER_PROVIDER, GET_CONNECTORS, GET_APP_SERVER_PROVIDERS, DELETE_CONNECTOR } from '../../../core/data/queries/application-server';
import { gql } from '@apollo/client';

export const GENERATE_API_TOKEN = gql`
  mutation GenerateApiToken($expiresIn: String, $email: String) {
    generateApiToken(expiresIn: $expiresIn, email: $email)
  }
`;
import { Table, Modal, Space, Dropdown, Menu } from 'antd';
import { EditOutlined, DeleteOutlined, MoreOutlined } from '@ant-design/icons';

export const CustomSwitch = ({ control, name, label, helperText, disabled, checkedChildren, unCheckedChildren, className, inline, compact }: any) => (
  <div className={`${compact ? '' : 'mb-3 mt-4'} ${className || ''}`}>
    <div className={inline ? 'flex items-center gap-2 mb-1' : ''}>
      <label className={`form-label text-muted fs-12 font-weight-medium ${inline ? 'mb-0' : 'd-block mb-2'}`}>{label}</label>
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <Switch
            {...field}
            checked={field.value}
            disabled={disabled}
            checkedChildren={checkedChildren}
            unCheckedChildren={unCheckedChildren}
          />
        )}
      />
    </div>
    {helperText && <div className="text-muted fs-12 mt-1">{helperText}</div>}
  </div>
);

export const generateUuid = () => typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(7);

export const OD_DEFAULT_ENDPOINT_PATHS = {
  publishApplication: '/CustomerIntegrationService/publishApplication',
  getApplicationStatus: '/CustomerIntegrationService/getApplicationStatus',
  publishFlow: '/CustomerIntegrationService/publishFlow',
  deleteApplicationAndFlow: '/CustomerIntegrationService/deleteApplicationAndFlow',
} as const;

export function resolveOdEndpointPath(path: string | null | undefined, fallback: string): string {
  const trimmed = String(path || '').trim();
  return trimmed || fallback;
}

import CustomInput from '../../../common/input';
import CustomSelect from '../../../common/select';





interface ODMiddlewareConfigProps {
  canEdit?: boolean;
}

type FieldMapping = {
  sourceField: string;
  targetField: string;
};

type EndpointDefinition = {
  name: string;
  label: string;
  description: string;
  defaultMethod: string;
  /** Path relative to each connection-pool server (or absolute URL for legacy) */
  placeholder: string;
  sourceOptions: { label: string; value: string }[];
  defaultMappings: FieldMapping[];
};

const HTTP_METHOD_OPTIONS = [
  { label: 'GET', value: 'GET' },
  { label: 'POST', value: 'POST' },
  { label: 'PUT', value: 'PUT' },
];

/** Expanded AgnoCon fields so future payload keys can be mapped without API changes */
const AGNOCON_SOURCE_OPTIONS = [
  { label: 'app_id', value: 'app_id' },
  { label: 'app_name', value: 'app_name' },
  { label: 'flow_id', value: 'flow_id' },
  { label: 'flow_name', value: 'flow_name' },
  { label: 'dnis_array', value: 'dnis_array' },
  { label: 'version', value: 'version' },
  { label: 'status', value: 'status' },
  { label: 'description', value: 'description' },
  { label: 'skill_id', value: 'skill_id' },
  { label: 'skill_name', value: 'skill_name' },
  { label: 'campaign_id', value: 'campaign_id' },
  { label: 'campaign_name', value: 'campaign_name' },
  { label: 'queue_id', value: 'queue_id' },
  { label: 'queue_name', value: 'queue_name' },
  { label: 'channel', value: 'channel' },
  { label: 'media_type', value: 'media_type' },
  { label: 'published_at', value: 'published_at' },
  { label: 'updated_at', value: 'updated_at' },
  { label: 'created_at', value: 'created_at' },
  { label: 'created_by', value: 'created_by' },
  { label: 'updated_by', value: 'updated_by' },
  { label: 'external_id', value: 'external_id' },
  { label: 'priority', value: 'priority' },
  { label: 'locale', value: 'locale' },
  { label: 'timezone', value: 'timezone' },
];

const ENDPOINTS: EndpointDefinition[] = [
  {
    name: 'specificDnis',
    label: 'Publish Application',
    description:
      'Publish application DNIS routing to Application Server (publishApplication)',
    defaultMethod: 'POST',
    placeholder: OD_DEFAULT_ENDPOINT_PATHS.publishApplication,
    sourceOptions: AGNOCON_SOURCE_OPTIONS,
    defaultMappings: [
      { sourceField: 'app_id', targetField: 'appid' },
      { sourceField: 'flow_name', targetField: 'flowname' },
      { sourceField: 'flow_id', targetField: 'flow_Id' },
      { sourceField: 'app_name', targetField: 'appname' },
      { sourceField: 'dnis_array', targetField: 'DNIS_array' },
    ],
  },
  {
    name: 'getWorkflowStatus',
    label: 'Get Application Status',
    description:
      'Check application status and last publish date (getApplicationStatus)',
    defaultMethod: 'POST',
    placeholder: OD_DEFAULT_ENDPOINT_PATHS.getApplicationStatus,
    sourceOptions: AGNOCON_SOURCE_OPTIONS,
    defaultMappings: [{ sourceField: 'app_id', targetField: 'appid' }],
  },
  {
    name: 'publishFlow',
    label: 'Publish Flow',
    description:
      'Publish the selected workflow to App Server from Internal Dialing Applications (publishFlow)',
    defaultMethod: 'POST',
    placeholder: OD_DEFAULT_ENDPOINT_PATHS.publishFlow,
    sourceOptions: AGNOCON_SOURCE_OPTIONS,
    defaultMappings: [
      { sourceField: 'flow_id', targetField: 'flow_Id' },
      { sourceField: 'version', targetField: 'version' },
      { sourceField: 'flow_name', targetField: 'flowname' },
    ],
  },
  {
    name: 'deleteApplicationAndFlow',
    label: 'Delete DNIS and Flow',
    description:
      'Remove the application from the DNIS router and delete its flow file when the application is deleted',
    defaultMethod: 'POST',
    placeholder: OD_DEFAULT_ENDPOINT_PATHS.deleteApplicationAndFlow,
    sourceOptions: AGNOCON_SOURCE_OPTIONS,
    defaultMappings: [
      { sourceField: 'app_id', targetField: 'appid' },
      { sourceField: 'flow_name', targetField: 'flowname' },
    ],
  },
];

type ServerPool = {
  poolId: string;
  poolName: string;
  serverUrls: string[];
};

const createPool = (name?: string): ServerPool => ({
  poolId: generateUuid(),
  poolName: name || 'New Folder',
  serverUrls: [],
});

const normalizeServerUrl = (raw: string): string =>
  String(raw || '')
    .trim()
    .replace(/\/+$/, '');

const PoolUrlTagsEditor = ({
  urls,
  canEdit,
  onChange,
}: {
  urls: string[];
  canEdit: boolean;
  onChange: (urls: string[]) => void;
}) => {
  const [newUrl, setNewUrl] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editValue, setEditValue] = useState('');

  const removeUrl = (index: number) => {
    onChange(urls.filter((_, i) => i !== index));
    if (editingIndex === index) {
      setEditingIndex(null);
    }
  };

  const commitEdit = () => {
    if (editingIndex === null) return;
    const normalized = normalizeServerUrl(editValue);
    if (!normalized) {
      removeUrl(editingIndex);
      return;
    }
    const next = [...urls];
    const duplicateAt = next.findIndex(
      (u, i) => i !== editingIndex && u === normalized,
    );
    if (duplicateAt >= 0) {
      next.splice(editingIndex, 1);
    } else {
      next[editingIndex] = normalized;
    }
    onChange(next);
    setEditingIndex(null);
    setEditValue('');
  };

  const startEdit = (index: number) => {
    if (!canEdit) return;
    setEditingIndex(index);
    setEditValue(urls[index] || '');
  };

  const addUrl = () => {
    const normalized = normalizeServerUrl(newUrl);
    if (!normalized) return;
    if (urls.includes(normalized)) {
      setNewUrl('');
      return;
    }
    onChange([...urls, normalized]);
    setNewUrl('');
  };

  return (
    <div>
      <div className='flex flex-wrap items-center gap-2 min-h-7'>
        {urls.length === 0 && (
          <Typography.Text type='secondary' className='text-xs'>
            No server URLs yet
          </Typography.Text>
        )}
        {urls.map((url, index) =>
          editingIndex === index ? (
            <Input
              key={`edit-${index}`}
              value={editValue}
              className='font-mono text-xs! w-[min(100%,320px)]'
              onChange={(e) => setEditValue(e.target.value)}
              onBlur={commitEdit}
              onPressEnter={commitEdit}
              autoFocus
            />
          ) : (
            <Tooltip
              key={`${url}-${index}`}
              title={canEdit ? 'Click to edit' : url}
            >
              <Tag
                closable={canEdit}
                className='m-0! inline-flex! items-center! justify-center! gap-1! h-7! px-2.5! font-mono text-xs! max-w-full cursor-default [&>.ant-tag-close-icon]:leading-none'
                onClose={(e) => {
                  e.preventDefault();
                  removeUrl(index);
                }}
                onClick={() => startEdit(index)}
              >
                <span className='truncate max-w-[260px] text-center leading-normal'>
                  {url}
                </span>
              </Tag>
            </Tooltip>
          ),
        )}
      </div>

      {canEdit && (
        <div className='flex gap-2 mt-3 items-end'>
          <CustomInput
            value={newUrl}
            placeholder='http://192.168.8.114:8082'
            className='flex-1'
            inputClassName='font-mono text-xs!'
            onChange={(e) => setNewUrl(e?.target?.value ?? String(e ?? ''))}
            onPressEnter={addUrl}
          />
          <Button type='primary' icon={<FiPlus />} onClick={addUrl}>
            Add
          </Button>
        </div>
      )}
    </div>
  );
};

const ConnectionPoolsSection = ({ canEdit }: { canEdit: boolean }) => {
  const { watch, setValue, formState } = useFormContext();
  const serverPools: ServerPool[] = watch('config.serverPools') || [];
  const [openPoolId, setOpenPoolId] = useState<string | null>(null);

  const updatePools = useCallback(
    (next: ServerPool[]) => {
      setValue('config.serverPools', next, { shouldDirty: true });
    },
    [setValue],
  );

  const removePool = (index: number) => {
    if (serverPools.length <= 1) return;
    updatePools(serverPools.filter((_, i) => i !== index));
    if (serverPools[index]?.poolId === openPoolId) {
      setOpenPoolId(null);
    }
  };

  const updatePool = (index: number, patch: Partial<ServerPool>) => {
    updatePools(
      serverPools.map((pool, i) =>
        i === index ? { ...pool, ...patch } : pool,
      ),
    );
  };

  const addPool = () => {
    const newPool = createPool();
    updatePools([...serverPools, newPool]);
    setOpenPoolId(newPool.poolId);
  };

  const poolError =
    (formState.errors as any)?.config?.serverPools?.message ||
    (formState.errors as any)?.config?.serverPools?.root?.message;

  const openPoolIndex = openPoolId
    ? serverPools.findIndex((p) => p.poolId === openPoolId)
    : -1;
  const openPool = openPoolIndex >= 0 ? serverPools[openPoolIndex] : null;

  if (openPool && openPoolIndex >= 0) {
    const serverCount = (openPool.serverUrls || []).filter(Boolean).length;

    return (
      <div className='pt-2'>
        <div className='flex items-center justify-between mb-4'>
          <Button
            type='text'
            icon={<ArrowLeftOutlined />}
            onClick={() => setOpenPoolId(null)}
            className='px-0! h-auto'
          >
            Back to folders
          </Button>
          {canEdit && serverPools.length > 1 && (
            <Button
              type='text'
              danger
              size='small'
              icon={<FiTrash2 size={14} />}
              onClick={() => {
                removePool(openPoolIndex);
                setOpenPoolId(null);
              }}
            >
              Delete folder
            </Button>
          )}
        </div>

        <div className='border border-gray-200 dark:border-gray-700 rounded-lg p-4'>
          <div className='flex items-center gap-2 mb-4'>
            <FolderOpenOutlined className='text-lg text-primary' />
            <Typography.Text className="fw-bold text-primary fs-15">Folder details</Typography.Text>
            <Tag className='m-0!' color='processing'>
              {serverCount} server{serverCount === 1 ? '' : 's'}
            </Tag>
          </div>

          <CustomInput
            label='Folder name'
            value={openPool.poolName}
            readOnly={!canEdit}
            placeholder='e.g. Production'
            className='mb-3'
            size='large'
            onChange={(e) =>
              updatePool(openPoolIndex, {
                poolName: e?.target?.value ?? String(e ?? ''),
              })
            }
          />

          <Typography.Text type='secondary' className='text-xs block mb-4'>
            Folder ID:{' '}
            <span className='font-mono text-gray-600 dark:text-gray-300'>
              {openPool.poolId}
            </span>
          </Typography.Text>

          <Typography.Text className='text-sm font-medium block mb-2'>
            Server URLs
          </Typography.Text>

          <PoolUrlTagsEditor
            urls={openPool.serverUrls || []}
            canEdit={canEdit}
            onChange={(urls) => updatePool(openPoolIndex, { serverUrls: urls })}
          />
        </div>
      </div>
    );
  }

  return (
    <div className='pt-2'>
      <div className='flex items-center justify-between mb-3'>
        <Typography.Text type='secondary' className='text-sm'>
          Group application servers into folders. Internal dialing applications
          pick a folder when using App Server routing.
        </Typography.Text>
        <Button
          type='dashed'
          icon={<FiPlus />}
          onClick={addPool}
          disabled={!canEdit}
        >
          New folder
        </Button>
      </div>

      {poolError && (
        <Typography.Text type='danger' className='text-xs block mb-2'>
          {String(poolError)}
        </Typography.Text>
      )}

      {serverPools.length === 0 ? (
        <Typography.Text type='secondary' className='text-xs'>
          No folders yet. Create a folder and add server URLs inside it.
        </Typography.Text>
      ) : (
        <div className='flex flex-col gap-1 border border-gray-200 dark:border-gray-700 rounded-lg divide-y divide-gray-100 dark:divide-gray-800'>
          {serverPools.map((pool) => {
            const serverCount = (pool.serverUrls || []).filter(Boolean).length;
            return (
              <button
                key={pool.poolId}
                type='button'
                className='flex items-center gap-3 w-full px-4 py-3 text-left hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors cursor-pointer'
                onClick={() => setOpenPoolId(pool.poolId)}
              >
                <FolderOutlined className='text-lg text-amber-500 shrink-0' />
                <span className='font-medium text-sm truncate flex-1 min-w-0'>
                  {pool.poolName || 'Unnamed folder'}
                </span>
                <Tag className='m-0! shrink-0' color='default'>
                  {serverCount} server{serverCount === 1 ? '' : 's'}
                </Tag>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

const PayloadMappingEditor = ({
  endpointName,
  sourceOptions,
  defaultMappings,
  canEdit,
  disabled,
}: {
  endpointName: string;
  sourceOptions: { label: string; value: string }[];
  defaultMappings: FieldMapping[];
  canEdit: boolean;
  disabled: boolean;
}) => {
  const { watch, setValue } = useFormContext();
  const mappingPath = `config.fieldMappings.${endpointName}`;
  const mappings: FieldMapping[] = watch(mappingPath) || defaultMappings || [];

  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const updateMappings = useCallback(
    (next: FieldMapping[]) => {
      setValue(mappingPath, next, { shouldDirty: true });
    },
    [mappingPath, setValue],
  );

  const updateMapping = (
    index: number,
    field: keyof FieldMapping,
    value: string,
  ) => {
    const next = mappings.map((row, i) =>
      i === index ? { ...row, [field]: value } : row,
    );
    updateMappings(next);
  };

  const addMapping = () => {
    const usedSources = new Set(mappings.map((m) => m.sourceField));
    const nextSource =
      sourceOptions.find((o) => !usedSources.has(o.value))?.value ||
      sourceOptions[0]?.value ||
      '';
    updateMappings([...mappings, { sourceField: nextSource, targetField: '' }]);
  };

  const removeMapping = (index: number) => {
    updateMappings(mappings.filter((_, i) => i !== index));
  };

  const handleDrop = (dropIndex: number) => {
    if (draggedIndex === null || draggedIndex === dropIndex) {
      setDraggedIndex(null);
      setDragOverIndex(null);
      return;
    }
    const next = [...mappings];
    const [item] = next.splice(draggedIndex, 1);
    next.splice(dropIndex, 0, item);
    updateMappings(next);
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const isDisabled = !canEdit || disabled;

  return (
    <div className='mt-4 pt-3 border-top border-light-subtle'>
      <div className='d-flex align-items-center justify-content-between mb-3'>
        <h6 className='mb-0 fw-semibold text-dark fs-14'>
          Payload Mapping
        </h6>
        <Button
          type='dashed'
          size='small'
          icon={<FiPlus />}
          onClick={addMapping}
          disabled={isDisabled}
          className="border-primary text-primary hover:bg-primary-subtle"
        >
          Add Field
        </Button>
      </div>

      <div className='d-flex align-items-center gap-3 px-3 mb-2'>
        <div style={{ width: '16px' }} />
        <div className='flex-grow-1 min-w-0'>
          <span className='text-muted fs-12 fw-medium'>AgnoCon Field</span>
        </div>
        <div style={{ width: '18px' }} />
        <div className='flex-grow-1 min-w-0'>
          <span className='text-muted fs-12 fw-medium'>App Server Field</span>
        </div>
        <div style={{ width: '32px' }} />
      </div>

      <div className='d-flex flex-column gap-2 bg-light border rounded-3 p-2' style={{ maxHeight: '300px', overflowY: 'auto', overflowX: 'hidden' }}>
        {mappings.length === 0 && (
          <Typography.Text type='secondary' className='text-xs px-2'>
            No payload fields mapped for this endpoint.
          </Typography.Text>
        )}

        {mappings.map((mapping, index) => (
          <div
            key={`${endpointName}-${index}`}
            draggable={!isDisabled}
            onDragStart={(e) => {
              if (isDisabled) return;
              setDraggedIndex(index);
              e.dataTransfer.effectAllowed = 'move';
            }}
            onDragOver={(e) => {
              e.preventDefault();
              if (!isDisabled) setDragOverIndex(index);
            }}
            onDragLeave={() => setDragOverIndex(null)}
            onDrop={(e) => {
              e.preventDefault();
              if (!isDisabled) handleDrop(index);
            }}
            onDragEnd={() => {
              setDraggedIndex(null);
              setDragOverIndex(null);
            }}
            className={`d-flex align-items-center gap-3 rounded-3 px-3 py-2 transition-all border ${
              dragOverIndex === index
                ? 'border-primary bg-primary-subtle shadow-sm'
                : 'border-light-subtle bg-light shadow-sm'
            } ${draggedIndex === index ? 'opacity-50' : ''}`}
          >
            <div
              className={`d-flex align-items-center justify-content-center text-muted ${
                isDisabled
                  ? 'cursor-not-allowed'
                  : 'cursor-grab active:cursor-grabbing'
              }`}
              title='Drag to reorder'
            >
              <GripVertical size={16} />
            </div>

            <div className='flex-grow-1 min-w-0'>
              <Select
                value={mapping.sourceField}
                options={sourceOptions}
                disabled={isDisabled}
                placeholder='AgnoCon field'
                onChange={(value) => updateMapping(index, 'sourceField', value)}
                showSearch
                style={{ width: '100%' }}
                size="large"
              />
            </div>

            <div className="text-muted d-flex align-items-center">
              <FiArrowRight size={18} />
            </div>

            <div className='flex-grow-1 min-w-0'>
              <Input
                value={mapping.targetField}
                readOnly={isDisabled}
                placeholder='e.g. appid'
                onChange={(e) =>
                  updateMapping(
                    index,
                    'targetField',
                    e.target.value
                  )
                }
                size="large"
              />
            </div>

            <Button
              type='text'
              size='middle'
              danger
              icon={<FiTrash2 size={16} />}
              disabled={isDisabled}
              onClick={() => removeMapping(index)}
              className="d-flex align-items-center justify-content-center"
            />
          </div>
        ))}
      </div>
    </div>
  );
};

const EndpointSection = ({
  endpoint,
  control,
  errors,
  canEdit,
}: {
  endpoint: EndpointDefinition;
  control: any;
  errors: any;
  canEdit: boolean;
}) => {
  const { watch } = useFormContext();
  const isEnabled = watch(`config.${endpoint.name}Enabled`) !== false;

  return (
    <div className='pt-2'>
      <div className='mb-4'>
        <CustomSwitch
          inline
          compact
          control={control}
          errors={errors}
          name={`config.${endpoint.name}Enabled`}
          label='Enable this endpoint'
          disabled={!canEdit}
          checkedChildren='On'
          unCheckedChildren='Off'
        />
      </div>

      <div className='grid grid-cols-1 md:grid-cols-4 gap-3 mb-3'>
        <div className='md:col-span-3'>
          <Controller
            control={control}
            name={`config.${endpoint.name}Url`}
            render={({ field, fieldState }) => (
              <CustomInput
                {...field}
                label='API Path'
                readOnly={!canEdit || !isEnabled}
                placeholder={endpoint.placeholder}
                helperText='Path appended to each server folder base URL (full URL also supported)'
                error={fieldState.error?.message}
                size='large'
              />
            )}
          />
        </div>
        <div>
          <Controller
            control={control}
            name={`config.${endpoint.name}Method`}
            render={({ field }) => (
              <div>
                <label className="form-label d-block mb-1 fw-semibold" style={{ fontSize: 13 }}>
                  HTTP Method
                </label>
                <Select
                  {...field}
                  size='large'
                  disabled={!canEdit || !isEnabled}
                  options={HTTP_METHOD_OPTIONS}
                  style={{ width: '100%', paddingLeft: 0 }}
                />
              </div>
            )}
          />
        </div>
      </div>

      <PayloadMappingEditor
        endpointName={endpoint.name}
        sourceOptions={endpoint.sourceOptions}
        defaultMappings={endpoint.defaultMappings}
        canEdit={canEdit}
        disabled={!isEnabled}
      />
    </div>
  );
};

const ODMiddlewareConfig = ({ canEdit = true }: ODMiddlewareConfigProps) => {
  const { control, formState, getValues, setValue } = useFormContext();
  const [testResult, setTestResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  const [activeTab, setActiveTab] = useState('connectionPools');
  const [isGenerateModalVisible, setIsGenerateModalVisible] = useState(false);
  const [generateTokenParams, setGenerateTokenParams] = useState({ email: 'admin@admin.com', expiresIn: 'never' });
  const [generateToken, { loading: isGenerating }] = useMutation(GENERATE_API_TOKEN);

  const handleGenerateToken = async () => {
    try {
      const { data } = await generateToken({
        variables: {
          email: generateTokenParams.email,
          expiresIn: generateTokenParams.expiresIn === 'never' ? 'never' : generateTokenParams.expiresIn,
        },
      });
      if (data?.generateApiToken) {
        setValue('config.apiKey', data.generateApiToken, { shouldDirty: true });
        setIsGenerateModalVisible(false);
        toast.success('API Key generated successfully');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to generate token');
    }
  };

  const [testConnection, { loading: testingConnection }] = useMutation(
    TEST_APP_SERVER_CONNECTION,
    {
      onCompleted: (data) => {
        setTestResult(data?.testApplicationServerConnection || null);
      },
      onError: (error) => {
        setTestResult({
          success: false,
          message: error.message || 'Connection test failed',
        });
      },
    },
  );

  useEffect(() => {
    const currentPools = getValues('config.serverPools');
    if (!Array.isArray(currentPools) || currentPools.length === 0) {
      const legacyUrls = (getValues('config.serverUrls') || [])
        .map((u: string) => String(u || '').trim())
        .filter(Boolean);
      if (legacyUrls.length > 0) {
        setValue('config.serverPools', [
          {
            poolId: generateUuid(),
            poolName: 'Default Folder',
            serverUrls: legacyUrls,
          },
        ]);
      } else {
        setValue('config.serverPools', [createPool('Default Folder')]);
      }
    }

    const currentMappings = getValues('config.fieldMappings');
    if (!currentMappings) {
      const defaults: Record<string, FieldMapping[]> = {};
      ENDPOINTS.forEach((ep) => {
        defaults[ep.name] = ep.defaultMappings;
      });
      setValue('config.fieldMappings', defaults);
    } else {
      const nextMappings = { ...currentMappings };
      let mappingsChanged = false;
      ENDPOINTS.forEach((ep) => {
        if (!Array.isArray(nextMappings[ep.name]) || nextMappings[ep.name].length === 0) {
          nextMappings[ep.name] = ep.defaultMappings;
          mappingsChanged = true;
        }
      });
      if (mappingsChanged) {
        setValue('config.fieldMappings', nextMappings);
      }
    }

    ENDPOINTS.forEach((ep) => {
      if (!getValues(`config.${ep.name}Url`)) {
        setValue(`config.${ep.name}Url`, ep.placeholder);
      }
      if (!getValues(`config.${ep.name}Method`)) {
        setValue(`config.${ep.name}Method`, ep.defaultMethod);
      }
      if (getValues(`config.${ep.name}Enabled`) === undefined) {
        setValue(`config.${ep.name}Enabled`, true);
      }
    });
  }, [getValues, setValue]);

  const handleTestConnection = () => {
    const values = getValues();
    const apiKey = values?.config?.apiKey || '';
    const serverUrls = ((values?.config?.serverPools || []) as ServerPool[])
      .flatMap((pool) => pool.serverUrls || [])
      .map((u: string) => String(u || '').trim())
      .filter(Boolean);
    const uniqueUrls = [...new Set(serverUrls)];
    const tlsRejectUnauthorized =
      values?.config?.tlsRejectUnauthorized !== false;

    if (uniqueUrls.length === 0) {
      setTestResult({
        success: false,
        message: 'Add at least one server URL in a folder',
      });
      return;
    }

    if (!apiKey) {
      setTestResult({
        success: false,
        message: 'API Key is required',
      });
      return;
    }

    setTestResult(null);
    testConnection({
      variables: { config: { apiKey, serverUrls: uniqueUrls, tlsRejectUnauthorized, serverFolders: values?.config?.serverPools } },
    });
  };

  const tabItems = [
    {
      key: 'connectionPools',
      label: (
        <span className='d-flex align-items-center gap-2 fw-bold fs-14'>
          Server Folders
          <Tooltip title='Base server URLs grouped by folder for Application Server API calls'>
            <InfoCircleOutlined className='text-gray-400 text-xs' />
          </Tooltip>
        </span>
      ),
      children: <ConnectionPoolsSection canEdit={canEdit} />,
    },
    ...ENDPOINTS.map((endpoint) => ({
      key: endpoint.name,
      label: (
        <span className='d-flex align-items-center gap-2 fw-bold fs-14'>
          {endpoint.label}
          <Tooltip title={endpoint.description}>
            <InfoCircleOutlined className='text-gray-400 text-xs' />
          </Tooltip>
        </span>
      ),
      children: (
        <EndpointSection
          endpoint={endpoint}
          control={control}
          errors={formState.errors}
          canEdit={canEdit}
        />
      ),
    })),
  ];

  return (
    <div className='flex flex-col gap-4'>
      <div className='grid grid-cols-1 md:grid-cols-12 gap-4'>
        <div className='md:col-span-7'>
          <Controller
            control={control}
            name='config.apiKey'
            rules={{ required: 'API Key is required' }}
            render={({ field, fieldState }) => (
              <div className='relative w-full'>
                <div className='absolute right-0 top-0 z-10' style={{ marginTop: '2px' }}>
                  <a 
                    className={`text-sm font-medium text-primary cursor-pointer hover:underline ${!canEdit ? 'opacity-50 pointer-events-none' : ''}`}
                    onClick={() => setIsGenerateModalVisible(true)}
                  >
                    Generate Key
                  </a>
                </div>
                <CustomInput
                  {...field}
                  label='API Key'
                  type='password'
                  readOnly={!canEdit}
                  placeholder='xxxxxxxxxxxxxxxx'
                  isRequired
                  helperText='Bearer token for authenticating with Application Server endpoints'
                  error={fieldState.error?.message}
                />
              </div>
            )}
          />
        </div>

        <div className='md:col-span-5'>
          <CustomSwitch
            inline
            control={control}
            errors={formState.errors}
            name='config.tlsRejectUnauthorized'
            label='Verify SSL Certificate'
            size='default'
            disabled={!canEdit}
            helperText='Disable for self-signed certificates'
            checkedChildren='Yes'
            unCheckedChildren='No'
            className='mt-[28px]!'
          />
        </div>
      </div>

      <style>{`
        .connector-endpoint-tabs::-webkit-scrollbar {
          height: 8px;
        }
        .connector-endpoint-tabs::-webkit-scrollbar-thumb {
          background: #c5c5c5;
          border-radius: 4px;
        }
      `}</style>
      <div>
        <div
          className='connector-endpoint-tabs'
          style={{ overflowX: 'auto', overflowY: 'hidden', borderBottom: '1px solid #f0f0f0' }}
        >
          <div style={{ display: 'flex', flexWrap: 'nowrap', width: 'max-content' }}>
            {tabItems.map((item) => {
              const selected = item.key === activeTab;
              return (
                <button
                  key={item.key}
                  type='button'
                  onClick={() => setActiveTab(item.key)}
                  className='d-flex align-items-center'
                  style={{
                    border: 'none',
                    background: 'transparent',
                    padding: '10px 16px',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    color: selected ? '#0e5c44' : 'rgba(0, 0, 0, 0.65)',
                    borderBottom: selected ? '2px solid #0e5c44' : '2px solid transparent',
                    marginBottom: -1,
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
        <div className='pt-2'>
          {tabItems.find((item) => item.key === activeTab)?.children}
        </div>
      </div>

      <div className='flex items-center gap-3'>
        <Button
          type='default'
          onClick={handleTestConnection}
          loading={testingConnection}
          disabled={!canEdit}
          icon={
            testingConnection ? (
              <FiLoader className='animate-spin' />
            ) : testResult?.success ? (
              <FiCheck className='text-green-500' />
            ) : testResult?.success === false ? (
              <FiX className='text-red-500' />
            ) : null
          }
        >
          Test Connection
        </Button>
        <Typography.Text type='secondary' className='text-xs'>
          Probes Get Application Status on every folder server
        </Typography.Text>
      </div>

      {testResult && (
        <Alert
          type={testResult.success ? 'success' : 'error'}
          message={
            testResult.success ? 'Connection Successful' : 'Connection Failed'
          }
          description={testResult.message}
          showIcon
        />
      )}

      <Modal
        title="Generate API Key"
        open={isGenerateModalVisible}
        onOk={handleGenerateToken}
        onCancel={() => setIsGenerateModalVisible(false)}
        confirmLoading={isGenerating}
        okText="Generate"
      >
        <div className="flex flex-col gap-4 mt-4">
          <div>
            <label className="form-label d-block text-muted fs-12 font-weight-medium mb-2">Assign to Email</label>
            <Input 
              value={generateTokenParams.email}
              onChange={(e) => setGenerateTokenParams({ ...generateTokenParams, email: e.target.value })}
              placeholder="admin@admin.com"
            />
          </div>
          <div>
            <label className="form-label d-block text-muted fs-12 font-weight-medium mb-2">Expiration</label>
            <Select
              className="w-full"
              value={generateTokenParams.expiresIn}
              onChange={(val) => setGenerateTokenParams({ ...generateTokenParams, expiresIn: val })}
              options={[
                { label: 'Never Expires', value: 'never' },
                { label: '1 Day', value: '1d' },
                { label: '7 Days', value: '7d' },
                { label: '30 Days', value: '30d' },
                { label: '1 Year', value: '1y' },
              ]}
            />
          </div>
        </div>
      </Modal>
    </div>
  );
};


const WebSocketConfig = ({ canEdit }: { canEdit: boolean }) => {
  const { control, formState } = useFormContext();
  return (
    <div className="mt-4">
      <h6 className="fw-bold mb-3">WebSocket Settings</h6>
      <div className="alert alert-info py-2 px-3 fs-13 d-flex align-items-center mb-4">
        <InfoCircleOutlined className="me-2 fs-16" />
        Configure the connection to your real-time analytics WebSocket server.
      </div>
      
      <Controller
        control={control}
        name="config.url"
        rules={{ required: 'WebSocket URL is required' }}
        render={({ field, fieldState }) => (
          <CustomInput
            {...field}
            label="WebSocket URL"
            placeholder="e.g. ws://localhost:3001"
            error={fieldState.error?.message}
            className="mb-4"
            disabled={!canEdit}
            isRequired
          />
        )}
      />

      <Controller
        control={control}
        name="config.authToken"
        render={({ field, fieldState }) => (
          <CustomInput
            {...field}
            type="password"
            label="Authentication Token (Optional)"
            placeholder="Bearer Token"
            error={fieldState.error?.message}
            className="mb-4"
            disabled={!canEdit}
            autoComplete="new-password"
          />
        )}
      />
    </div>
  );
};

const ConnectorsTab = () => {
  const { data, loading, refetch } = useQuery(GET_CONNECTORS, { fetchPolicy: 'network-only' });
  const [deleteProvider] = useMutation(DELETE_CONNECTOR);
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSelectModalOpen, setIsSelectModalOpen] = useState(false);
  const [selectedConnectorType, setSelectedConnectorType] = useState('application_server');
  const [editingRecord, setEditingRecord] = useState<any>(null);

  const handleDelete = (id: number) => {
    MySwal.fire({
      title: 'Are you sure?',
      text: 'Do you want to delete this connector?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#00472e',
      cancelButtonColor: '#dc3545',
      confirmButtonText: 'Yes, delete it!',
      customClass: {
        popup: 'custom-swal-popup',
        title: 'custom-swal-title',
        confirmButton: 'custom-swal-confirm-btn',
        cancelButton: 'custom-swal-cancel-btn',
      },
    }).then(async (result) => {
      if (result.isConfirmed) {
        try {
          const res = await deleteProvider({
            variables: { id },
            refetchQueries: [{ query: GET_CONNECTORS }, { query: GET_APP_SERVER_PROVIDERS }],
          });
          if (res.data?.deleteConnector?.success) {
            toast.success("Connector deleted successfully");
            refetch();
          } else {
            toast.error(res.data?.deleteConnector?.message || "Failed to delete");
          }
        } catch (err: any) {
          toast.error(err.message);
        }
      }
    });
  };

  const columns = [
    {
      title: 'Display Name',
      dataIndex: 'display_name',
      key: 'display_name',
      render: (text: string, record: any) => (
        <a onClick={() => { setEditingRecord(record); setIsModalOpen(true); }} className="fw-semibold text-primary">
          {text || 'Unnamed Connector'}
        </a>
      ),
    },
    {
      title: 'Type',
      dataIndex: 'name',
      key: 'name',
      render: (name: string) => {
        if (name === 'websocket_connector') {
          return <Tag color="geekblue">WebSocket</Tag>;
        }
        return <Tag color="purple">App Server</Tag>;
      }
    },
    {
      title: 'Status',
      dataIndex: 'is_enabled',
      key: 'is_enabled',
      render: (enabled: boolean) => enabled ? <Tag color="green">Active</Tag> : <Tag color="default">Inactive</Tag>
    },
    {
      title: 'Details',
      key: 'details',
      render: (_: any, record: any) => {
        const config = typeof record.config === 'string' ? JSON.parse(record.config) : (record.config || {});
        if (record.name === 'websocket_connector') {
          return <span>{config.url || 'No URL'}</span>;
        }
        const poolCount = config.serverPools?.length || 0;
        return <span>{poolCount} folder{poolCount !== 1 ? 's' : ''}</span>;
      }
    },
    {
      title: 'Action',
      key: 'action',
      width: 60,
      render: (_: any, record: any) => (
        <Dropdown
          overlay={
            <Menu
              items={[
                {
                  key: 'edit',
                  icon: <EditOutlined />,
                  label: 'Edit',
                  onClick: () => { setEditingRecord(record); setIsModalOpen(true); },
                },
                {
                  key: 'delete',
                  icon: <DeleteOutlined className="text-danger" />,
                  label: <span className="text-danger">Delete</span>,
                  onClick: () => handleDelete(record.id),
                },
              ]}
            />
          }
          trigger={['click']}
          placement="bottomRight"
        >
          <Button type="text" icon={<MoreOutlined />} />
        </Dropdown>
      ),
    },
  ];

  return (
    <div className="card mb-4 p-4 border-0 shadow-sm rounded-3">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h5 className="fw-bold mb-0">System Connectors</h5>
        <Button type="primary" icon={<FiPlus />} onClick={() => { setEditingRecord(null); setIsSelectModalOpen(true); }}>
          Add Connector
        </Button>
      </div>
      
      <Table 
        columns={columns} 
        dataSource={data?.connectors || []} 
        loading={loading}
        rowKey="id"
        pagination={false}
      />

      <SelectConnectorModal
        open={isSelectModalOpen}
        onClose={() => setIsSelectModalOpen(false)}
        onSelect={(type) => {
          setSelectedConnectorType(type);
          setIsSelectModalOpen(false);
          setIsModalOpen(true);
        }}
      />
      <CreateProviderModal 
        open={isModalOpen} 
        onClose={() => { setIsModalOpen(false); setEditingRecord(null); }}
        onSuccess={() => { setIsModalOpen(false); setEditingRecord(null); refetch(); }}
        editRecord={editingRecord}
        defaultConnectorType={selectedConnectorType}
      />
    </div>
  );
};

const CreateProviderModal = ({ open, onClose, onSuccess, editRecord, defaultConnectorType }: any) => {
  const [upsertProvider, { loading: saving }] = useMutation(UPSERT_APP_SERVER_PROVIDER);
  
  const methods = useForm({
    defaultValues: { config: {}, display_name: '', name: defaultConnectorType || 'application_server' }
  });
  const { reset, handleSubmit, control, watch } = methods;

  const connectorType = watch('name');

  const prevOpen = useRef(false);
  useEffect(() => {
    if (open && !prevOpen.current) {
      if (editRecord) {
        reset({ 
          display_name: editRecord.display_name || '',
          name: editRecord.name || 'application_server',
          config: typeof editRecord.config === 'string' ? JSON.parse(editRecord.config) : (editRecord.config || {}) 
        });
      } else {
        reset({ display_name: '', name: defaultConnectorType || 'application_server', config: {} });
      }
      prevOpen.current = true;
    } else if (!open) {
      prevOpen.current = false;
    }
  }, [open, editRecord, defaultConnectorType, reset]);

  const onSubmit = async (formData: any) => {
    if (saving) return; // Prevent double-submit if already saving
    try {
      const res = await upsertProvider({ 
        variables: { 
          id: editRecord?.id,
          display_name: formData.display_name,
          config: formData.config, 
          name: formData.name 
        },
        refetchQueries: [{ query: GET_CONNECTORS }, { query: GET_APP_SERVER_PROVIDERS }]
      });
     
      if(res.data?.upsertApplicationServerProvider?.success) {
        toast.success("Connector saved successfully!");
        onSuccess();
      } else {
        toast.error(res.data?.upsertApplicationServerProvider?.message || "Failed to save");
      }
    } catch(err: any) {
      toast.error(err.message);
    }
  };

  return (
    <Modal
      title={<span className="fw-bold">{editRecord ? 'Edit Provider' : 'Create Provider'}</span>}
      open={open}
      onCancel={onClose}
      footer={null}
      width={800}
      centered
      bodyStyle={{ maxHeight: 'calc(100vh - 150px)', overflowY: 'auto', overflowX: 'hidden' }}
      styles={{ body: { maxHeight: 'calc(100vh - 150px)', overflowY: 'auto', overflowX: 'hidden' } }}
      destroyOnClose
    >
      <FormProvider {...methods}>
        <form onSubmit={handleSubmit(onSubmit)} className="mt-3" autoComplete="off">
          <input type="text" style={{ opacity: 0, position: 'absolute', top: '-9999px', left: '-9999px' }} tabIndex={-1} autoComplete="username" />
          <input type="password" style={{ opacity: 0, position: 'absolute', top: '-9999px', left: '-9999px' }} tabIndex={-1} autoComplete="new-password" />
          
          <div className="row">
            <div className="col-md-12">
              <Controller
                control={control}
                name="display_name"
                rules={{ required: 'Connector name is required' }}
                render={({ field, fieldState }) => (
                  <CustomInput
                    {...field}
                    label="Connector Name"
                    placeholder="e.g. Primary App Server"
                    error={fieldState.error?.message}
                    className="mb-4"
                    autoComplete="new-password"
                    isRequired
                  />
                )}
              />
            </div>
          </div>

          {connectorType === 'application_server' ? (
            <ODMiddlewareConfig canEdit={true} />
          ) : (
            <WebSocketConfig canEdit={true} />
          )}

          <div className="mt-4 pt-4 border-top text-end">
            <Space>
              <Button onClick={onClose}>Cancel</Button>
              <Button type="primary" htmlType="submit" loading={saving}>
                {editRecord ? 'Save Changes' : 'Create'}
              </Button>
            </Space>
          </div>
        </form>
      </FormProvider>
    </Modal>
  );
};


const SelectConnectorModal = ({ open, onClose, onSelect }: { open: boolean, onClose: () => void, onSelect: (type: string) => void }) => {
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('All');

  const connectors = [
    {
      id: 'application_server',
      name: 'Application Server',
      icon: <FiSettings size={28} className="text-dark" />,
      tags: ['Connector', 'IVR', 'DNIS', 'App Server'],
      description: 'Connect to Application Server for DNIS routing and IVR...',
      category: 'Connector'
    }
    // {
    //   id: 'websocket_connector',
    //   name: 'Websocket',
    //   icon: <span className="fs-3">📣</span>,
    //   tags: ['Connector', 'Websocket'],
    //   description: 'Connect to external services via Websockets.',
    //   category: 'Connector'
    // }
  ];

  const filteredConnectors = connectors.filter(c => 
    c.name.toLowerCase().includes(search.toLowerCase()) && 
    (activeTab === 'All' || c.category === activeTab || c.tags.includes(activeTab))
  );

  return (
    <Modal
      title={<span className="fw-bold fs-16">Select Connector</span>}
      open={open}
      onCancel={onClose}
      footer={null}
      width={750}
      centered
      styles={{
        body: { padding: '20px', height: 'auto', minHeight: 0, flex: 'none' },
        content: { height: 'auto' },
      }}
      style={{ height: 'auto', maxHeight: 'none' }}
      className="select-connector-modal"
    >
      <style>{`
        .select-connector-modal.ant-modal,
        .select-connector-modal .ant-modal-content,
        .select-connector-modal .ant-modal-body {
          height: auto !important;
          min-height: 0 !important;
          max-height: none !important;
          flex: none !important;
        }
      `}</style>
      <div className="mb-4">
        <Input 
          prefix={<FiSearch className="text-muted" />} 
          placeholder="Search connectors (e.g. LLM, OpenAI)..." 
          size="large"
          className="rounded-lg bg-light border-0"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="d-flex flex-wrap gap-2 mb-4">
        {['All'].map(tab => (
          <Button 
            key={tab}
            type={activeTab === tab ? 'primary' : 'default'}
            className={`rounded-pill border-0 px-3 fw-medium ${activeTab === tab ? 'bg-primary' : 'bg-light text-muted'}`}
            style={{ fontSize: '13px', height: '32px' }}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </Button>
        ))}
      </div>

      <div className="row g-3">
        {filteredConnectors.map(connector => (
          <div className="col-md-6" key={connector.id}>
            <div 
              className="card border rounded-3 p-3 cursor-pointer select-connector-card transition-all"
              style={{ borderColor: '#e2e8f0', cursor: 'pointer' }}
              onClick={() => onSelect(connector.id)}
            >
              <div className="d-flex gap-3">
                <div className="flex-shrink-0 mt-1">
                  {connector.icon}
                </div>
                <div>
                  <h6 className="fw-bold mb-2">{connector.name}</h6>
                  <div className="d-flex flex-wrap gap-1 mb-2">
                    {connector.tags.map(tag => (
                      <span key={tag} className="badge bg-light text-primary rounded-pill border fw-normal" style={{ fontSize: '11px', color: '#3b82f6' }}>
                        {tag}
                      </span>
                    ))}
                  </div>
                  <p className="text-muted fs-13 mb-0" style={{ lineHeight: '1.4' }}>
                    {connector.description}
                  </p>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
};

export default ConnectorsTab;
