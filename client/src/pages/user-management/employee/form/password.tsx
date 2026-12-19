import { Button, Divider, Input, Typography } from "antd";
import { useState } from "react";

const ChangePassword = ({
  employeeInformation,
  onFormChange,
  errors,
}: {
  employeeInformation: any;
  errors?: Record<string, string>;
  onFormChange: (data: any) => void;
}) => {
  const [password, setPassword] = useState("");
  const [consfirmPassword, setconsfirmPassword] = useState("");

  const handleFormchange = () => {
    if (password !== "" && password === consfirmPassword) {
      const data = employeeInformation || {};
      onFormChange({ ...data, password });
    }
  };

  return (
    <div className="col-md-12 container">
      <div className="row">
        <div className="col-md-6 mb-2">
          <Typography className="form-label">Password</Typography>
          <Input.Password
            className="form-control d-flex"
            type="number"
            size="large"
            value={employeeInformation?.password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div className="col-md-6 mb-2">
          <Typography className="form-label">Confirm Password</Typography>
          <Input.Password
            className="form-control d-flex"
            type="number"
            size="large"
            value={employeeInformation?.consfirmPassword}
            onChange={(e) => setconsfirmPassword(e.target.value)}
          />
        </div>
        <div className="col-md-12 my-2 d-flex align-items-center justify-content-end">
          <Button
            onClick={() => {
              setPassword("null");
              setconsfirmPassword("null");
            }}
            className="mx-2"
            variant="outlined"
          >
            Cancel
          </Button>
          <Button onClick={handleFormchange}>update</Button>
        </div>
      </div>
      <Divider className="mt-4" />
    </div>
  );
};

export default ChangePassword;
