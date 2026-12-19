import React, { forwardRef, useImperativeHandle } from "react";
import { Form, Input } from "antd";

const WorkflowFlowForm = forwardRef<any, any>(
  ({ handleSubmit, handleClose }, ref) => {
    const [form] = Form.useForm();

    useImperativeHandle(ref, () => ({
      submitForm: () => form.submit(),
    }));

    const onFinish = async (values: any) => {
      const success = await handleSubmit(values);
      if (success) {
        handleClose?.();
      }
    };

    return (
      <Form form={form} layout="vertical" onFinish={onFinish}>
        <Form.Item
          name="flow_name"
          label="Workflow Name"
          rules={[{ required: true, message: "Please enter workflow name" }]}
        >
          <Input placeholder="Enter a name for the copied workflow" />
        </Form.Item>
      </Form>
    );
  },
);

WorkflowFlowForm.displayName = "WorkflowFlowForm";

export default WorkflowFlowForm;
