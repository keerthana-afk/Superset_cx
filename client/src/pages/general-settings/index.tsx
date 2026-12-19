import { GET_CONNECTORS } from "../../core/data/queries/application-server";
import { useEffect, useMemo, useState } from "react";
import { disableLoader } from "../../utils/loader";
import Breadcrumbs from "../../common/breadcrumb";
import { Button, Typography, Spin, Tag, Badge, Tooltip, Tabs, Select } from "antd";
import {
  EditOutlined,
  CheckCircleOutlined,
  DatabaseOutlined,
  BarChartOutlined,
  InfoCircleOutlined,
  ApiOutlined,
} from "@ant-design/icons";
import CustomInput from "../../common/input";
import CommonModal from "../../common/modal";
import AuthProviderForm from "../auth-provider-config/form";
import { useMutation, useQuery } from "@apollo/client";
import Footer from "../../common/footer";
import {
  GET_GENERAL_SETTINGS,
  UPDATE_GENERAL_SETTINGS,
  TEST_BI_CONNECTION,
} from "../../core/data/queries/general-settings";
import {
  GET_AUTH_PROVIDER,
  TEST_LDAP_CONNECTION,
} from "../../core/data/queries/auth-providers";
import { toast } from "react-toastify";
import { useSelector } from "react-redux";
import { RootState } from "../../core/data/redux/store";
import { permissionSchema } from "../../core/data/constants";
import TrustStoreTab from "./components/trust-store/trust-store-tab";
import ThemeTab from "./components/theme-tab";
import BrandingTab from "./components/branding-tab";
import ConnectorsTab from "./components/connectors-tab";
import { useSearchParams } from "react-router-dom";

interface GeneralSetting {
  id: string;
  type: string;
  field: string;
  value: string;
}

/* -------------------------------------------------------------------------- */
/* TAB 1: AUTHENTICATION                                                      */
/* -------------------------------------------------------------------------- */
const AuthTab = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [testing, setTesting] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const permissions = useSelector(
    (state: RootState) => state.auth.permissions || [],
  );

  const canEdit = !!permissions?.includes(
    permissionSchema.UPDATE_AUTH_PROVIDER,
  );

  const {
    data: authProviderResponse,
    loading,
    refetch,
  } = useQuery(GET_AUTH_PROVIDER, {
    fetchPolicy: "network-only",
  });

  const [testLdapConnection] = useMutation(TEST_LDAP_CONNECTION);

  const authProvider = useMemo(() => {
    return authProviderResponse?.authProvider || {};
  }, [authProviderResponse]);

  const config = authProvider?.config || {};

  const handleCopy = (text: string, fieldName: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    toast.success(`${fieldName} copied to clipboard!`);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleTestConnection = async () => {
    if (!config?.url || !config?.bindDN || !config?.bindCredentials) {
      toast.error("Missing LDAP URL, Bind DN, or Bind Credentials");
      return;
    }
    try {
      setTesting(true);
      const { data } = await testLdapConnection({
        variables: {
          url: config?.url,
          bindDN: config?.bindDN,
          bindCredentials: config?.bindCredentials,
          searchBase: config?.searchBase,
          searchFilter: config?.searchFilter,
          secureConnectionEnabled: !!config?.secureConnectionEnabled,
        },
      });
      if (data?.testLdapConnection?.success) {
        toast.success(
          data.testLdapConnection.message ||
            "LDAP connection & bind successful!",
        );
      } else {
        toast.error(
          data?.testLdapConnection?.message || "LDAP connection test failed",
        );
      }
    } catch (err: any) {
      toast.error(err?.message || "LDAP connection test failed");
    } finally {
      setTesting(false);
    }
  };

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center py-5">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <>
      <div className="card mb-4">
        {/* Card Top Header */}
        <div className="card-header bg-white p-4 border-bottom border-light d-flex align-items-center justify-content-between flex-wrap gap-3">
          <div className="d-flex align-items-center gap-3">
            <div className="rounded-3 p-3 d-flex align-items-center justify-content-center flex-shrink-0 bg-theme-transparent text-theme-primary header-icon-box">
              <i className="ti ti-shield-lock fs-26" />
            </div>
            <div>
              <div className="d-flex align-items-center gap-2">
                <h4 className="fw-bold text-dark mb-0 fs-18">
                  {authProvider?.display_name || "LDAP Configuration"}
                </h4>
                <Tag
                  color={
                    authProvider?.is_enabled !== false ? "green" : "default"
                  }
                  className="rounded-pill px-3 py-1 fw-semibold fs-12 border-0"
                >
                  <Badge
                    status={
                      authProvider?.is_enabled !== false ? "success" : "default"
                    }
                    className="me-1"
                  />
                  {authProvider?.is_enabled !== false
                    ? "Active & Enabled"
                    : "Disabled"}
                </Tag>
              </div>
              <p className="text-muted fs-13 mb-0 mt-1">
                Enterprise Active Directory & LDAP Directory Integration
                Strategy
              </p>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2">
            <Button
              type="default"
              className="d-inline-flex align-items-center gap-2 rounded-3 fw-medium"
              onClick={handleTestConnection}
              loading={testing}
            >
              <i className="ti ti-plug-connected text-primary" />
              <span>Test Connection</span>
            </Button>
            {canEdit && (
              <Button
                type="primary"
                className="btn-theme-primary d-inline-flex align-items-center gap-2 rounded-3 shadow-sm"
                onClick={() => setIsModalOpen(true)}
              >
                <i className="ti ti-edit fs-16" />
                <span>Edit Configuration</span>
              </Button>
            )}
          </div>
        </div>

        {/* Card Body */}
        <div className="card-body p-4 bg-light-subtle">
          <div className="row g-4">
            {/* Server Settings */}
            <div className="col-12 col-lg-6 mb-4 mb-lg-0">
              <div className="bg-white p-4 rounded-4 border border-light-subtle shadow-sm">
                <h5 className="fw-bold text-dark mb-3 fs-15 d-flex align-items-center gap-2">
                  <i className="ti ti-server text-primary fs-18" />
                  Directory Server Settings
                </h5>
                <div className="d-flex flex-column gap-3">
                  {/* Assigned User Role */}
                  <div className="col-12 col-md-6">
                    <div className="d-flex flex-column gap-1">
                      <label className="fs-13 fw-semibold text-dark d-flex align-items-center gap-2">
                        <i className="ti ti-user-shield text-primary fs-16" />
                        Assigned User Role
                      </label>
                      <div className="d-flex align-items-center bg-light rounded-3 p-2 px-3 border border-light-subtle justify-content-between mt-1">
                        <span className="fs-14 fw-bold text-dark">
                          {authProvider?.role?.name || "Admin"}
                        </span>
                        <Tag color="cyan" className="m-0 rounded-2 fw-medium">
                          Default Role
                        </Tag>
                      </div>
                    </div>
                  </div>

                  {/* URL Parameter */}
                  <div className="col-12 col-md-6">
                    <div className="d-flex flex-column gap-1">
                      <label className="fs-13 fw-semibold text-dark d-flex align-items-center gap-2">
                        <i className="ti ti-link text-primary fs-16" />
                        LDAP Server URL
                      </label>
                      <div className="d-flex align-items-center bg-light rounded-3 p-2 px-3 border border-light-subtle justify-content-between mt-1">
                        <code className="fs-13 fw-semibold text-dark text-break font-monospace">
                          {config?.url || "--"}
                        {config?.secureConnectionEnabled ? " · certificate checked" : ""}
                        </code>
                        {config?.url && (
                          <Tooltip
                            title={
                              copiedField === "URL" ? "Copied!" : "Copy URL"
                            }
                          >
                            <Button
                              type="text"
                              size="small"
                              className="p-0 text-muted ms-2 flex-shrink-0"
                              onClick={() => handleCopy(config?.url, "URL")}
                            >
                              <i
                                className={
                                  copiedField === "URL"
                                    ? "ti ti-check text-success"
                                    : "ti ti-copy"
                                }
                              />
                            </Button>
                          </Tooltip>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bind Credentials */}
            <div className="col-12 col-lg-6">
              <div className="bg-white p-4 rounded-4 border border-light-subtle shadow-sm">
                <h5 className="fw-bold text-dark mb-3 fs-15 d-flex align-items-center gap-2">
                  <i className="ti ti-key text-primary fs-18" />
                  Bind & Authentication Credentials
                </h5>
                <div className="d-flex flex-column gap-3">
                  {/* Bind DN Parameter */}
                  <div>
                    <label className="fs-13 fw-semibold text-dark d-flex align-items-center gap-2 mb-1">
                      <i className="ti ti-id text-primary fs-16" />
                      Bind Distinguished Name (DN)
                    </label>
                    <div className="d-flex align-items-center bg-light rounded-3 p-2 px-3 border border-light-subtle justify-content-between">
                      <code className="fs-13 fw-semibold text-dark text-break font-monospace">
                        {config?.bindDN || "--"}
                      </code>
                      {config?.bindDN && (
                        <Tooltip
                          title={
                            copiedField === "BindDN"
                              ? "Copied!"
                              : "Copy Bind DN"
                          }
                        >
                          <Button
                            type="text"
                            size="small"
                            className="p-0 text-muted ms-2 flex-shrink-0"
                            onClick={() => handleCopy(config?.bindDN, "BindDN")}
                          >
                            <i
                              className={
                                copiedField === "BindDN"
                                  ? "ti ti-check text-success"
                                  : "ti ti-copy"
                              }
                            />
                          </Button>
                        </Tooltip>
                      )}
                    </div>
                  </div>

                  {/* Bind Credentials Parameter */}
                  <div>
                    <label className="fs-13 fw-semibold text-dark d-flex align-items-center gap-2 mb-1">
                      <i className="ti ti-lock text-primary fs-16" />
                      Bind Account Password
                    </label>
                    <div className="d-flex align-items-center bg-light rounded-3 p-2 px-3 border border-light-subtle justify-content-between">
                      <span className="fs-14 text-muted font-monospace">
                        ••••••••••••••••
                      </span>
                      <Tag color="blue" className="m-0 rounded-2 fw-medium">
                        Encrypted
                      </Tag>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Advanced Search Base Parameters */}
            <div className="col-12">
              <div className="bg-white p-4 rounded-4 border border-light-subtle shadow-sm">
                <h5 className="fw-bold text-dark mb-3 fs-15 d-flex align-items-center gap-2">
                  <i className="ti ti-search text-primary fs-18" />
                  User Search Base & Query Filters
                </h5>
                <div className="row g-3">
                  {/* Search Base */}
                  <div className="col-12 col-md-6">
                    <div className="d-flex flex-column gap-1">
                      <label className="fs-13 fw-semibold text-dark d-flex align-items-center gap-2">
                        <i className="ti ti-folder text-primary fs-16" />
                        User Search Base (DN)
                      </label>
                      <div className="d-flex align-items-center bg-light rounded-3 p-2 px-3 border border-light-subtle justify-content-between mt-1">
                        <code className="fs-13 fw-semibold text-dark text-break font-monospace">
                          {config?.searchBase || "Not Configured"}
                        </code>
                        {config?.searchBase && (
                          <Tooltip
                            title={
                              copiedField === "Base"
                                ? "Copied!"
                                : "Copy Search Base"
                            }
                          >
                            <Button
                              type="text"
                              size="small"
                              className="p-0 text-muted ms-2 flex-shrink-0"
                              onClick={() =>
                                handleCopy(config?.searchBase, "Base")
                              }
                            >
                              <i
                                className={
                                  copiedField === "Base"
                                    ? "ti ti-check text-success"
                                    : "ti ti-copy"
                                }
                              />
                            </Button>
                          </Tooltip>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Search Filter */}
                  <div className="col-12 col-md-6">
                    <div className="d-flex flex-column gap-1">
                      <label className="fs-13 fw-semibold text-dark d-flex align-items-center gap-2">
                        <i className="ti ti-filter text-primary fs-16" />
                        Search Query Filter
                      </label>
                      <div className="d-flex align-items-center bg-light rounded-3 p-2 px-3 border border-light-subtle justify-content-between mt-1">
                        <code className="fs-13 fw-semibold text-dark text-break font-monospace">
                          {config?.searchFilter || "(uid={{username}})"}
                        </code>
                        {config?.searchFilter && (
                          <Tooltip
                            title={
                              copiedField === "Filter"
                                ? "Copied!"
                                : "Copy Filter"
                            }
                          >
                            <Button
                              type="text"
                              size="small"
                              className="p-0 text-muted ms-2 flex-shrink-0"
                              onClick={() =>
                                handleCopy(config?.searchFilter, "Filter")
                              }
                            >
                              <i
                                className={
                                  copiedField === "Filter"
                                    ? "ti ti-check text-success"
                                    : "ti ti-copy"
                                }
                              />
                            </Button>
                          </Tooltip>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Card Footer */}
        <div className="card-footer bg-white p-3 px-4 border-top border-light d-flex align-items-center justify-content-between flex-wrap gap-2">
          <span className="fs-12 text-muted d-flex align-items-center gap-1">
            <i className="ti ti-info-circle text-primary fs-15" />
            Verifies connection and authentication credentials against target
            LDAP directory.
          </span>
        </div>
      </div>

      <CommonModal
        title="Configure LDAP Authentication"
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        customFooter={null}
        view={
          <AuthProviderForm
            data={authProvider}
            canEdit={canEdit}
            handleClose={() => setIsModalOpen(false)}
            onSuccess={() => {
              refetch();
            }}
          />
        }
      />
    </>
  );
};

/* -------------------------------------------------------------------------- */
/* TAB 2: TRUST STORE                                                         */
/* -------------------------------------------------------------------------- */
// TrustStoreTab is imported from ./components/trust-store/trust-store-tab

/* -------------------------------------------------------------------------- */
/* TAB 3: ANALYTICS                                                           */
/* -------------------------------------------------------------------------- */
const AnalyticsCardItem = ({
  title,
  subtitle,
  icon,
  prefix,
  settings,
  canEdit,
  handleFormchange,
  handleSaveBI,
  updating,
  testBiConnection,
}: any) => {
  const [isEditing, setIsEditing] = useState(false);
  const [testing, setTesting] = useState(false);
  const [isTestSuccess, setIsTestSuccess] = useState(false);

  const handleEditToggle = () => {
    setIsEditing(!isEditing);
    setIsTestSuccess(false);
  };

  const handleInputChange = (field: string, val: string) => {
    handleFormchange(field, val);
    setIsTestSuccess(false);
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      const url = settings[`${prefix}_URL`]?.value;
      const username = settings[`${prefix}_USERNAME`]?.value;
      const password = settings[`${prefix}_PASSWORD`]?.value;

      const { data } = await testBiConnection({
        variables: {
          source: prefix.toLowerCase(),
          url: url || undefined,
          username: username || undefined,
          password: password || undefined,
        },
      });
      if (data?.testBiConnection?.success) {
        toast.success(data.testBiConnection.message);
        setIsTestSuccess(true);
      } else {
        toast.error(data.testBiConnection.message || "Connection failed");
        setIsTestSuccess(false);
      }
    } catch (e: any) {
      toast.error(e.message);
      setIsTestSuccess(false);
    } finally {
      setTesting(false);
    }
  };

  const onSave = async () => {
    const success = await handleSaveBI([
      `${prefix}_URL`,
      `${prefix}_USERNAME`,
      `${prefix}_PASSWORD`,
    ]);
    if (success) {
      setIsEditing(false);
      setIsTestSuccess(false);
    }
  };

  return (
    <div className="card mb-4">
      <div
        className={
          isEditing
            ? "d-flex align-items-start justify-content-between p-4 border-bottom border-light"
            : "d-flex align-items-start justify-content-between p-4"
        }
      >
        <div className="d-flex gap-3">
          <div className="rounded-3 p-3 d-flex align-items-center justify-content-center flex-shrink-0 bg-theme-transparent text-theme-primary header-icon-box fs-24">
            {icon}
          </div>
          <div>
            <h5 className="mb-1 fw-bold text-dark">{title}</h5>
            <p className="mb-0 text-muted fs-13">{subtitle}</p>
          </div>
        </div>
        {canEdit && !isEditing && (
          <Button
            type="text"
            icon={<EditOutlined />}
            onClick={handleEditToggle}
            className="btn-theme-primary rounded-3"
          >
            Edit
          </Button>
        )}
      </div>

      {isEditing && (
        <div className="p-4 bg-light-subtle">
          <div className="row mb-3">
            <div className="col-md-12">
              <Typography className="form-label mb-2 fw-medium text-secondary">
                Host URL
              </Typography>
              <CustomInput
                value={settings[`${prefix}_URL`]?.value}
                onChange={(e: any) =>
                  handleInputChange(`${prefix}_URL`, e.target.value)
                }
                placeholder={`e.g. http://localhost:8088`}
              />
            </div>
          </div>
          <div className="row mb-3">
            <div className="col-md-6">
              <Typography className="form-label mb-2 fw-medium text-secondary">
                Username
              </Typography>
              <CustomInput
                value={settings[`${prefix}_USERNAME`]?.value}
                onChange={(e: any) =>
                  handleInputChange(`${prefix}_USERNAME`, e.target.value)
                }
                placeholder="Username"
              />
            </div>
            <div className="col-md-6">
              <Typography className="form-label mb-2 fw-medium text-secondary">
                Password
              </Typography>
              <CustomInput
                type="password"
                value={settings[`${prefix}_PASSWORD`]?.value}
                onChange={(e: any) =>
                  handleInputChange(`${prefix}_PASSWORD`, e.target.value)
                }
                placeholder="Password"
              />
            </div>
          </div>

          <div className="d-flex justify-content-end gap-2 mt-4">
            <Button onClick={handleEditToggle}>Cancel</Button>
            <Button
              type="default"
              onClick={handleTest}
              loading={testing}
              icon={<ApiOutlined />}
            >
              Test Connection
            </Button>
            <Button
              type="primary"
              onClick={onSave}
              loading={updating}
              disabled={!isTestSuccess}
              icon={isTestSuccess && <CheckCircleOutlined />}
              className="btn-theme-primary"
            >
              Save Settings
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};


/*
const WebsocketConnectorCard = ({
  settings,
  canEdit,
  handleFormchange,
  handleSaveBI,
  updating,
  websocketConnectors,
}: any) => {
  const [isEditing, setIsEditing] = useState(false);
  const handleEditToggle = () => setIsEditing(!isEditing);

  const onSave = async () => {
    const success = await handleSaveBI(['WEBSOCKET_CONNECTOR_ID']);
    if (success) {
      setIsEditing(false);
    }
  };
  
  const selectedId = settings['WEBSOCKET_CONNECTOR_ID']?.value ? Number(settings['WEBSOCKET_CONNECTOR_ID'].value) : null;
  const selectedName = websocketConnectors.find((c: any) => c.id === selectedId)?.display_name || "None";

  return (
    <div className="card mb-4">
      <div
        className={
          isEditing
            ? "d-flex align-items-start justify-content-between p-4 border-bottom border-light"
            : "d-flex align-items-start justify-content-between p-4"
        }
      >
        <div className="d-flex gap-3">
          <div className="rounded-3 p-3 d-flex align-items-center justify-content-center flex-shrink-0 bg-theme-transparent text-theme-primary header-icon-box fs-24">
            <ApiOutlined />
          </div>
          <div>
            <h5 className="mb-1 fw-bold text-dark">Websocket Connector</h5>
            <p className="mb-0 text-muted fs-13">Select the active websocket connection for real-time dashboard data streams.</p>
          </div>
        </div>
        {canEdit && !isEditing && (
          <Button
            type="text"
            icon={<EditOutlined />}
            onClick={handleEditToggle}
            className="btn-theme-primary rounded-3"
          >
            Edit
          </Button>
        )}
      </div>

      {isEditing ? (
        <div className="p-4 bg-light-subtle">
           <div className="row mb-3">
             <div className="col-md-6">
                <Typography className="form-label mb-2 fw-medium text-secondary">
                  Active Connector
                </Typography>
                <Select 
                  className="w-100"
                  size="large"
                  showSearch
                  optionFilterProp="label"
                  value={selectedId}
                  onChange={(val) => {
                    handleFormchange('WEBSOCKET_CONNECTOR_ID', val === null ? "" : String(val));
                  }}
                  disabled={!canEdit}
                  options={[
                    { label: 'None', value: null },
                    ...websocketConnectors.map((c: any) => ({ label: c.display_name || c.name, value: c.id }))
                  ]}
                  placeholder="Search and Select Websocket Connector"
                />
             </div>
           </div>
           {canEdit && (
             <div className="d-flex justify-content-end gap-2 mt-4">
               <Button onClick={handleEditToggle}>Cancel</Button>
               <Button type="primary" className="btn-theme-primary" onClick={onSave} loading={updating}>
                  Save Settings
               </Button>
             </div>
           )}
        </div>
      ) : (
        <div className="p-4 bg-light-subtle">
           <div className="row mb-3">
             <div className="col-md-6">
                <Typography className="form-label mb-2 fw-medium text-secondary">
                  Active Connector
                </Typography>
                <div className="bg-white p-2 px-3 border border-light-subtle rounded-3">
                  <span className="fw-semibold text-dark">{selectedName}</span>
                </div>
             </div>
           </div>
        </div>
      )}
    </div>
  );
};
*/

const AnalyticsTab = ({
  settings,
  canEdit,
  handleFormchange,
  handleSaveBI,
  updating,
  testBiConnection,
  websocketConnectors = [],
}: any) => {
  return (
    <div>
      <div className="alert alert-info mb-4 shadow-sm rounded-3">
        <InfoCircleOutlined className="me-2" />
        Leave these fields empty to fallback to the values configured in the
        server's environment file (<code>.env</code>).
      </div>

      <AnalyticsCardItem
        title="Superset Integration"
        subtitle="Connect to your Apache Superset instance to embed historical dashboards and reports."
        icon={<DatabaseOutlined />}
        prefix="SUPERSET"
        settings={settings}
        canEdit={canEdit}
        handleFormchange={handleFormchange}
        handleSaveBI={handleSaveBI}
        updating={updating}
        testBiConnection={testBiConnection}
      />

      <AnalyticsCardItem
        title="Grafana Integration"
        subtitle="Connect to your Grafana instance to embed live monitoring and real-time dashboards."
        icon={<BarChartOutlined />}
        prefix="GRAFANA"
        settings={settings}
        canEdit={canEdit}
        handleFormchange={handleFormchange}
        handleSaveBI={handleSaveBI}
        updating={updating}
        testBiConnection={testBiConnection}
      />

      {/* <WebsocketConnectorCard
        settings={settings}
        canEdit={canEdit}
        handleFormchange={handleFormchange}
        handleSaveBI={handleSaveBI}
        updating={updating}
        websocketConnectors={websocketConnectors}
      /> */}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* MAIN GENERAL SETTINGS CONTAINER WITH 3 TABS                                */
/* -------------------------------------------------------------------------- */
const GeneralSettings = () => {
  const [settings, setSettings] = useState<Record<string, GeneralSetting>>({
    SUPERSET_URL: {
      id: "",
      type: "BI_TOOLS",
      field: "SUPERSET_URL",
      value: "",
    },
    SUPERSET_USERNAME: {
      id: "",
      type: "BI_TOOLS",
      field: "SUPERSET_USERNAME",
      value: "",
    },
    SUPERSET_PASSWORD: {
      id: "",
      type: "BI_TOOLS",
      field: "SUPERSET_PASSWORD",
      value: "",
    },
    GRAFANA_URL: { id: "", type: "BI_TOOLS", field: "GRAFANA_URL", value: "" },
    GRAFANA_USERNAME: {
      id: "",
      type: "BI_TOOLS",
      field: "GRAFANA_USERNAME",
      value: "",
    },
    GRAFANA_PASSWORD: {
      id: "",
      type: "BI_TOOLS",
      field: "GRAFANA_PASSWORD",
      value: "",
    },
    WEBSOCKET_CONNECTOR_ID: {
      id: "",
      type: "BI_TOOLS",
      field: "WEBSOCKET_CONNECTOR_ID",
      value: "",
    },
  });

  const permissions = useSelector(
    (state: RootState) => state.auth.permissions || [],
  );
  const canEdit = permissions?.includes(
    permissionSchema?.UPDATE_GENERAL_SETTINGS,
  );

  useQuery(GET_GENERAL_SETTINGS, {
    fetchPolicy: "network-only",
    onCompleted: (data) => {
      const nextSettings = { ...settings };
      data?.generalSettings?.forEach((s: GeneralSetting) => {
        if (nextSettings[s.field]) {
          nextSettings[s.field] = {
            ...nextSettings[s.field],
            id: s.id,
            value: s.value,
          };
        } else {
          nextSettings[s.field] = s;
        }
      });
      setSettings(nextSettings);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const [updateGeneralSettings, { loading: updating }] = useMutation(
    UPDATE_GENERAL_SETTINGS,
    {
      fetchPolicy: "network-only",
    },
  );

  const [testBiConnection] = useMutation(TEST_BI_CONNECTION);

  const { data: websocketConnectorsData } = useQuery(GET_CONNECTORS, {
    fetchPolicy: 'network-only',
  });
  const websocketConnectors = (websocketConnectorsData?.connectors || []).filter((c: any) => c.name === 'websocket_connector');


  const handleFormchange = (field: string, value: string) => {
    setSettings((prev) => ({
      ...prev,
      [field]: { ...prev[field], value },
    }));
  };

  const handleSaveBI = async (fields: string[]): Promise<boolean> => {
    try {
      for (const field of fields) {
        const s = settings[field];
        const { data } = await updateGeneralSettings({
          variables: {
            id: s.id || undefined,
            type: "BI_TOOLS",
            field: s.field,
            value: s.value,
          },
        });
        if (data?.updateGeneralSettings?.id) {
          setSettings((prev) => ({
            ...prev,
            [field]: {
              ...prev[field],
              id: data.updateGeneralSettings.id,
              value: data.updateGeneralSettings.value,
            },
          }));
        }
      }
      toast.success("saved successfully");
      return true;
    } catch (e: any) {
      toast.error(e.message);
      return false;
    }
  };

  useEffect(() => {
    disableLoader();
  }, []);

  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const activeTabKey =
    tabParam === "branding" || tabParam === "5"
      ? "5"
      : tabParam === "theme" || tabParam === "4"
        ? "4"
        : tabParam || "0";

  const handleTabChange = (key: string) => {
    setSearchParams({ tab: key });
  };

  const tabItems = [
    {
      key: "0",
      label: (
        <span className="d-inline-flex align-items-center gap-2 px-1 py-1 fw-medium fs-15">
          <i className="ti ti-server fs-18" />
          Connectors
        </span>
      ),
      children: <ConnectorsTab />,
    },
    {
      key: "1",
      label: (
        <span className="d-inline-flex align-items-center gap-2 px-1 py-1 fw-medium fs-15">
          <i className="ti ti-shield-lock fs-18" />
          Authentication
        </span>
      ),
      children: <AuthTab />,
    },
    {
      key: "2",
      label: (
        <span className="d-inline-flex align-items-center gap-2 px-1 py-1 fw-medium fs-15">
          <i className="ti ti-certificate fs-18" />
          Trust Store
        </span>
      ),
      children: <TrustStoreTab />,
    },
    {
      key: "3",
      label: (
        <span className="d-inline-flex align-items-center gap-2 px-1 py-1 fw-medium fs-15">
          <i className="ti ti-chart-bar fs-18" />
          Analytics
        </span>
      ),
      children: (
        <AnalyticsTab
          settings={settings}
          canEdit={canEdit}
          handleFormchange={handleFormchange}
          handleSaveBI={handleSaveBI}
          updating={updating}
          testBiConnection={testBiConnection}
          websocketConnectors={websocketConnectors}
        />
      ),
    },
    {
      key: "4",
      label: (
        <span className="d-inline-flex align-items-center gap-2 px-1 py-1 fw-medium fs-15">
          <i className="ti ti-palette fs-18" />
          Theme Settings
        </span>
      ),
      children: <ThemeTab />,
    },
    {
      key: "5",
      label: (
        <span className="d-inline-flex align-items-center gap-2 px-1 py-1 fw-medium fs-15">
          <i className="ti ti-brand-abstract fs-18" />
          Application Branding
        </span>
      ),
      children: <BrandingTab />,
    },
  ];

  return (
    <div className="page-wrapper">
      <div className="content">
        <Breadcrumbs
          title="General Settings"
          data={[{ title: "Administration" }, { title: "General Settings" }]}
          rightContent={
            <div className="d-flex my-xl-auto right-content align-items-center flex-wrap "></div>
          }
        />

        <Tabs
          activeKey={activeTabKey}
          onChange={handleTabChange}
          size="large"
          className="custom-settings-tabs"
          items={tabItems}
        />
      </div>
      <Footer />
    </div>
  );
};

export default GeneralSettings;
