import React, { useEffect, useMemo } from "react";
import { Navigate, useLocation, matchPath } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "../../core/data/redux/store";
import { useQuery } from "@apollo/client";
import { VERIFY_TOKEN } from "../../core/data/queries/signin";
import { decryptData } from "../../utils/crypto/crypto";
import { updateUserDetails } from "../../core/data/redux/authSlice";
import { publicRoutes } from "./router.link";

const ProtectedRoute = ({ children }: { children: JSX.Element }) => {
  const token = useSelector((state: RootState) => state.auth.token);
  const location = useLocation();
  const dispatch = useDispatch();

  const { data, error, loading, refetch } = useQuery(VERIFY_TOKEN, {
    fetchPolicy: "network-only",
  });

  useEffect(() => {
    if (data?.verifyToken?.permissions) {
      let { id, permissions, name, email, profile_img } = data?.verifyToken;
      permissions = decryptData(permissions);
      dispatch(
        updateUserDetails({
          permissions,
          id,
          name,
          email,
          profile_img,
        }),
      );
    }
  }, [data?.verifyToken, dispatch]);

  const route: any = useMemo(
    () =>
      publicRoutes.find((route) => matchPath(route.path, location.pathname)),
    [location.pathname],
  );

  useEffect(() => {
    refetch();
  }, [location.pathname, refetch]);

  // Block only the first check. Later permission refreshes keep the page mounted.
  if (loading && !data) {
    return (
      <div id="global-loader">
        <div className="page-loader"></div>
      </div>
    );
  }

  // Redirect to login if no token, token is invalid, or error occurred
  if (!token || error || !data?.verifyToken?.validity) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (
    route?.permission &&
    data?.verifyToken?.permissions &&
    !decryptData(data?.verifyToken?.permissions)?.some((item: string) =>
      Array.isArray(route.permission)
        ? route.permission.includes(item)
        : item === route.permission,
    )
  ) {
    const userPermissions = decryptData(data?.verifyToken?.permissions) || [];

    // If they landed on a root/dashboard route but lack permission, fallback to their first allowed route
    if (
      location.pathname === "/" ||
      location.pathname.includes("/cx-designer/") ||
      location.pathname.includes("dashboard") ||
      location.pathname === "/cx-designer/workflows" ||
      location.pathname === "/cx-designer/workflow-groups"
    ) {
      const firstAllowedRoute = publicRoutes.find((r: any) => {
        if (!r.permission) return false;
        return userPermissions.some((item: string) =>
          Array.isArray(r.permission)
            ? r.permission.includes(item)
            : item === r.permission,
        );
      });
      if (firstAllowedRoute) {
        return <Navigate to={firstAllowedRoute.path} replace />;
      }
    }

    return <Navigate to="/error-404" state={{ from: location }} replace />;
  }

  return children;
};

export default ProtectedRoute;
