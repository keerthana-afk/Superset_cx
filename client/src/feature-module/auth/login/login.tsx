import React, { useState } from "react";
import ImageWithBasePath from "../../../core/common/imageWithBasePath";
import { useNavigate } from "react-router-dom";
import { all_routes } from "../../router/all_routes";
import { useLazyQuery, useMutation } from "@apollo/client";
import {
  LOGIN_MUTATION,
  CHECK_USER_AUTH_TYPE,
} from "../../../core/data/queries/signin";
import { useDispatch, useSelector } from "react-redux";
import { loginSuccess } from "../../../core/data/redux/authSlice";
import { encryptData } from "../../../utils/crypto/crypto";
import { Button, Input, Tag, Typography } from "antd";
import { toast } from "react-toastify";
import { ArrowLeft, Lock, User } from "react-feather";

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

const Login = () => {
  const routes = all_routes;
  const navigation = useNavigate();
  const dispatch = useDispatch();

  const branding = useSelector(
    (state: any) => state.themeSetting?.branding || {},
  );
  const showFooter =
    branding.show_footer !== undefined ? branding.show_footer : true;
  const footerText =
    branding.footer_text !== undefined
      ? branding.footer_text
      : "Copyright 2026";
  const companyName =
    branding.footer_company_name !== undefined
      ? branding.footer_company_name
      : "Agnoshin";

  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [authType, setAuthType] = useState<"local" | "ldap">("local");
  const [isUsernameFocused, setIsUsernameFocused] = useState<boolean>(false);
  const [isPasswordFocused, setIsPasswordFocused] = useState<boolean>(false);

  const [checkAuthTypeQuery, { loading: checkingAuthType }] = useLazyQuery(
    CHECK_USER_AUTH_TYPE,
    { fetchPolicy: "no-cache" },
  );

  const [login, { loading: loggingIn }] = useMutation(LOGIN_MUTATION);

  const executeLogin = async (targetEmail: string, pass?: string) => {
    try {
      const encryptedPassword = pass ? encryptData(pass) : "";
      const { data } = await login({
        variables: { email: targetEmail.trim(), password: encryptedPassword },
      });
      if (data?.login?.token) {
        dispatch(loginSuccess(data.login));
        navigation(routes.adminDashboard);
      } else {
        toast.error("Login failed. Please check your credentials.");
      }
    } catch (err: any) {
      toast.error(err?.message || "Login failed");
    }
  };

  const handleNextClick = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanedEmail = email.trim();
    if (!cleanedEmail) {
      toast.error("Please enter your Username or Email.");
      return;
    }
    try {
      const { data } = await checkAuthTypeQuery({
        variables: { email: cleanedEmail },
      });

      if (!data?.checkUserAuthType?.exists) {
        toast.error("User not found.");
        return;
      }

      const resolvedType = (
        data?.checkUserAuthType?.authType || "local"
      ).toLowerCase() as "local" | "ldap";
      setAuthType(resolvedType);

      if (resolvedType === "ldap") {
        await executeLogin(cleanedEmail, "");
      } else {
        setStep(2);
      }
    } catch (err: any) {
      console.error("[Login] Error during auth type check:", err);
      toast.error(
        err?.message ||
          "Failed to connect to backend server. Please verify backend is running on port 3002.",
      );
    }
  };

  const handleLoginSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!password) {
      toast.error("Please enter your Password.");
      return;
    }
    await executeLogin(email, password);
  };

  return (
    <div className="container-fluid p-0 lux-login-wrapper">
      <div className="row g-0 vh-100">
        {/* ─── LEFT BRANDING PANEL (DUBAI SKYLINE & GOLD S-CURVE) ─────────────── */}
        <div className="col-lg-6 d-none d-lg-flex align-items-center justify-content-center lux-left-panel p-5 position-relative">
          {/* Subtle Arabesque Pattern Overlay */}
          <div className="lux-arabesque-pattern"></div>

          {/* Transparent Dubai Skyline Vector Silhouette Overlay */}
          <svg
            className="lux-skyline-svg"
            viewBox="0 0 1200 600"
            preserveAspectRatio="xMidYMax slice"
          >
            <defs>
              <linearGradient id="skylineGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#d4af37" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#4ade80" stopOpacity="0.2" />
              </linearGradient>
            </defs>
            {/* Water Reflection Base */}
            <rect
              x="0"
              y="540"
              width="1200"
              height="60"
              fill="url(#skylineGradient)"
              opacity="0.3"
            />
            <line
              x1="0"
              y1="540"
              x2="1200"
              y2="540"
              stroke="#d4af37"
              strokeWidth="1.5"
              opacity="0.4"
            />

            {/* Burj Al Arab (Left Sail Structure) */}
            <path
              d="M 120 540 L 120 220 Q 210 320 210 540 Z"
              fill="url(#skylineGradient)"
            />
            <line
              x1="120"
              y1="220"
              x2="220"
              y2="540"
              stroke="#d4af37"
              strokeWidth="1.5"
              opacity="0.6"
            />
            <line
              x1="120"
              y1="300"
              x2="175"
              y2="300"
              stroke="#d4af37"
              strokeWidth="1"
              opacity="0.5"
            />
            <line
              x1="120"
              y1="380"
              x2="195"
              y2="380"
              stroke="#d4af37"
              strokeWidth="1"
              opacity="0.5"
            />

            {/* Dubai Skyscrapers Cluster Left */}
            <rect
              x="240"
              y="360"
              width="45"
              height="180"
              fill="url(#skylineGradient)"
            />
            <polygon
              points="262,310 240,360 285,360"
              fill="url(#skylineGradient)"
            />
            <rect
              x="300"
              y="310"
              width="55"
              height="230"
              fill="url(#skylineGradient)"
            />
            <rect
              x="370"
              y="400"
              width="40"
              height="140"
              fill="url(#skylineGradient)"
            />

            {/* Burj Khalifa (Central Iconic Tower Spire) */}
            <polygon
              points="600,40 596,160 604,160"
              fill="#d4af37"
              opacity="0.9"
            />
            <rect
              x="592"
              y="160"
              width="16"
              height="90"
              fill="url(#skylineGradient)"
            />
            <rect
              x="584"
              y="250"
              width="32"
              height="100"
              fill="url(#skylineGradient)"
            />
            <rect
              x="572"
              y="350"
              width="56"
              height="100"
              fill="url(#skylineGradient)"
            />
            <rect
              x="556"
              y="450"
              width="88"
              height="90"
              fill="url(#skylineGradient)"
            />
            <line
              x1="600"
              y1="40"
              x2="600"
              y2="540"
              stroke="#ffffff"
              strokeWidth="1"
              opacity="0.4"
            />

            {/* Dubai Skyscrapers Cluster Right */}
            <rect
              x="670"
              y="330"
              width="50"
              height="210"
              fill="url(#skylineGradient)"
            />
            <polygon
              points="695,270 670,330 720,330"
              fill="url(#skylineGradient)"
            />
            <rect
              x="735"
              y="380"
              width="45"
              height="160"
              fill="url(#skylineGradient)"
            />
            <rect
              x="795"
              y="290"
              width="60"
              height="250"
              fill="url(#skylineGradient)"
            />
            <polygon
              points="825,230 795,290 855,290"
              fill="url(#skylineGradient)"
            />
            <rect
              x="870"
              y="410"
              width="50"
              height="130"
              fill="url(#skylineGradient)"
            />
            <rect
              x="935"
              y="350"
              width="40"
              height="190"
              fill="url(#skylineGradient)"
            />
          </svg>

          {/* Broad Sweeping Gold S-Curve Wave Divider SVG */}
          <svg
            className="lux-curve-svg"
            viewBox="0 0 100 1000"
            preserveAspectRatio="none"
          >
            <path
              d="M 30,0 C 85,350 85,650 25,1000 L 100,1000 L 100,0 Z"
              fill="#ffffff"
            />
            <path
              d="M 30,0 C 85,350 85,650 25,1000"
              fill="none"
              stroke="#d4af37"
              strokeWidth="3.5"
            />
          </svg>

          {/* Left Panel Brand Content */}
          <div className="text-center z-index-2 max-w-450 position-relative me-4">
            <div className="mb-4 d-inline-block p-2">
              {branding.app_logo ? (
                <img
                  src={getResolvedPath(branding.app_logo)}
                  alt="Emblem Logo"
                  className="img-fluid logo-emblem-img"
                  style={{
                    maxHeight: "175px",
                    width: "auto",
                    objectFit: "contain",
                  }}
                />
              ) : (
                <ImageWithBasePath
                  className="img-fluid logo-emblem-img"
                  src="assets/img/logo-white.png"
                  alt="Emblem Logo"
                  style={{ maxHeight: "175px", width: "auto" }}
                />
              )}
            </div>
            <h1 className="lux-brand-title mb-2">
              {branding.app_title ? (
                <>
                  {branding.app_title.trim().split(" ")[0]}
                  {branding.app_title.trim().split(" ").slice(1).join(" ") && (
                    <span className="gold-text ms-2">
                      {branding.app_title.trim().split(" ").slice(1).join(" ")}
                    </span>
                  )}
                </>
              ) : (
                <>
                 MOI <span className="gold-text">IVR</span>
                </>
              )}
            </h1>
            <p className="lux-brand-subtitle mb-4">Management & Analytics</p>
            <div className="lux-ornament">
              <span>✦</span>
            </div>
          </div>
        </div>

        {/* ─── RIGHT FORM PANEL (CRISP WHITE BACKGROUND & COMPACT LUXURY CARD) ─ */}
        <div className="col-lg-6 col-12 lux-right-panel d-flex align-items-center justify-content-center p-4 p-md-5">
          <div className="w-100" style={{ maxWidth: "400px" }}>
            <div className="lux-card">
              {/* ELEGANT COMPACT GOLD EMBLEM AT TOP OF CARD */}
              <div className="text-center mb-3">
                {branding.app_logo ? (
                  <img
                    src={getResolvedPath(branding.app_logo)}
                    alt="Emblem"
                    className="img-fluid lux-small-emblem mb-3"
                    style={{
                      maxHeight: "60px",
                      width: "auto",
                      objectFit: "contain",
                    }}
                  />
                ) : (
                  <ImageWithBasePath
                    src="assets/img/logo-white.png"
                    className="img-fluid lux-small-emblem mb-3"
                    alt="Emblem"
                  />
                )}
                <h2 className="lux-title mb-1">Welcome Back</h2>
                <div className="lux-ornament mb-3">
                  <span>✦</span>
                </div>
              </div>

              <form onSubmit={step === 1 ? handleNextClick : handleLoginSubmit}>
                {step === 1 ? (
                  <>
                    <p className="text-center text-muted fs-13 mb-4">
                      Enter your username or email to continue
                    </p>

                    <div className="mb-4 lux-input">
                      <label className="form-label text-dark font-weight-medium fs-13 mb-2">
                        Username
                      </label>
                      <div className="position-relative">
                        <Input
                          size="large"
                          placeholder="Enter your username"
                          value={email}
                          autoFocus
                          prefix={
                            <User size={16} className="text-muted me-2" />
                          }
                          onChange={(e) => setEmail(e.target.value)}
                          onFocus={() => setIsUsernameFocused(true)}
                          onBlur={() => setIsUsernameFocused(false)}
                        />
                        {isUsernameFocused && !email && (
                          <span className="lux-custom-caret" />
                        )}
                      </div>
                    </div>

                    <Button
                      type="primary"
                      size="large"
                      htmlType="submit"
                      block
                      loading={checkingAuthType || loggingIn}
                      className="w-100 lux-btn d-flex align-items-center justify-content-center"
                    >
                      <span className="font-weight-bold fs-15">Next</span>
                    </Button>
                  </>
                ) : (
                  <>
                    <div className="d-flex align-items-center mb-3 pb-2 border-bottom">
                      <Button
                        type="text"
                        icon={<ArrowLeft size={18} />}
                        onClick={() => {
                          setStep(1);
                          setPassword("");
                        }}
                        className="p-0 me-2 text-muted"
                      />
                      <div className="flex-grow-1 overflow-hidden d-flex align-items-center justify-content-between">
                        <Typography.Text
                          ellipsis
                          className="font-weight-bold fs-14 text-dark me-2"
                        >
                          {email}
                        </Typography.Text>
                        <Tag color={authType === "ldap" ? "blue" : "green"}>
                          {authType === "ldap" ? "LDAP" : "Local"}
                        </Tag>
                      </div>
                    </div>

                    <p className="text-center text-muted fs-13 mb-4">
                      Enter your password to complete sign in
                    </p>

                    <div className="mb-4 lux-input">
                      <label className="form-label text-dark font-weight-medium fs-13 mb-2">
                        Password
                      </label>
                      <div className="position-relative">
                        <Input.Password
                          size="large"
                          placeholder="Enter your password"
                          value={password}
                          autoFocus
                          prefix={
                            <Lock size={16} className="text-muted me-2" />
                          }
                          onChange={(e) => setPassword(e.target.value)}
                          onFocus={() => setIsPasswordFocused(true)}
                          onBlur={() => setIsPasswordFocused(false)}
                        />
                        {isPasswordFocused && !password && (
                          <span className="lux-custom-caret" />
                        )}
                      </div>
                    </div>

                    <Button
                      type="primary"
                      size="large"
                      htmlType="submit"
                      block
                      loading={loggingIn}
                      className="w-100 lux-btn d-flex align-items-center justify-content-center"
                    >
                      <span className="font-weight-bold fs-15">Sign In</span>
                    </Button>
                  </>
                )}
              </form>

              <div className="lux-ornament mt-4">
                <span>✦</span>
              </div>
            </div>

            {showFooter && (
              <div className="mt-4 text-center">
                <p className="mb-0 text-muted fs-12">
                  {footerText} {companyName}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
