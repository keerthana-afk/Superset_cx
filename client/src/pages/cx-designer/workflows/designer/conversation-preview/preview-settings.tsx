import React, { useState } from "react";
import {
  Button,
  Slider,
  Select,
  Input,
  Switch,
  Row,
  Col,
  ConfigProvider,
} from "antd";
import { LinkIcon, SidebarClose } from "lucide-react";
import {
  PRESET_BOT_AVATARS,
  PRESET_BG_COLORS,
  PRESET_BG_IMAGES,
  PRESET_ACCENT_COLORS,
  getContrastColor,
} from "../../../../../core/data/constants";
import { fontFamilies } from "../../../../../theme/color-schemes";
import { THEME_PRESETS, type ThemePreset } from "./theme-presets";

export interface PreviewSettingsState {
  fontSize: number;
  fontFamily: string;
  chatBackground: string;
  backgroundImage: string;
  botBubbleBg: string;
  botBubbleTextColor: string;
  userBubbleBg: string;
  userBubbleTextColor: string;
  accentColor: string;
  botAvatar: string;
  showTail: boolean;
  footerText: string;
  showUserAvatar: boolean;
  btnShape: "rounded" | "asymmetric";
}

export interface PreviewSettingsProps {
  open: boolean;
  onClose: () => void;
  settings: PreviewSettingsState;
  onSettingsChange: React.Dispatch<React.SetStateAction<PreviewSettingsState>>;
  isInline?: boolean;
}

const PreviewSettings: React.FC<PreviewSettingsProps> = ({
  open,
  onClose,
  settings,
  onSettingsChange,
  isInline = false,
}) => {
  const [activeTab, setActiveTab] = useState<"properties" | "preset">("preset");
  const [isCustomAvatar, setIsCustomAvatar] = useState(
    settings.botAvatar && !PRESET_BOT_AVATARS.includes(settings.botAvatar),
  );

  const updateSetting = <K extends keyof PreviewSettingsState>(
    key: K,
    value: PreviewSettingsState[K],
  ) => {
    onSettingsChange((prev) => {
      const newState = { ...prev, [key]: value };

      if (key === "botBubbleBg") {
        newState.botBubbleTextColor = getContrastColor(value as string);
      } else if (key === "userBubbleBg") {
        newState.userBubbleTextColor = getContrastColor(value as string);
      }

      return newState;
    });
  };
  const handlePresetSelect = (preset: ThemePreset) => {
    onSettingsChange((prev) => ({
      ...prev,
      chatBackground: preset.chatBackground,
      botBubbleBg: preset.botBubbleBg,
      botBubbleTextColor: preset.botBubbleTextColor,
      userBubbleBg: preset.userBubbleBg,
      userBubbleTextColor: preset.userBubbleTextColor,
      accentColor: preset.accentColor,
    }));
  };

  const resetToDefaults = () => {
    onSettingsChange({
      fontSize: 14,
      fontFamily: "'Poppins', sans-serif",
      chatBackground: "#FAF7F5",
      backgroundImage: "",
      botBubbleBg: "#F3F0EE",
      botBubbleTextColor: "#2D2926",
      userBubbleBg: "#78350F",
      userBubbleTextColor: "#FFFFFF",
      accentColor: "#92400E",
      botAvatar: "https://cdn-icons-gif.flaticon.com/17576/17576937.gif",
      showTail: true,
      footerText: "Powered by AgnoShin Technologies",
      showUserAvatar: true,
      btnShape: "rounded",
    });
  };

  const containerClass = isInline
    ? "cp-theme-settings-content"
    : `cp-settings-panel ${open ? "open" : ""}`;

  const renderColorPresets = (
    currentValue: string,
    onSelect: (val: string) => void,
    presets: any[],
  ) => (
    <div className="flex flex-wrap gap-2 mb-3">
      {presets.map((p) => {
        const val = typeof p === "string" ? p : p.value;
        return (
          <div
            key={val}
            className={`w-6 h-6 rounded-full cursor-pointer transition-all hover:scale-110 shadow-sm relative ${
              currentValue === val
                ? "ring-2 ring-blue-900 ring-offset-2"
                : "border border-gray-100"
            }`}
            style={{ backgroundColor: val }}
            onClick={() => onSelect(val)}
          >
            {val === "transparent" && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-full h-0.5 bg-red-500 rotate-45" />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  const renderHexInput = (
    label: string,
    value: string,
    onChange: (val: string) => void,
    size: "full" | "half" = "full",
  ) => (
    <div
      className={`flex flex-col gap-1 ${size === "half" ? "flex-1" : "w-full"}`}
    >
      {label && (
        <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wider">
          {label}
        </span>
      )}
      <div className="flex items-center gap-2 p-1 border border-gray-100 rounded-lg bg-white shadow-sm hover:border-gray-200 transition-all group overflow-hidden">
        <div className="relative w-5 h-5 rounded-md overflow-hidden border border-gray-100 shadow-inner shrink-0">
          <div
            className="absolute inset-0"
            style={{ backgroundColor: value }}
          />
          <input
            type="color"
            className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
            value={value.startsWith("#") ? value : "#000000"}
            onChange={(e) => onChange(e.target.value)}
          />
        </div>
        <Input
          size="small"
          bordered={false}
          className="text-[10px] uppercase p-0 h-auto flex-1 min-w-0"
          style={{ fontFamily: "'Poppins', sans-serif" }}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    </div>
  );

  return (
    <ConfigProvider
      theme={{
        token: {
          fontFamily: "'Poppins', sans-serif",
          zIndexPopupBase: 3500,
        },
      }}
    >
      <div
        className={containerClass}
        style={{ fontFamily: "'Poppins', sans-serif" }}
      >
        <div className="px-6 bg-white sticky top-0 z-10 border-b border-gray-100/80">
          <div className="flex items-center justify-between">
            <div className="flex gap-8">
              <button
                onClick={() => setActiveTab("preset")}
                className={`relative py-4 text-[11px] font-bold uppercase tracking-[0.15em] transition-all duration-300 ${
                  activeTab === "preset"
                    ? "text-blue-900"
                    : "text-gray-400 hover:text-gray-600"
                }`}
              >
                Presets
                {activeTab === "preset" && (
                  <div className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-blue-600 rounded-full animate-in fade-in slide-in-from-bottom-1 duration-300" />
                )}
              </button>
              <button
                onClick={() => setActiveTab("properties")}
                className={`relative py-4 text-[11px] font-bold uppercase tracking-[0.15em] transition-all duration-300 ${
                  activeTab === "properties"
                    ? "text-blue-900"
                    : "text-gray-400 hover:text-gray-600"
                }`}
              >
                Properties
                {activeTab === "properties" && (
                  <div className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-blue-600 rounded-full animate-in fade-in slide-in-from-bottom-1 duration-300" />
                )}
              </button>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 hover:bg-gray-50 rounded-lg text-gray-400 hover:text-gray-600 transition-all cursor-pointer flex items-center justify-center"
              title="Close Settings"
            >
              <SidebarClose size={18} strokeWidth={2.5} />
            </button>
          </div>
        </div>

        <div className="cp-settings-body px-5 py-4 overflow-y-auto bg-white flex-1">
          {activeTab === "properties" ? (
            <>
              {/* Typography Row */}
              <Row gutter={24} className="mb-8">
                <Col span={12}>
                  <span className="text-[13px] font-semibold text-gray-700 block mb-2">
                    Font Family
                  </span>
                  <Select
                    className="w-full custom-preview-select"
                    value={settings.fontFamily}
                    getPopupContainer={(trigger) =>
                      trigger.parentElement || document.body
                    }
                    onChange={(v: string) => updateSetting("fontFamily", v)}
                    options={fontFamilies}
                  />
                </Col>
                <Col span={12}>
                  <span className="text-[13px] font-semibold text-gray-700 block mb-2">
                    Font Size
                  </span>
                  <div className="flex items-center gap-3 mt-2">
                    <Slider
                      min={12}
                      max={20}
                      step={1}
                      value={settings.fontSize}
                      onChange={(v: number) => updateSetting("fontSize", v)}
                      className="flex-1 m-0"
                    />
                    <span className="text-xs font-bold text-blue-900 w-4">
                      {settings.fontSize}
                    </span>
                  </div>
                </Col>
              </Row>

              {/* Accent Color & Background Row */}
              <Row gutter={24} className="mb-8">
                <Col span={12}>
                  <span className="text-[13px] font-semibold text-gray-700 block mb-3">
                    Accent Color
                  </span>
                  {renderColorPresets(
                    settings.accentColor,
                    (val) => updateSetting("accentColor", val),
                    PRESET_ACCENT_COLORS,
                  )}
                  {renderHexInput("", settings.accentColor, (val) =>
                    updateSetting("accentColor", val),
                  )}
                </Col>
                <Col span={12}>
                  <span className="text-[13px] font-semibold text-gray-700 block mb-3">
                    Chat Background
                  </span>
                  {renderColorPresets(
                    settings.chatBackground,
                    (val) => updateSetting("chatBackground", val),
                    [
                      ...PRESET_BG_COLORS.slice(0, 13),
                      { label: "None", value: "transparent" },
                    ],
                  )}
                  {renderHexInput("", settings.chatBackground, (val) =>
                    updateSetting("chatBackground", val),
                  )}
                </Col>
              </Row>

              {/* Bubble Palette Sections */}
              <Row gutter={24} className="mb-6">
                <Col span={12}>
                  <span className="text-[13px] font-semibold text-gray-700 block mb-3">
                    Bot Bubble
                  </span>
                  {renderColorPresets(
                    settings.botBubbleBg,
                    (val) => updateSetting("botBubbleBg", val),
                    PRESET_BG_COLORS.slice(0, 14),
                  )}
                </Col>
                <Col span={12}>
                  <span className="text-[13px] font-semibold text-gray-700 block mb-3">
                    User Bubble
                  </span>
                  {renderColorPresets(
                    settings.userBubbleBg,
                    (val) => updateSetting("userBubbleBg", val),
                    PRESET_BG_COLORS.slice(0, 14),
                  )}
                </Col>
              </Row>

              {/* Bubble Color Controls Grid */}
              <Row gutter={[24, 20]} className="mb-8">
                <Col span={12}>
                  {renderHexInput(
                    "Bot Bubble Background",
                    settings.botBubbleBg,
                    (val) => updateSetting("botBubbleBg", val),
                  )}
                </Col>

                <Col span={12}>
                  {renderHexInput(
                    "User Bubble Background",
                    settings.userBubbleBg,
                    (val) => updateSetting("userBubbleBg", val),
                  )}
                </Col>
                <Col span={12}>
                  {renderHexInput(
                    "Bot Bubble Text Color",
                    settings.botBubbleTextColor,
                    (val) => updateSetting("botBubbleTextColor", val),
                  )}
                </Col>
                <Col span={12}>
                  {renderHexInput(
                    "User Bubble Text Color",
                    settings.userBubbleTextColor,
                    (val) => updateSetting("userBubbleTextColor", val),
                  )}
                </Col>
              </Row>

              {/* Patterns Section */}
              <div className="mb-8">
                <span className="text-[13px] font-semibold text-gray-700 block mb-3">
                  Chat Background Image (Patterns)
                </span>
                <div className="flex flex-wrap gap-2">
                  <div
                    className={`w-10 h-10 rounded-xl border-2 cursor-pointer transition-all relative flex items-center justify-center bg-gray-50 ${
                      !settings.backgroundImage
                        ? "border-blue-900 ring-1 ring-blue-900"
                        : "border-gray-100"
                    }`}
                    onClick={() => updateSetting("backgroundImage", "")}
                  >
                    <div className="w-full h-0.5 bg-red-400 rotate-45 absolute opacity-40" />
                  </div>
                  {PRESET_BG_IMAGES.map((img) => (
                    <div
                      key={img.url}
                      className={`w-10 h-10 rounded-xl border-2 cursor-pointer overflow-hidden transition-all shadow-sm ${
                        settings.backgroundImage === img.url
                          ? "border-blue-900 ring-1 ring-blue-900 pulse-subtle"
                          : "border-white"
                      }`}
                      onClick={() => updateSetting("backgroundImage", img.url)}
                    >
                      <div
                        className="w-full h-full"
                        style={{
                          backgroundImage: `url(${img.url})`,
                          backgroundSize: "cover",
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Bot Avatar Section */}
              <div className="mb-6">
                <span className="text-[13px] font-semibold text-gray-700 block mb-3">
                  Bot Avatar
                </span>
                <div className="flex flex-wrap gap-4 mb-4">
                  {PRESET_BOT_AVATARS.map((url) => (
                    <div
                      key={url}
                      className={`w-10 h-10 rounded-full border-2 cursor-pointer transition-all hover:scale-105 overflow-hidden p-0.5 shadow-sm ${
                        settings.botAvatar === url && !isCustomAvatar
                          ? "border-blue-900"
                          : "border-gray-100 bg-white"
                      }`}
                      onClick={() => {
                        updateSetting("botAvatar", url);
                        setIsCustomAvatar(false);
                      }}
                    >
                      <img
                        src={url}
                        alt="Avatar"
                        className="w-full h-full object-cover rounded-full"
                      />
                    </div>
                  ))}
                  <button
                    type="button"
                    className={`w-10 h-10 rounded-full border-2 border-dashed flex items-center justify-center transition-all ${
                      isCustomAvatar
                        ? "border-blue-900 text-blue-900 bg-blue-50"
                        : "border-gray-200 text-gray-300 hover:border-gray-400 bg-white shadow-sm"
                    }`}
                    onClick={() => setIsCustomAvatar(true)}
                  >
                    <LinkIcon size={18} />
                  </button>
                </div>
                {isCustomAvatar && (
                  <Input
                    placeholder="https://..."
                    value={settings.botAvatar}
                    onChange={(e) => updateSetting("botAvatar", e.target.value)}
                    className="rounded-xl py-2.5 px-4 text-xs bg-gray-50 border-gray-100 mb-4"
                    style={{ fontFamily: "'Poppins', sans-serif" }}
                  />
                )}

                <div
                  style={{
                    marginBottom: 6,
                    fontSize: "12px",
                    fontWeight: 600,
                    color: "#64748b",
                    letterSpacing: "0.5px",
                    textTransform: "uppercase",
                  }}
                >
                  Animated Icons
                </div>
                <div className="cp-avatar-options" style={{ marginBottom: 16 }}>
                  {[
                    "https://cdn-icons-gif.flaticon.com/17576/17576937.gif",
                    "https://cdn-icons-gif.flaticon.com/19002/19002088.gif",
                    "https://cdn-icons-gif.flaticon.com/9066/9066284.gif",
                    "https://cdn-icons-gif.flaticon.com/11260/11260830.gif",
                    "https://cdn-icons-gif.flaticon.com/18831/18831540.gif",
                  ].map((url) => (
                    <div
                      key={url}
                      className={`cp-avatar-option flex items-center justify-center ${settings.botAvatar === url ? "active" : ""}`}
                      onClick={() => {
                        updateSetting("botAvatar", url);
                        setIsCustomAvatar(false);
                      }}
                    >
                      <div className="cp-bot-avatar m-0!">
                        <img src={url} alt="Animated Bot Icon" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bubble Tail + User Avatar Row */}
              <div className="flex items-center py-3 mb-6 border border-gray-100 rounded-xl px-4 bg-gray-50">
                {/* Bubble Tail */}
                <div className="flex items-center flex-1 gap-3">
                  <span className="text-[12px] font-semibold text-gray-700 whitespace-nowrap">
                    Bubble Tail
                  </span>
                  <Switch
                    size="small"
                    checked={settings.showTail}
                    onChange={(checked) => updateSetting("showTail", checked)}
                  />
                </div>

                {/* Divider */}
                <div className="w-px h-6 bg-gray-200 mx-3" />

                {/* User Avatar */}
                <div className="flex items-center flex-1 gap-3">
                  <span className="text-[12px] font-semibold text-gray-700 whitespace-nowrap">
                    User Avatar
                  </span>
                  <Switch
                    size="small"
                    checked={settings.showUserAvatar}
                    onChange={(checked) =>
                      updateSetting("showUserAvatar", checked)
                    }
                  />
                </div>
              </div>

              {/* Button Shape Section */}
              <div className="mb-8">
                <span className="text-[13px] font-semibold text-gray-700 block mb-3">
                  Button Shape
                </span>
                <div className="flex p-1 bg-gray-50 rounded-xl border border-gray-100">
                  <button
                    type="button"
                    onClick={() => updateSetting("btnShape", "rounded")}
                    className={`flex-1 py-2 text-[11px] font-bold rounded-lg transition-all ${
                      settings.btnShape === "rounded"
                        ? "bg-blue-900 text-white shadow-sm"
                        : "text-gray-400 hover:text-gray-600"
                    }`}
                  >
                    Rounded Pill
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSetting("btnShape", "asymmetric")}
                    className={`flex-1 py-2 text-[11px] font-bold rounded-lg transition-all ${
                      settings.btnShape === "asymmetric"
                        ? "bg-blue-900 text-white shadow-sm"
                        : "text-gray-400 hover:text-gray-600"
                    }`}
                  >
                    Asymmetric Pill
                  </button>
                </div>
              </div>

              {/* Footer Text Section */}
              <div className="mb-8">
                <span className="text-[13px] font-semibold text-gray-700 block mb-2">
                  Footer Text
                </span>
                <Input
                  placeholder="Powered by AgnoShin..."
                  value={settings.footerText}
                  onChange={(e) => updateSetting("footerText", e.target.value)}
                  className="rounded-xl py-2.5 px-4 text-sm font-medium border-gray-200 focus:border-blue-900 shadow-sm"
                />
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-3 py-2">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.15em]">
                  Theme Presets
                </span>
                <span className="text-[10px] font-medium text-gray-400">
                  {THEME_PRESETS.length} Available
                </span>
              </div>

              <div className="flex flex-col gap-2.5 pb-20">
                {THEME_PRESETS.map((preset) => {
                  const isActive =
                    settings.accentColor === preset.accentColor &&
                    settings.chatBackground === preset.chatBackground;

                  return (
                    <div
                      key={preset.id}
                      onClick={() => handlePresetSelect(preset)}
                      className={`group relative p-3 rounded-xl border transition-all duration-300 cursor-pointer ${
                        isActive
                          ? "bg-blue-50/30 border-blue-200"
                          : "bg-white border-gray-100/80 hover:border-gray-300 hover:bg-gray-50/30"
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        {/* Color Preview Swatches */}
                        <div className="flex gap-1.5">
                          <div
                            className="w-5 h-5 rounded-md shadow-sm border border-black/5"
                            style={{ backgroundColor: preset.chatBackground }}
                          />
                          <div
                            className="w-5 h-5 rounded-md shadow-sm border border-black/5"
                            style={{ backgroundColor: preset.accentColor }}
                          />
                          <div
                            className="w-5 h-5 rounded-md shadow-sm border border-black/5"
                            style={{ backgroundColor: preset.botBubbleBg }}
                          />
                        </div>

                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h4
                              className={`text-[13px] font-bold truncate transition-colors ${
                                isActive ? "text-blue-900" : "text-gray-800"
                              }`}
                            >
                              {preset.name}
                            </h4>
                            {isActive && (
                              <div className="w-1.5 h-1.5 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]" />
                            )}
                          </div>
                          <p className="text-[10px] text-gray-400 font-medium truncate mt-0.5 leading-relaxed">
                            {preset.description}
                          </p>
                        </div>

                        {/* Selection Indicator */}
                        <div
                          className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all duration-300 ${
                            isActive
                              ? "bg-blue-600 border-blue-600 scale-100"
                              : "border-gray-100 scale-90 opacity-0 group-hover:opacity-100"
                          }`}
                        >
                          {isActive && (
                            <div className="w-1.5 h-1.5 rounded-full bg-white shadow-sm" />
                          )}
                        </div>
                      </div>

                      {/* Active State Accent Bar */}
                      {isActive && (
                        <div className="absolute left-0 top-1/4 bottom-1/4 w-1 bg-blue-600 rounded-r-full" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="cp-settings-footer p-4 border-t border-gray-100 bg-white sticky bottom-0 z-10">
          <div className="flex gap-2">
            <Button
              className="flex-1 border-none bg-gray-50 text-gray-600 hover:bg-gray-100 font-bold h-10 rounded-xl"
              onClick={resetToDefaults}
            >
              Reset
            </Button>
            {!isInline && (
              <Button
                className="flex-2 h-10 font-bold bg-blue-900 hover:bg-blue-800 rounded-xl transition-all"
                type="primary"
                onClick={onClose}
              >
                Finish
              </Button>
            )}
          </div>
        </div>
      </div>
    </ConfigProvider>
  );
};

export default PreviewSettings;
