import React, { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { RootState } from "../core/data/redux/store";
import { useQuery } from "@apollo/client";
import { VERIFY_TOKEN } from "../core/data/queries/signin";
import { decryptData } from "../utils/crypto/crypto";
import { updateUserDetails } from "../core/data/redux/authSlice";
import { authRoutes } from "./router/router.link";

const AuthFeature = () => {
  const location = useLocation();
  const dispatch = useDispatch();
  const token = useSelector((state: RootState) => state.auth.token);

  const { data, loading } = useQuery(VERIFY_TOKEN, {
    fetchPolicy: "network-only",
  });

  const layoutPages =
    location.pathname === "/coming-soon" ||
    location.pathname === "/error-404" ||
    location.pathname === "/error-500" ||
    location.pathname === "/under-maintenance" ||
    location.pathname === "/under-construction";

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

  // Showing loader until verify the token and permissions
  if (loading) {
    return (
      <div id="global-loader">
        <div className="page-loader"></div>
      </div>
    );
  }

  // Redirect to home page if user already logged in
  if (token && data?.verifyToken?.validity && !layoutPages) {
    let authPath = authRoutes.find(
      (route) => route.path === location.pathname,
    )?.path;
    let redirectPath =
      location.pathname === authPath ? "/cx-designer/workflows" : "/error-404";
    return <Navigate to={redirectPath} state={{ from: location }} replace />;
  }

  return (
    <div
      className={`bg-linear-gradiant ${
        layoutPages ? "d-flex align-items-center justify-content-center" : ""
      }`}
    >
      <div className="main-wrapper">
        <Outlet />
      </div>
    </div>
  );
};

export default AuthFeature;
