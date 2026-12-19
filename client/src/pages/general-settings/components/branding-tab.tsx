import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useMutation, useQuery } from "@apollo/client";
import {
  Card,
  Spin,
  Typography,
  Button,
  Space,
  Row,
  Col,
  Image,
  Tooltip,
  Switch,
} from "antd";
import {
  SaveOutlined,
  ReloadOutlined,
  UploadOutlined,
  PictureOutlined,
  DeleteOutlined,
} from "@ant-design/icons";
import { toast } from "react-toastify";
import { useSelector, useDispatch } from "react-redux";
import { setBranding } from "../../../core/data/redux/themeSettingSlice";
import CustomInput from "../../../common/input";
import { convertFileToBase64 } from "../../../utils/common-function";
import {
  GET_GENERAL_SETTINGS,
  UPSERT_GENERAL_SETTING,
  UPLOAD_WORKSPACE_LOGO,
  DELETE_WORKSPACE_LOGO,
} from "../../../core/data/queries/general-settings";
import { permissionSchema } from "../../../core/data/constants";
import { RootState } from "../../../core/data/redux/store";

const { Text } = Typography;

interface BrandingConfig {
  app_title: string;
  app_logo: string;
  app_favicon: string;
  show_title: boolean;
  footer_text: string;
  footer_company_name: string;
  footer_company_url: string;
  show_footer: boolean;
}

const DEFAULT_CONFIG: BrandingConfig = {
  app_title: "",
  app_logo: "",
  app_favicon: "",
  show_title: true,
  footer_text: "Copyright 2026 Designed & Developed By",
  footer_company_name: "Agnoshin",
  footer_company_url: "",
  show_footer: true,
};

const getResolvedPath = (pathStr?: string | null) => {
  if (!pathStr) return "";
  if (
    pathStr.startsWith("http://") ||
    pathStr.startsWith("https://") ||
    pathStr.startsWith("data:")
  ) {
    return pathStr;
  }
  const apiBase = (
    import.meta.env.VITE_API_BASE_URL || "http://localhost:3002"
  ).replace(/\/graphql\/?$/, "");
  const cleanPath = pathStr.startsWith("/") ? pathStr : `/${pathStr}`;
  return `${apiBase}${cleanPath}`;
};

const BrandingTab: React.FC = () => {
  const dispatch = useDispatch();
  const permissions = useSelector(
    (state: RootState) => state.auth.permissions || [],
  );
  const canEdit = permissions?.includes(
    permissionSchema?.UPDATE_GENERAL_SETTINGS,
  );

  const [hasChanges, setHasChanges] = useState(false);
  const [localConfig, setLocalConfig] =
    useState<BrandingConfig>(DEFAULT_CONFIG);
  const [originalConfig, setOriginalConfig] =
    useState<BrandingConfig>(DEFAULT_CONFIG);

  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [faviconPreview, setFaviconPreview] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingFavicon, setUploadingFavicon] = useState(false);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);

  const { data, loading, refetch } = useQuery(GET_GENERAL_SETTINGS, {
    variables: { type: "APPLICATION_BRANDING" },
    fetchPolicy: "network-only",
    onCompleted: (resData) => {
      let loadedConfig: BrandingConfig = { ...DEFAULT_CONFIG };

      if (resData?.generalSettings && resData.generalSettings.length > 0) {
        const configItem = resData.generalSettings.find(
          (s: any) => s.field === "config",
        );
        if (configItem && configItem.value) {
          try {
            const parsed = JSON.parse(configItem.value);
            loadedConfig = {
              app_title: parsed.app_title || "",
              app_logo: parsed.app_logo || "",
              app_favicon: parsed.app_favicon || "",
              show_title:
                parsed.show_title !== undefined ? parsed.show_title : true,
              footer_text:
                parsed.footer_text !== undefined
                  ? parsed.footer_text
                  : "Copyright 2026 Designed & Developed By",
              footer_company_name:
                parsed.footer_company_name !== undefined
                  ? parsed.footer_company_name
                  : "Agnoshin",
              footer_company_url: parsed.footer_company_url || "",
              show_footer:
                parsed.show_footer !== undefined ? parsed.show_footer : true,
            };
          } catch {
            // parsing error fallback
          }
        } else {
          // Check individual key-value pairs
          resData.generalSettings.forEach((item: any) => {
            if (item.field === "app_title") loadedConfig.app_title = item.value;
            if (item.field === "app_logo") loadedConfig.app_logo = item.value;
            if (item.field === "app_favicon")
              loadedConfig.app_favicon = item.value;
            if (item.field === "show_title")
              loadedConfig.show_title = item.value === "true";
            if (item.field === "footer_text")
              loadedConfig.footer_text = item.value;
            if (item.field === "footer_company_name")
              loadedConfig.footer_company_name = item.value;
            if (item.field === "footer_company_url")
              loadedConfig.footer_company_url = item.value;
            if (item.field === "show_footer")
              loadedConfig.show_footer = item.value === "true";
          });
        }
      }

      setLocalConfig(loadedConfig);
      setOriginalConfig(loadedConfig);
      dispatch(setBranding(loadedConfig));

      if (loadedConfig.app_logo) {
        setLogoPreview(getResolvedPath(loadedConfig.app_logo));
      } else {
        setLogoPreview(null);
      }

      if (loadedConfig.app_favicon) {
        setFaviconPreview(getResolvedPath(loadedConfig.app_favicon));
      } else {
        setFaviconPreview(null);
      }
    },
  });

  const [upsertSetting, { loading: saving }] = useMutation(
    UPSERT_GENERAL_SETTING,
    {
      onCompleted: () => {
        toast.success("Application branding settings saved successfully!");
        setHasChanges(false);
        setOriginalConfig({ ...localConfig });
        refetch();
      },
      onError: (error) => {
        toast.error(`Failed to save settings: ${error.message}`);
      },
    },
  );

  const [uploadLogoMutation] = useMutation(UPLOAD_WORKSPACE_LOGO);
  const [deleteLogoMutation] = useMutation(DELETE_WORKSPACE_LOGO);

  const handleConfigChange = useCallback(
    (field: keyof BrandingConfig, value: any) => {
      setLocalConfig((prev) => {
        const updated = { ...prev, [field]: value };
        return updated;
      });
    },
    [],
  );

  useEffect(() => {
    const isDifferent =
      localConfig.app_title !== originalConfig.app_title ||
      localConfig.app_logo !== originalConfig.app_logo ||
      localConfig.app_favicon !== originalConfig.app_favicon ||
      localConfig.show_title !== originalConfig.show_title ||
      localConfig.footer_text !== originalConfig.footer_text ||
      localConfig.footer_company_name !== originalConfig.footer_company_name ||
      localConfig.footer_company_url !== originalConfig.footer_company_url ||
      localConfig.show_footer !== originalConfig.show_footer;

    setHasChanges(isDifferent);
  }, [localConfig, originalConfig]);

  const handleLogoUpload = useCallback(
    async (file: File) => {
      const validTypes = [
        "image/png",
        "image/jpeg",
        "image/jpg",
        "image/svg+xml",
        "image/webp",
      ];
      if (!validTypes.includes(file.type)) {
        toast.error("Invalid file type. Please upload PNG, JPG, SVG, or WebP.");
        return;
      }

      if (file.size > 2 * 1024 * 1024) {
        toast.error("File size must be less than 2MB.");
        return;
      }

      setUploadingLogo(true);
      try {
        const base64 = (await convertFileToBase64(file)) as string;

        if (localConfig.app_logo) {
          try {
            await deleteLogoMutation({
              variables: { file_url: localConfig.app_logo },
            });
          } catch {
            // Ignore missing file errors
          }
        }

        const res = await uploadLogoMutation({
          variables: {
            file_name: file.name,
            base64,
            content_type: file.type,
          },
        });

        if (res.data?.uploadWorkspaceLogo?.success) {
          const newPath = res.data.uploadWorkspaceLogo.path;
          handleConfigChange("app_logo", newPath);
          setLogoPreview(getResolvedPath(newPath));
          toast.success("Logo uploaded successfully");
        } else {
          toast.error("Failed to upload logo");
        }
      } catch (err: any) {
        toast.error(`Logo upload error: ${err.message}`);
      } finally {
        setUploadingLogo(false);
      }
    },
    [
      localConfig.app_logo,
      uploadLogoMutation,
      deleteLogoMutation,
      handleConfigChange,
    ],
  );

  const handleRemoveLogo = useCallback(async () => {
    if (localConfig.app_logo) {
      try {
        await deleteLogoMutation({
          variables: { file_url: localConfig.app_logo },
        });
      } catch {
        // Ignore errors
      }
    }
    handleConfigChange("app_logo", "");
    setLogoPreview(null);
    toast.success("Logo removed");
  }, [localConfig.app_logo, deleteLogoMutation, handleConfigChange]);

  const handleFaviconUpload = useCallback(
    async (file: File) => {
      setUploadingFavicon(true);
      try {
        const base64 = (await convertFileToBase64(file)) as string;

        if (localConfig.app_favicon) {
          try {
            await deleteLogoMutation({
              variables: { file_url: localConfig.app_favicon },
            });
          } catch {
            // Ignore missing file errors
          }
        }

        const res = await uploadLogoMutation({
          variables: {
            file_name: `favicon_${file.name}`,
            base64,
            content_type: file.type,
          },
        });

        if (res.data?.uploadWorkspaceLogo?.success) {
          const newPath = res.data.uploadWorkspaceLogo.path;
          handleConfigChange("app_favicon", newPath);
          setFaviconPreview(getResolvedPath(newPath));
          toast.success("Favicon uploaded successfully");
        } else {
          toast.error("Failed to upload favicon");
        }
      } catch (err: any) {
        toast.error(`Favicon upload error: ${err.message}`);
      } finally {
        setUploadingFavicon(false);
      }
    },
    [
      localConfig.app_favicon,
      uploadLogoMutation,
      deleteLogoMutation,
      handleConfigChange,
    ],
  );

  const handleRemoveFavicon = useCallback(async () => {
    if (localConfig.app_favicon) {
      try {
        await deleteLogoMutation({
          variables: { file_url: localConfig.app_favicon },
        });
      } catch {
        // Ignore errors
      }
    }
    handleConfigChange("app_favicon", "");
    setFaviconPreview(null);
    toast.success("Favicon removed");
  }, [localConfig.app_favicon, deleteLogoMutation, handleConfigChange]);

  const handleSave = useCallback(async () => {
    await upsertSetting({
      variables: {
        type: "APPLICATION_BRANDING",
        field: "config",
        value: JSON.stringify(localConfig),
      },
    });
    dispatch(setBranding(localConfig));
    if (localConfig.app_title) {
      document.title = localConfig.app_title;
    }
    const faviconUrl = getResolvedPath(
      localConfig.app_favicon || localConfig.app_logo,
    );
    if (faviconUrl) {
      const link: HTMLLinkElement | null =
        document.querySelector("link[rel*='icon']");
      if (link) {
        link.href = faviconUrl;
      } else {
        const newLink = document.createElement("link");
        newLink.rel = "icon";
        newLink.href = faviconUrl;
        document.head.appendChild(newLink);
      }
    }
  }, [localConfig, upsertSetting, dispatch]);

  const handleReset = useCallback(() => {
    setLocalConfig({ ...originalConfig });
    setHasChanges(false);
    setLogoPreview(getResolvedPath(originalConfig.app_logo));
    setFaviconPreview(getResolvedPath(originalConfig.app_favicon));
    toast.info("Changes discarded");
  }, [originalConfig]);

  return (
    <Spin spinning={loading} tip="Loading Application Branding...">
      <div className="card mb-4">
        {/* Card Header */}
        <div className="card-header bg-white p-4 border-bottom border-light d-flex align-items-center justify-content-between flex-wrap gap-3">
          <div className="d-flex align-items-center gap-3">
            <div className="rounded-3 p-3 d-flex align-items-center justify-content-center flex-shrink-0 bg-theme-transparent text-theme-primary header-icon-box fs-24">
              <i className="ti ti-brand-abstract fs-24" />
            </div>
            <div>
              <h4 className="fw-bold text-dark mb-0 fs-18">
                Application Branding
              </h4>
              <p className="text-muted fs-13 mb-0 mt-1">
                Customize your application logo, favicon icon, and header
                display title.
              </p>
            </div>
          </div>

          {canEdit && (
            <Space className="d-flex align-items-center gap-2">
              {hasChanges && (
                <Button
                  icon={<ReloadOutlined />}
                  onClick={handleReset}
                  disabled={saving}
                  className="rounded-3"
                >
                  Discard Changes
                </Button>
              )}
              <Button
                type="primary"
                icon={<SaveOutlined />}
                onClick={handleSave}
                loading={saving}
                disabled={!hasChanges}
                className="btn-theme-primary rounded-3 shadow-sm"
              >
                Save Changes
              </Button>
            </Space>
          )}
        </div>

        {/* Card Body */}
        <div className="card-body p-4 bg-light-subtle">
          {/* CSS Grid: auto-fit ensures boxes NEVER overflow — 3 per row on large, 2 on medium, 1 on small */}
          <Row gutter={[24, 24]} align="stretch">
            {/* ── Logo Upload ── */}
            <Col xs={24} md={12} lg={8} style={{ display: "flex" }}>
              <div className="bg-white p-4 rounded-4 border border-light-subtle shadow-sm d-flex flex-column justify-content-between" style={{ width: "100%" }}>
                <div>
                  <div className="d-flex align-items-center justify-content-between mb-3" style={{ width: "100%" }}>
                    <label className="fs-13 fw-semibold text-dark mb-0">
                      Application Logo
                    </label>
                  </div>
                  <div
                    className="position-relative rounded-4 border-2 border-dashed d-flex align-items-center justify-content-center overflow-hidden bg-light transition-all group cursor-pointer"
                    style={{
                      width: "100%",
                      height: "140px",
                      borderColor: "#cbd5e1",
                      backgroundColor: "#f8fafc",
                    }}
                    onClick={() => {
                      if (canEdit && !saving && !uploadingLogo) {
                        logoInputRef.current?.click();
                      }
                    }}
                  >
                    {logoPreview ? (
                      <>
                        <Image
                          src={logoPreview}
                          alt="Application Logo"
                          preview={false}
                          className="max-w-full max-h-full object-contain p-3"
                          style={{ maxHeight: "110px" }}
                          fallback="data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgdmlld0JveD0iMCAwIDEwMCAxMDAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjEwMCIgaGVpZ2h0PSIxMDAiIGZpbGw9IiNGM0Y0RjYiLz48dGV4dCB4PSI1MCIgeT0iNTAiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGR5PSIuM2VtIiBmb250LWZhbWlseT0ic2Fucy1zZXJpZiIgZm9udC1zaXplPSIxNCIgZmlsbD0iIzlDQTNCOCI+Tm8gTG9nbzwvdGV4dD48L3N2Zz4="
                        />
                        {canEdit && (
                          <div
                            className="position-absolute inset-0 bg-dark bg-opacity-50 opacity-0 group-hover:opacity-100 transition-all d-flex align-items-center justify-content-center gap-2 rounded-4"
                            style={{ top: 0, bottom: 0, left: 0, right: 0 }}
                          >
                            <Tooltip title="Change Logo">
                              <Button
                                type="primary"
                                shape="circle"
                                size="small"
                                icon={<UploadOutlined />}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  logoInputRef.current?.click();
                                }}
                              />
                            </Tooltip>
                            <Tooltip title="Remove Logo">
                              <Button
                                danger
                                type="primary"
                                shape="circle"
                                size="small"
                                icon={<DeleteOutlined />}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemoveLogo();
                                }}
                              />
                            </Tooltip>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="d-flex flex-column align-items-center gap-2 p-3 text-muted">
                        <PictureOutlined style={{ fontSize: "32px" }} />
                        <Text className="text-xs text-muted">
                          {uploadingLogo ? "Uploading..." : "Click to upload logo"}
                        </Text>
                      </div>
                    )}
                  </div>
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/jpg,image/svg+xml,image/webp"
                    className="d-none"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleLogoUpload(file);
                      e.target.value = "";
                    }}
                  />
                </div>
                <div className="mt-3 text-center" style={{ width: "100%" }}>
                  <span className="fs-12 text-muted d-block">
                    PNG, JPG, SVG or WebP. Max 2MB.
                  </span>
                </div>
              </div>
            </Col>

            {/* ── Favicon Upload ── */}
            <Col xs={24} md={12} lg={8} style={{ display: "flex" }}>
              <div className="bg-white p-4 rounded-4 border border-light-subtle shadow-sm d-flex flex-column justify-content-between" style={{ width: "100%" }}>
                <div>
                  <div className="d-flex align-items-center justify-content-between mb-3" style={{ width: "100%" }}>
                    <label className="fs-13 fw-semibold text-dark mb-0">
                      Application Favicon
                    </label>
                  </div>
                  <div
                    className="position-relative rounded-4 border-2 border-dashed d-flex align-items-center justify-content-center overflow-hidden bg-light transition-all group cursor-pointer"
                    style={{
                      width: "100%",
                      height: "140px",
                      borderColor: "#cbd5e1",
                      backgroundColor: "#f8fafc",
                    }}
                    onClick={() => {
                      if (canEdit && !saving && !uploadingFavicon) {
                        faviconInputRef.current?.click();
                      }
                    }}
                  >
                    {faviconPreview ? (
                      <>
                        <Image
                          src={faviconPreview}
                          alt="Application Favicon"
                          preview={false}
                          className="max-w-full max-h-full object-contain p-2"
                          style={{ maxHeight: "80px" }}
                        />
                        {canEdit && (
                          <div
                            className="position-absolute inset-0 bg-dark bg-opacity-50 opacity-0 group-hover:opacity-100 transition-all d-flex align-items-center justify-content-center gap-2 rounded-4"
                            style={{ top: 0, bottom: 0, left: 0, right: 0 }}
                          >
                            <Tooltip title="Change Favicon">
                              <Button
                                type="primary"
                                shape="circle"
                                size="small"
                                icon={<UploadOutlined />}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  faviconInputRef.current?.click();
                                }}
                              />
                            </Tooltip>
                            <Tooltip title="Remove Favicon">
                              <Button
                                danger
                                type="primary"
                                shape="circle"
                                size="small"
                                icon={<DeleteOutlined />}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemoveFavicon();
                                }}
                              />
                            </Tooltip>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="d-flex flex-column align-items-center gap-2 p-2 text-muted">
                        <PictureOutlined style={{ fontSize: "28px" }} />
                        <Text className="text-xs text-muted">
                          {uploadingFavicon ? "Uploading..." : "Upload Favicon"}
                        </Text>
                      </div>
                    )}
                  </div>
                  <input
                    ref={faviconInputRef}
                    type="file"
                    accept="image/png,image/x-icon,image/vnd.microsoft.icon,image/svg+xml"
                    className="d-none"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFaviconUpload(file);
                      e.target.value = "";
                    }}
                  />
                </div>
                <div className="mt-3 text-center" style={{ width: "100%" }}>
                  <span className="fs-12 text-muted d-block">
                    Recommended: 32x32px or 64x64px.
                  </span>
                </div>
              </div>
            </Col>

            {/* ── Application Title ── */}
            <Col xs={24} md={12} lg={8} style={{ display: "flex" }}>
              <div className="bg-white p-4 rounded-4 border border-light-subtle shadow-sm d-flex flex-column justify-content-between" style={{ width: "100%" }}>
                <div>
                  <div
                    className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3" style={{ width: "100%" }}
                  >
                    <label className="fs-13 fw-semibold text-dark mb-0">
                      Application Title
                    </label>
                    <div className="d-flex align-items-center gap-2">
                      <span className="fs-12 text-muted">Show Title</span>
                      <Switch
                        size="small"
                        checked={localConfig.show_title}
                        onChange={(checked) =>
                          handleConfigChange("show_title", checked)
                        }
                        disabled={saving || !canEdit}
                      />
                    </div>
                  </div>
                  <div
                    className="rounded-4 border border-light-subtle d-flex flex-column justify-content-center p-3 bg-light-subtle"
                    style={{ width: "100%", height: "140px", backgroundColor: "#f8fafc" }}
                  >
                    <CustomInput
                      placeholder="Enter your application title"
                      value={localConfig.app_title}
                      onChange={(e: any) =>
                        handleConfigChange("app_title", e.target.value)
                      }
                      disabled={saving || !canEdit}
                    />
                  </div>
                </div>
                <div className="mt-3 text-center" style={{ width: "100%" }}>
                  <span className="fs-12 text-muted d-block">
                    This title will be displayed in the application header.
                  </span>
                </div>
              </div>
            </Col>
          </Row>

          {/* Footer & Copyright Section */}
          <Row gutter={[24, 24]} align="top" className="mt-4">
            <Col xs={24}>
              <div className="bg-white p-4 rounded-4 border border-light-subtle shadow-sm">
                <div className="d-flex align-items-center justify-content-between mb-4 border-bottom pb-3">
                  <div>
                    <h5 className="fs-15 fw-bold text-dark mb-0">
                      Footer &amp; Copyright Branding
                    </h5>
                    <span className="fs-12 text-muted">
                      Customize the copyright notice, developer attribution, and
                      link displayed in the application footer.
                    </span>
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    <span className="fs-12 text-muted">Show Footer</span>
                    <Switch
                      size="small"
                      checked={localConfig.show_footer}
                      onChange={(checked) =>
                        handleConfigChange("show_footer", checked)
                      }
                      disabled={saving || !canEdit}
                    />
                  </div>
                </div>

                <Row gutter={[16, 16]}>
                  <Col xs={24} md={10}>
                    <label className="fs-13 fw-semibold text-dark mb-1 d-block">
                      Footer Text / Copyright Notice
                    </label>
                    <CustomInput
                      placeholder="e.g. Copyright 2026 Designed & Developed By"
                      value={localConfig.footer_text}
                      onChange={(e: any) =>
                        handleConfigChange("footer_text", e.target.value)
                      }
                      disabled={saving || !canEdit}
                    />
                  </Col>
                  <Col xs={24} md={7}>
                    <label className="fs-13 fw-semibold text-dark mb-1 d-block">
                      Company / Organization Name
                    </label>
                    <CustomInput
                      placeholder="e.g. Agnoshin"
                      value={localConfig.footer_company_name}
                      onChange={(e: any) =>
                        handleConfigChange(
                          "footer_company_name",
                          e.target.value,
                        )
                      }
                      disabled={saving || !canEdit}
                    />
                  </Col>
                  <Col xs={24} md={7}>
                    <label className="fs-13 fw-semibold text-dark mb-1 d-block">
                      Company Link URL (Optional)
                    </label>
                    <CustomInput
                      placeholder="e.g. https://agnoshin.com"
                      value={localConfig.footer_company_url}
                      onChange={(e: any) =>
                        handleConfigChange("footer_company_url", e.target.value)
                      }
                      disabled={saving || !canEdit}
                    />
                  </Col>
                </Row>
              </div>
            </Col>
          </Row>
        </div>

        {/* Card Footer */}
        {hasChanges && (
          <div className="card-footer bg-white p-3 px-4 border-top border-light d-flex align-items-center justify-content-between flex-wrap gap-2">
            <span className="fs-13 text-primary fw-medium d-flex align-items-center gap-2">
              <i className="ti ti-info-circle fs-16" />
              You have unsaved branding changes. Click "Save Changes" to apply.
            </span>
          </div>
        )}
      </div>
    </Spin>
  );
};

export default BrandingTab;
