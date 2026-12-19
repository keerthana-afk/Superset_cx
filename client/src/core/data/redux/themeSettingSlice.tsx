import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  activePresetId: localStorage.getItem("activePresetId") || "emerald_gold",
  primaryColor: localStorage.getItem("primaryColor") || "#0e5c44",
  accentGold: localStorage.getItem("accentGold") || "#d4af37",
  dataLayout: localStorage.getItem("dataLayout") || "default",
  dataWidth: localStorage.getItem("dataWidth") || "fluid",
  dataCard: localStorage.getItem("dataCard") || "bordered",
  dataSidebar: localStorage.getItem("dataSidebar") || "darkgreen",
  dataSidebarAll: localStorage.getItem("dataSidebarAll") || "",
  dataTopbarAll: localStorage.getItem("dataTopbarAll") || "",
  dataTopBarColorAll: localStorage.getItem("dataTopBarColorAll") || "",
  dataColorAll: localStorage.getItem("dataColorAll") || "",
  dataTheme: localStorage.getItem("dataTheme") || "light",
  dataTopBar: localStorage.getItem("dataTopBar") || "white",
  dataTopBarColor: localStorage.getItem("dataTopBarColor") || "white",
  dataSidebarBg: localStorage.getItem("dataSidebarBg") || "",
  dataTopbarBg: localStorage.getItem("dataTopbarBg") || "",
  dataColor: localStorage.getItem("dataColor") || "primary",
  dataLoader:
    localStorage.getItem("dataLoader") === "enable"
      ? "disable"
      : localStorage.getItem("dataLoader") || "disable",
  isRtl: localStorage.getItem("rtl") || false,
  headerCollapse: false,
  branding: {
    app_title: "",
    app_logo: "",
    app_favicon: "",
    show_title: true,
    footer_text: "Copyright 2026 Designed & Developed By",
    footer_company_name: "Agnoshin",
    footer_company_url: "",
    show_footer: true,
  },
};

const PRESET_DEFINITIONS = [
  {
    id: "emerald_gold",
    primaryColor: "#0e5c44",
    sidebarColor: "darkgreen",
    themeMode: "light",
  },
  {
    id: "sapphire_gold",
    primaryColor: "#1e3a8a",
    sidebarColor: "royalblue",
    themeMode: "light",
  },
  {
    id: "obsidian_dark",
    primaryColor: "#0e5c44",
    sidebarColor: "darkgray",
    themeMode: "dark",
  },
  {
    id: "pearl_light",
    primaryColor: "#0e5c44",
    sidebarColor: "light",
    themeMode: "light",
  },
];

const getMatchingPresetId = (
  themeMode: string,
  sidebarColor: string,
  primaryColor: string,
) => {
  const match = PRESET_DEFINITIONS.find(
    (p) =>
      p.themeMode === themeMode &&
      p.sidebarColor === sidebarColor &&
      p.primaryColor.toLowerCase() === (primaryColor || "").toLowerCase(),
  );
  return match ? match.id : "custom";
};

const themeSettingSlice = createSlice({
  name: "themeSetting",
  initialState,
  reducers: {
    setHeaderCollapse: (state, { payload }) => {
      state.headerCollapse = payload;
    },
    setDataLayout: (state, action) => {
      state.dataLayout = action.payload;
      localStorage.setItem("dataLayout", action.payload);
      document.documentElement.setAttribute("data-layout", action.payload);
    },
    setDataWidth: (state, action) => {
      state.dataWidth = action.payload;
      localStorage.setItem("dataWidth", action.payload);
      document.documentElement.setAttribute("data-width", action.payload);
    },
    setDataCard: (state, action) => {
      state.dataCard = action.payload;
      localStorage.setItem("dataCard", action.payload);
      document.documentElement.setAttribute("data-card", action.payload);
    },
    setDataSidebar: (state, action) => {
      state.dataSidebar = action.payload;
      const matchedPreset = getMatchingPresetId(
        state.dataTheme,
        action.payload,
        state.primaryColor,
      );
      state.activePresetId = matchedPreset;
      localStorage.setItem("dataSidebar", action.payload);
      localStorage.setItem("activePresetId", matchedPreset);
      document.documentElement.setAttribute("data-sidebar", action.payload);
    },
    setDataSidebarAll: (state, action) => {
      state.dataSidebarAll = action.payload;
      localStorage.setItem("dataSidebarAll", action.payload);
    },
    setDataColorAll: (state, action) => {
      state.dataColorAll = action.payload;
      localStorage.setItem("dataColorAll", action.payload);
    },
    setDataTopBarColorAll: (state, action) => {
      state.dataTopBarColorAll = action.payload;
      localStorage.setItem("dataTopBarColorAll", action.payload);
    },
    setDataTopbarAll: (state, action) => {
      state.dataTopbarAll = action.payload;
      localStorage.setItem("dataTopbarAll", action.payload);
    },
    setDataTheme: (state, action) => {
      state.dataTheme = action.payload;
      const matchedPreset = getMatchingPresetId(
        action.payload,
        state.dataSidebar,
        state.primaryColor,
      );
      state.activePresetId = matchedPreset;
      localStorage.setItem("dataTheme", action.payload);
      localStorage.setItem("activePresetId", matchedPreset);
      document.documentElement.setAttribute("data-theme", action.payload);
      document.documentElement.setAttribute("data-theme-mode", action.payload);
    },
    setTopBarColor: (state, action) => {
      state.dataTopBar = action.payload;
      localStorage.setItem("dataTopBar", action.payload);
      document.documentElement.setAttribute("data-topbar", action.payload);
    },
    setTopBarColor2: (state, action) => {
      state.dataTopBarColor = action.payload;
      localStorage.setItem("dataTopBarColor", action.payload);
      document.documentElement.setAttribute("data-topbarcolor", action.payload);
    },
    setDataSidebarBg: (state, action) => {
      state.dataSidebarBg = action.payload;
      localStorage.setItem("dataSidebarBg", action.payload);
      document.body.setAttribute("data-sidebarbg", action.payload);
    },
    setDataTopbarBg: (state, action) => {
      state.dataTopbarBg = action.payload;
      localStorage.setItem("dataTopbarBg", action.payload);
      document.body.setAttribute("data-topbarbg", action.payload);
    },
    setDataColor: (state, action) => {
      state.dataColor = action.payload;
      localStorage.setItem("dataColor", action.payload);
      document.documentElement.setAttribute("data-color", action.payload);
    },
    setLoader: (state, action) => {
      state.dataLoader = action.payload;
      localStorage.setItem("dataLoader", action.payload);
      document.documentElement.setAttribute("data-loader", action.payload);
    },
    setRtl: (state, action) => {
      state.isRtl = action.payload;
      localStorage.setItem("rtl", action.payload);
      document.body.setAttribute("class", action.payload);
    },
    setPrimaryColor: (state, action) => {
      state.primaryColor = action.payload;
      state.dataColor = "primary";
      const targetSidebar =
        state.dataSidebar !== "light" ? "primary" : state.dataSidebar;
      if (state.dataSidebar !== "light") {
        state.dataSidebar = "primary";
        localStorage.setItem("dataSidebar", "primary");
        document.documentElement.setAttribute("data-sidebar", "primary");
      }
      const matchedPreset = getMatchingPresetId(
        state.dataTheme,
        targetSidebar,
        action.payload,
      );
      state.activePresetId = matchedPreset;
      localStorage.setItem("primaryColor", action.payload);
      localStorage.setItem("activePresetId", matchedPreset);
    },
    setAccentGold: (state, action) => {
      state.accentGold = action.payload;
      localStorage.setItem("accentGold", action.payload);
    },
    setBranding: (state, action) => {
      state.branding = { ...state.branding, ...action.payload };
    },
    setPresetTheme: (state, action) => {
      const {
        id,
        primaryColor,
        accentGold,
        themeMode,
        sidebarColor,
        topbarColor,
      } = action.payload;
      if (id) {
        state.activePresetId = id;
        localStorage.setItem("activePresetId", id);
      }
      state.primaryColor = primaryColor;
      state.accentGold = accentGold;
      state.dataTheme = themeMode;
      state.dataSidebar = sidebarColor;
      state.dataTopBar = topbarColor || "white";
      state.dataColor = "primary";
      localStorage.setItem("primaryColor", primaryColor);
      localStorage.setItem("accentGold", accentGold);
      localStorage.setItem("dataTheme", themeMode);
      localStorage.setItem("dataSidebar", sidebarColor);
      localStorage.setItem("dataTopBar", topbarColor || "white");
      localStorage.setItem("dataColor", "primary");

      document.documentElement.setAttribute("data-theme", themeMode);
      document.documentElement.setAttribute("data-theme-mode", themeMode);
      document.documentElement.setAttribute("data-sidebar", sidebarColor);
      document.documentElement.setAttribute(
        "data-topbar",
        topbarColor || "white",
      );
    },
    resetAllMode: (state: any) => {
      state.activePresetId = "emerald_gold";
      state.primaryColor = "#0e5c44";
      state.accentGold = "#d4af37";
      state.dataLayout = "default";
      state.dataWidth = "fluid";
      state.dataCard = "bordered";
      state.dataSidebar = "darkgreen";
      state.dataTheme = "light";
      state.dataTopBar = "white";
      state.dataTopBarColor = "white";
      state.dataSidebarBg = "";
      state.dataTopbarBg = "";
      state.dataColor = "primary";
      state.dataLoader = "disable";
      state.isRtl = false;

      localStorage.setItem("activePresetId", "emerald_gold");
      localStorage.setItem("primaryColor", "#0e5c44");
      localStorage.setItem("accentGold", "#d4af37");
      localStorage.setItem("dataLayout", "default");
      localStorage.setItem("dataWidth", "fluid");
      localStorage.setItem("dataCard", "bordered");
      localStorage.setItem("dataSidebar", "darkgreen");
      localStorage.setItem("dataTheme", "light");
      localStorage.setItem("dataTopBar", "white");
      localStorage.setItem("dataTopBarColor", "white");
      localStorage.setItem("dataSidebarBg", "");
      localStorage.setItem("dataTopbarBg", "");
      localStorage.setItem("dataColor", "primary");
      localStorage.setItem("dataLoader", "disable");
      localStorage.setItem("rtl", "false");

      document.documentElement.setAttribute("data-theme", "light");
      document.documentElement.setAttribute("data-theme-mode", "light");
      document.documentElement.setAttribute("data-sidebar", "darkgreen");
      document.documentElement.setAttribute("data-topbar", "white");
      document.documentElement.setAttribute("data-layout", "default");
      document.documentElement.setAttribute("data-color", "primary");
      document.documentElement.setAttribute("data-loader", "disable");

      document.documentElement.style.setProperty("--primary-color", "#0e5c44");
      document.documentElement.style.setProperty("--primary-hover", "#0a4736");
      document.documentElement.style.setProperty("--primary-rgb", "14, 92, 68");
      document.documentElement.style.setProperty("--accent-gold", "#d4af37");
      document.documentElement.style.setProperty(
        "--accent-gold-light",
        "rgba(212, 175, 55, 0.15)",
      );
      document.documentElement.style.setProperty("--sidebar-bg", "#0b2920");
      document.body.classList.remove("dark-theme-active");
    },
  },
});

export const {
  setDataLayout,
  setDataWidth,
  setDataCard,
  resetAllMode,
  setTopBarColor,
  setDataTheme,
  setDataSidebar,
  setDataSidebarAll,
  setDataColorAll,
  setDataTopBarColorAll,
  setDataTopbarAll,
  setDataSidebarBg,
  setDataTopbarBg,
  setHeaderCollapse,
  setDataColor,
  setLoader,
  setTopBarColor2,
  setRtl,
  setPrimaryColor,
  setAccentGold,
  setBranding,
  setPresetTheme,
} = themeSettingSlice.actions;

export default themeSettingSlice.reducer;
