import { useCallback, useEffect, useMemo, useState } from "react";
import CommonTable from "../../../common/data-table";
import { useApolloClient, useLazyQuery, useMutation, useQuery } from "@apollo/client";
import {
  DELETE_ROLE,
  GET_ROLES,
  UPSERT_ROLE,
} from "../../../core/data/queries/roles";
import moment from "moment";
import RoleManagementForm from "./form";
import CommonModal from "../../../common/modal";
import Swal from "sweetalert2";
import { Button, Tooltip } from "antd";
import { toast } from "react-toastify";
import CommonDaterangePicker from "../../../common/daterange-picker";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "../../../core/data/redux/store";
import { permissionSchema } from "../../../core/data/constants";
import { VERIFY_TOKEN } from "../../../core/data/queries/signin";
import { decryptData } from "../../../utils/crypto/crypto";
import { updateUserDetails } from "../../../core/data/redux/authSlice";
import _ from "lodash";
import Footer from "../../../common/footer";
import Export from "../../../common/export";
import PDFTemplate from "../../../common/pdf-template";
import { pdf } from "@react-pdf/renderer";
import { exportToExcel } from "../../../utils/common-function";
import Breadcrumbs from "../../../common/breadcrumb";
import { disableLoader } from "../../../utils/loader";
import CustomInput from "../../../common/input";

const RolesPage = () => {
  const dispatch = useDispatch();
  const client = useApolloClient();
  const [orderBy, setOrderBy] = useState<string | undefined>();
  const [orderDirection, setOrderDirection] = useState<
    "ASC" | "DESC" | undefined
  >();
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [searchText, setSearchText] = useState<string>("");
  const [dateRange, setDateRange] = useState<string[] | null>(null);

  const permissions = useSelector(
    (state: RootState) => state.auth.permissions || [],
  );

  const {
    data: roleResponse,
    loading,
    refetch,
  } = useQuery(GET_ROLES, {
    variables: {
      limit: pageSize,
      offset: (currentPage - 1) * pageSize,
      searchText: searchText || null,
      dateRange: dateRange || null,
      orderBy: orderBy || null,
      orderDirection: orderDirection || null,
    },
    fetchPolicy: "network-only",
  });

  const [fetchExportData] = useLazyQuery(GET_ROLES, {
    variables: {
      limit: 10000,
      offset: 0,
      searchText: searchText || null,
      dateRange: dateRange || null,
      orderBy: orderBy || null,
      orderDirection: orderDirection || null,
    },
    fetchPolicy: "network-only",
  });

  const [upsertRole] = useMutation(UPSERT_ROLE, {
    onCompleted: async (data) => {
      toast.success(data?.upsertRole?.message || "Role upserted successfully");
      refetch();
      try {
        const result = await client.query({
          query: VERIFY_TOKEN,
          fetchPolicy: "network-only",
        });
        const tokenData = result?.data?.verifyToken;
        if (tokenData?.permissions) {
          dispatch(
            updateUserDetails({
              permissions: decryptData(tokenData.permissions),
              id: tokenData.id,
              name: tokenData.name,
              email: tokenData.email,
              profile_img: tokenData.profile_img,
            }),
          );
        }
      } catch {
        // The role list already refreshed. A later navigation reloads permissions.
      }
    },
    onError: (error: any) => {
      toast.error(error?.message);
    },
  });

  const [deleteRole] = useMutation(DELETE_ROLE, {
    onCompleted: (data) => {
      toast.success(
        data?.deleteRole?.message || "Role has been deleted successfully",
      );
      refetch();
    },
    onError: (error: any) => {
      toast.error(error?.message);
    },
  });

  const handlePageChange = (page: number, pageSize: number) => {
    setCurrentPage(page);
    setPageSize(pageSize);
    refetch({
      limit: pageSize,
      offset: (page - 1) * pageSize,
      searchText: searchText,
      dateRange: dateRange,
      orderBy: orderBy || null,
      orderDirection: orderDirection || null,
    });
  };

  useEffect(() => {
    setCurrentPage(1);
    refetch({
      limit: pageSize,
      offset: 0,
      searchText: searchText || null,
      dateRange: dateRange || null,
      orderBy: orderBy || null,
      orderDirection: orderDirection || null,
    });
  }, [searchText, dateRange, pageSize, refetch, orderBy, orderDirection]);

  const columns = useMemo(
    () =>
      roleResponse?.roles?.roles?.length > 0
        ? [
            {
              key: "name",
              title: "NAME",
              dataIndex: "name",
              sorter: true,
            },
            {
              key: "users_count",
              title: "ASSIGNED USERS",
              dataIndex: "users_count",
              sorter: true,
            },
            {
              key: "created at",
              title: "CREATED AT",
              dataIndex: "created_at",
              render: (date: any) => moment(date).format("DD-MM-YYYY hh:mm a"),
              sorter: true,
            },
            {
              key: "created by",
              title: "CREATED BY",
              dataIndex: "creator",
              render: (creator: any) =>
                `${creator?.first_name} ${creator?.last_name}`,
              sorter: true,
            },
            {
              key: "actions",
              title: "ACTIONS",
              dataIndex: "actions",
              align: "center",
              render: (__: any, row: any) => {
                return (
                  <div className="action-icon d-inline-flex">
                    {_.intersection(permissions, [
                      permissionSchema.VIEW_ROLE,
                      permissionSchema.UPDATE_ROLE,
                    ])?.length > 0 && (
                      <CommonModal
                        title="Update Role"
                        triggerText={
                          <Button type="text" size="small">
                            <i
                              className={`ti ti-${
                                permissions?.includes(
                                  permissionSchema.UPDATE_ROLE,
                                )
                                  ? "edit"
                                  : "eye"
                              }`}
                            />
                          </Button>
                        }
                        tooltip={`${
                          permissions?.includes(permissionSchema.UPDATE_ROLE)
                            ? "Edit"
                            : "View"
                        } "${row?.name}"`}
                        okText="Update"
                        okButtonProps={{
                          disabled: !permissions?.includes(
                            permissionSchema.UPDATE_ROLE,
                          ),
                          loading,
                        }}
                        view={
                          <RoleManagementForm
                            id={row?.id}
                            name={row?.name}
                            rolePermission={row?.permissions}
                            isSuperAdmin={row?.is_super_admin}
                            handleSubmit={async (data) => {
                              await upsertRole({
                                variables: {
                                  id: Number(data?.id),
                                  name: data?.name,
                                  permissions: data?.permissions,
                                },
                              });
                            }}
                            canEdit={
                              !!permissions?.includes(
                                permissionSchema.UPDATE_ROLE,
                              )
                            }
                          />
                        }
                      />
                    )}
                    {permissions?.includes(permissionSchema.DELETE_ROLE) && (
                      <Tooltip
                        placement="top"
                        title={
                          row?.users_count > 0
                            ? "You cannot delete a role with assigned users"
                            : `Delete "${row?.name}"`
                        }
                      >
                        <span className="d-inline-block pe-auto">
                          <Button
                            type="text"
                            size="small"
                            className="text-danger ms-1"
                            disabled={row?.users_count > 0}
                            onClick={() => {
                              Swal.fire({
                                title: "Are you sure?",
                                text: `Do you want to delete "${row?.name}" role`,
                                icon: "warning",
                                showCancelButton: true,
                                confirmButtonColor: "#3085d6",
                                cancelButtonColor: "#d33",
                                confirmButtonText: "Yes, delete it!",
                              }).then(async (result) => {
                                if (result.isConfirmed) {
                                  await deleteRole({
                                    variables: {
                                      id: Number(row.id),
                                    },
                                  });
                                }
                              });
                            }}
                          >
                            <i className="ti ti-trash" />
                          </Button>
                        </span>
                      </Tooltip>
                    )}
                  </div>
                );
              },
            },
          ]
        : [],
    [
      roleResponse?.roles?.roles?.length,
      permissions,
      loading,
      upsertRole,
      deleteRole,
    ],
  );

  const handleExport = useCallback(
    async (type: "excel" | "pdf") => {
      try {
        const { data } = await fetchExportData({
          variables: {
            limit: 10000,
            offset: 0,
            searchText: searchText || null,
            dateRange: dateRange || null,
            orderBy: orderBy || null,
            orderDirection: orderDirection || null,
          },
          fetchPolicy: "network-only",
        });
        const exportData = data?.roles?.roles?.map((row: any) => ({
          name: row.name,
          users_count: Number(row.users_count).toString(),
          created_at: row.created_at,
          creator: `${row?.creator?.first_name || ""} ${
            row?.creator?.last_name || ""
          }`,
        }));
        if (!exportData?.length) { toast.info("No records found to export"); return; }
        if (type === "excel") {
          const header = "Name,Assigned Users,Created At,Created By";
          exportToExcel(exportData, header, "Roles");
        } else {
          const blob = await pdf(
            <PDFTemplate
              data={exportData}
              fileName={"Roles"}
              filters={{
                Range: dateRange
                  ? dateRange
                      .map((date) => moment(date).format("DD-MM-YYYY"))
                      .join(",")
                  : undefined,
                Search: searchText,
              }}
              header={columns
                .filter((item) => item.key !== "actions")
                .map((item) => ({ ...item, render: undefined }))}
            />,
          ).toBlob();
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = "Roles.pdf";
          link.click();
          URL.revokeObjectURL(url);
        }
      } catch (error) {
        toast.error(`Failed to export ${type}`);
      }
    },
    [columns, dateRange, fetchExportData, searchText, orderBy, orderDirection],
  );

  useEffect(() => {
    !loading && disableLoader();
  }, [loading]);

  return (
    <>
      {/* Page Wrapper */}
      <div className="page-wrapper">
        <div className="content">
          <Breadcrumbs
            title="Roles"
            data={[
              { title: "User Management" },
              { title: "Roles & Permissions" },
            ]}
            rightContent={
              <div className="d-flex my-xl-auto right-content align-items-center flex-wrap ">
                <div className="mb-2">
                  <Export handleExport={handleExport} />
                </div>
                {!permissions?.includes(permissionSchema.CREATE_ROLE) ? (
                  <div className="mb-2 ms-3">
                    <Tooltip title="You do not have permission to create roles">
                      <span className="d-inline-block pe-auto">
                        <Button
                          type="primary"
                          disabled
                          className="btn-theme-primary"
                        >
                          <i className="ti ti-square-rounded-plus-filled me-2" />
                          Add Role
                        </Button>
                      </span>
                    </Tooltip>
                  </div>
                ) : (
                  <div className="mb-2 ms-3">
                    <CommonModal
                      title="Create Role"
                      triggerText="Add Role"
                      okButtonProps={{
                        disabled: !permissions?.includes(
                          permissionSchema.CREATE_ROLE,
                        ),
                        loading,
                      }}
                      view={
                        <RoleManagementForm
                          handleSubmit={async (data) => {
                            await upsertRole({
                              variables: {
                                name: data?.name,
                                permissions: data?.permissions,
                              },
                            });
                          }}
                          canEdit={
                            !!permissions?.includes(
                              permissionSchema.CREATE_ROLE,
                            )
                          }
                        />
                      }
                      okText="Create"
                    />
                  </div>
                )}
              </div>
            }
          />
          {/* Assets Lists */}
          <div className="card">
            <div className="card-body">
              <div className="row g-3 align-items-center mb-3">
                <div className="col-12 col-md-6 col-lg-4">
                  <CustomInput
                    placeholder="Search by role name..."
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    allowClear
                    size="large"
                  />
                </div>
                <div className="col-12 col-md-6 col-lg-4">
                  <CommonDaterangePicker
                    onChange={(dateRange) => {
                      setDateRange(dateRange || null);
                    }}
                    size="large"
                  />
                </div>
              </div>
              <CommonTable
                className="rounded-3 overflow-hidden"
                bordered
                size="middle"
                loading={loading}
                dataSource={roleResponse?.roles?.roles || []}
                columns={columns}
                serverPagination={true}
                currentPage={currentPage}
                totalRecords={roleResponse?.roles?.totalCount}
                pageSize={pageSize}
                onPageChange={handlePageChange}
                Selection={false}
                onChange={(_: any, __: any, sorter: any) => {
                  if (sorter.field) {
                    setOrderBy(sorter.field);
                    setOrderDirection(
                      sorter.order === "ascend" ? "ASC" : "DESC",
                    );
                  } else {
                    setOrderBy(undefined);
                    setOrderDirection(undefined);
                  }
                }}
              />
            </div>
          </div>
        </div>
        <Footer />
      </div>
      {/* /Page Wrapper */}
    </>
  );
};

export default RolesPage;
