import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Avatar, Button, Switch, Tooltip, Popconfirm } from "antd";
import { all_routes } from "../../../feature-module/router/all_routes";
import Breadcrumbs from "../../../common/breadcrumb";
import { useLazyQuery, useMutation } from "@apollo/client";
import { DISABLE_USER, GET_USERS, DELETE_USER } from "../../../core/data/queries/users";
import CommonTable from "../../../common/data-table";
import CommonModal from "../../../common/modal";
import UserForm from "./form";
import { useSelector } from "react-redux";
import { RootState } from "../../../core/data/redux/store";
import { permissionSchema } from "../../../core/data/constants";
import Footer from "../../../common/footer";
import Export from "../../../common/export";
import { disableLoader } from "../../../utils/loader";
import {
  exportToExcel,
  getImageFromServer,
} from "../../../utils/common-function";
import CustomInput from "../../../common/input";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import CustomSelect from "../../../common/select";
import { pdf } from "@react-pdf/renderer";
import PDFTemplate from "../../../common/pdf-template";

const UsersList = () => {
  const navigation = useNavigate();
  const permissions = useSelector(
    (state: RootState) => state.auth.permissions || [],
  );

  const canEdit = permissions?.includes(permissionSchema?.UPDATE_USER);
  const canCreate = permissions?.includes(permissionSchema?.CREATE_USER);
  const canDelete = permissions?.includes(permissionSchema?.DELETE_USER);

  const [orderBy, setOrderBy] = useState<string | undefined>();
  const [orderDirection, setOrderDirection] = useState<
    "ASC" | "DESC" | undefined
  >();
  const [users, setUsers] = useState(null);
  const [totalCount, setTotalCount] = useState<number | undefined>(undefined);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [searchText, setSearchText] = useState<string>("");
  const [status, setStatus] = useState<string>();

  const [fetchUsers, { loading }] = useLazyQuery(GET_USERS, {
    fetchPolicy: "network-only",
    onCompleted: (data) => {
      setUsers(data.users.users);
      setTotalCount(data.users.totalCount);
    },
  });

  const fetchData = useCallback(
    async (data: any) => {
      const {
        offset = 0,
        limit = 10,
        search = "",
        status,
        orderBy,
        orderDirection,
      } = data;
      await fetchUsers({
        variables: {
          offset,
          limit,
          search,
          status,
          orderBy: orderBy || null,
          orderDirection: orderDirection || null,
        },
      });
    },
    [fetchUsers],
  );

  const [fetchExportData] = useLazyQuery(GET_USERS, {
    variables: {
      limit: 10000,
      offset: 0,
      search: searchText || null,
      status,
      orderBy: orderBy || null,
      orderDirection: orderDirection || null,
    },
    fetchPolicy: "network-only",
  });

  const [disableUser] = useMutation(DISABLE_USER, {
    onCompleted: (data) => {
      toast.success(
        data?.upsertUser?.message || "User status updated successfully",
      );
      fetchData({
        limit: pageSize,
        offset: (currentPage - 1) * pageSize,
        search: searchText || null,
        status: status || undefined,
        orderBy: orderBy || null,
        orderDirection: orderDirection || null,
      });
    },
    onError: (error: any) => {
      toast.error(error?.message);
    },
  });

  const [deleteUser] = useMutation(DELETE_USER, {
    onCompleted: (data) => {
      toast.success(
        data?.deleteUser?.message || "User deleted successfully",
      );
      fetchData({
        limit: pageSize,
        offset: (currentPage - 1) * pageSize,
        search: searchText || null,
        status: status || undefined,
        orderBy: orderBy || null,
        orderDirection: orderDirection || null,
      });
    },
    onError: (error: any) => {
      toast.error(error?.message || "Failed to delete user");
    },
  });

  const handleDeleteUser = (id: string) => {
    Swal.fire({
      title: "Are you sure?",
      text: "You will not be able to recover this user!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, delete it!",
    }).then((result) => {
      if (result.isConfirmed) {
        deleteUser({ variables: { id } });
      }
    });
  };

  const handleDisableToggle = useCallback(
    (row: any, value: boolean) => {
      const { first_name, last_name, id } = row;
      Swal.fire({
        title: "Are you sure?",
        text: `Do you want to ${value ? "enable" : "disable"} "${
          first_name || ""
        } ${last_name || ""}" user`,
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#3085d6",
        cancelButtonColor: "#d33",
        confirmButtonText: `Yes, ${value ? "enable" : "disable"} it!`,
      }).then(async (result) => {
        if (result.isConfirmed) {
          await disableUser({
            variables: {
              id: Number(id),
              is_active: value,
            },
          });
        }
      });
    },
    [disableUser],
  );

  const columns = useMemo(
    () => [
      {
        title: "NAME",
        dataIndex: "first_name",
        key: "first_name",
        render: (text: string, record: any) => (
          <div className="d-flex align-items-center">
            <Avatar
              className="img-fluid rounded-circle"
              src={
                record?.profile_img
                  ? getImageFromServer(record?.profile_img, "profile-images")
                  : "/assets/img/profiles/others-profile.png"
              }
            />
            <div className="ms-2">
              <p className="text-dark mb-0 fw-medium">
                {record?.first_name || ""} {record?.last_name || ""}
              </p>
            </div>
          </div>
        ),
        sorter: true,
      },
      {
        title: "USERNAME",
        dataIndex: "username",
        key: "username",
        render: (_: string, record: any) =>
          record?.username || record?.email || "",
        sorter: true,
      },
      {
        title: "EMAIL",
        dataIndex: "email",
        key: "email",
        render: (text: string) => text || "-",
        sorter: true,
      },
      {
        title: "AUTH TYPE",
        dataIndex: "social_source",
        key: "social_source",
        render: (text: string) => (
          <span
            className={`badge rounded-pill px-2.5 py-1 fs-11 fw-semibold ${text === "ldap" ? "bg-primary-subtle text-primary border border-primary-subtle" : "bg-success-subtle text-success border border-success-subtle"}`}
          >
            {text === "ldap" ? "LDAP" : "Local"}
          </span>
        ),
      },
      {
        title: "ROLE",
        dataIndex: "role",
        key: "role",
        render: (_: string, record: any) => record?.role?.name || "",
        sorter: true,
      },
      {
        title: "ACTIONS",
        dataIndex: "actions",
        key: "actions",
        render: (text: string, record: any) => {
          const { id, first_name, last_name, deleted_at } = record || {};
          const is_active = !deleted_at;
          return (
            <div className="action-icon d-inline-flex align-items-center">
              <Tooltip
                placement="top"
                title={` ${canEdit ? "Edit" : "View"} "${first_name} ${
                  last_name || ""
                }"`}
              >
                <Button
                  size="small"
                  type="text"
                  onClick={() =>
                    navigation(
                      `${all_routes?.usersEdit?.replace(":id", "")}${id}`,
                    )
                  }
                >
                  <i className={`ti ti-${canEdit ? "edit" : "eye"}`} />
                </Button>
              </Tooltip>
              {canEdit && (
                <Tooltip
                  placement="top"
                  title={
                    canEdit &&
                    `${is_active ? "Disable" : "Enable"} "${first_name || ""} ${
                      last_name || ""
                    }"`
                  }
                >
                  <Switch
                    disabled={!canEdit}
                    size="small"
                    checked={is_active}
                    onChange={(value) => {
                      canEdit && handleDisableToggle(record, value);
                    }}
                  />
                </Tooltip>
              )}
              {canDelete && (
                <Tooltip placement="top" title="Delete">
                  <Button
                    size="small"
                    type="text"
                    className="text-danger ms-1"
                    onClick={() => handleDeleteUser(id)}
                  >
                    <i className="ti ti-trash" />
                  </Button>
                </Tooltip>
              )}
            </div>
          );
        },
      },
    ],
    [canEdit, canDelete, handleDisableToggle, navigation],
  );

  const handlePageChange = (page: number, pageSize: number) => {
    setCurrentPage(page);
    setPageSize(pageSize);
  };

  const handleExport = useCallback(
    async (type: "excel" | "pdf") => {
      try {
        const { data } = await fetchExportData({
          variables: {
            limit: 10000,
            offset: 0,
            search: searchText || null,
            status,
            orderBy: orderBy || null,
            orderDirection: orderDirection || null,
          },
          fetchPolicy: "network-only",
        });
        const exportColumns = columns
          ?.filter((item) => item.key !== "actions")
          ?.map((item) => {
            const { render, ...rest } = item;
            return rest;
          });

        const exportData = data?.users?.users?.map((row: any) => {
          const {
            first_name,
            last_name,
            username,
            email,
            role,
            social_source,
          } = row;

          return {
            ...row,
            first_name: `${first_name || ""} ${last_name || ""}`,
            username: username || email || "",
            email: email || "",
            social_source: social_source === "ldap" ? "LDAP" : "Local",
            role: role?.name || "",
          };
        });
        if (!exportData?.length) { toast.info("No records found to export"); return; }
        if (type === "excel") {
          exportToExcel(exportData, "", "Users", exportColumns);
        } else {
          const blob = await pdf(
            <PDFTemplate
              data={exportData}
              fileName={"Users"}
              filters={{
                Search: searchText,
              }}
              header={exportColumns}
            />,
          ).toBlob();
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = "Users.pdf";
          link.click();
          URL.revokeObjectURL(url);
        }
      } catch (error) {
        toast.error(`Failed to export ${type}`);
      }
    },
    [columns, searchText, fetchExportData, status, orderBy, orderDirection],
  );

  useEffect(() => {
    fetchData({
      limit: pageSize,
      offset: (currentPage - 1) * pageSize,
      search: searchText || null,
      status: status || undefined,
      orderBy: orderBy || null,
      orderDirection: orderDirection || null,
    });
  }, [
    currentPage,
    fetchData,
    orderBy,
    orderDirection,
    pageSize,
    searchText,
    status,
  ]);

  useEffect(() => {
    !loading && disableLoader();
  }, [loading]);

  return (
    <div className="page-wrapper">
      <div className="content">
        <Breadcrumbs
          title="Users"
          data={[{ title: "User Management" }, { title: "Users" }]}
          rightContent={
            <div className="d-flex my-xl-auto right-content align-items-center flex-wrap ">
              <div className="mb-2">
                <Export handleExport={handleExport} />
              </div>
              {!canCreate ? (
                <div className="mb-2 ms-3">
                  <Tooltip title="You do not have permission to create users">
                    <span className="d-inline-block pe-auto">
                      <Button
                        className="btn-theme-primary d-inline-flex align-items-center"
                        type="primary"
                        disabled
                      >
                        <i className="ti ti-circle-plus me-2" />
                        Add User
                      </Button>
                    </span>
                  </Tooltip>
                </div>
              ) : (
                <div className="mb-2 ms-3">
                  <CommonModal
                    title="Create User"
                    triggerText={
                      <Button
                        className="btn-theme-primary d-inline-flex align-items-center"
                        type="primary"
                      >
                        <i className="ti ti-circle-plus me-2" />
                        Add User
                      </Button>
                    }
                    tooltip={`Create a new user`}
                    okText="Save"
                    view={
                      <UserForm
                        onSuccess={() => {
                          fetchData({
                            limit: pageSize,
                            offset: (currentPage - 1) * pageSize,
                            search: searchText || null,
                            status: status || undefined,
                            orderBy: orderBy || null,
                            orderDirection: orderDirection || null,
                          });
                        }}
                      />
                    }
                  />
                </div>
              )}
            </div>
          }
        />
        <div className="card">
          <div className="card-body">
            <div className="row mb-3">
              <div className="col-lg-6 col-md-6">
                <CustomInput
                  placeholder="Search by name, username, or email..."
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  allowClear
                  size="large"
                />
              </div>
              <div className="col-lg-3 col-md-3">
                <CustomSelect
                  value={status}
                  placeholder={"Select Status"}
                  options={[
                    { label: "ACTIVE", value: "active" },
                    { label: "INACTIVE", value: "inactive" },
                  ]}
                  onChange={(value) => setStatus(value)}
                  allowClear
                  size="large"
                />
              </div>
            </div>
            <CommonTable
              className="rounded-3 overflow-hidden"
              bordered
              size="middle"
              totalRecords={totalCount}
              dataSource={users || []}
              columns={columns}
              currentPage={currentPage}
              pageSize={pageSize}
              serverPagination
              onPageChange={handlePageChange}
              onChange={(_: any, __: any, sorter: any) => {
                if (sorter.field) {
                  setOrderBy(sorter.field);
                  setOrderDirection(sorter.order === "ascend" ? "ASC" : "DESC");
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
  );
};

export default UsersList;
