import { forwardRef, useImperativeHandle } from "react";
import { Controller, SubmitHandler } from "react-hook-form";
import { Form } from "../../common/form";
import { z } from "zod";
import CustomInput from "../../common/input";
import CustomSelect from "../../common/select";
import { Switch, Form as AntForm } from "antd";

type FormProps = {
  data?: any;
  handleSubmit: (e: any) => any;
  canEdit?: boolean;
  id?: number | string;
  handleClose?: () => void;
};

const dashboardSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().optional().nullable(),
  source: z.enum(["superset", "grafana"], {
    error: () => "Source is required",
  }),
  dashboard_type: z.enum(["live", "historical"], {
    error: () => "Report type is required",
  }),
  external_id: z.string().min(1, "Dashboard UUID / UID is required"),
  slug: z.string().optional().nullable(),
  is_active: z.boolean().optional(),
});

type DashboardType = z.infer<typeof dashboardSchema>;

const sourceOptions = [
  { label: "Superset", value: "superset" },
  { label: "Grafana", value: "grafana" },
];

const typeOptions = [
  { label: "Live Report", value: "live" },
  { label: "Historical Report", value: "historical" },
];

const DashboardForm = forwardRef(
  (
    { data = {}, handleSubmit, canEdit = false, id, handleClose }: FormProps,
    ref,
  ) => {
    let formSubmit: any;
    const {
      name,
      description,
      source,
      dashboard_type,
      external_id,
      slug,
      is_active,
    } = data;

    const onSubmit: SubmitHandler<DashboardType> = async (data) => {
      const success = await handleSubmit({ ...data, id });
      if (success) handleClose?.();
    };

    useImperativeHandle(ref, () => ({
      submitForm: formSubmit,
    }));

    return (
      <Form<DashboardType>
        onSubmit={onSubmit}
        validationSchema={dashboardSchema}
        useFormProps={{
          defaultValues: {
            name: name || "",
            description: description || "",
            source: source || "superset",
            dashboard_type: dashboard_type || "live",
            external_id: external_id || "",
            slug: slug || "",
            is_active: is_active ?? true,
          },
        }}
        className=""
      >
        {({ control, formState: { errors }, handleSubmit }) => {
          formSubmit = handleSubmit(onSubmit);
          return (
            <div className="d-flex flex-column gap-3">
              <Controller
                name="name"
                control={control}
                render={({ field }) => (
                  <CustomInput
                    label="Name"
                    placeholder="e.g. Call Volume Overview"
                    {...field}
                    size="large"
                    readOnly={!canEdit}
                    error={errors?.name?.message}
                  />
                )}
              />

              <Controller
                name="description"
                control={control}
                render={({ field }) => (
                  <CustomInput
                    label="Description"
                    placeholder="Shown as a subtitle on the report card"
                    {...field}
                    value={field.value || ""}
                    size="large"
                    readOnly={!canEdit}
                    error={errors?.description?.message}
                  />
                )}
              />

              <div className="row">
                <div className="col-md-6">
                  <Controller
                    name="source"
                    control={control}
                    render={({ field }) => (
                      <CustomSelect
                        label="Source"
                        options={sourceOptions}
                        {...field}
                        disabled={!canEdit}
                        error={errors?.source?.message}
                      />
                    )}
                  />
                </div>
                <div className="col-md-6">
                  <Controller
                    name="dashboard_type"
                    control={control}
                    render={({ field }) => (
                      <CustomSelect
                        label="Report Type"
                        options={typeOptions}
                        {...field}
                        disabled={!canEdit}
                        error={errors?.dashboard_type?.message}
                      />
                    )}
                  />
                </div>
              </div>

              <Controller
                name="external_id"
                control={control}
                render={({ field }) => (
                  <CustomInput
                    label="Dashboard UUID (Superset) / Dashboard UID (Grafana)"
                    placeholder="e.g. 3f1b2c4d-... or ad4occpb"
                    {...field}
                    size="large"
                    readOnly={!canEdit}
                    error={errors?.external_id?.message}
                  />
                )}
              />

              <Controller
                name="slug"
                control={control}
                render={({ field }) => (
                  <CustomInput
                    label="Slug / Panel path (optional, Grafana only)"
                    placeholder="e.g. grafana-test"
                    {...field}
                    value={field.value || ""}
                    size="large"
                    readOnly={!canEdit}
                    error={errors?.slug?.message}
                  />
                )}
              />

              <Controller
                name="is_active"
                control={control}
                render={({ field }) => (
                  <AntForm.Item className="m-0">
                    <div className="d-flex align-items-center gap-2">
                      <Switch
                        checked={field.value}
                        onChange={field.onChange}
                        disabled={!canEdit}
                      />
                      <span>Active</span>
                    </div>
                  </AntForm.Item>
                )}
              />
            </div>
          );
        }}
      </Form>
    );
  },
);

export default DashboardForm;
