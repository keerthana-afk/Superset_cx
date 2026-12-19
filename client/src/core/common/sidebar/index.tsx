import React, { isValidElement, useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Scrollbars from "react-custom-scrollbars-2";
import ImageWithBasePath from "../imageWithBasePath";
import "../../../style/icon/tabler-icons/webfont/tabler-icons.css";
import { setExpandMenu } from "../../data/redux/sidebarSlice";
import { useDispatch, useSelector } from "react-redux";
import { setDataLayout } from "../../data/redux/themeSettingSlice";
import { SidebarDataTest } from "../../data/json/sidebar-menu";
import { RootState } from "../../data/redux/store";
import { Typography, Image, Dropdown, Avatar } from "antd";
import { all_routes } from "../../../feature-module/router/all_routes";
import { getImageFromServer } from "../../../utils/common-function";
import { logout } from "../../data/redux/authSlice";
import { useApolloClient, useMutation } from "@apollo/client";
import { LOGOUT_MUTATION } from "../../data/queries/signin/index";
import { UserOutlined, LogoutOutlined } from "@ant-design/icons";

const filterMenuByPermissions = (
  menuItems: any[],
  fullPermissions: string[],
) => {
  return menuItems
    .map((item) => ({ ...item }))
    .filter((item) => {
      // First filter submenuItems recursively
      if (item.submenuItems?.length) {
        item.submenuItems = filterMenuByPermissions(
          item.submenuItems,
          fullPermissions,
        );
      }

      if (!item.permission) {
        // Keep it only if it has visible submenu items or is a direct link
        return item.submenuItems?.length > 0 || item.link;
      }

      // Handle string permission
      if (typeof item.permission === "string") {
        return fullPermissions.includes(item.permission);
      }

      // Handle array of permissions (OR condition)
      if (Array.isArray(item.permission)) {
        return item.permission.some((perm: string) =>
          fullPermissions.includes(perm),
        );
      }

      return false;
    });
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

const Sidebar = () => {
  const Location = useLocation();

  const [subOpen, setSubopen] = useState<any>("Dashboard");
  const [subsidebar, setSubsidebar] = useState("");

  const permissions = useSelector(
    (state: RootState) => state.auth.permissions || [],
  );

  // Get actual logged-in user data
  const { user: userData } = useSelector((state: any) => state.auth);
  const branding = useSelector(
    (state: any) => state.themeSetting?.branding || {},
  );

  // Filter the menu based on permissions
  const filteredMenu = React.useMemo(() => {
    return filterMenuByPermissions(SidebarDataTest, permissions);
  }, [permissions]);

  const toggleSidebar = (title: any) => {
    localStorage.setItem("menuOpened", title);
    if (title === subOpen) {
      setSubopen("");
    } else {
      setSubopen(title);
    }
  };

  const toggleSubsidebar = (subitem: any) => {
    if (subitem === subsidebar) {
      setSubsidebar("");
    } else {
      setSubsidebar(subitem);
    }
  };

  const handleLayoutChange = (layout: string) => {
    dispatch(setDataLayout(layout));
  };

  const handleClick = (label: any, themeSetting: any, layout: any) => {
    toggleSidebar(label);
    if (themeSetting) {
      handleLayoutChange(layout);
    }
  };

  const getLayoutClass = (label: any) => {
    switch (label) {
      case "Default":
        return "default_layout";
      case "Mini":
        return "mini_layout";
      case "Box":
        return "boxed_layout";
      case "Dark":
        return "dark_data_theme";
      case "RTL":
        return "rtl";
      default:
        return "";
    }
  };
  const location = useLocation();
  const dispatch = useDispatch();
  const navigation = useNavigate();
  const [logoutMutation] = useMutation(LOGOUT_MUTATION);
  const apollo = useApolloClient();

  const handleLogout = async () => {
    console.log("Initiating handleLogout...");
    try {
      const res = await logoutMutation();
      console.log("Logout API response:", res);
    } catch (e) {
      console.error("Logout API error:", e);
    }
    dispatch(logout());
    // Forget the previous user's cached data (permissions, BI Studio status, ...).
    await apollo.clearStore().catch(() => undefined);
    navigation(all_routes.login);
  };

  const hasChildrenActive = (children?: string[]) => {
    let active = false;
    children?.forEach((child) => {
      if (location?.pathname?.startsWith(`${child?.trim()}`)) active = true;
    });
    return active;
  };

  const isItemActive = useCallback(
    (item: any): boolean => {
      const currentPathname = Location.pathname;
      const currentSearch = Location.search;
      const currentFullUrl = currentPathname + currentSearch;

      if (!item) return false;

      // Has submenus
      if (item.submenu && item.submenuItems?.length) {
        return item.submenuItems.some((sub: any) => isItemActive(sub));
      }

      const itemLink = item.link || "";
      if (!itemLink || itemLink === "#") return false;

      if (itemLink.includes("?")) {
        const [itemPath, itemQuery] = itemLink.split("?");
        if (currentSearch) {
          return currentFullUrl === itemLink;
        }
        return (
          currentPathname === itemPath && itemQuery.includes("type=historical")
        );
      }

      if (itemLink === currentPathname) return true;
      if (itemLink !== "/" && currentPathname.startsWith(itemLink + "/"))
        return true;
      if (
        item.base &&
        (currentPathname.includes(`/${item.base}`) ||
          currentPathname.endsWith(item.base))
      )
        return true;
      if (
        item.children &&
        item.children.some((child: string) => currentPathname.startsWith(child))
      ) {
        return true;
      }

      return false;
    },
    [Location.pathname, Location.search],
  );

  const findActiveMenu = useCallback(() => {
    let activeMenu = "";

    filteredMenu?.forEach((mainLabel) => {
      mainLabel?.submenuItems?.forEach((title: any) => {
        if (isItemActive(title)) {
          activeMenu = title?.label;
        }
      });
    });

    return activeMenu;
  }, [filteredMenu, isItemActive]);

  useEffect(() => {
    const activeMenu = findActiveMenu();
    localStorage.setItem("menuOpened", activeMenu);
    setSubopen(activeMenu);
  }, [findActiveMenu]);

  const onMouseEnter = () => {
    dispatch(setExpandMenu(true));
  };
  const onMouseLeave = () => {
    dispatch(setExpandMenu(false));
  };
  return (
    <>
      <div
        className="sidebar"
        id="sidebar"
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
      >
        <div className="sidebar-logo">
          <Link
            to="#"
            onClick={(e) => e.preventDefault()}
            className="logo logo-normal align-items-center"
          >
            {branding.app_logo ? (
              <img
                src={getResolvedPath(branding.app_logo)}
                alt="Logo"
                style={{
                  maxHeight: "36px",
                  maxWidth: "120px",
                  objectFit: "contain",
                }}
              />
            ) : (
              <ImageWithBasePath src="assets/img/logo.png" alt="Logo" />
            )}

            {branding.show_title !== false && (
              <Typography.Title
                level={5}
                className="mb-0 ms-2 d-flex justify-content-center logo-text"
              >
                {branding.app_title ? (
                  <>
                    {branding.app_title.trim().split(" ")[0]}
                    {branding.app_title.trim().split(" ").slice(1).join(" ") && (
                      <span
                        className="ms-1"
                        style={{
                          color: "var(--accent-gold, #d4af37)",
                          fontWeight: 700,
                        }}
                      >
                        {branding.app_title.trim().split(" ").slice(1).join(" ")}
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    IVR
                    <span
                      className="ms-1"
                      style={{
                        color: "var(--accent-gold, #d4af37)",
                        fontWeight: 700,
                      }}
                    >
                      MANAGEMENT
                    </span>
                  </>
                )}
              </Typography.Title>
            )}
          </Link>
          <Link
            to="#"
            onClick={(e) => e.preventDefault()}
            className="dark-logo d-none"
          >
            {branding.app_logo ? (
              <img
                src={getResolvedPath(branding.app_logo)}
                alt="Logo"
                style={{
                  maxHeight: "36px",
                  maxWidth: "120px",
                  objectFit: "contain",
                }}
              />
            ) : (
              <ImageWithBasePath src="assets/img/logo-white.png" alt="Logo" />
            )}

            {branding.show_title !== false && (
              <Typography.Title
                level={5}
                className="mb-0 ms-2 d-flex justify-content-center logo-text text-white"
              >
                {branding.app_title ? (
                  <>
                    {branding.app_title.trim().split(" ")[0]}
                    {branding.app_title.trim().split(" ").slice(1).join(" ") && (
                      <span
                        className="ms-1"
                        style={{
                          color: "var(--accent-gold, #d4af37)",
                          fontWeight: 700,
                        }}
                      >
                        {branding.app_title.trim().split(" ").slice(1).join(" ")}
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    IVR
                    <span
                      className="ms-1"
                      style={{
                        color: "var(--accent-gold, #d4af37)",
                        fontWeight: 700,
                      }}
                    >
                      MANAGEMENT
                    </span>
                  </>
                )}
              </Typography.Title>
            )}
          </Link>
        </div>

        <Scrollbars>
          <div className="sidebar-inner slimscroll">
            <div id="sidebar-menu" className="sidebar-menu">
              <div className="sidebar-profile-dropdown px-3 pt-3 pb-2">
                <Dropdown
                  menu={{
                    items: [
                      {
                        key: "profile",
                        icon: <UserOutlined />,
                        label: (
                          <Link to={all_routes.myProfile}>
                            My Profile
                          </Link>
                        ),
                      },
                      {
                        key: "logout",
                        icon: <LogoutOutlined />,
                        label: "Logout",
                        onClick: handleLogout,
                      },
                    ],
                  }}
                  trigger={["click"]}
                  placement="bottomLeft"
                >
                  <div
                    className="sidebar-profile-user-box d-flex align-items-center w-100"
                    style={{ cursor: "pointer", borderRadius: "30px" }}
                  >
                    <div
                      className="avatar avatar-md avatar-rounded flex-shrink-0 d-flex align-items-center justify-content-center sidebar-profile-avatar-wrapper"
                      style={{
                        width: "36px",
                        height: "36px",
                        borderRadius: "50%",
                      }}
                    >
                      <Avatar
                        shape="circle"
                        src={
                          userData?.profile_img &&
                          userData.profile_img !== "null" &&
                          userData.profile_img.trim() !== ""
                            ? getImageFromServer(
                                userData?.profile_img,
                                "profile-images",
                              )
                            : undefined
                        }
                        icon={<UserOutlined />}
                        size={36}
                        style={{
                          backgroundColor: "var(--primary-color, #0e5c44)",
                          color: "#ffffff",
                          borderRadius: "50%",
                        }}
                      />
                    </div>
                    <div className="text-start ms-3 flex-grow-1 overflow-hidden logo-text">
                      <h6
                        className="fs-14 fw-semibold mb-0 text-truncate"
                        style={{ lineHeight: "1.2" }}
                      >
                        {userData?.name || "User"}
                      </h6>
                      <p
                        className="fs-12 mb-0 text-truncate"
                        style={{ lineHeight: "1.2" }}
                      >
                        {userData?.email || "System Admin"}
                      </p>
                    </div>
                    <div className="d-flex flex-column align-items-center justify-content-center logo-text flex-shrink-0 ms-1">
                      <i
                        className="ti ti-selector fs-16"
                        style={{ color: "var(--accent-gold, #d4af37)" }}
                      ></i>
                    </div>
                  </div>
                </Dropdown>
              </div>
              <ul>
                {filteredMenu?.map((mainLabel, index) => (
                  <React.Fragment key={`main-${index}`}>
                    <li className="menu-title">
                      <span>{mainLabel?.tittle}</span>
                    </li>
                    <li>
                      <ul>
                        {mainLabel?.submenuItems?.map(
                          (title: any, i: number) => {
                            const activeTitle = isItemActive(title);

                            return (
                              <li className="submenu" key={`title-${i}`}>
                                <Link
                                  to={title?.submenu ? "#" : title?.link || "#"}
                                  onClick={(e) => {
                                    if (title?.submenu) {
                                      e.preventDefault();
                                    }
                                    handleClick(
                                      title?.label,
                                      title?.themeSetting,
                                      getLayoutClass(title?.label),
                                    );
                                  }}
                                  className={`${subOpen === title?.label ? "subdrop" : ""} ${activeTitle ? "active" : ""}`}
                                >
                                  {typeof title.icon === "string" ? (
                                    <i className={`ti ti-${title.icon}`}></i>
                                  ) : isValidElement(title.icon) ? (
                                    title.icon
                                  ) : null}
                                  <span>{title?.label}</span>
                                  {title?.dot && (
                                    <span className="badge badge-danger fs-10 fw-medium text-white p-1">
                                      Hot
                                    </span>
                                  )}
                                  <span
                                    className={
                                      title?.submenu ? "menu-arrow" : ""
                                    }
                                  />
                                </Link>
                                {title?.submenu !== false &&
                                  subOpen === title?.label && (
                                    <ul
                                      style={{
                                        display:
                                          subOpen === title?.label
                                            ? "block"
                                            : "none",
                                      }}
                                    >
                                      {title?.submenuItems?.map(
                                        (item: any, j: any) => {
                                          const activeSub = isItemActive(item);
                                          return (
                                            <li
                                              className={
                                                item?.submenuItems
                                                  ? "submenu submenu-two"
                                                  : ""
                                              }
                                              key={`item-${j}`}
                                            >
                                              <Link
                                                to={
                                                  item?.submenu
                                                    ? "#"
                                                    : item?.link
                                                }
                                                className={`${activeSub ? "active" : ""} ${subsidebar === item?.label ? "subdrop" : ""}`}
                                                onClick={() => {
                                                  toggleSubsidebar(item?.label);
                                                }}
                                              >
                                                {item?.label}
                                                <span
                                                  className={
                                                    item?.submenu
                                                      ? "menu-arrow"
                                                      : ""
                                                  }
                                                />
                                              </Link>
                                              {item?.submenuItems ? (
                                                <ul
                                                  style={{
                                                    display:
                                                      subsidebar === item?.label
                                                        ? "block"
                                                        : "none",
                                                  }}
                                                >
                                                  {item?.submenuItems?.map(
                                                    (items: any, k: any) => (
                                                      <li
                                                        key={`submenu-item-${k}`}
                                                      >
                                                        <Link
                                                          to={
                                                            items?.submenu
                                                              ? "#"
                                                              : items?.link
                                                          }
                                                          className={`${
                                                            subsidebar ===
                                                            items?.label
                                                              ? "submenu-two subdrop"
                                                              : "submenu-two"
                                                          } ${
                                                            items?.submenuItems
                                                              ?.map(
                                                                (link: any) =>
                                                                  link.link,
                                                              )
                                                              .includes(
                                                                Location.pathname,
                                                              ) ||
                                                            items?.link ===
                                                              Location.pathname
                                                              ? "active"
                                                              : ""
                                                          } ${
                                                            hasChildrenActive(
                                                              items?.children,
                                                            )
                                                              ? "active"
                                                              : ""
                                                          }`}
                                                        >
                                                          {items?.label}
                                                        </Link>
                                                      </li>
                                                    ),
                                                  )}
                                                </ul>
                                              ) : null}
                                            </li>
                                          );
                                        },
                                      )}
                                    </ul>
                                  )}
                              </li>
                            );
                          },
                        )}
                      </ul>
                    </li>
                  </React.Fragment>
                ))}
              </ul>
            </div>
          </div>
        </Scrollbars>
      </div>
    </>
  );
};

export default Sidebar;
