import React, { useState, forwardRef, useImperativeHandle } from "react";
import { Spin } from "antd";
import { useMutation } from "@apollo/client";
import { toast } from "react-toastify";
import CertificateUploader from "./drag-drop-uploader";
import { UPLOAD_TRUST_STORE_CERTIFICATE } from "../../../../core/data/queries/trust-store";

interface ImportModalViewProps {
  handleClose?: () => void;
  refetch?: () => void;
}

const ImportModalView = forwardRef<any, ImportModalViewProps>(
  ({ handleClose, refetch }, ref) => {
    const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
    const [uploadCert, { loading: uploadingCert }] = useMutation(
      UPLOAD_TRUST_STORE_CERTIFICATE,
    );

    useImperativeHandle(ref, () => ({
      submitForm: async () => {
        if (selectedFiles.length === 0) {
          toast.error("Please select at least one certificate file to upload");
          return false;
        }
        return await handleBulkUpload();
      },
    }));

    const handleBulkUpload = async () => {
      let successCount = 0;
      try {
        for (const file of selectedFiles) {
          try {
            const content = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = (e) => resolve(e.target?.result as string);
              reader.onerror = reject;
              reader.readAsText(file);
            });

            await uploadCert({
              variables: { filename: file.name, pem: content },
            });
            successCount++;
          } catch (err: any) {
            console.error(`Failed to upload ${file.name}:`, err);
            toast.error(
              `Failed to upload ${file.name}: ${err?.message || "Unknown error"}`,
            );
          }
        }

        if (successCount > 0) {
          toast.success(
            `Successfully imported ${successCount} certificate(s) to Trust Store`,
          );
          if (refetch) refetch();
          if (handleClose) handleClose();
          return true;
        }
        return false;
      } catch (err: any) {
        toast.error(err?.message || "Certificate upload failed");
        return false;
      }
    };

    return (
      <Spin spinning={uploadingCert}>
        <div className="py-2">
          <CertificateUploader
            onFilesSelect={(files) => setSelectedFiles(files as File[])}
            onClear={() => setSelectedFiles([])}
          />
        </div>
      </Spin>
    );
  },
);

ImportModalView.displayName = "ImportModalView";

export default ImportModalView;
