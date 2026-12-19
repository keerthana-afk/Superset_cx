import { Button, Dropdown, MenuProps, Typography } from "antd";

const Export = ({
  handleExport,
}: {
  handleExport?: (type: "pdf" | "excel") => void;
}) => {
  const items: MenuProps["items"] = [
    {
      key: "1",
      label: (
        <Typography onClick={() => handleExport?.("pdf")}>
          <i className="ti ti-file-type-pdf me-2" />
          PDF
        </Typography>
      ),
    },
    {
      key: "2",
      label: (
        <Typography onClick={() => handleExport?.("excel")}>
          <i className="ti ti-file-type-xls me-2" />
          Excel
        </Typography>
      ),
    },
  ];

  return (
    <Dropdown menu={{ items }} placement="bottom">
      <Button
        type="primary"
        className="btn-theme-primary d-inline-flex align-items-center"
      >
        <i className="ti ti-file-export me-2" />
        Export
      </Button>
    </Dropdown>
  );
};

export default Export;
