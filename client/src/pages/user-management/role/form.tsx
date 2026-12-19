import { Controller, SubmitHandler } from "react-hook-form";
import { Form } from "../../../common/form";
import { Input, Checkbox, Form as AntForm } from "antd";
import { forwardRef, useCallback, useImperativeHandle, useMemo } from "react";
import CommonTable from "../../../common/data-table";
import {
  permissionGroups,
  RolePermissionInput,
  rolePermissionSchema,
} from "../../../core/data/constants";

type FormProps = {
  name?: string;
  rolePermission?: string[];
  handleSubmit: (e: any) => any;
  canEdit?: boolean;
  isSuperAdmin?: boolean;
  id?: number | string;
  handleClose?: () => void;
};

const RoleManagementForm = forwardRef(
  (
    {
      name = "",
      rolePermission = [],
      handleSubmit,
      canEdit = false,
      isSuperAdmin = false,
      id,
      handleClose,
    }: FormProps,
    ref,
  ) => {
    let formSubmit: any;

    const onSubmit: SubmitHandler<RolePermissionInput> = (data) => {
      handleSubmit({ ...data, id });
      handleClose?.();
    };

    const groupedTableData = useMemo(() => {
      const data: any[] = [];
      permissionGroups.forEach((group) => {
        data.push({
          key: `header-${group.category}`,
          name: group.category,
          isHeader: true,
          groupItems: group.items,
        });
        group.items.forEach((item) => {
          data.push({
            ...item,
            key: item.name,
            isHeader: false,
          });
        });
      });
      return data;
    }, []);

    const columns = useCallback(
      (control: any) => {
        const isDisabled = !canEdit;
        return [
          {
            key: "name",
            title: "NAME",
            dataIndex: "name",
            render: (text: string, record: any) => {
              if (record.isHeader) {
                return {
                  children: (
                    <Controller
                      name="permissions"
                      control={control}
                      render={({ field: { value = [], onChange } }) => {
                        const groupPerms = record.groupItems.flatMap(
                          (item: any) =>
                            [
                              item.view,
                              item.create,
                              item.update,
                              item.delete,
                            ].filter(Boolean),
                        );
                        const allChecked =
                          groupPerms.length > 0 &&
                          groupPerms.every((p: string) => value.includes(p));
                        const someChecked =
                          !allChecked &&
                          groupPerms.some((p: string) => value.includes(p));

                        const toggleGroup = (checked: boolean) => {
                          if (checked) {
                            const newValues = Array.from(
                              new Set([...value, ...groupPerms]),
                            );
                            onChange(newValues);
                          } else {
                            onChange(
                              value.filter(
                                (p: string) => !groupPerms.includes(p),
                              ),
                            );
                          }
                        };

                        return (
                          <div className="d-flex align-items-center justify-content-between px-2 py-1 role-permission-header-bar">
                            <span className="role-permission-header-title">
                              {text}
                            </span>
                            {!isDisabled && (
                              <Checkbox
                                checked={allChecked}
                                indeterminate={someChecked}
                                onChange={(e) => toggleGroup(e.target.checked)}
                              >
                                <span className="role-permission-group-select">
                                  Select Group
                                </span>
                              </Checkbox>
                            )}
                          </div>
                        );
                      }}
                    />
                  ),
                  props: {
                    colSpan: 5,
                    className: "role-permission-header-cell",
                  },
                };
              }
              return <span className="role-permission-item-name">{text}</span>;
            },
          },
          {
            key: "view",
            title: "VIEW",
            dataIndex: "view",
            align: "center",
            render: (perm: string, record: any) => {
              if (record.isHeader)
                return { children: null, props: { colSpan: 0 } };
              return (
                !!perm && (
                  <Controller
                    name="permissions"
                    control={control}
                    render={({ field: { value = [], onChange } }) => (
                      <Checkbox
                        checked={value.includes(perm)}
                        onChange={(e) => {
                          onChange(
                            e.target.checked
                              ? [...value, perm]
                              : value.filter((p: string) => p !== perm),
                          );
                        }}
                        disabled={isDisabled}
                      />
                    )}
                  />
                )
              );
            },
          },
          {
            key: "create",
            title: "CREATE",
            dataIndex: "create",
            align: "center",
            render: (perm: string, record: any) => {
              if (record.isHeader)
                return { children: null, props: { colSpan: 0 } };
              return (
                !!perm && (
                  <Controller
                    name="permissions"
                    control={control}
                    render={({ field: { value = [], onChange } }) => (
                      <Checkbox
                        checked={value.includes(perm)}
                        onChange={(e) => {
                          onChange(
                            e.target.checked
                              ? [...value, perm]
                              : value.filter((p: string) => p !== perm),
                          );
                        }}
                        disabled={isDisabled}
                      />
                    )}
                  />
                )
              );
            },
          },
          {
            key: "update",
            title: "UPDATE",
            dataIndex: "update",
            align: "center",
            render: (perm: string, record: any) => {
              if (record.isHeader)
                return { children: null, props: { colSpan: 0 } };
              return (
                !!perm && (
                  <Controller
                    name="permissions"
                    control={control}
                    render={({ field: { value = [], onChange } }) => (
                      <Checkbox
                        checked={value.includes(perm)}
                        onChange={(e) => {
                          onChange(
                            e.target.checked
                              ? [...value, perm]
                              : value.filter((p: string) => p !== perm),
                          );
                        }}
                        disabled={isDisabled}
                      />
                    )}
                  />
                )
              );
            },
          },
          {
            key: "delete",
            title: "DELETE",
            dataIndex: "delete",
            align: "center",
            render: (perm: string, record: any) => {
              if (record.isHeader)
                return { children: null, props: { colSpan: 0 } };
              return (
                !!perm && (
                  <Controller
                    name="permissions"
                    control={control}
                    render={({ field: { value = [], onChange } }) => (
                      <Checkbox
                        checked={value.includes(perm)}
                        onChange={(e) => {
                          onChange(
                            e.target.checked
                              ? [...value, perm]
                              : value.filter((p: string) => p !== perm),
                          );
                        }}
                        disabled={isDisabled}
                      />
                    )}
                  />
                )
              );
            },
          },
        ];
      },
      [canEdit, isSuperAdmin],
    );

    useImperativeHandle(ref, () => ({
      submitForm: formSubmit,
    }));

    return (
      <Form<RolePermissionInput>
        onSubmit={onSubmit}
        validationSchema={rolePermissionSchema}
        useFormProps={{
          defaultValues: {
            permissions: rolePermission || [],
            name: name || "",
          },
        }}
        className=""
      >
        {({ control, formState: { errors }, handleSubmit }) => {
          formSubmit = handleSubmit(onSubmit);
          return (
            <>
              <div className="d-flex flex-column gap-3 role-permissions-form">
                <div className="d-flex flex-column w-100">
                  <Controller
                    name="name"
                    control={control}
                    render={({ field }) => (
                      <AntForm.Item
                        validateStatus={errors.name ? "error" : ""}
                        help={errors.name?.message}
                        className="m-0"
                      >
                        <Input
                          {...field}
                          size="large"
                          placeholder="Role Name"
                          readOnly={!canEdit}
                        />
                      </AntForm.Item>
                    )}
                  />
                </div>
                {errors.permissions && (
                  <p className="text-danger m-0">
                    {errors.permissions.message}
                  </p>
                )}
                <CommonTable
                  dataSource={groupedTableData}
                  columns={columns(control)}
                  pagination={false}
                />
              </div>
            </>
          );
        }}
      </Form>
    );
  },
);

export default RoleManagementForm;
