import { forwardRef, useImperativeHandle, useMemo, useState } from "react";
import { z } from "zod";
import CustomInput from "../../common/input";
import CustomSelect from "../../common/select";
import { useMutation, useQuery } from "@apollo/client";
import {
  AUTH_PROVIDER_OPTIONS,
  UPSERT_AUTH_PROVIDER,
  TEST_LDAP_CONNECTION,
} from "../../core/data/queries/auth-providers";
import { toast } from "react-toastify";
import { Alert, Button, Divider, Switch, Tag } from "antd";
import { getLdapSettingsWarnings } from "../general-settings/ldap-settings-warnings";

type FormProps = {
  data?: any;
  canEdit?: boolean;
  id?: number | string;
  handleClose?: () => void;
  onSuccess?: () => void;
};

const formOptions = [
  {
    name: "url",
    label: "LDAP URL",
    type: "text",
    helperText: "(e.g. ldap://serverhost:389 or ldaps://serverhost:636)",
    required: true,
  },
  {
    name: "bindDN",
    label: "Bind DN",
    type: "text",
    helperText: "The distinguished name (DN) of the account used for binding.",
    required: true,
  },
  {
    name: "bindCredentials",
    label: "Bind Credentials",
    type: "text",
    helperText: "The password of the account used above for binding.",
    required: true,
  },
  {
    name: "searchBase",
    label: "Search Base",
    type: "text",
    helperText: "The base DN used to search for users",
  },
  {
    name: "searchFilter",
    label: "Search Filter",
    type: "text",
    helperText:
      "The query used to match the username. {{username}} must be included and will be replaced with the user-provided username during the LDAP search.",
  },
];

const AuthProviderConfigForm = forwardRef(
  ({ data = {}, canEdit = false, handleClose, onSuccess }: FormProps, ref) => {
    const [state, setState] = useState(data);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [testing, setTesting] = useState(false);
    const [saving, setSaving] = useState(false);
    const [isTestedSuccessfully, setIsTestedSuccessfully] = useState(false);
    const [testUsername, setTestUsername] = useState("");
    const [testPassword, setTestPassword] = useState("");
    const [testSteps, setTestSteps] = useState<any[]>([]);

    const [testLdapConnection] = useMutation(TEST_LDAP_CONNECTION);

    const [upsertAuthProvider] = useMutation(UPSERT_AUTH_PROVIDER, {
      onCompleted: (data) => {
        toast.success(
          data?.upsertAuthProvider?.message ||
            "Authentication provider configuration saved successfully",
        );
        onSuccess && onSuccess();
      },
      onError: (error: any) => {
        toast.error(error?.message || "Failed to save configuration");
      },
    });
    const { data: options } = useQuery(AUTH_PROVIDER_OPTIONS);

    const handleTestConnection = async () => {
      const url = state?.config?.url;
      const bindDN = state?.config?.bindDN;
      const bindCredentials = state?.config?.bindCredentials;

      if (!url || !bindDN || !bindCredentials) {
        toast.error(
          "LDAP Server URL, Bind DN, and Bind Credentials are required to test connection",
        );
        return;
      }

      try {
        setTesting(true);
        const { data: res } = await testLdapConnection({
          variables: {
            url,
            bindDN,
            bindCredentials,
            searchBase: state?.config?.searchBase,
            searchFilter: state?.config?.searchFilter,
            secureConnectionEnabled: !!state?.config?.secureConnectionEnabled,
            testUsername: testUsername.trim() || undefined,
            testPassword: testPassword || undefined,
          },
        });
        setTestSteps(res?.testLdapConnection?.steps || []);

        if (res?.testLdapConnection?.success) {
          setIsTestedSuccessfully(true);
          toast.success(
            res.testLdapConnection.message ||
              "LDAP connection & bind successful! Save button enabled.",
          );
        } else {
          setIsTestedSuccessfully(false);
          toast.error(
            res?.testLdapConnection?.message || "LDAP connection test failed",
          );
        }
      } catch (err: any) {
        setIsTestedSuccessfully(false);
        toast.error(err?.message || "LDAP connection test failed");
      } finally {
        setTesting(false);
      }
    };

    const authProviderSchema = useMemo(() => {
      const config = formOptions?.reduce((acc: any, item: any) => {
        acc[item.name] = item.required
          ? z.string().min(1, `${item.label} is required`)
          : z.string().optional();
        return acc;
      }, {});

      return z.object({
        name: z.string().min(1, "Name is required"),
        config: z.object(config),
        is_enabled: z.boolean().optional(),
        display_name: z.string().min(3, "Name should be at least 3 characters"),
        role_id: z.number().min(1, "Role is required"),
      });
    }, []);

    const handleFormChange = (name: string, value: any) => {
      setIsTestedSuccessfully(false); // Reset test status when inputs change
      let config = { ...(state || {}).config };
      config[name] = value;
      setState({ ...(state || {}), config });
    };

    const handleSubmit = async () => {
      if (!isTestedSuccessfully) {
        toast.warning(
          "Please test the LDAP connection successfully before saving.",
        );
        return false;
      }

      let clonedState: any = { ...state };

      Object.keys(clonedState).forEach((key) => {
        if (typeof clonedState[key] === "string") {
          clonedState[key] = clonedState[key].trim();
        }
      });
      const result = authProviderSchema.safeParse(clonedState);
      if (!result.success) {
        setErrors(
          result.error.issues.reduce(
            (acc: any, err) => {
              if (err.path.length > 1) {
                const [parent, child] = err.path;
                if (!acc[parent]) acc[parent] = {};
                acc[parent][child] = err.message;
              } else {
                acc[err.path[0]] = err.message;
              }
              return acc;
            },
            {} as Record<string, string>,
          ),
        );
        return false;
      }
      setErrors({});
      clonedState.is_enabled = clonedState?.is_enabled ?? true;

      try {
        setSaving(true);
        const { data: response } = await upsertAuthProvider({
          variables: clonedState,
        });
        if (response?.upsertAuthProvider) {
          handleClose?.();
        }
      } finally {
        setSaving(false);
      }
    };

    useImperativeHandle(ref, () => ({
      submitForm: handleSubmit,
    }));

    return (
      <div className="d-flex flex-column gap-3 p-1">
        <div className="row g-3">
          <div className="col-12">
            <span className="fs-12 fw-bold text-uppercase text-muted letter-spacing-1 d-block mb-1">
              General Strategy Settings
            </span>
          </div>
          <div className="col-md-6">
            <CustomInput
              label={"Display Name"}
              size="large"
              readOnly={!canEdit}
              value={state?.display_name}
              error={errors?.display_name}
              onChange={(e: any) => {
                setIsTestedSuccessfully(false);
                setState({ ...(state || {}), display_name: e?.target?.value });
              }}
              helperText="Name displayed to users for this login strategy"
            />
          </div>
          <div className="col-md-6">
            <CustomSelect
              label={"Assigned Default Role"}
              size="large"
              disabled={!canEdit}
              value={state?.role_id?.toString() || ""}
              options={options?.getRoles || []}
              error={errors?.role_id}
              onChange={(value: any) => {
                setIsTestedSuccessfully(false);
                setState({
                  ...(state || {}),
                  role_id: value ? Number(value) : value,
                });
              }}
              helperText="Kept with this LDAP configuration. Login uses the role already on the user."
            />
          </div>

          <div className="col-12 my-2">
            <Divider className="my-2" />
            <span className="fs-12 fw-bold text-uppercase text-muted letter-spacing-1 d-block mb-1 mt-2">
              LDAP Connection & Server Parameters
            </span>
          </div>

          {formOptions?.map((item: any, index) => {
            const isFullWidth = item.name === "bindDN";
            return item?.type === "select" ? (
              <div
                className={isFullWidth ? "col-12" : "col-md-6"}
                key={`${item.name}-${index}`}
              >
                <CustomSelect
                  label={item?.label}
                  size="large"
                  disabled={!canEdit}
                  value={state?.config?.[item.name]}
                  options={item?.options || []}
                  error={
                    errors?.config && typeof errors?.config === "string"
                      ? errors?.config
                      : errors?.config?.[item.name]
                  }
                  onChange={(value: any) => {
                    handleFormChange(item?.name, value);
                  }}
                  helperText={item?.helperText}
                />
              </div>
            ) : (
              <div
                className={isFullWidth ? "col-12" : "col-md-6"}
                key={`${item.name}-${index}`}
              >
                <CustomInput
                  label={item?.label}
                  size="large"
                  type={
                    item.name === "bindCredentials" ? "password" : undefined
                  }
                  readOnly={!canEdit}
                  value={state?.config?.[item.name]}
                  error={
                    errors?.config && typeof errors?.config === "string"
                      ? errors?.config
                      : errors?.config?.[item.name]
                  }
                  onChange={(e: any) => {
                    handleFormChange(item?.name, e?.target?.value);
                  }}
                  helperText={item?.helperText}
                />
              </div>
            );
          })}

          <div className="col-12">
            <div className="d-flex align-items-center justify-content-between gap-3">
              <div>
                <div className="fw-semibold">Secure Connection (LDAPS)</div>
                <div className="text-muted fs-12">
                  Use with an ldaps:// URL. On: the server certificate is verified against the trust store. Off: the connection stays encrypted, but the certificate is not checked. Has no effect on ldap:// URLs.
                </div>
              </div>
              <Switch
                checked={!!state?.config?.secureConnectionEnabled}
                disabled={!canEdit}
                onChange={(checked) => handleFormChange("secureConnectionEnabled", checked)}
              />
            </div>
            {getLdapSettingsWarnings(state?.config?.url, !!state?.config?.secureConnectionEnabled).map((warning) => (
              <Alert key={warning} type="warning" showIcon className="mt-2" message={warning} />
            ))}
          </div>

          <div className="col-md-6">
            <CustomInput
              label="Test username (optional)"
              size="large"
              value={testUsername}
              onChange={(e: any) => setTestUsername(e?.target?.value || "")}
              helperText="Checks that this directory user can be found."
            />
          </div>
          <div className="col-md-6">
            <CustomInput
              label="Test password (optional)"
              size="large"
              type="password"
              value={testPassword}
              onChange={(e: any) => setTestPassword(e?.target?.value || "")}
              helperText="Checks the directory password and that this user already exists."
            />
          </div>
          {testSteps.length > 0 && (
            <div className="col-12">
              <div className="bg-light rounded-3 p-3 border">
                {testSteps.map((step: any, index: number) => (
                  <div key={`${step.step}-${index}`} className="fs-12">
                    <span className="fw-semibold text-uppercase">{step.status}</span>
                    {" "}
                    {step.step}: {step.message}
                    {step.hint ? ` — ${step.hint}` : ""}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Bottom Action Footer Bar inside Modal */}
          <div className="col-12 mt-3">
            <div className="p-3 bg-light rounded-3 border border-light-subtle d-flex align-items-center justify-content-between flex-wrap gap-2">
              <div className="d-flex align-items-center gap-2">
                {isTestedSuccessfully ? (
                  <Tag
                    color="success"
                    className="px-3 py-1 rounded-pill border-0 fw-semibold fs-12"
                  >
                    <i className="ti ti-check me-1" />
                    Connection Verified
                  </Tag>
                ) : (
                  <span className="fs-12 text-muted d-flex align-items-center gap-1">
                    <i className="ti ti-info-circle text-primary fs-15" />
                    Test connection required to enable Save Changes button.
                  </span>
                )}
              </div>

              <div className="d-flex align-items-center gap-2 ms-auto">
                <Button
                  type="default"
                  loading={testing}
                  onClick={handleTestConnection}
                  className="d-inline-flex align-items-center gap-2 rounded-3 fw-medium"
                >
                  <i className="ti ti-plug-connected text-primary" />
                  <span>Test Connection</span>
                </Button>

                <Button
                  type="primary"
                  disabled={!isTestedSuccessfully || saving}
                  loading={saving}
                  onClick={handleSubmit}
                  className="d-inline-flex align-items-center gap-2 rounded-3 fw-medium btn-theme-primary"
                >
                  <i className="ti ti-check" />
                  <span>Save Changes</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  },
);

export default AuthProviderConfigForm;
