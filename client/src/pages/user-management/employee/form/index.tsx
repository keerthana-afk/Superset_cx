import { forwardRef, useEffect, useImperativeHandle, useState } from "react";
import BasicInformation from "./basic-information";
import * as z from "zod";
import { toast } from "react-toastify";
import { UPSERT_USER } from "../../../../core/data/queries/users";
import { useMutation } from "@apollo/client";
import { genders } from "../../../../utils/constants";

type UserFormType = {
  bank_accounts?: { [key: string]: string }[];
  education?: any;
  experience?: any;
  profile_img_file?: any;
};

type EmployeSectionProps = {
  employeeData?: any;
  onSuccess?: () => void;
  handleClose?: () => void;
};

const schema = z
  .object({
    profile_url: z.string().optional().nullable(),
    first_name: z.string().min(2, "First name must be at least 2 characters"),
    last_name: z.string().optional().nullable(),
    username: z.string().min(2, "Username is required"),
    email: z.string().optional().nullable(),
    password: z.string().optional().nullable(),
    gender: z.string().optional().nullable(),
    role_id: z.number().min(1, "Role is required"),
    social_source: z.string().optional().nullable(),
    id: z.any().optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (!data.email || !data.email.trim()) {
      ctx.addIssue({
        code: "custom",
        message: "Email is required",
        path: ["email"],
      });
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) {
      ctx.addIssue({
        code: "custom",
        message: "Please enter a valid email address",
        path: ["email"],
      });
    }

    const isEdit = data.id != null && String(data.id).trim() !== "";
    const isLocal = !data.social_source || data.social_source === "local";
    // Existing users already have a password that is not shown. Require it only when creating a local user.
    if (isLocal && !isEdit && (!data.password || !data.password.trim())) {
      ctx.addIssue({
        code: "custom",
        message: "Password is required for Local Auth",
        path: ["password"],
      });
    }
  });

const UserForm = forwardRef(
  ({ employeeData, onSuccess, handleClose }: EmployeSectionProps, ref) => {
    const [state, setState] = useState<null | UserFormType>(employeeData);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const [createEmployee] = useMutation(UPSERT_USER, {
      onCompleted: (data: any) => {
        toast.success(
          data?.createEmployee?.message || "Employee upserted successfully",
        );
        onSuccess && onSuccess();
      },
      onError: (error: any) => {
        toast.error(error?.message);
      },
    });

    const handleStateChange = (name: string, value: any) => {
      const data = { ...(state || {}) };
      setState({ ...data, [name]: value });
    };

    const handleSubmit = async () => {
      let clonedState: any = { ...state };

      ["bank_accounts", "education", "experience"].forEach((item) => {
        clonedState[item]?.forEach((obj: any) => delete obj.tempId);
      });

      const keysToDelete = new Set([
        "created_at",
        "user",
        "updated_at",
        "deleted_at",
        "department",
        "designation",
        "branch",
        "relation",
        "role",
      ]);

      Object.keys(clonedState).forEach((key) => {
        if (keysToDelete.has(key)) {
          delete clonedState[key];
        } else if (typeof clonedState[key] === "string") {
          clonedState[key] = clonedState[key].trim();
        }
      });

      const isEdit =
        clonedState.id != null && String(clonedState.id).trim() !== "";
      if (isEdit && !String(clonedState.password || "").trim()) {
        delete clonedState.password;
      }

      const result = schema.safeParse(clonedState);
      if (!result.success) {
        setErrors(
          result.error.issues.reduce(
            (acc, err) => {
              acc[String(err.path[0])] = err.message;
              return acc;
            },
            {} as Record<string, string>,
          ),
        );
        return false;
      }
      setErrors({});

      const { data: response } = await createEmployee({
        variables: { input: clonedState },
      });
      response?.upsertUser && handleClose?.();
    };

    useEffect(() => {
      const defaultData = {
        social_source: "local",
        ...(employeeData || {}),
        gender: employeeData?.gender ?? genders.MALE,
      };
      setState(defaultData);
    }, [employeeData]);

    useImperativeHandle(ref, () => ({
      submitForm: handleSubmit,
    }));

    return (
      <BasicInformation
        userInformation={state}
        onFormChange={handleStateChange}
        errors={errors}
      />
    );
  },
);

export default UserForm;
