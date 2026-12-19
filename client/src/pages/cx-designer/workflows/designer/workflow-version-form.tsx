import { forwardRef, useImperativeHandle } from "react";
import { Controller } from "react-hook-form";
import { z } from "zod";
import CustomInput from "../../../../common/input";
import { Form } from "../../../../common/form";

const versionSchema = z.object({
  version_name: z.string().min(1, "Enter a version name"),
});

type VersionSchema = z.infer<typeof versionSchema>;

interface WorkflowVersionFormProps {
  handleSubmit: (data: VersionSchema) => Promise<boolean>;
  initialValues?: Partial<VersionSchema>;
  handleClose?: () => void;
  canEdit?: boolean;
}

const WorkflowVersionForm = forwardRef<any, WorkflowVersionFormProps>(
  ({ handleSubmit, initialValues, handleClose, canEdit = true }, ref) => {
    let formSubmit: any;
    const handleFormSubmit = async (data: VersionSchema) => {
      const success = await handleSubmit(data);
      if (success) {
        handleClose?.();
      }
      return success;
    };

    useImperativeHandle(ref, () => ({
      submitForm: async () => {
        const result = await formSubmit();
        return result;
      },
    }));

    return (
      <Form<VersionSchema>
        onSubmit={handleFormSubmit}
        validationSchema={versionSchema}
        useFormProps={{
          defaultValues: {
            version_name: initialValues?.version_name || "",
          },
        }}
      >
        {({ control, formState: { errors }, handleSubmit: hookFormSubmit }) => {
          formSubmit = () => hookFormSubmit(handleFormSubmit)();
          return (
            <div className="flex flex-col gap-4">
              <Controller
                name="version_name"
                control={control}
                render={({ field }) => (
                  <CustomInput
                    {...field}
                    label="Version name"
                    placeholder="Enter version name (e.g., 1.1, 2.0)"
                    error={errors?.version_name?.message}
                    disabled={!canEdit}
                  />
                )}
              />
            </div>
          );
        }}
      </Form>
    );
  },
);

WorkflowVersionForm.displayName = "WorkflowVersionForm";

export default WorkflowVersionForm;
