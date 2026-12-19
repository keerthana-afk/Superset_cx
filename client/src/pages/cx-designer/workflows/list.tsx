import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
const MySwal = withReactContent(Swal);
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useMutation } from "@apollo/client";
import {
  Button,
  Input,
  Popconfirm,
  Select,
  Tag,
  Tooltip,
  Form,
  Modal,
  Dropdown,
} from "antd";
import { toast } from "react-toastify";
import { useSelector } from "react-redux";
import { MoreOutlined, SearchOutlined } from "@ant-design/icons";
import CommonTable from "../../../common/data-table";
import Breadcrumbs from "../../../common/breadcrumb";
import Footer from "../../../common/footer";
import { disableLoader } from "../../../utils/loader";
import { RootState } from "../../../core/data/redux/store";
import { permissionSchema } from "../../../core/data/constants";
import {
  GET_WORKFLOW_FLOWS,
  UPSERT_WORKFLOW_FLOW,
  DELETE_WORKFLOW_FLOW,
  GET_WORKFLOW_GROUPS,
  GET_WORKFLOW_TYPES,
} from "../../../core/data/queries/cx-designer/workflows";
import { all_routes } from "../../../feature-module/router/all_routes";

const statusColor: Record<string, string> = {
  draft: "default",
  active: "success",
  inactive: "warning",
  archived: "error",
};

const WorkflowList = () => {
  const agnoConPrimary = "var(--primary-color, #1e3a8a)";

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const { groupId } = useParams<{ groupId: string }>();
  const groupIdNumber = groupId ? Number(groupId) : undefined;
  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [orderBy, setOrderBy] = useState<string | undefined>();
  const [orderDirection, setOrderDirection] = useState<
    "ASC" | "DESC" | undefined
  >();
  const [modalOpen, setModalOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<any>(null);
  const [form] = Form.useForm();

  const permissions = useSelector(
    (state: RootState) => state.auth.permissions || [],
  );
  const canCreate = permissions.includes(permissionSchema.CREATE_WORKFLOW);
  const canEdit = permissions.includes(permissionSchema.UPDATE_WORKFLOW);
  const canDelete = permissions.includes(permissionSchema.DELETE_WORKFLOW);

  const { data, loading, refetch } = useQuery(GET_WORKFLOW_FLOWS, {
    variables: {
      limit: pageSize,
      offset: (currentPage - 1) * pageSize,
      searchText: searchText || undefined,
      groupId: groupIdNumber || undefined,
      status: statusFilter || undefined,
      orderBy: orderBy || undefined,
      orderDirection: orderDirection || undefined,
    },
    fetchPolicy: "network-only",
  });

  const { data: groupsData } = useQuery(GET_WORKFLOW_GROUPS, {
    variables: { limit: 200 },
    fetchPolicy: "network-only",
  });
  const { data: typesData } = useQuery(GET_WORKFLOW_TYPES, {
    fetchPolicy: "network-only",
  });

  const [upsertFlow] = useMutation(UPSERT_WORKFLOW_FLOW, {
    onCompleted: (d) => {
      toast.success(d?.upsertWorkflowFlow?.message);
      setModalOpen(false);
      form.resetFields();
      setEditRecord(null);
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const [deleteFlow] = useMutation(DELETE_WORKFLOW_FLOW, {
    onCompleted: (d) => {
      toast.success(d?.deleteWorkflowFlow?.message);
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  useEffect(() => {
    !loading && disableLoader();
  }, [loading]);

  const openCreate = () => {
    setEditRecord(null);
    form.resetFields();
    setModalOpen(true);
  };
  const openEdit = (row: any) => {
    setEditRecord(row);
    form.setFieldsValue({
      flowName: row.flow_name,
      groupId: row.group_id,
      workflowTypeId: row.workflow_type_id,
      status: row.status,
    });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      upsertFlow({
        variables: {
          flowId: editRecord?.flow_id ? Number(editRecord.flow_id) : undefined,
          groupId: editRecord?.group_id || groupIdNumber,
          workflowTypeId: editRecord?.workflow_type_id || 1, // Default to Voice
          ...values,
        },
      });
    } catch {
      /* validation error */
    }
  };

  const groups = groupsData?.workflowGroups?.workflowGroups || [];
  const types = typesData?.workflowTypes || [];

  const columns = useMemo(
    () => [
      {
        key: "flow_name",
        title: "FLOW NAME",
        dataIndex: "flow_name",
        sorter: true,
        render: (name: string, row: any) => (
          <Link
            to={all_routes.workflowDesigner
              .replace(":id", row.group_id?.toString() || "0")
              .replace(":flow", row.flow_id?.toString() || "0")}
            className="text-dark fw-normal"
          >
            {name}
          </Link>
        ),
      },
      {
        key: "current_version",
        title: "CURRENT VERSION",
        dataIndex: "current_version",
        render: (v: any) =>
          v?.version_name ? (
            <span>
              {v.version_name === "v1.0 Draft" ? "1.0" : v.version_name}
            </span>
          ) : (
            <span>1.0</span>
          ),
      },
      {
        key: "created_at",
        title: "CREATED AT",
        dataIndex: "created_at",
        render: (v: string) =>
          v ? new Date(v).toISOString().split("T")[0] : "—",
      },
      {
        key: "workflow_type_id",
        title: "WORKFLOW TYPE",
        dataIndex: "workflow_type_id",
        render: (typeId: number) => {
          const typeName =
            types.find((t: any) => t.id === typeId)?.name || "Voice";
          return <span>{typeName}</span>;
        },
      },
      {
        key: "actions",
        title: "ACTIONS",
        dataIndex: "actions",
        width: 80,
        render: (_: any, row: any) => {
          const items = [];
          items.push({
            key: "edit",
            disabled: !canEdit,
            label: !canEdit ? (
              <Tooltip
                title="You do not have permission to edit workflows"
                placement="left"
              >
                <span className="d-flex align-items-center gap-2 cursor-not-allowed opacity-50 pe-auto w-100">
                  <i className="ti ti-edit" /> Edit
                </span>
              </Tooltip>
            ) : (
              <span
                className="d-flex align-items-center gap-2 text-theme-primary"
                onClick={(e) => {
                  e.stopPropagation();
                  openEdit(row);
                }}
              >
                <i className="ti ti-edit" /> Edit
              </span>
            ),
          });

          const isPublishCurrent =
            row.current_version?.is_current === true &&
            row.current_version?.status === "published";
          const isDeleteDisabled = isPublishCurrent || row.is_mapped || !canDelete;

          let deleteTooltipTitle = "";
          if (row.is_mapped) {
            deleteTooltipTitle =
              "This workflow cannot be deleted as it is assigned to an Application.";
          } else if (isPublishCurrent) {
            deleteTooltipTitle =
              "This workflow has a Current Published version and cannot be deleted.";
          } else if (!canDelete) {
            deleteTooltipTitle =
              "You do not have permission to delete workflows";
          }

          items.push({
            key: "delete",
            disabled: isDeleteDisabled,
            label: isDeleteDisabled ? (
              <Tooltip title={deleteTooltipTitle} placement="left">
                <span className="d-flex align-items-center gap-2 cursor-not-allowed opacity-50 pe-auto w-100">
                  <i className="ti ti-trash" /> Delete
                </span>
              </Tooltip>
            ) : (
              <span
                className="text-danger d-flex align-items-center gap-2"
                onClick={(e) => {
                  e.stopPropagation();
                  MySwal.fire({
                    title: 'Are you sure?',
                    text: `Do you want to delete "${row.flow_name}"?`,
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonColor: '#00472e',
                    cancelButtonColor: '#dc3545',
                    confirmButtonText: 'Yes, delete it!',
                    customClass: {
                      popup: 'custom-swal-popup',
                      title: 'custom-swal-title',
                      confirmButton: 'custom-swal-confirm-btn',
                      cancelButton: 'custom-swal-cancel-btn',
                    },
                  }).then((result) => {
                    if (result.isConfirmed) {
                      deleteFlow({ variables: { flowId: row.flow_id } });
                    }
                  });
                }}
              >
                <i className="ti ti-trash" /> Delete
              </span>
            ),
          });
          return (
            <Dropdown
              menu={{ items }}
              trigger={["click"]}
              placement="bottomRight"
            >
              <Button
                type="text"
                icon={<MoreOutlined />}
                onClick={(e) => e.stopPropagation()}
              />
            </Dropdown>
          );
        },
      },
    ],
    [canEdit, canDelete, deleteFlow],
  );

  const currentGroup = groups.find((g: any) => g.id === groupIdNumber);
  const title = currentGroup ? `Workflows: ${currentGroup.name}` : "Workflows";
  const breadcrumbData = [
    { title: "CX Designer", link: all_routes.workflowGroups },
    { title: "Workflow Groups", link: all_routes.workflowGroups },
    { title: currentGroup ? currentGroup.name : "Workflows" },
  ];

  return (
    <>
      <div className="page-wrapper">
        <div className="content">
          <Breadcrumbs
            title={title}
            data={breadcrumbData}
            rightContent={
              <div className="d-flex my-xl-auto right-content align-items-center flex-wrap gap-2">
                {!canCreate ? (
                  <Tooltip title="You do not have permission to create workflows">
                    <span className="d-inline-block pe-auto">
                      <Button
                        type="primary"
                        disabled
                        className="btn-theme-primary"
                      >
                        <i className="ti ti-circle-plus me-2" />
                        New Workflow
                      </Button>
                    </span>
                  </Tooltip>
                ) : (
                  <Button
                    type="primary"
                    onClick={openCreate}
                    className="btn-theme-primary"
                  >
                    <i className="ti ti-circle-plus me-2" />
                    New Workflow
                  </Button>
                )}
              </div>
            }
          />
          <div className="card">
            <div className="card-body">
              <div className="mb-3">
                <Input
                  prefix={<SearchOutlined className="text-muted" />}
                  placeholder="Search workflows..."
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  allowClear
                  className="max-w-360"
                />
              </div>
              <CommonTable
                className="rounded-3 overflow-hidden"
                bordered
                size="middle"
                loading={loading}
                dataSource={data?.workflowFlows?.workflowFlows || []}
                rowKey="flow_id"
                columns={columns}
                serverPagination
                currentPage={currentPage}
                totalRecords={data?.workflowFlows?.totalCount}
                pageSize={pageSize}
                onPageChange={(p: number, ps: number) => {
                  setCurrentPage(p);
                  setPageSize(ps);
                }}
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

      <Modal
        open={modalOpen}
        title={editRecord ? "Edit Workflow" : "New Workflow"}
        onOk={handleSubmit}
        onCancel={() => {
          setModalOpen(false);
          form.resetFields();
          setEditRecord(null);
        }}
        okText={editRecord ? "Update" : "Create"}
        width={520}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="flowName"
            label="Workflow Name"
            rules={[{ required: true, message: "Workflow name is required" }]}
          >
            <Input placeholder="e.g. Main IVR Menu" size="large" />
          </Form.Item>

          {editRecord && (
            <Form.Item name="status" label="Status" initialValue="draft">
              <Select size="large">
                {["draft", "active", "inactive", "archived"].map((s) => (
                  <Select.Option key={s} value={s}>
                    {s.charAt(0).toUpperCase() + s.slice(1)}
                  </Select.Option>
                ))}
              </Select>
            </Form.Item>
          )}
        </Form>
      </Modal>
    </>
  );
};

export default WorkflowList;
