import { Typography } from "antd";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";

const Footer = () => {
  const branding = useSelector(
    (state: any) => state.themeSetting?.branding || {},
  );

  const showFooter =
    branding.show_footer !== undefined ? branding.show_footer : true;
  const footerText =
    branding.footer_text !== undefined
      ? branding.footer_text
      : "Copyright 2026 Designed & Developed By";
  const companyName =
    branding.footer_company_name !== undefined
      ? branding.footer_company_name
      : "Agnoshin";
  const companyUrl = branding.footer_company_url || "";

  if (!showFooter) {
    return null;
  }

  const isExternalUrl =
    companyUrl.startsWith("http://") || companyUrl.startsWith("https://");

  return (
    <div className="footer d-sm-flex align-items-center justify-content-end border-top bg-white p-3">
      <Typography className="d-flex align-items-center gap-1 fs-13 text-muted mb-0">
        <span>{footerText}</span>
        {companyName &&
          (isExternalUrl ? (
            <a
              href={companyUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#0e5c44", fontWeight: 600 }}
            >
              {companyName}
            </a>
          ) : (
            <Link
              to={companyUrl || "#"}
              style={{ color: "#0e5c44", fontWeight: 600 }}
            >
              {companyName}
            </Link>
          ))}
      </Typography>
    </div>
  );
};

export default Footer;
