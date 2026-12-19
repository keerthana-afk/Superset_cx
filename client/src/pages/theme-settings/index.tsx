import React from "react";
import Breadcrumbs from "../../common/breadcrumb";
import Footer from "../../common/footer";
import ThemeTab from "../general-settings/components/theme-tab";

const ThemeSettingsPage: React.FC = () => {
  return (
    <div className="page-wrapper">
      <div className="content">
        <Breadcrumbs
          title="Theme & Appearance Settings"
          data={[{ title: "Administration" }, { title: "Theme Settings" }]}
        />
        <ThemeTab />
      </div>
      <Footer />
    </div>
  );
};

export default ThemeSettingsPage;
