import React, {
  forwardRef,
  useImperativeHandle,
  useState,
  useRef,
} from "react";
import { Upload, Button } from "antd";
import { InboxOutlined } from "@ant-design/icons";
import type { RcFile } from "antd/es/upload";
import { toast } from "react-toastify";

const { Dragger } = Upload;

export interface CertificateUploaderHandle {
  submitForm: () => Promise<void>;
  clear: () => void;
}

interface CertificateUploaderProps {
  onFilesSelect: (files: RcFile[]) => void;
  onClear: () => void;
}

const CertificateUploader = forwardRef<
  CertificateUploaderHandle,
  CertificateUploaderProps
>(({ onFilesSelect, onClear }, ref) => {
  const [fileList, setFileList] = useState<RcFile[]>([]);
  const pendingFilesRef = useRef<RcFile[]>([]);
  const uploadTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useImperativeHandle(ref, () => ({
    submitForm: async () => {},
    clear: () => {
      setFileList([]);
    },
  }));

  const uploadProps = {
    name: "file",
    multiple: true,
    accept: ".pem,.crt,.cer,.key",
    showUploadList: false,
    beforeUpload: (file: RcFile) => {
      const isCert =
        file.name.toLowerCase().endsWith(".pem") ||
        file.name.toLowerCase().endsWith(".crt") ||
        file.name.toLowerCase().endsWith(".cer") ||
        file.name.toLowerCase().endsWith(".key");

      if (!isCert) {
        toast.error(
          `${file.name} is not a valid certificate file (only .pem, .crt, .cer, .key are allowed)`,
        );
        return Upload.LIST_IGNORE;
      }

      pendingFilesRef.current.push(file);

      if (uploadTimeoutRef.current) {
        clearTimeout(uploadTimeoutRef.current);
      }

      uploadTimeoutRef.current = setTimeout(() => {
        const newFiles = [...pendingFilesRef.current];
        setFileList((prev) => {
          const updated = [...prev, ...newFiles];
          onFilesSelect(updated);
          return updated;
        });
        pendingFilesRef.current = [];
        uploadTimeoutRef.current = null;
      }, 50);

      return false; // Prevent automatic HTTP post upload
    },
  };

  return (
    <div className="d-flex flex-column gap-3">
      <Dragger
        {...uploadProps}
        style={{
          border: "2px dashed #3b82f6",
          borderRadius: "12px",
          background: "rgba(59, 130, 246, 0.03)",
          padding: "28px 16px",
        }}
      >
        <p className="ant-upload-drag-icon d-flex justify-content-center mb-2">
          <InboxOutlined style={{ color: "#3b82f6", fontSize: "48px" }} />
        </p>
        <p
          className="ant-upload-text mb-1"
          style={{ fontSize: "16px", fontWeight: 600, color: "#1e293b" }}
        >
          Click or drag certificate files to this area to import
        </p>
        <p className="ant-upload-hint text-muted" style={{ fontSize: "13px" }}>
          Supports multiple <code>.pem</code>, <code>.crt</code>,{" "}
          <code>.cer</code>, and <code>.key</code> files.
        </p>
      </Dragger>

      {fileList.length > 0 && (
        <div className="d-flex flex-column gap-2">
          <div className="d-flex justify-content-between align-items-center px-1">
            <span className="fs-13 fw-semibold text-dark">
              {fileList.length} file(s) selected
            </span>
            <Button
              type="link"
              danger
              onClick={() => {
                setFileList([]);
                onClear();
              }}
              size="small"
              className="p-0 fw-medium"
            >
              Clear All
            </Button>
          </div>
          <div
            className="rounded-3 border p-2 bg-light overflow-auto"
            style={{ maxHeight: "180px" }}
          >
            {fileList.map((file, index) => (
              <div
                key={`${file.name}-${index}`}
                className="d-flex justify-content-between align-items-center py-1 px-2 border-bottom border-light text-break"
              >
                <span
                  className="fs-13 font-monospace text-dark text-truncate"
                  style={{ maxWidth: "320px" }}
                >
                  {file.name}
                </span>
                <Button
                  type="text"
                  danger
                  size="small"
                  className="p-0 ms-2"
                  onClick={() => {
                    const updated = fileList.filter((_, i) => i !== index);
                    setFileList(updated);
                    onFilesSelect(updated);
                  }}
                >
                  <i className="ti ti-x fs-14" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
});

CertificateUploader.displayName = "CertificateUploader";

export default CertificateUploader;
