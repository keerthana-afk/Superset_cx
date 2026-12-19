import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  resetAllMode,
  setDataColor,
  setDataColorAll,
  setDataSidebar,
  setDataSidebarAll,
  setDataSidebarBg,
  setDataTheme,
  setDataTopbarAll,
  setDataTopBarColorAll,
  setTopBarColor,
  setPresetTheme,
  setDataLayout,
} from "../../data/redux/themeSettingSlice";
import { Link, useNavigate } from "react-router-dom";
import { ColorPicker, Button, Tag, Divider, Switch } from "antd";
import type { ColorPickerProps, GetProp } from "antd";
import { all_routes } from "../../../feature-module/router/all_routes";
import { CheckOutlined } from "@ant-design/icons";

type Color = Extract<
  GetProp<ColorPickerProps, "value">,
  string | { cleared: any }
>;

interface ThemePreset {
  id: string;
  name: string;
  primaryColor: string;
  accentGold: string;
  sidebarColor: string;
  topbarColor: string;
  themeMode: "light" | "dark";
  previewBg: string;
}

const PRESET_THEMES: ThemePreset[] = [
  {
    id: "emerald_gold",
    name: "UAE Emerald & Gold",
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
    primaryColor: "#1e3a8a",
    accentGold: "#d4af37",
    sidebarColor: "royalblue",
    topbarColor: "white",
    themeMode: "light",
    previewBg: "linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)",
  },
  {
    id: "obsidian_dark",
    name: "Obsidian Dark",
    primaryColor: "#0e5c44",
    accentGold: "#f59e0b",
    sidebarColor: "darkgray",
    topbarColor: "darkaqua",
    themeMode: "dark",
    previewBg: "linear-gradient(135deg, #111827 0%, #1f2937 100%)",
  },
  {
    id: "pearl_light",
    name: "Pearl Light",
    primaryColor: "#0e5c44",
    accentGold: "#b45309",
    sidebarColor: "light",
    topbarColor: "white",
    themeMode: "light",
    previewBg: "linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)",
  },
];

const ThemeSettings = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const dataLayout = useSelector((state: any) => state.themeSetting.dataLayout);
  const dataWidth = useSelector((state: any) => state.themeSetting.dataWidth);
  const dataCard = useSelector((state: any) => state.themeSetting.dataCard);
  const dataTopBar = useSelector((state: any) => state.themeSetting.dataTopBar);
  const dataTopBarColor = useSelector(
    (state: any) => state.themeSetting.dataTopBarColor,
  );
  const dataTheme = useSelector((state: any) => state.themeSetting.dataTheme);
  const dataSidebarAll = useSelector(
    (state: any) => state.themeSetting.dataSidebarAll,
  );
  const dataColorAll = useSelector(
    (state: any) => state.themeSetting.dataColorAll,
  );
  const dataSidebar = useSelector(
    (state: any) => state.themeSetting.dataSidebar,
  );
  const dataSidebarBg = useSelector(
    (state: any) => state.themeSetting.dataSidebarBg,
  );
  const dataTopbarBg = useSelector(
    (state: any) => state.themeSetting.dataTopbarBg,
  );
  const dataColor = useSelector((state: any) => state.themeSetting.dataColor);
  const dataLoader = useSelector((state: any) => state.themeSetting.dataLoader);

  const activePresetId = useSelector(
    (state: any) => state.themeSetting.activePresetId || "emerald_gold",
  );

  const [colorRgb4, setColorRgb4] = useState<Color>(`rgb(${dataColorAll})`);
  const [formatRgb, setFormatRgb] = useState<ColorPickerProps["format"]>("rgb");

  const rgbString4 = React.useMemo(
    () =>
      typeof colorRgb4 === "string" ? colorRgb4 : colorRgb4?.toRgbString(),
    [colorRgb4],
  );

  useEffect(() => {
    dispatch(setDataColorAll(rgbString4.replace(/rgb\(|\)/g, "").trim()));
  }, [dispatch, rgbString4]);

  const applyPresetTheme = (preset: ThemePreset) => {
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
  };

  const handleReset = () => {
    dispatch(resetAllMode());
  };

  useEffect(() => {
    document.documentElement.setAttribute("data-layout", dataLayout);
    document.documentElement.setAttribute("data-width", dataWidth);
    document.documentElement.setAttribute("data-card", dataCard);
    document.documentElement.setAttribute("data-sidebar", dataSidebar);
    document.documentElement.setAttribute("data-theme", dataTheme);
    document.documentElement.setAttribute("data-topbar", dataTopBar);
    document.documentElement.setAttribute("data-topbarcolor", dataTopBarColor);
    document.documentElement.setAttribute("data-color", dataColor);
    document.documentElement.setAttribute("data-loader", dataLoader);
    document.body.setAttribute("data-sidebarbg", dataSidebarBg);
    document.body.setAttribute("data-topbarbg", dataTopbarBg);
  }, [
    dataLayout,
    dataWidth,
    dataSidebar,
    dataTheme,
    dataSidebarBg,
    dataTopBarColor,
    dataTopBar,
    dataTopbarBg,
    dataColor,
    dataLoader,
    dataCard,
  ]);

  return (
    <>
      <div className="sidebar-contact">
        <div
          className="toggle-theme"
          data-bs-toggle="offcanvas"
          data-bs-target="#theme-setting"
          title="Open Theme Settings"
        >
          <i className="fa fa-cog fa-w-16 fa-spin" />
        </div>
      </div>

      <div
        className="sidebar-themesettings offcanvas offcanvas-end"
        id="theme-setting"
        style={{ width: "380px" }}
      >
        <div className="offcanvas-header d-flex align-items-center justify-content-between">
          <div>
            <h4 className="mb-1 font-weight-bold d-flex align-items-center gap-2">
              <span className="sparkle-icon">✦</span> Theme Customizer
            </h4>
            <p className="fs-12 mb-0">Quickly change theme & appearance</p>
          </div>
          <Link
            to="#"
            className="custom-btn-close d-flex align-items-center justify-content-center"
            data-bs-dismiss="offcanvas"
          >
            <i className="ti ti-x fs-18" />
          </Link>
        </div>

        <div className="themesettings-inner offcanvas-body p-3">
          {/* Quick Preset Themes */}
          <div className="mb-4">
            <h6 className="section-title">Preset Themes</h6>
            <div className="row g-2">
              {PRESET_THEMES.map((preset) => {
                const isActive = activePresetId === preset.id;
                return (
                  <div className="col-6" key={preset.id}>
                    <div
                      onClick={() => applyPresetTheme(preset)}
                      className={`preset-card-item ${isActive ? "active" : ""}`}
                    >
                      <div
                        className="preset-preview-box"
                        style={{ background: preset.previewBg }}
                      >
                        {isActive && (
                          <span
                            className="badge bg-gold text-white rounded-circle p-1 d-flex align-items-center justify-content-center"
                            style={{ width: "18px", height: "18px" }}
                          >
                            <CheckOutlined style={{ fontSize: "10px" }} />
                          </span>
                        )}
                      </div>
                      <div className="preset-title">{preset.name}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <Divider className="my-3" />

          {/* Color Mode */}
          <div className="mb-4">
            <h6 className="section-title">Color Mode</h6>
            <div className="d-flex gap-2" style={{ width: "100%" }}>
              <div className="flex-grow-1" style={{ flex: 1 }}>
                <button
                  type="button"
                  onClick={() => {
                    dispatch(setDataTheme("light"));
                  }}
                  className={`btn btn-sm py-1.5 fs-12 d-flex align-items-center justify-content-center gap-2 btn-mode-select ${dataTheme === "light" ? "active" : ""}`}
                  style={{
                    width: "100%",
                    ...(dataTheme === "light"
                      ? {
                          backgroundColor: "var(--primary-color)",
                          borderColor: "var(--primary-color)",
                          color: "#ffffff",
                        }
                      : {})
                  }}
                >
                  <i className="ti ti-sun-filled" /> Light
                </button>
              </div>
              <div className="flex-grow-1" style={{ flex: 1 }}>
                <button
                  type="button"
                  onClick={() => {
                    dispatch(setDataTheme("dark"));
                  }}
                  className={`btn btn-sm py-1.5 fs-12 d-flex align-items-center justify-content-center gap-2 btn-mode-select ${dataTheme === "dark" ? "active" : ""}`}
                  style={{
                    width: "100%",
                    ...(dataTheme === "dark"
                      ? {
                          backgroundColor: "var(--primary-color)",
                          borderColor: "var(--primary-color)",
                          color: "#ffffff",
                        }
                      : {})
                  }}
                >
                  <i className="ti ti-moon-filled" /> Dark
                </button>
              </div>
            </div>
          </div>

          {/* Sidebar Color */}
          <div className="mb-4">
            <h6 className="section-title">Sidebar Style</h6>
            <div className="d-flex align-items-center gap-2 flex-wrap">
              {[
                { key: "darkgreen", label: "Emerald", bg: "#0b2920" },
                { key: "royalblue", label: "Sapphire", bg: "#1e3a8a" },
                { key: "darkgray", label: "Dark Slate", bg: "#1f2937" },
                { key: "light", label: "Light", bg: "#ffffff" },
              ].map((sb) => {
                const isSelected = dataSidebar === sb.key;
                return (
                  <button
                    key={sb.key}
                    type="button"
                    onClick={() => {
                      dispatch(setDataSidebar(sb.key));
                    }}
                    className={`btn btn-sm d-flex align-items-center gap-1.5 btn-sidebar-style ${isSelected ? "active" : ""}`}
                    style={
                      isSelected
                        ? {
                            backgroundColor: "var(--primary-color)",
                            borderColor: "var(--primary-color)",
                            color: "#ffffff",
                          }
                        : {}
                    }
                  >
                    <span
                      style={{
                        width: "12px",
                        height: "12px",
                        borderRadius: "50%",
                        background: sb.bg,
                        border:
                          sb.key === "light"
                            ? "1px solid #cbd5e1"
                            : "1px solid #ffffff",
                      }}
                    />
                    {sb.label}
                  </button>
                );
              })}
            </div>
          </div>

          <Divider className="my-3" />

          {/* Compact Mini Sidebar Toggle */}
          <div className="compact-sidebar-toggle d-flex align-items-center justify-content-between mb-4">
            <div>
              <div className="title">Compact Mini Sidebar</div>
              <div className="subtitle">
                Collapse sidebar into icon layout by default
              </div>
            </div>
            <Switch
              checked={dataLayout === "mini"}
              onChange={(checked) => {
                const layout = checked ? "mini" : "default";
                dispatch(setDataLayout(layout));
                document.documentElement.setAttribute("data-layout", layout);
              }}
            />
          </div>

          {/* Open Full Theme Settings Page */}
          <div className="text-center">
            <Button
              type="primary"
              block
              size="middle"
              onClick={() => {
                const el = document.getElementById("theme-setting");
                if (el) {
                  const bsOffcanvas = (
                    window as any
                  ).bootstrap?.Offcanvas?.getInstance(el);
                  if (bsOffcanvas) bsOffcanvas.hide();
                }
                navigate(all_routes.generalSettings + "?tab=theme");
              }}
              style={{
                backgroundColor: "var(--primary-color)",
                borderColor: "var(--primary-color)",
              }}
            >
              Open Full Theme Settings
            </Button>
          </div>
        </div>

        <div className="offcanvas-footer d-flex justify-content-between align-items-center">
          <button
            type="button"
            className="btn btn-sm btn-outline-danger"
            onClick={handleReset}
          >
            Reset Defaults
          </button>
        </div>
      </div>
    </>
  );
};

export default ThemeSettings;
