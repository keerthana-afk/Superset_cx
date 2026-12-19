import React, { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  setDataSidebar,
  setDataTheme,
  setPresetTheme,
  setPrimaryColor,
  resetAllMode,
  setDataLayout,
} from "../../../core/data/redux/themeSettingSlice";
import { Row, Col, Switch, Button, ColorPicker, Card, Tooltip } from "antd";
import { toast } from "react-toastify";
import {
  CheckOutlined,
  BgColorsOutlined,
  SunOutlined,
  MoonOutlined,
  ReloadOutlined,
  AppstoreOutlined,
} from "@ant-design/icons";
import type { ColorPickerProps, GetProp } from "antd";

type Color = Extract<
  GetProp<ColorPickerProps, "value">,
  string | { cleared: any }
>;

interface ThemePreset {
  id: string;
  name: string;
  subtitle: string;
  primaryColor: string;
  accentGold: string;
  sidebarColor: string;
  topbarColor: string;
  themeMode: "light" | "dark";
  previewBg: string;
}

const THEME_PRESETS: ThemePreset[] = [
  {
    id: "emerald_gold",
    name: "UAE Emerald & Gold",
    subtitle: "Classic UAE executive green with gold accents",
    primaryColor: "#0e5c44",
    accentGold: "#d4af37",
    sidebarColor: "darkgreen",
    topbarColor: "white",
    themeMode: "light",
    previewBg: "linear-gradient(135deg, #0b2920 0%, #052e23 100%)",
  },
  {
    id: "sapphire_gold",
    name: "Royal Sapphire",
    subtitle: "Deep navy blue with luminous gold accents",
    primaryColor: "#1e3a8a",
    accentGold: "#d4af37",
    sidebarColor: "royalblue",
    topbarColor: "white",
    themeMode: "light",
    previewBg: "linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)",
  },
  {
    id: "obsidian_dark",
    name: "Obsidian Dark Mode",
    subtitle: "High-contrast dark mode with glowing gold details",
    primaryColor: "#0e5c44",
    accentGold: "#f59e0b",
    sidebarColor: "darkgray",
    topbarColor: "darkaqua",
    themeMode: "dark",
    previewBg: "linear-gradient(135deg, #111827 0%, #1f2937 100%)",
  },
  {
    id: "pearl_light",
    name: "Pearl Minimal",
    subtitle: "Clean light background with subtle slate trims",
    primaryColor: "#0e5c44",
    accentGold: "#b45309",
    sidebarColor: "light",
    topbarColor: "white",
    themeMode: "light",
    previewBg: "linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)",
  },
];

const BRAND_COLOR_SWATCHES = [
  { label: "Emerald", value: "#0e5c44" },
  { label: "Sapphire", value: "#1e3a8a" },
  { label: "Indigo", value: "#4f46e5" },
  { label: "Crimson", value: "#be123c" },
  { label: "Slate", value: "#1e293b" },
];

const SIDEBAR_THEMES = [
  { key: "darkgreen", name: "Emerald Dark", color: "#0b2920" },
  { key: "royalblue", name: "Royal Blue", color: "#1e3a8a" },
  { key: "darkgray", name: "Dark Slate", color: "#1f2937" },
  { key: "primary", name: "Theme Primary", color: "var(--primary-color)" },
  { key: "light", name: "Classic Light", color: "#ffffff" },
];

const ThemeTab: React.FC = () => {
  const dispatch = useDispatch();

  const dataTheme = useSelector((state: any) => state.themeSetting.dataTheme);
  const dataSidebar = useSelector(
    (state: any) => state.themeSetting.dataSidebar,
  );
  const dataLayout = useSelector((state: any) => state.themeSetting.dataLayout);
  const activePresetId = useSelector(
    (state: any) => state.themeSetting.activePresetId || "emerald_gold",
  );
  const primaryColor = useSelector(
    (state: any) => state.themeSetting.primaryColor || "#0e5c44",
  );

  const [customColor, setCustomColor] = useState<Color>(primaryColor);
  const [formatRgb, setFormatRgb] = useState<ColorPickerProps["format"]>("hex");

  React.useEffect(() => {
    if (primaryColor) {
      setCustomColor(primaryColor);
    }
  }, [primaryColor]);

  const applyPreset = (preset: ThemePreset) => {
    dispatch(
      setPresetTheme({
        id: preset.id,
        primaryColor: preset.primaryColor,
        accentGold: preset.accentGold,
        sidebarColor: preset.sidebarColor,
        topbarColor: preset.topbarColor,
        themeMode: preset.themeMode,
      }),
    );
    setCustomColor(preset.primaryColor);
    toast.success(`Applied ${preset.name} Theme`);
  };

  const handleModeChange = (mode: "light" | "dark") => {
    dispatch(setDataTheme(mode));
    toast.info(`Switched to ${mode === "dark" ? "Dark" : "Light"} Mode`);
  };

  const handlePrimaryColorSelect = (hex: string) => {
    setCustomColor(hex);
    dispatch(setPrimaryColor(hex));
  };

  const handleColorPickerChange = (colorObj: any) => {
    const hexColor =
      typeof colorObj === "string" ? colorObj : colorObj.toHexString();
    setCustomColor(colorObj);
    dispatch(setPrimaryColor(hexColor));
  };

  const handleResetDefaults = () => {
    dispatch(resetAllMode());
    setCustomColor("#0e5c44");
    toast.success("Reset theme to default UAE Emerald & Gold");
  };

  return (
    <div className="theme-settings-container py-2">
      {/* SECTION 1: PRESET THEMES */}
      <div className="mb-4">
        <div className="d-flex align-items-center justify-content-between mb-3">
          <div>
            <h5 className="mb-1 font-weight-bold d-flex align-items-center gap-2">
              <BgColorsOutlined className="text-theme-primary" /> Preset Themes
            </h5>
            <p className="text-muted fs-13 mb-0">
              Select a pre-configured theme style
            </p>
          </div>
          <Button
            type="default"
            icon={<ReloadOutlined />}
            onClick={handleResetDefaults}
            className="d-flex align-items-center"
          >
            Reset Defaults
          </Button>
        </div>

        <Row gutter={[16, 16]}>
          {THEME_PRESETS.map((preset) => {
            const isActive = activePresetId === preset.id;
            return (
              <Col xs={24} sm={12} lg={6} key={preset.id}>
                <div
                  onClick={() => applyPreset(preset)}
                  className={`preset-card p-3 rounded-3 cursor-pointer border transition-all position-relative ${
                    isActive ? "shadow-md border-primary" : "bg-white"
                  }`}
                  style={{
                    borderColor: isActive ? "var(--primary-color)" : "#e2e8f0",
                    borderWidth: isActive ? "2px" : "1px",
                    transition: "all 0.2s ease",
                    boxShadow: isActive
                      ? "0 4px 14px rgba(0, 0, 0, 0.08)"
                      : "none",
                  }}
                >
                  {/* Preset Preview Header */}
                  <div
                    className="rounded-2 mb-3 p-2 d-flex align-items-center justify-content-between"
                    style={{ height: "48px", background: preset.previewBg }}
                  >
                    <div className="d-flex align-items-center gap-2">
                      <span
                        style={{
                          width: "18px",
                          height: "18px",
                          borderRadius: "50%",
                          backgroundColor: preset.primaryColor,
                          border: "2px solid #ffffff",
                        }}
                      />
                      <span
                        style={{
                          width: "18px",
                          height: "18px",
                          borderRadius: "50%",
                          backgroundColor: preset.accentGold,
                          border: "2px solid #ffffff",
                        }}
                      />
                    </div>

                    {isActive && (
                      <span
                        className="badge rounded-circle p-1 d-flex align-items-center justify-content-center text-white bg-theme-primary"
                        style={{
                          width: "22px",
                          height: "22px",
                        }}
                      >
                        <CheckOutlined style={{ fontSize: "11px" }} />
                      </span>
                    )}
                  </div>

                  <h6 className="mb-1 font-weight-semibold fs-14">
                    {preset.name}
                  </h6>
                  <p className="text-muted fs-12 mb-0 line-clamp-2">
                    {preset.subtitle}
                  </p>
                </div>
              </Col>
            );
          })}
        </Row>
      </div>

      {/* SECTION 2: DETAILED CUSTOMIZER */}
      <Row gutter={[20, 20]}>
        {/* CARD 1: COLOR MODE & ACCENT */}
        <Col xs={24} lg={12}>
          <Card className="shadow-sm border-0 rounded-3">
            <h6 className="font-weight-bold mb-3 d-flex align-items-center gap-2 fs-15">
              <SunOutlined className="text-theme-primary" /> Color Mode & Accent
              Color
            </h6>

            {/* Display Mode */}
            <div className="mb-4">
              <label className="form-label text-muted fs-12 font-weight-medium mb-2 d-block">
                Appearance Mode
              </label>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  onClick={() => handleModeChange("light")}
                  className="btn btn-sm flex-fill py-1 px-2 fs-12 d-flex align-items-center justify-content-center gap-2 transition-all"
                  style={{
                    backgroundColor:
                      dataTheme === "light"
                        ? "var(--primary-color)"
                        : "#ffffff",
                    borderColor:
                      dataTheme === "light"
                        ? "var(--primary-color)"
                        : "#cbd5e1",
                    color: dataTheme === "light" ? "#ffffff" : "#334155",
                    fontWeight: dataTheme === "light" ? 600 : 400,
                    borderRadius: "6px",
                    boxShadow:
                      dataTheme === "light"
                        ? "0 2px 8px rgba(0, 0, 0, 0.12)"
                        : "none",
                  }}
                >
                  <SunOutlined /> Light Mode
                </button>

                <button
                  type="button"
                  onClick={() => handleModeChange("dark")}
                  className="btn btn-sm flex-fill py-1 px-2 fs-12 d-flex align-items-center justify-content-center gap-2 transition-all"
                  style={{
                    backgroundColor:
                      dataTheme === "dark" ? "var(--primary-color)" : "#ffffff",
                    borderColor:
                      dataTheme === "dark" ? "var(--primary-color)" : "#cbd5e1",
                    color: dataTheme === "dark" ? "#ffffff" : "#334155",
                    fontWeight: dataTheme === "dark" ? 600 : 400,
                    borderRadius: "6px",
                    boxShadow:
                      dataTheme === "dark"
                        ? "0 2px 8px rgba(0, 0, 0, 0.12)"
                        : "none",
                  }}
                >
                  <MoonOutlined /> Dark Mode
                </button>
              </div>
            </div>

            {/* Primary Accent Color */}
            <div>
              <label className="form-label text-muted fs-12 font-weight-medium mb-2 d-block">
                Primary Brand Color
              </label>
              <div className="d-flex align-items-center gap-2 flex-wrap mb-3">
                {BRAND_COLOR_SWATCHES.map((swatch) => (
                  <Tooltip title={swatch.label} key={swatch.value}>
                    <button
                      type="button"
                      onClick={() => handlePrimaryColorSelect(swatch.value)}
                      className="btn p-0 rounded-circle border transition-all position-relative d-flex align-items-center justify-content-center"
                      style={{
                        width: "32px",
                        height: "32px",
                        backgroundColor: swatch.value,
                        borderColor:
                          primaryColor === swatch.value
                            ? "#d4af37"
                            : "transparent",
                        borderWidth:
                          primaryColor === swatch.value ? "2px" : "1px",
                        boxShadow:
                          primaryColor === swatch.value
                            ? "0 0 0 2px rgba(212, 175, 55, 0.4)"
                            : "none",
                      }}
                    >
                      {primaryColor === swatch.value && (
                        <CheckOutlined
                          style={{ color: "#ffffff", fontSize: "12px" }}
                        />
                      )}
                    </button>
                  </Tooltip>
                ))}

                <div className="d-flex align-items-center gap-2 ms-2">
                  <ColorPicker
                    format={formatRgb}
                    value={customColor}
                    onChange={handleColorPickerChange}
                    onFormatChange={setFormatRgb}
                    size="middle"
                  />
                  <span className="fs-12 text-muted">Custom Color</span>
                </div>
              </div>
            </div>
          </Card>
        </Col>

        {/* CARD 2: SIDEBAR & NAVIGATION */}
        <Col xs={24} lg={12}>
          <Card className="shadow-sm border-0 rounded-3">
            <h6 className="font-weight-bold mb-3 d-flex align-items-center gap-2 fs-15">
              <AppstoreOutlined className="text-theme-primary" /> Sidebar &
              Layout Style
            </h6>

            {/* Sidebar Theme Swatches */}
            <div className="mb-4">
              <label className="form-label text-muted fs-12 font-weight-medium mb-2 d-block">
                Sidebar Theme
              </label>
              <div className="d-flex align-items-center gap-2 flex-wrap">
                {SIDEBAR_THEMES.map((sb) => {
                  const isSelected = dataSidebar === sb.key;
                  return (
                    <button
                      key={sb.key}
                      type="button"
                      onClick={() => {
                        dispatch(setDataSidebar(sb.key));
                        toast.info(`Sidebar set to ${sb.name}`);
                      }}
                      className="btn d-flex align-items-center gap-2 px-3 py-2 border transition-all"
                      style={{
                        borderRadius: "8px",
                        backgroundColor: isSelected
                          ? "rgba(var(--primary-rgb), 0.08)"
                          : "#ffffff",
                        borderColor: isSelected
                          ? "var(--primary-color)"
                          : "#cbd5e1",
                        borderWidth: isSelected ? "2px" : "1px",
                        fontWeight: isSelected ? 600 : 400,
                        boxShadow: isSelected
                          ? "0 2px 6px rgba(0, 0, 0, 0.06)"
                          : "none",
                      }}
                    >
                      <span
                        style={{
                          width: "14px",
                          height: "14px",
                          borderRadius: "50%",
                          backgroundColor: sb.color,
                          border: "1px solid #cbd5e1",
                        }}
                      />
                      <span className="fs-13 font-weight-medium">
                        {sb.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Compact Mini Sidebar Toggle */}
            <div className="d-flex align-items-center justify-content-between p-3 rounded-2 bg-light border">
              <div>
                <div className="font-weight-semibold fs-13 text-dark">
                  Compact Mini Sidebar
                </div>
                <div className="text-muted fs-12">
                  Collapse sidebar into icon layout by default
                </div>
              </div>
              <Switch
                checked={dataLayout === "mini"}
                onChange={(checked) => {
                  const layout = checked ? "mini" : "default";
                  dispatch(setDataLayout(layout));
                  toast.info(
                    `Sidebar layout set to ${checked ? "Compact Mini" : "Expanded"}`,
                  );
                }}
              />
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default ThemeTab;
