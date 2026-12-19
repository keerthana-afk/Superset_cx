import { forwardRef, useImperativeHandle } from "react";
import { Controller, SubmitHandler } from "react-hook-form";
import { Form } from "../../common/form";
import { z } from "zod";
import CustomInput from "../../common/input";

type FormProps = {
  data?: any;
  handleSubmit: (e: any) => any;
  canEdit?: boolean;
  id?: number | string;
  handleClose?: () => void;
};

const audioGroupSchema = z.object({
  name: z.string().min(1, "Name is required"),
});

type AudioGroupType = z.infer<typeof audioGroupSchema>;

const AudioGroupForm = forwardRef(
  (
    { data = {}, handleSubmit, canEdit = false, id, handleClose }: FormProps,
    ref,
  ) => {
    let formSubmit: any;
    const { name } = data;

    const onSubmit: SubmitHandler<AudioGroupType> = async (data) => {
      const success = await handleSubmit({ ...data, id });
      if (success) handleClose?.();
    };

    useImperativeHandle(ref, () => ({
      submitForm: formSubmit,
    }));

    return (
      <Form<AudioGroupType>
        onSubmit={onSubmit}
        validationSchema={audioGroupSchema}
        useFormProps={{
          defaultValues: { name: name || "" },
        }}
        className=""
      >
        {({ control, formState: { errors }, handleSubmit }) => {
          formSubmit = handleSubmit(onSubmit);
          return (
            <>
              <div className="d-flex flex-column gap-3">
                <div className="d-flex flex-column w-100">
                  <Controller
                    name="name"
                    control={control}
                    render={({ field }) => (
                      <CustomInput
                        label={"Name"}
                        placeholder="Enter Name"
                        className="mt-3"
                        {...field}
                        size="large"
                        readOnly={!canEdit}
                        error={errors?.name?.message}
                      />
                    )}
                  />
                </div>
              </div>
            </>
          );
        }}
      </Form>
    );
  },
);

export default AudioGroupForm;
