import { useState, useEffect, useCallback } from 'react';
import {
  Button,
  Input,
  Modal,
  Form,
  Select,
  Switch,
  Tag,
  Tooltip,
  Spin,
  Alert,
  Dropdown,
  Menu,
  Card,
  Table,
  Badge,
  Space,
  Typography,
  Divider,
} from 'antd';
import { Link } from 'react-router-dom';
import {
  PlusOutlined,
  SearchOutlined,
  MoreOutlined,
  EditOutlined,
  DeleteOutlined,
  SyncOutlined,
  DownloadOutlined,
  CheckCircleOutlined,
  DeploymentUnitOutlined,
  InfoCircleOutlined,
  CloudUploadOutlined,
  CloudDownloadOutlined,
  ShareAltOutlined,
  CloseOutlined,
  CheckOutlined,
  CheckCircleFilled,
  CloseCircleFilled,
} from '@ant-design/icons';
import { FiServer } from 'react-icons/fi';
import { useQuery, useMutation, useLazyQuery } from '@apollo/client';
import { toast } from 'react-toastify';
import Swal from 'sweetalert2';
import {
  GET_APPLICATIONS,
  GET_WORKFLOWS_FOR_APPS,
  GET_WORKFLOW_VERSIONS_FOR_APPS,
  CREATE_APPLICATION,
  UPDATE_APPLICATION,
  DELETE_APPLICATION,
  SYNC_APP_TO_SERVER,
  PULL_FROM_APP_SERVER,
  CHECK_APP_SERVER_STATUS,
  PUBLISH_FLOW_TO_APP_SERVER,
} from '../../../core/data/queries/applications';
import { GET_APP_SERVER_PROVIDERS } from '../../../core/data/queries/application-server';
import Breadcrumbs from '../../../common/breadcrumb';
import Footer from '../../../common/footer';


const { Title, Text } = Typography;

// ── DNIS helpers ─────────────────────────────────────────────────────────────
function parseDnisRange(val: string) {
  const t = String(val || '').trim();
  if (t.includes('-')) {
    const [s, e] = t.split('-').map((v) => parseInt(v.trim(), 10));
    if (!isNaN(s) && !isNaN(e) && s <= e) return { start: s, end: e };
    return null;
  }
  const n = parseInt(t, 10);
  if (!isNaN(n)) return { start: n, end: n };
  return null;
}
function dnisOverlap(a: string, b: string) {
  const ra = parseDnisRange(a);
  const rb = parseDnisRange(b);
  if (!ra || !rb) return false;
  return ra.start <= rb.end && ra.end >= rb.start;
}

const STATUS_FIELD_LABELS: Record<string, string> = {
  workflowname: 'Workflow',
  versionname: 'Workflow Version',
  version: 'Workflow Version',
  datetime: 'Last Published',
  dnis_array: 'DNIS',
  dnis: 'DNIS',
  message: 'Message',
  statusdescription: 'Status',
  statuscode: 'Status Code',
  removed_old_dnis: 'Removed old DNIS',
  removeddnis: 'Removed old DNIS',
};

const STATUS_FIELD_ORDER = [
  'workflowname',
  'versionname',
  'version',
  'datetime',
  'dnis_array',
  'dnis',
  'removed_old_dnis',
  'removeddnis',
  'message',
  'statusdescription',
  'statuscode',
];

const formatStatusValue = (value: any): string => {
  if (value == null || value === '') return '—';
  if (Array.isArray(value)) {
    if (value.length === 0) return 'None';
    return value
      .map((item) =>
        item != null && typeof item === 'object' ? JSON.stringify(item) : String(item),
      )
      .join(', ');
  }
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
};

const statusFieldLabel = (key: string) =>
  STATUS_FIELD_LABELS[key.toLowerCase()] || key;

const statusFieldEntries = (payload: any): [string, any][] => {
  if (payload == null || payload === '') return [];
  if (typeof payload !== 'object' || Array.isArray(payload)) {
    return [['response', payload]];
  }
  return Object.entries(payload).sort(([a], [b]) => {
    const ai = STATUS_FIELD_ORDER.indexOf(a.toLowerCase());
    const bi = STATUS_FIELD_ORDER.indexOf(b.toLowerCase());
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });
};

const serverStatusOk = (serverData: any) => {
  const code = serverData?.data?.StatusCode ?? serverData?.status;
  return String(code) === '200';
};

const serverStatusCode = (serverData: any) => {
  const code = serverData?.data?.StatusCode ?? serverData?.status;
  return code == null || code === '' ? '' : String(code);
};

const payloadField = (payload: any, names: string[]) => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return undefined;
  const match = Object.entries(payload).find(([key]) => names.includes(key.toLowerCase()));
  return match?.[1];
};

const StatusFieldValue = ({ value }: { value: any }) => {
  if (Array.isArray(value) && value.every((item) => item == null || typeof item !== 'object')) {
    if (value.length === 0) return <span className="text-muted">None</span>;
    return (
      <span className="d-inline-flex flex-wrap gap-1">
        {value.map((item, index) => (
          <Tag key={`${String(item)}-${index}`} className="m-0">
            {String(item)}
          </Tag>
        ))}
      </span>
    );
  }
  return <span style={{ wordBreak: 'break-word' }}>{formatStatusValue(value)}</span>;
};

const CheckStatusBody = ({ result }: { result: { success: boolean; message: string; data?: any } }) => {
  const payload = result.data?.[0]?.data;
  const fields = statusFieldEntries(payload).filter(
    ([key]) => !['statuscode', 'statusdescription'].includes(key.toLowerCase()),
  );
  const statusCode = payloadField(payload, ['statuscode']);
  const statusText = payloadField(payload, ['statusdescription']);
  const badge = [statusText, statusCode].filter((part) => part != null && part !== '').join(' · ');
  const servers = Array.isArray(result.data) ? result.data : [];
  const okCount = servers.filter((server) => serverStatusOk(server)).length;

  return (
    <>
      <div className="d-flex align-items-center flex-wrap gap-2 mb-3 pe-4">
        {result.success ? (
          <CheckCircleFilled className="text-success" />
        ) : (
          <CloseCircleFilled className="text-danger" />
        )}
        <span className="fw-semibold text-dark">{resultTitle('Check Status', result.success)}</span>
        {badge ? (
          <Tag color={result.success ? 'success' : 'error'} className="m-0">
            {badge}
          </Tag>
        ) : null}
      </div>

      {fields.length > 0 ? (
        <div
          className="mb-3"
          style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px 20px' }}
        >
          {fields.map(([key, value]) => {
            const text = formatStatusValue(value);
            const wide = key.toLowerCase() === 'message' || text.length > 42;
            return (
              <div key={key} style={wide ? { gridColumn: '1 / -1' } : undefined}>
                <div className="text-muted" style={{ fontSize: 12, marginBottom: 2 }}>
                  {statusFieldLabel(key)}
                </div>
                <div className="text-dark fw-medium" style={{ fontSize: 13 }}>
                  <StatusFieldValue value={value} />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-dark mb-3" style={{ fontSize: 13 }}>
          {result.message}
        </div>
      )}

      {servers.length > 0 && (
        <div>
          <div className="d-flex align-items-center justify-content-between mb-2">
            <span className="fw-semibold text-dark" style={{ fontSize: 13 }}>
              Servers
            </span>
            <Tag color={result.success ? 'success' : 'error'} className="m-0">
              {okCount}/{servers.length} ok
            </Tag>
          </div>
          {servers.map((serverData: any, index: number) => {
            const ok = serverStatusOk(serverData);
            const code = serverStatusCode(serverData);
            const serverFields =
              servers.length > 1
                ? statusFieldEntries(serverData?.data).filter(
                    ([key]) => !['statuscode', 'statusdescription'].includes(key.toLowerCase()),
                  )
                : [];
            return (
              <div
                key={`${serverData.url || 'server'}-${index}`}
                className={`rounded border px-2 py-2 mb-2 ${ok ? 'border-success' : 'border-danger'}`}
                style={{ backgroundColor: ok ? '#f6ffed' : '#fff2f0' }}
              >
                <div className="d-flex align-items-center justify-content-between gap-2">
                  <div className="d-flex align-items-center gap-2 min-w-0">
                    {ok ? <CheckOutlined className="text-success" /> : <CloseOutlined className="text-danger" />}
                    <span className="text-dark text-truncate" style={{ fontSize: 13 }}>
                      {serverData.url || `Server ${index + 1}`}
                    </span>
                  </div>
                  {code ? (
                    <Tag color={ok ? 'success' : 'error'} className="m-0">
                      {code}
                    </Tag>
                  ) : null}
                </div>
                {serverFields.length > 0 && (
                  <div className="mt-2 ps-4">
                    {serverFields.map(([key, value]) => (
                      <div key={key} className="d-flex gap-2 py-1" style={{ fontSize: 12 }}>
                        <span className="text-muted flex-shrink-0">{statusFieldLabel(key)}</span>
                        <span className="text-dark">
                          <StatusFieldValue value={value} />
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
};

const resultTitle = (action: string | undefined, success: boolean) => {
  if (action === 'Check Status') {
    return success ? 'App Server Status' : 'Could not get App Server status';
  }
  if (action === 'Pull from App Server') {
    return success ? 'Pull from App Server' : 'Pull from App Server Failed';
  }
  if (action === 'Publish Flow') {
    return success ? 'Publish Flow Successful' : 'Publish Flow Failed';
  }
  if (action === 'Sync') {
    return success ? 'Sync Successful' : 'Sync Failed';
  }
  return `${action || 'Action'} ${success ? 'Successful' : 'Failed'}`;
};

const AppServerSyncPanel = ({
  app,
  serverConfig,
  onSaveBeforeSync,
  onDnisPulled,
}: {
  app: any;
  serverConfig: any;
  onSaveBeforeSync: () => Promise<void>;
  onDnisPulled?: (dnis: string[]) => void;
}) => {
  const [syncResult, setSyncResult] = useState<{ success: boolean; message: string; data?: any; action?: string } | null>(null);
  const [selectedAction, setSelectedAction] = useState<string | null>(null);
  const [autoSaving, setAutoSaving] = useState(false);
  const [syncApp, { loading: syncing }] = useMutation(SYNC_APP_TO_SERVER, {
    onCompleted: (d) => setSyncResult({ ...d.syncAppToServer, action: 'Sync' }),
    onError: (e) => setSyncResult({ success: false, message: e.message, action: 'Sync' }),
  });
  const [pullApp, { loading: pulling }] = useMutation(PULL_FROM_APP_SERVER, {
    onCompleted: (d) => {
      const res = d.pullFromAppServer;
      setSyncResult({ ...res, action: 'Pull from App Server' });
      const body = res?.data?.[0]?.data;
      const pulled = Array.isArray(body?.DNIS_array)
        ? body.DNIS_array
        : Array.isArray(body?.DNIS)
          ? body.DNIS
          : [];
      if (res?.success && pulled.length > 0) {
        onDnisPulled?.(pulled.map((v: any) => String(v)));
      }
    },
    onError: (e) => setSyncResult({ success: false, message: e.message, action: 'Pull from App Server' }),
  });
  const [checkStatus, { loading: checking }] = useMutation(CHECK_APP_SERVER_STATUS, {
    onCompleted: (d) => setSyncResult({ ...d.checkAppServerStatus, action: 'Check Status' }),
    onError: (e) => setSyncResult({ success: false, message: e.message, action: 'Check Status' }),
  });
  const [publishFlow, { loading: publishing }] = useMutation(PUBLISH_FLOW_TO_APP_SERVER, {
    onCompleted: (d) => setSyncResult({ ...d.publishFlowToAppServer, action: 'Publish Flow' }),
    onError: (e) => setSyncResult({ success: false, message: e.message, action: 'Publish Flow' }),
  });

  const pool = (serverConfig?.serverPools || []).find(
    (p: any) => p.poolId === app.od_middleware_pool_id
  );
  const serverCount = pool?.serverUrls?.length || 0;
  const appId = parseInt(String(app.id), 10);

  // Auto-save current DNIS then fire sync — aborts if save fails
  const handleSyncClick = async () => {
    setSelectedAction('Sync');
    try {
      setAutoSaving(true);
      await onSaveBeforeSync();
      setAutoSaving(false);
      // Only fires if save succeeded
      syncApp({ variables: { appId } });
    } catch {
      setAutoSaving(false);
      // Error already shown via toast inside onSaveBeforeSync
    }
  };

  return (
    <div
      className="mt-4 border rounded-3 p-3 shadow-sm"
      style={{ backgroundColor: 'rgba(43, 108, 226, 0.05)', borderColor: 'rgba(43, 108, 226, 0.2)' }}
    >
      <div className="d-flex align-items-center justify-content-between mb-2">
        <div className="d-flex align-items-center gap-2">
          <FiServer size={16} className="text-primary" />
          <Text strong className="fs-14">App Server Sync</Text>
        </div>
        <div className="d-flex gap-2">
          {serverCount > 0 && (
            <Tag color="blue">{serverCount} server{serverCount !== 1 ? 's' : ''}</Tag>
          )}
          <Tag color="purple">Connector: Application Server</Tag>
        </div>
      </div>
      <Text type="secondary" className="d-block fs-12 mb-3">
        DNIS sync, status check, and publish actions run against every server in the selected folder.
      </Text>

      <div className="d-flex flex-wrap gap-2 mb-3">
        <Button
          icon={<CloudUploadOutlined />}
          loading={autoSaving || syncing}
          onClick={handleSyncClick}
          type={selectedAction === 'Sync' ? 'primary' : 'default'}
        >
          {autoSaving ? 'Saving...' : 'Sync to App Server'}
        </Button>
        <Button
          icon={<CloudDownloadOutlined />}
          loading={pulling}
          onClick={() => {
            setSelectedAction('Pull from App Server');
            pullApp({ variables: { appId } });
          }}
          type={selectedAction === 'Pull from App Server' ? 'primary' : 'default'}
        >
          Pull from App Server
        </Button>
        <Button
          icon={<SyncOutlined />}
          loading={checking}
          onClick={() => {
            setSelectedAction('Check Status');
            checkStatus({ variables: { appId } });
          }}
          type={selectedAction === 'Check Status' ? 'primary' : 'default'}
        >
          Check Status
        </Button>
        <Button
          icon={<ShareAltOutlined />}
          loading={publishing}
          onClick={() => {
            setSelectedAction('Publish Flow');
            publishFlow({ variables: { appId } });
          }}
          type={selectedAction === 'Publish Flow' ? 'primary' : 'default'}
        >
          Publish Flow
        </Button>
      </div>

      {syncResult && (
        <div className={`mb-3 rounded-3 position-relative border ${syncResult.success ? 'border-success' : 'border-danger'}`} style={{ backgroundColor: syncResult.success ? '#f6ffed' : '#fff2f0' }}>
          <div className="position-absolute top-0 end-0 p-2">
            <CloseOutlined
              className="text-secondary"
              style={{ cursor: 'pointer' }}
              onClick={() => {
                setSyncResult(null);
                setSelectedAction(null);
              }}
            />
          </div>
          <div className="p-3">
            {syncResult.action === 'Check Status' ? (
              <CheckStatusBody result={syncResult} />
            ) : (
              <>
                <div className="d-flex align-items-center gap-2 mb-2">
                  {syncResult.success ? <CheckCircleFilled className="text-success fs-5" /> : <CloseCircleFilled className="text-danger fs-5" />}
                  <span className="fw-semibold fs-16 text-dark">
                    {`${syncResult.action || 'Action'} ${syncResult.success ? 'Successful' : 'Failed'}`}
                  </span>
                </div>

                <div className="text-dark fs-14 mb-3 ps-4 ms-1">
                  {syncResult.action === 'Pull from App Server'
                    ? syncResult.message
                    : syncResult.data?.[0]?.data?.message || syncResult.data?.[0]?.data?.StatusDescription || syncResult.message}
                </div>

                {syncResult.data?.length > 0 && (
                  <div className="ps-4 ms-1">
                    <div className="d-flex align-items-center justify-content-between mb-2">
                      <span className="fw-semibold text-dark fs-14">{syncResult.action} per server</span>
                      <Tag color={syncResult.success ? 'success' : 'error'} className="m-0 border bg-white">
                        {syncResult.data.filter((d: any) => serverStatusOk(d)).length}/{syncResult.data.length} ok
                      </Tag>
                    </div>

                    {syncResult.data.map((serverData: any, i: number) => {
                      const isOk = serverStatusOk(serverData);
                      return (
                        <div key={i} className={`p-2 rounded border mb-2 ${isOk ? 'border-success' : 'border-danger'}`} style={{ backgroundColor: isOk ? '#e6f4ea' : '#fce8e6' }}>
                          <div className="d-flex align-items-center gap-2 mb-1">
                            {isOk ? <CheckOutlined className="text-success" /> : <CloseOutlined className="text-danger" />}
                            <span className="fw-semibold text-dark fs-14">{serverData.url || `Server ${i + 1}`}</span>
                          </div>
                          <div className="text-muted fs-13 ps-4 ms-1">
                            {serverData.data?.message || serverData.data?.StatusDescription || 'No description available'} &middot; {serverData.status}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {pool && (
        <div className="mt-3 border-top pt-3">
          <Text strong className="d-block fs-12 mb-2">Pool Servers</Text>
          {pool.serverUrls?.map((url: string, i: number) => (
            <div key={i} className="d-flex align-items-center gap-2 mb-1">
              <Badge status="processing" color="green" />
              <Text className="fs-12 font-monospace">{url}</Text>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ── Application Form Modal ─────────────────────────────────────────────────────
const ApplicationFormModal = ({
  open,
  onClose,
  onSuccess,
  editRecord,
  serverConfigs,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  editRecord?: any;
  serverConfigs: any[];
}) => {
  const [form] = Form.useForm();
  const [dnisList, setDnisList] = useState<string[]>([]);
  const [startDnis, setStartDnis] = useState('');
  const [endDnis, setEndDnis] = useState('');
  const [dnisError, setDnisError] = useState('');
  const selectedFlowId = Form.useWatch('flow_id', form);
  const selectedRoutingType = Form.useWatch('routing_type', form) || 'application';
  const selectedConnectorId = Form.useWatch('od_middleware_id', form);
  const appEnabled = Form.useWatch('app_enabled', form);

  const { data: workflowData, loading: workflowLoading } = useQuery(GET_WORKFLOWS_FOR_APPS, {
    fetchPolicy: 'network-only'
  });
  const [fetchVersions, { data: versionData, loading: versionLoading }] = useLazyQuery(
    GET_WORKFLOW_VERSIONS_FOR_APPS,
    { fetchPolicy: 'network-only' }
  );

  const [createApp, { loading: creating }] = useMutation(CREATE_APPLICATION, {
    onCompleted: (d) => {
      if (d.createApplication.success) {
        toast.success('Application created successfully!');
        onSuccess();
        onClose();
      } else toast.error(d.createApplication.message || 'Failed to create');
    },
    onError: (e) => toast.error(e.message),
  });

  const [updateApp, { loading: updating }] = useMutation(UPDATE_APPLICATION, {
    onCompleted: (d) => {
      if (d.updateApplication.success) {
        toast.success('Application updated successfully!');
        onSuccess();
        onClose();
      } else toast.error(d.updateApplication.message || 'Failed to update');
    },
    onError: (e) => toast.error(e.message),
  });

  // Silent save used by Sync panel — saves without closing the modal
  const [updateAppSilent] = useMutation(UPDATE_APPLICATION);

  const saveCurrentState = (): Promise<void> => {
    return new Promise((resolve, reject) => {
      form.validateFields()
        .then((values) => {
          updateAppSilent({
            variables: { id: parseInt(String(editRecord.id), 10), ...values, dnis: dnisList },
          })
            .then((result: any) => {
              const res = result?.data?.updateApplication;
              if (res?.success) {
                onSuccess();
                resolve();
              } else {
                // Server rejected (e.g. DNIS overlap) — show error and block sync
                const msg = res?.message || 'Save failed';
                toast.error(`Save failed: ${msg}`);
                reject(new Error(msg));
              }
            })
            .catch((err: any) => {
              toast.error(`Save failed: ${err.message}`);
              reject(err);
            });
        })
        .catch((err: any) => {
          // Form validation failed
          reject(err);
        });
    });
  };

  useEffect(() => {
    if (open) {
      if (editRecord) {
        form.setFieldsValue({
          app_name: editRecord.app_name,
          flow_id: editRecord.flow_id,
          version_id: editRecord.version_id,
          routing_type: editRecord.routing_type || 'application',
          application_url: editRecord.application_url,
          app_enabled: editRecord.app_enabled !== false,
          od_middleware_id: editRecord.od_middleware_id,
          od_middleware_pool_id: editRecord.od_middleware_pool_id,
        });
        setDnisList(Array.isArray(editRecord.dnis) ? editRecord.dnis : []);
        if (editRecord.flow_id) {
          fetchVersions({ variables: { flowId: editRecord.flow_id } });
        }
      } else {
        form.resetFields();
        form.setFieldsValue({ routing_type: 'application', app_enabled: true });
        setDnisList([]);
      }
      setStartDnis('');
      setEndDnis('');
      setDnisError('');
    }
  }, [open, editRecord, form, fetchVersions]);

  const isEditInit = editRecord && form.getFieldValue('flow_id') === selectedFlowId;

  useEffect(() => {
    if (selectedFlowId) {
      fetchVersions({ variables: { flowId: selectedFlowId } });
      // Only reset version_id when the user actively changes the flow (not during edit initialization)
      if (!isEditInit) {
        form.setFieldValue('version_id', undefined);
      }
    }
  }, [selectedFlowId, fetchVersions, form]);

  const addDnis = () => {
    if (!startDnis.trim()) return;
    const val = endDnis.trim()
      ? `${startDnis.trim()}-${endDnis.trim()}`
      : startDnis.trim();

    // Validate no overlap with existing list
    for (const existing of dnisList) {
      if (dnisOverlap(val, existing)) {
        setDnisError(`"${val}" overlaps with existing "${existing}"`);
        return;
      }
    }
    setDnisList((prev) => [...prev, val]);
    setStartDnis('');
    setEndDnis('');
    setDnisError('');
  };

  const removeDnis = (val: string) => setDnisList((p) => p.filter((d) => d !== val));

  const connectorOptions = serverConfigs.map((c: any) => ({
    label: c.display_name || c.name || 'Application Server',
    value: c.id,
  }));

  const selectedConnector = serverConfigs.find((c: any) => String(c.id) === String(selectedConnectorId));
  const serverConfig = selectedConnector?.config ? (typeof selectedConnector.config === 'string' ? JSON.parse(selectedConnector.config) : selectedConnector.config) : null;

  const poolOptions = (serverConfig?.serverPools || []).map((p: any) => ({
    label: `${p.poolName} (${p.serverUrls?.length || 0} servers)`,
    value: p.poolId,
  }));

  const onSubmit = () => {
    form.validateFields().then((values) => {
      const variables = { ...values, dnis: dnisList };
      if (editRecord) {
        updateApp({ variables: { id: parseInt(String(editRecord.id), 10), ...variables } });
      } else {
        createApp({ variables });
      }
    });
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title={
        <div className="d-flex justify-content-between align-items-center pb-3 border-bottom mb-4 pe-4">
          <div className="d-flex align-items-center gap-3">
            <div className="d-flex align-items-center justify-content-center bg-primary-subtle text-primary rounded-circle" style={{ width: 40, height: 40 }}>
              <FiServer size={20} />
            </div>
            <div>
              <div className="fs-18 fw-semibold text-dark">{editRecord ? 'Edit Application' : 'Create Application'}</div>
              <div className="fs-13 text-secondary fw-normal">Configure application routing, workflow binding, and DNIS assignment</div>
            </div>
          </div>
          
          <div className="d-flex align-items-center gap-2 me-4">
            <span className="fw-semibold text-dark fs-14">Enable</span>
            <Switch 
              checked={appEnabled} 
              onChange={(val) => form.setFieldValue('app_enabled', val)} 
            />
          </div>
        </div>
      }
      width={860}
      footer={null}
      destroyOnClose
      centered={false}
      style={{ top: 20 }}
      styles={{
        body: {
          maxHeight: "calc(100vh - 180px)",
          overflowY: "auto",
          overflowX: "hidden",
        },
      }}
      className="premium-application-modal"
      closeIcon={<div className="bg-light rounded-circle p-2 d-flex align-items-center justify-content-center"><i className="ti ti-x fs-16" /></div>}
    >
      <Form form={form} layout="vertical" className="mt-3 px-3">
        <div className="row g-3">
          <div className="col-md-6">
            <Form.Item
              name="app_name"
              label={<Text strong>Application Name</Text>}
              rules={[{ required: true, message: 'Application name is required' }]}
            >
              <Input size="large" placeholder="Enter application name" />
            </Form.Item>
          </div>

          <div className="col-md-6">
            <Form.Item
              name="routing_type"
              label={<Text strong>Routing Type</Text>}
              rules={[{ required: true, message: 'Routing type is required' }]}
            >
              <Select
                size="large"
                options={[
                  { label: 'Internal', value: 'internal' },
                  { label: 'App Server', value: 'application' },
                  { label: 'External', value: 'external' },
                ]}
                onChange={(val) => {
                  if (val === 'external' || val === 'internal') {
                    form.setFieldValue('od_middleware_pool_id', undefined);
                  } 
                  if (val !== 'external') {
                    form.setFieldValue('application_url', undefined);
                  }
                }}
              />
            </Form.Item>
          </div>

          {selectedRoutingType !== 'external' && (
            <>
              <div className="col-md-6">
                <Form.Item
                  name="flow_id"
                  label={<Text strong>Workflow</Text>}
                  rules={[{ required: true, message: 'Workflow is required' }]}
                >
                  <Select
                    size="large"
                    placeholder="Select workflow"
                    loading={workflowLoading}
                    showSearch
                    optionFilterProp="label"
                    options={workflowData?.getWorkflowsForApps || []}
                  />
                </Form.Item>
              </div>

              <div className="col-md-6">
                <Form.Item
                  name="version_id"
                  label={<Text strong>Workflow Version</Text>}
                  rules={[{ required: true, message: 'Workflow version is required' }]}
                >
                  <Select
                    size="large"
                    placeholder="Select version"
                    loading={versionLoading}
                    disabled={!selectedFlowId}
                    showSearch
                    optionFilterProp="label"
                    options={versionData?.getWorkflowVersionsForApps || []}
                  />
                </Form.Item>
              </div>
            </>
          )}

          {selectedRoutingType === 'application' && (
            <>
              <div className="col-md-6">
                <Form.Item
                  name="od_middleware_id"
                  label={
                    <div className="d-flex justify-content-between w-100 align-items-center">
                      <span><Text strong>App Server Connector</Text></span>
                      <Link to="/general-settings?tab=0" className="fs-12 text-primary text-decoration-none d-flex align-items-center gap-1" onClick={onClose}>
                        <i className="ti ti-external-link" /> Manage Connectors
                      </Link>
                    </div>
                  }
                  rules={[{ required: true, message: 'App Server connector is required' }]}
                >
                  <Select
                    size="large"
                    placeholder="Select connector"
                    options={connectorOptions}
                    onChange={() => form.setFieldValue('od_middleware_pool_id', undefined)}
                    notFoundContent={
                      connectorOptions.length === 0
                        ? 'No connectors. Please add in General Settings.'
                        : undefined
                    }
                  />
                </Form.Item>
              </div>
              <div className="col-md-6">
                <Form.Item
                  name="od_middleware_pool_id"
                  label={
                    <span>
                      <Text strong>App Server Pool</Text>
                      <Tooltip title="Select the server folder from your Application Server configuration">
                        <InfoCircleOutlined className="ms-1 text-muted" />
                      </Tooltip>
                    </span>
                  }
                  rules={[{ required: true, message: 'App Server pool is required' }]}
                >
                  <Select
                    size="large"
                    placeholder="Select server folder"
                    options={poolOptions}
                    disabled={!selectedConnectorId}
                    notFoundContent={
                      !selectedConnectorId ? 'Select a connector first' :
                      poolOptions.length === 0
                        ? 'No server folders configured.'
                        : undefined
                    }
                  />
                </Form.Item>
              </div>
            </>
          )}

          {selectedRoutingType === 'external' && (
            <div className="col-md-6">
              <Form.Item
                name="application_url"
                label={<Text strong>Application URL</Text>}
                rules={[
                  { required: true, message: 'Application URL is required' },
                  { type: 'url', message: 'Please enter a valid URL' }
                ]}
              >
                <Input size="large" placeholder="https://example.com/api" />
              </Form.Item>
            </div>
          )}

          <Form.Item name="app_enabled" valuePropName="checked" hidden>
            <Switch />
          </Form.Item>
        </div>

        <Divider className="my-3" />

        {/* DNIS Section */}
        <div className="mb-3">
          <div className="d-flex align-items-center gap-2 mb-2">
            <div className="bg-primary-subtle text-primary rounded p-1 d-flex">
              <i className="ti ti-phone-call fs-16" />
            </div>
            <Text strong className="fs-15 text-dark m-0">DNIS Assignment</Text>
            <Text type="secondary" className="fs-13 fw-normal ms-1">(Single or Range)</Text>
          </div>
          
          <div className="bg-light border rounded-3 p-3">
            <div className="d-flex gap-2 align-items-center flex-wrap">
              <Input
                placeholder="Start DNIS (e.g. 1000)"
                value={startDnis}
                onChange={(e) => setStartDnis(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addDnis()}
                style={{ width: 180 }}
              />
              <span className="text-muted fw-medium px-1">to</span>
              <Input
                placeholder="End DNIS (optional)"
                value={endDnis}
                onChange={(e) => setEndDnis(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addDnis()}
                style={{ width: 180 }}
              />
              <Button onClick={addDnis} type="primary" className="px-3 shadow-sm">Add DNIS</Button>
              <Button onClick={() => setDnisList([])} type="dashed">Clear All</Button>
            </div>
            {dnisError && <div className="text-danger fs-13 mt-2 d-flex align-items-center gap-1"><i className="ti ti-alert-circle" /> {dnisError}</div>}
            
            {dnisList.length > 0 && (
              <div className="mt-4 pt-3 border-top border-secondary-subtle">
                <Text type="secondary" className="fs-13 fw-medium d-block mb-2">Assigned DNIS List ({dnisList.length} items)</Text>
                <div className="d-flex flex-wrap gap-2 mt-1">
                  {dnisList.map((d) => (
                    <Tag
                      key={d}
                      closable
                      onClose={() => removeDnis(d)}
                      color="blue"
                      className="fs-14 py-1 px-2 border-primary-subtle d-flex align-items-center gap-1 shadow-sm"
                    >
                      {d}
                    </Tag>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* App Server Sync panel (edit mode only) — auto-saves before syncing */}
        {editRecord && serverConfig && (
          <AppServerSyncPanel
            app={editRecord}
            serverConfig={serverConfig}
            onSaveBeforeSync={saveCurrentState}
            onDnisPulled={setDnisList}
          />
        )}

        <div className="d-flex justify-content-end gap-3 mt-4 pt-4 border-top">
          <Button onClick={onClose} size="large" className="px-4">Cancel</Button>
          <Button
            type="primary"
            size="large"
            loading={creating || updating}
            onClick={onSubmit}
            className="px-5 shadow-sm"
          >
            {editRecord ? 'Save Changes' : 'Create Application'}
          </Button>
        </div>
      </Form>
    </Modal>
  );
};

// ── Main Applications Page ─────────────────────────────────────────────────────
const ApplicationsPage = () => {
  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [formOpen, setFormOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<any>(null);

  const { data, loading, refetch } = useQuery(GET_APPLICATIONS, {
    variables: { limit: pageSize, offset: (page - 1) * pageSize, searchText: searchText || undefined },
    fetchPolicy: 'network-only',
  });

  const { data: serverData, refetch: refetchConnectors } = useQuery(GET_APP_SERVER_PROVIDERS, {
    fetchPolicy: 'network-only',
  });
  const serverConfigs = serverData?.applicationServerProviders || [];

  useEffect(() => {
    if (formOpen) refetchConnectors();
  }, [formOpen, refetchConnectors]);

  const [deleteApp] = useMutation(DELETE_APPLICATION, {
    onCompleted: (d) => {
      if (d.deleteApplication.success) {
        toast.success(d.deleteApplication.message || 'Application deleted');
        refetch();
      } else toast.error(d.deleteApplication.message);
    },
    onError: (e) => toast.error(e.message),
  });

  const handleDelete = useCallback(
    (record: any) => {
      Swal.fire({
        title: "Are you sure?",
        text: `Do you want to delete "${record.app_name}" application?`,
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#0d5236",
        cancelButtonColor: "#d33",
        confirmButtonText: "Yes, delete it!",
        reverseButtons: true,
      }).then(async (result) => {
        if (result.isConfirmed) {
          await deleteApp({ variables: { id: parseInt(String(record.id), 10) } });
        }
      });
    },
    [deleteApp]
  );

  const columns = [
    {
      title: 'Name',
      dataIndex: 'app_name',
      key: 'app_name',
      render: (name: string, record: any) => (
        <a
          className="fw-semibold text-primary"
          onClick={() => { setEditRecord(record); setFormOpen(true); }}
          style={{ cursor: 'pointer' }}
        >
          {name}
        </a>
      ),
    },
    {
      title: 'Workflow',
      key: 'workflow',
      render: (_: any, r: any) => r.workflow_flow?.flow_name || <Text type="secondary">—</Text>,
    },
    {
      title: 'Version',
      key: 'version',
      render: (_: any, r: any) =>
        r.workflow_version ? (
          <Tag color={r.workflow_version.is_current ? 'green' : 'default'}>
            {r.workflow_version.version_name}{r.workflow_version.is_current ? ' (Current)' : ''}
          </Tag>
        ) : <Text type="secondary">—</Text>,
    },
    {
      title: 'Enabled',
      dataIndex: 'app_enabled',
      key: 'app_enabled',
      render: (v: boolean) =>
        v ? <Badge status="success" text="Yes" /> : <Badge status="default" text="No" />,
    },
    {
      title: 'DNIS',
      key: 'dnis',
      render: (_: any, r: any) => {
        const list: string[] = Array.isArray(r.dnis) ? r.dnis : [];
        if (!list.length) return <Text type="secondary">—</Text>;
        const preview = list.slice(0, 3).join(', ');
        const extra = list.length > 3 ? ` +${list.length - 3} more` : '';
        return (
          <Tooltip title={list.join(', ')}>
            <span className="fs-12">{preview}{extra}</span>
          </Tooltip>
        );
      },
    },
    {
      title: '',
      key: 'actions',
      width: 48,
      render: (_: any, record: any) => (
        <Dropdown
          overlay={
            <Menu
              items={[
                {
                  key: 'edit',
                  icon: <EditOutlined />,
                  label: 'Edit',
                  onClick: () => { setEditRecord(record); setFormOpen(true); },
                },
                {
                  key: 'delete',
                  icon: <DeleteOutlined className="text-danger" />,
                  label: <span className="text-danger">Delete</span>,
                  onClick: () => handleDelete(record),
                },
              ]}
            />
          }
          trigger={['click']}
          placement="bottomRight"
        >
          <Button type="text" icon={<MoreOutlined style={{ fontSize: '18px' }} />} />
        </Dropdown>
      ),
    },
  ];

  const totalCount = data?.applications?.totalCount || 0;

  return (
    <div className="page-wrapper">
      <div className="content">
        <Breadcrumbs
          title="Applications"
          data={[{ title: 'CX Designer' }, { title: 'Applications' }]}
          rightContent={
            <Button
              type="primary"
              className="btn-theme-primary"
              icon={<PlusOutlined />}
              onClick={() => { setEditRecord(null); setFormOpen(true); }}
            >
              Add Application
            </Button>
          }
        />

      <Card className="shadow-sm border-0 rounded-3">
        <div className="mb-3">
          <Input
            prefix={<SearchOutlined className="text-muted" />}
            placeholder="Search applications..."
            value={searchText}
            onChange={(e) => { setSearchText(e.target.value); setPage(1); }}
            allowClear
            style={{ maxWidth: 360 }}
            size="middle"
          />
        </div>

        <Table
          columns={columns}
          dataSource={(data?.applications?.list || []).map((r: any) => ({ ...r, key: r.id }))}
          loading={loading}
          pagination={{
            current: page,
            pageSize,
            total: totalCount,
            onChange: setPage,
            showSizeChanger: false,
            showTotal: (t) => `${t} application${t !== 1 ? 's' : ''}`,
          }}
          size="middle"
          locale={{ emptyText: 'No applications yet. Click "Add Application" to create one.' }}
        />
      </Card>

      <ApplicationFormModal
        open={formOpen}
        onClose={() => { setFormOpen(false); setEditRecord(null); }}
        onSuccess={refetch}
        editRecord={editRecord}
        serverConfigs={serverConfigs}
      />
      </div>
      <Footer />
    </div>
  );
};

export default ApplicationsPage;
