import React, { useCallback, useMemo, useState } from "react";
import { Table, Tag, Tooltip, Button, Modal, Spin, Typography } from "antd";
import {
  PlusOutlined,
  DownloadOutlined,
  EditOutlined,
  DeleteOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { useQuery, useMutation, useLazyQuery } from "@apollo/client";
import { toast } from "react-toastify";
import CommonModal from "../../../../common/modal";
import CustomInput from "../../../../common/input";
import ImportModalView from "./import-modal-view";
import RenameModalView from "./rename-modal-view";
import { downloadPemFile } from "./download-pem";
import {
  GET_TRUST_STORE_CERTIFICATES,
  GET_TRUST_STORE_CERTIFICATE_PEM,
  DELETE_TRUST_STORE_CERTIFICATE,
} from "../../../../core/data/queries/trust-store";

const { Text } = Typography;

export const TrustStoreTab: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const { loading, data, refetch } = useQuery(GET_TRUST_STORE_CERTIFICATES, {
    fetchPolicy: "network-only",
  });

  const [deleteCert] = useMutation(DELETE_TRUST_STORE_CERTIFICATE);
  const [fetchCertificatePem, { loading: downloading }] = useLazyQuery(
    GET_TRUST_STORE_CERTIFICATE_PEM,
  );

  const handleDelete = useCallback(
    (filename: string) => {
      Modal.confirm({
        title: "Delete Certificate",
        content: `Are you sure you want to delete certificate "${filename}"? This action cannot be undone.`,
        okText: "Yes, Delete",
        okType: "danger",
        cancelText: "Cancel",
        onOk: async () => {
          try {
            const result = await deleteCert({ variables: { filename } });
            if (result.data?.deleteTrustStoreCertificate) {
              toast.success(`Certificate "${filename}" deleted successfully`);
              refetch();
            } else {
              toast.error("Certificate could not be deleted");
            }
          } catch (err: any) {
            toast.error(err?.message || "Failed to delete certificate");
          }
        },
      });
    },
    [deleteCert, refetch],
  );

  const handleDownload = useCallback(
    async (filename: string) => {
      try {
        const result = await fetchCertificatePem({
          variables: { filename },
          fetchPolicy: "network-only",
        });
        const cert = result.data?.getTrustStoreCertificatePem;
        if (!cert?.pem) {
          toast.error("Certificate content could not be loaded");
          return;
        }
        downloadPemFile(cert.pem, cert.filename || filename);
        toast.success(`Downloaded ${cert.filename || filename}`);
      } catch (err: any) {
        toast.error(err?.message || "Failed to download certificate");
      }
    },
    [fetchCertificatePem],
  );

  const certificates = useMemo(() => {
    const list = data?.getTrustStoreCertificates || [];
    if (!searchTerm.trim()) return list;
    const term = searchTerm.toLowerCase();
    return list.filter(
      (c: any) =>
        c.filename?.toLowerCase().includes(term) ||
        c.subject?.toLowerCase().includes(term) ||
        c.issuer?.toLowerCase().includes(term) ||
        c.fingerprint?.toLowerCase().includes(term),
    );
  }, [data, searchTerm]);

  const columns = useMemo(
    () => [
      {
        title: "Filename",
        dataIndex: "filename",
        key: "filename",
        sorter: (a: any, b: any) => a.filename.localeCompare(b.filename),
        render: (text: string) => (
          <span className="fw-semibold text-dark font-monospace fs-13">
            {text}
          </span>
        ),
      },
      {
        title: "Type",
        dataIndex: "isCA",
        key: "isCA",
        sorter: (a: any, b: any) => Number(a.isCA) - Number(b.isCA),
        render: (isCA: boolean) => (
          <Tag
            color={isCA ? "blue" : "green"}
            className="rounded-pill px-2 py-0 fs-12 fw-medium border-0"
          >
            {isCA ? "Root / Intermediate CA" : "Leaf Certificate"}
          </Tag>
        ),
      },
      {
        title: "Subject",
        dataIndex: "subject",
        key: "subject",
        ellipsis: true,
        sorter: (a: any, b: any) =>
          (a.subject || "").localeCompare(b.subject || ""),
        render: (subject: string) => (
          <Tooltip title={subject}>
            <span className="fs-13 text-secondary text-truncate d-inline-block max-w-220">
              {subject}
            </span>
          </Tooltip>
        ),
      },
      {
        title: "Fingerprint (SHA-256)",
        dataIndex: "fingerprint",
        key: "fingerprint",
        render: (fp: string) => (
          <code className="bg-light px-2 py-1 rounded text-dark fs-12 font-monospace">
            {fp ? `${fp.substring(0, 16)}...` : "Unknown"}
          </code>
        ),
      },
      {
        title: "Valid To",
        dataIndex: "validTo",
        key: "validTo",
        sorter: (a: any, b: any) =>
          new Date(a.validTo).getTime() - new Date(b.validTo).getTime(),
        render: (date: string) => {
          if (!date || date === "Unknown")
            return <span className="text-muted fs-13">Unknown</span>;
          const isExpired = new Date(date) < new Date();
          const formattedDate = new Date(date).toLocaleString(undefined, {
            year: "numeric",
            month: "short",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
          });
          return (
            <Tag
              color={isExpired ? "red" : "default"}
              className="rounded-2 fs-12"
            >
              {formattedDate} {isExpired ? "(Expired)" : ""}
            </Tag>
          );
        },
      },
      {
        title: "Actions",
        key: "actions",
        align: "center" as const,
        render: (_: any, record: any) => (
          <div className="d-flex align-items-center justify-content-center gap-2">
            <Tooltip title="Download Certificate">
              <Button
                type="text"
                size="small"
                className="text-primary p-0 d-inline-flex align-items-center justify-content-center btn-icon-28"
                disabled={downloading}
                onClick={() => handleDownload(record.filename)}
              >
                <DownloadOutlined className="fs-15" />
              </Button>
            </Tooltip>

            <CommonModal
              title="Rename Certificate"
              triggerText={
                <Tooltip title="Rename Certificate">
                  <Button
                    type="text"
                    size="small"
                    className="text-secondary p-0 d-inline-flex align-items-center justify-content-center btn-icon-28"
                  >
                    <EditOutlined className="fs-15" />
                  </Button>
                </Tooltip>
              }
              width={500}
              okText="Rename"
              view={<RenameModalView cert={record} refetch={refetch} />}
            />

            <Tooltip title="Delete Certificate">
              <Button
                type="text"
                danger
                size="small"
                className="p-0 d-inline-flex align-items-center justify-content-center btn-icon-28"
                onClick={() => handleDelete(record.filename)}
              >
                <DeleteOutlined className="fs-15" />
              </Button>
            </Tooltip>
          </div>
        ),
      },
    ],
    [handleDelete, handleDownload, downloading, refetch],
  );

  return (
    <div className="card mb-4">
      {/* Top Header */}
      <div className="card-header bg-white p-4 border-bottom border-light d-flex align-items-center justify-content-between flex-wrap gap-3">
        <div className="d-flex align-items-center gap-3">
          <div className="rounded-3 p-3 d-flex align-items-center justify-content-center flex-shrink-0 bg-theme-transparent text-theme-primary header-icon-box">
            <i className="ti ti-certificate fs-26" />
          </div>
          <div>
            <div className="d-flex align-items-center gap-2">
              <h4 className="fw-bold text-dark mb-0 fs-18">
                Trust Store Management
              </h4>
              <Tag
                color="success"
                className="rounded-pill px-3 py-1 fw-semibold fs-12 border-0"
              >
                {certificates.length} Certificate(s)
              </Tag>
            </div>
            <p className="text-muted fs-13 mb-0 mt-1">
              Manage trusted Root CAs and leaf certificates for secure LDAP /
              LDAPS outbound connections.
            </p>
          </div>
        </div>

        <div className="d-flex align-items-center gap-2">
          <CommonModal
            title="Import New Certificate"
            triggerText={
              <Button
                type="primary"
                className="d-inline-flex align-items-center gap-2 rounded-3 shadow-sm fw-medium btn-theme-primary"
                icon={<PlusOutlined />}
              >
                Import Certificate
              </Button>
            }
            width={650}
            okText="Submit & Import"
            view={<ImportModalView refetch={refetch} />}
          />
        </div>
      </div>

      {/* Card Body */}
      <div className="card-body p-4 bg-light-subtle">
        {/* Search bar */}
        <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
          <div className="position-relative min-w-280">
            <CustomInput
              value={searchTerm}
              onChange={(e: any) => setSearchTerm(e.target.value)}
              placeholder="Search by filename, subject, issuer..."
            />
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-3 border overflow-hidden">
          <Table
            columns={columns}
            dataSource={certificates}
            loading={loading}
            rowKey="filename"
            pagination={{
              pageSize: 10,
              showSizeChanger: true,
              pageSizeOptions: ["10", "20", "50"],
              showTotal: (total, range) =>
                `${range[0]}-${range[1]} of ${total} items`,
            }}
            scroll={{ x: 900 }}
          />
        </div>
      </div>

      {/* Footer */}
      <div className="card-footer bg-white p-3 px-4 border-top border-light d-flex align-items-center justify-content-between flex-wrap gap-2">
        <span className="fs-12 text-muted d-flex align-items-center gap-1">
          <i className="ti ti-info-circle text-success fs-15" />
          Certificates imported into the Trust Store are automatically trusted
          during LDAPS / SSL connection validation.
        </span>
      </div>
    </div>
  );
};

export default TrustStoreTab;
