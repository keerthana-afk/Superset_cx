import React, { forwardRef, useImperativeHandle, useState } from "react";
import { useMutation } from "@apollo/client";
import { toast } from "react-toastify";
import CustomInput from "../../../../common/input";
import { RENAME_TRUST_STORE_CERTIFICATE } from "../../../../core/data/queries/trust-store";

interface RenameModalViewProps {
  handleClose?: () => void;
  refetch?: () => void;
  cert?: any;
}

const RenameModalView = forwardRef<any, RenameModalViewProps>(
  ({ handleClose, refetch, cert }, ref) => {
    const [newFilename, setNewFilename] = useState(cert?.filename || "");
    const [renameCert, { loading }] = useMutation(
      RENAME_TRUST_STORE_CERTIFICATE,
    );

    useImperativeHandle(ref, () => ({
      submitForm: async () => {
        if (!newFilename.trim()) {
          toast.error("New filename is required");
          return false;
        }
        try {
          const { data } = await renameCert({
            variables: {
              oldFilename: cert?.filename,
              newFilename: newFilename.trim(),
            },
          });
          if (data?.renameTrustStoreCertificate) {
            toast.success("Certificate renamed successfully");
            if (refetch) refetch();
            if (handleClose) handleClose();
            return true;
          } else {
            toast.error(
              "Certificate could not be renamed. Name may already exist.",
            );
            return false;
          }
        } catch (err: any) {
          toast.error(err?.message || "Failed to rename certificate");
          return false;
        }
      },
    }));

    return (
      <div className="py-2">
        <div className="mb-3 p-3 bg-light rounded-3 border">
          <span className="text-muted fs-13">Current Filename: </span>
          <strong className="text-dark font-monospace fs-13">
            {cert?.filename}
          </strong>
        </div>
        <div className="mb-3">
          <label className="form-label fw-medium text-dark fs-13">
            New Filename <span className="text-danger">*</span>
          </label>
          <CustomInput
            value={newFilename}
            onChange={(e: any) => setNewFilename(e.target.value)}
            placeholder="e.g. internal-ldap-ca.pem"
            disabled={loading}
          />
        </div>
      </div>
    );
  },
);

RenameModalView.displayName = "RenameModalView";

export default RenameModalView;
