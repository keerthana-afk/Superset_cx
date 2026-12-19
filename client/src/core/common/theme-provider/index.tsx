import React, { useEffect, useMemo } from "react";
import { useSelector, useDispatch } from "react-redux";
import { ConfigProvider, theme as antdTheme } from "antd";
import { useQuery } from "@apollo/client";
import { GET_GENERAL_SETTINGS } from "../../data/queries/general-settings";
import { setBranding } from "../../data/redux/themeSettingSlice";

interface DynamicThemeProviderProps {
  children: React.ReactNode;
}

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

// Utility to convert Hex or RGB string to "r, g, b"
const hexToRgbStr = (colorStr: string): string => {
  if (!colorStr) return "14, 92, 68";
  if (colorStr.startsWith("rgb")) {
    return colorStr.replace(/rgba?\(|\)/g, "").trim();
  }
  if (colorStr.startsWith("#")) {
    let c = colorStr.substring(1);
    if (c.length === 3)
      c = c
        .split("")
        .map((x) => x + x)
        .join("");
    const num = parseInt(c, 16);
    if (!isNaN(num)) {
      return `${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}`;
    }
  }
  return "14, 92, 68";
};

// Utility to darken color for hover
const darkenColor = (hex: string, percent: number = 15): string => {
  if (!hex || !hex.startsWith("#")) return "#0a4736";
  let num = parseInt(hex.replace("#", ""), 16);
  let amt = Math.round(2.55 * percent);
  let R = (num >> 16) - amt;
  let G = ((num >> 8) & 0x00ff) - amt;
  let B = (num & 0x0000ff) - amt;

  return `#${(
    0x1000000 +
    (R < 255 ? (R < 1 ? 0 : R) : 255) * 0x10000 +
    (G < 255 ? (G < 1 ? 0 : G) : 255) * 0x100 +
    (B < 255 ? (B < 1 ? 0 : B) : 255)
  )
    .toString(16)
    .slice(1)}`;
};

export const DynamicThemeProvider: React.FC<DynamicThemeProviderProps> = ({
  children,
}) => {
  const dispatch = useDispatch();
  const themeState = useSelector((state: any) => state.themeSetting);

  const { data: brandingData } = useQuery(GET_GENERAL_SETTINGS, {
    variables: { type: "APPLICATION_BRANDING" },
    fetchPolicy: "cache-and-network",
  });

  useEffect(() => {
    if (
      brandingData?.generalSettings &&
      brandingData.generalSettings.length > 0
    ) {
      const configItem = brandingData.generalSettings.find(
        (s: any) => s.field === "config",
      );
      if (configItem && configItem.value) {
        try {
          const parsed = JSON.parse(configItem.value);
          const brandingObj = {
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
          dispatch(setBranding(brandingObj));

          if (brandingObj.app_title) {
            document.title = brandingObj.app_title;
          }

          const faviconUrl = getResolvedPath(
            brandingObj.app_favicon || brandingObj.app_logo,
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
        } catch {
          // ignore
        }
      }
    }
  }, [brandingData, dispatch]);

  const {
    dataTheme,
    dataSidebar,
    dataTopBar,
    dataColor,
    dataColorAll,
    primaryColor: reduxPrimaryColor,
    accentGold: reduxAccentGold,
  } = themeState;

  // Determine current active primary color & gold accent
  const { primaryColor, primaryHover, accentGold } = useMemo(() => {
    let pri =
      reduxPrimaryColor || localStorage.getItem("primaryColor") || "#0e5c44";
    let gold =
      reduxAccentGold || localStorage.getItem("accentGold") || "#d4af37";

    if (dataColor === "all" && dataColorAll) {
      pri = `rgb(${dataColorAll})`;
    }

    const hover = pri.startsWith("#") ? darkenColor(pri, 12) : pri;

    return {
      primaryColor: pri,
      primaryHover: hover,
      accentGold: gold,
    };
  }, [dataColor, dataColorAll, reduxPrimaryColor, reduxAccentGold]);

  useEffect(() => {
    const root = document.documentElement;

    // Apply HTML data attributes
    root.setAttribute("data-theme", dataTheme === "dark" ? "dark" : "light");
    root.setAttribute(
      "data-theme-mode",
      dataTheme === "dark" ? "dark" : "light",
    );
    root.setAttribute("data-sidebar", dataSidebar || "darkgreen");
    root.setAttribute("data-topbar", dataTopBar || "white");
    root.setAttribute("data-color", dataColor || "primary");
    root.setAttribute("data-loader", "disable");

    // Apply CSS Custom Variables
    root.style.setProperty("--primary-color", primaryColor);
    root.style.setProperty("--primary-bg", primaryColor);
    root.style.setProperty("--primary-hover", primaryHover);
    root.style.setProperty("--primary-rgb", hexToRgbStr(primaryColor));
    root.style.setProperty("--accent-gold", accentGold);
    root.style.setProperty("--accent-gold-light", "rgba(212, 175, 55, 0.15)");

    // Calculate Sidebar Background color based on dataSidebar or primaryColor
    let sidebarBg = "#0b2920";
    if (dataSidebar === "light") {
      sidebarBg = "#ffffff";
    } else if (dataSidebar === "darkgreen") {
      sidebarBg = "#0b2920";
    } else if (dataSidebar === "royalblue") {
      sidebarBg = "#0f172a";
    } else if (dataSidebar === "darkgray") {
      sidebarBg = "#111827";
    } else if (dataSidebar === "primary") {
      sidebarBg = primaryColor;
    } else if (primaryColor) {
      sidebarBg = primaryColor;
    }

    root.style.setProperty("--sidebar-bg", sidebarBg);

    if (dataTheme === "dark") {
      document.body.classList.add("dark-theme-active");
    } else {
      document.body.classList.remove("dark-theme-active");
    }
  }, [
    dataTheme,
    dataSidebar,
    dataTopBar,
    dataColor,
    primaryColor,
    primaryHover,
    accentGold,
  ]);

  return (
    <ConfigProvider
      theme={{
        // Disable CSS hash so Ant Design uses predictable class names
        // (.ant-input, .ant-select, etc.) in production. Without this,
        // Ant v5 injects hashed <style> tags at runtime that can override
        // our statically-bundled CSS regardless of !important rules.
        hashed: false,
        algorithm:
          dataTheme === "dark"
            ? antdTheme.darkAlgorithm
            : antdTheme.defaultAlgorithm,
        token: {
          fontFamily: "'Poppins', sans-serif",
          colorPrimary: primaryColor.startsWith("#") ? primaryColor : "#0e5c44",
          colorPrimaryHover: primaryHover,
          colorPrimaryActive: primaryHover,
          colorLink: primaryColor.startsWith("#") ? primaryColor : "#0e5c44",
          colorLinkHover: primaryHover,
          borderRadius: 8,
        },
      }}
    >
      {children}
    </ConfigProvider>
  );
};

export default DynamicThemeProvider;
