import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import {
  GET_AUTH_PROVIDER,
  TEST_LDAP_CONNECTION,
} from "../../core/data/queries/auth-providers";
import AuthProviderForm from "./form";
import CommonModal from "../../common/modal";
import { Button, Tag, Tooltip, Badge } from "antd";
import { useSelector } from "react-redux";
import { RootState } from "../../core/data/redux/store";
import Footer from "../../common/footer";
import Breadcrumbs from "../../common/breadcrumb";
import { disableLoader } from "../../utils/loader";
import { permissionSchema } from "../../core/data/constants";
import { toast } from "react-toastify";

const AuthProviderConfigList = () => {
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

  useEffect(() => {
    !loading && disableLoader();
  }, [loading]);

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

  return (
    <>
      {/* Page Wrapper */}
      <div className="page-wrapper">
        <div className="content">
          <Breadcrumbs
            title="Authentication"
            data={[{ title: "Administration" }, { title: "Authentication" }]}
            rightContent={
              canEdit ? (
                <div className="d-flex my-xl-auto right-content align-items-center gap-2 flex-wrap">
                  <Button
                    type="primary"
                    className="d-inline-flex align-items-center gap-2 rounded-3 shadow-sm"
                    onClick={() => setIsModalOpen(true)}
                  >
                    <i className="ti ti-edit fs-16" />
                    <span>Edit Configuration</span>
                  </Button>
                </div>
              ) : null
            }
          />

          <div>
            <div>
              {/* Main Card Container */}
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
                            authProvider?.is_enabled !== false
                              ? "green"
                              : "default"
                          }
                          className="rounded-pill px-3 py-1 fw-semibold fs-12 border-0"
                        >
                          <Badge
                            status={
                              authProvider?.is_enabled !== false
                                ? "success"
                                : "default"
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

                  <Button
                    type="default"
                    className="d-inline-flex align-items-center gap-2 rounded-3 fw-medium"
                    onClick={handleTestConnection}
                    loading={testing}
                  >
                    <i className="ti ti-plug-connected text-primary" />
                    <span>Test Connection</span>
                  </Button>
                </div>

                {/* Card Body */}
                <div className="card-body p-4 bg-light-subtle">
                  <div className="bg-white rounded-3 border border-light p-3 p-md-4 shadow-2xs">
                    <div className="row g-4">
                      {/* Strategy Name */}
                      <div className="col-12 col-md-6">
                        <div className="d-flex flex-column gap-1">
                          <label className="fs-13 fw-semibold text-dark d-flex align-items-center gap-2">
                            <i className="ti ti-category text-primary fs-16" />
                            Strategy Name
                          </label>
                          <div className="d-flex align-items-center bg-light rounded-3 p-2 px-3 border border-light-subtle justify-content-between mt-1">
                            <span className="fs-14 fw-bold text-dark">
                              {authProvider?.display_name || "LDAP"}
                            </span>
                            <Tag
                              color="blue"
                              className="m-0 rounded-2 fw-medium"
                            >
                              {authProvider?.name?.toUpperCase() || "LDAP"}
                            </Tag>
                          </div>
                        </div>
                      </div>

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
                            <Tag
                              color="cyan"
                              className="m-0 rounded-2 fw-medium"
                            >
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

                      {/* Bind Credentials Parameter */}
                      <div className="col-12 col-md-6">
                        <div className="d-flex flex-column gap-1">
                          <label className="fs-13 fw-semibold text-dark d-flex align-items-center gap-2">
                            <i className="ti ti-key text-primary fs-16" />
                            Bind Credentials
                          </label>
                          <div className="d-flex align-items-center bg-light rounded-3 p-2 px-3 border border-light-subtle justify-content-between mt-1">
                            <span className="fs-13 fw-semibold text-dark font-monospace">
                              {config?.bindCredentials
                                ? showPassword
                                  ? config.bindCredentials
                                  : "••••••••••••"
                                : "--"}
                            </span>
                            {config?.bindCredentials && (
                              <div className="d-flex align-items-center gap-2 ms-2 flex-shrink-0">
                                <Tooltip
                                  title={
                                    showPassword
                                      ? "Hide Password"
                                      : "Show Password"
                                  }
                                >
                                  <Button
                                    type="text"
                                    size="small"
                                    className="p-0 text-muted"
                                    onClick={() =>
                                      setShowPassword(!showPassword)
                                    }
                                  >
                                    <i
                                      className={
                                        showPassword
                                          ? "ti ti-eye-off"
                                          : "ti ti-eye"
                                      }
                                    />
                                  </Button>
                                </Tooltip>
                                <Tooltip
                                  title={
                                    copiedField === "Password"
                                      ? "Copied!"
                                      : "Copy Password"
                                  }
                                >
                                  <Button
                                    type="text"
                                    size="small"
                                    className="p-0 text-muted"
                                    onClick={() =>
                                      handleCopy(
                                        config?.bindCredentials,
                                        "Password",
                                      )
                                    }
                                  >
                                    <i
                                      className={
                                        copiedField === "Password"
                                          ? "ti ti-check text-success"
                                          : "ti ti-copy"
                                      }
                                    />
                                  </Button>
                                </Tooltip>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Bind DN Parameter */}
                      <div className="col-12">
                        <div className="d-flex flex-column gap-1">
                          <label className="fs-13 fw-semibold text-dark d-flex align-items-center gap-2">
                            <i className="ti ti-fingerprint text-primary fs-16" />
                            Bind Distinguished Name (DN)
                          </label>
                          <div className="d-flex align-items-center bg-light rounded-3 p-2 px-3 border border-light-subtle justify-content-between mt-1">
                            <code className="fs-13 fw-semibold text-dark text-break font-monospace">
                              {config?.bindDN || "--"}
                            </code>
                            {config?.bindDN && (
                              <Tooltip
                                title={
                                  copiedField === "Bind DN"
                                    ? "Copied!"
                                    : "Copy Bind DN"
                                }
                              >
                                <Button
                                  type="text"
                                  size="small"
                                  className="p-0 text-muted ms-2 flex-shrink-0"
                                  onClick={() =>
                                    handleCopy(config?.bindDN, "Bind DN")
                                  }
                                >
                                  <i
                                    className={
                                      copiedField === "Bind DN"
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

                      {/* Search Base Parameter */}
                      <div className="col-12 col-md-6">
                        <div className="d-flex flex-column gap-1">
                          <label className="fs-13 fw-semibold text-dark d-flex align-items-center gap-2">
                            <i className="ti ti-database-search text-primary fs-16" />
                            Search Base
                          </label>
                          <div className="d-flex align-items-center bg-light rounded-3 p-2 px-3 border border-light-subtle justify-content-between mt-1">
                            <code className="fs-13 fw-semibold text-dark text-break font-monospace">
                              {config?.searchBase || "--"}
                            </code>
                            {config?.searchBase && (
                              <Tooltip
                                title={
                                  copiedField === "Search Base"
                                    ? "Copied!"
                                    : "Copy Base"
                                }
                              >
                                <Button
                                  type="text"
                                  size="small"
                                  className="p-0 text-muted ms-2 flex-shrink-0"
                                  onClick={() =>
                                    handleCopy(
                                      config?.searchBase,
                                      "Search Base",
                                    )
                                  }
                                >
                                  <i
                                    className={
                                      copiedField === "Search Base"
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

                      {/* Search Filter Parameter */}
                      <div className="col-12 col-md-6">
                        <div className="d-flex flex-column gap-1">
                          <label className="fs-13 fw-semibold text-dark d-flex align-items-center gap-2">
                            <i className="ti ti-filter-search text-primary fs-16" />
                            Search Filter Pattern
                          </label>
                          <div className="d-flex align-items-center bg-light rounded-3 p-2 px-3 border border-light-subtle justify-content-between mt-1">
                            <code className="fs-13 fw-semibold text-dark text-break font-monospace">
                              {config?.searchFilter || "--"}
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

                {/* Card Footer */}
                <div className="card-footer bg-white p-3 px-4 border-top border-light d-flex align-items-center justify-content-between flex-wrap gap-2">
                  <span className="fs-12 text-muted d-flex align-items-center gap-1">
                    <i className="ti ti-info-circle text-primary fs-15" />
                    Verifies connection and authentication credentials against
                    target LDAP directory.
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
        <Footer />
      </div>

      <CommonModal
        title="Configure LDAP Authentication"
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        centered={true}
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
      {/* /Page Wrapper */}
    </>
  );
};

export default AuthProviderConfigList;
