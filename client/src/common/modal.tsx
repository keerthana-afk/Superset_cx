import React, { ReactNode, useState } from "react";
import { Modal, Button, Tooltip } from "antd";

type ModalProps = {
  tooltip?: string;
  title?: string;
  triggerText?: string | ReactNode;
  okText?: string;
  okButtonProps?: any;
  view: React.ReactElement;
  destroyOnClose?: boolean;
  width?: number | string;
  isOpen?: boolean;
  onClose?: () => void;
  allowFullScreen?: boolean;
  customFooter?: ReactNode;
  centered?: boolean;
  [key: string]: any;
};

const CommonModal: React.FC<ModalProps> = ({
  tooltip,
  title,
  triggerText,
  okText = "Submit",
  okButtonProps = {},
  view,
  destroyOnClose = true,
  width = 900,
  isOpen: controlledIsOpen,
  onClose: controlledOnClose,
  customFooter,
  centered = false,
}) => {
  const [isUncontrolledOpen, setIsUncontrolledOpen] = useState(false);
  const isModalOpen =
    controlledIsOpen !== undefined ? controlledIsOpen : isUncontrolledOpen;
  const handleClose = controlledOnClose || (() => setIsUncontrolledOpen(false));
  const handleOpen = () => setIsUncontrolledOpen(true);
  const formRef = React.useRef(null);

  return (
    <div>
      {typeof triggerText === "string" ? (
        <Tooltip placement="top" title={tooltip}>
          <Button
            className="btn-theme-primary d-inline-flex align-items-center"
            type="primary"
            onClick={handleOpen}
          >
            <i className="ti ti-circle-plus me-2" />
            {triggerText}
          </Button>
        </Tooltip>
      ) : (
        <Tooltip placement="top" title={tooltip}>
          <div onClick={handleOpen} style={{ cursor: "pointer" }}>
            {triggerText}
          </div>
        </Tooltip>
      )}

      <Modal
        title={title}
        open={isModalOpen}
        onCancel={handleClose}
        destroyOnClose={destroyOnClose}
        centered={centered}
        footer={
          customFooter !== undefined
            ? customFooter
            : [
                <Button
                  key="cancel"
                  onClick={handleClose}
                  size="large"
                  className="btn btn-outline-danger"
                >
                  Cancel
                </Button>,
                <Button
                  key="ok"
                  type="primary"
                  size="large"
                  className="btn-theme-primary"
                  onClick={async () => {
                    (formRef?.current as any)?.submitForm();
                  }}
                  {...okButtonProps}
                >
                  {okText}
                </Button>,
              ]
        }
        width={width}
        className="z-index-3"
      >
        <div style={{ maxHeight: 'calc(100vh - 250px)', overflowY: 'auto', overflowX: 'hidden', paddingRight: '8px' }}>
          {React.cloneElement(view, { ref: formRef, handleClose })}
        </div>
      </Modal>
    </div>
  );
};

export default CommonModal;
