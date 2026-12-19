import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
const MySwal = withReactContent(Swal);
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useMutation } from "@apollo/client";
import { Button, Input, Modal, Popconfirm, Tag, Tooltip, Dropdown } from "antd";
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
  GET_WORKFLOW_GROUPS,
  UPSERT_WORKFLOW_GROUP,
  DELETE_WORKFLOW_GROUP,
} from "../../../core/data/queries/cx-designer/workflows";

const WorkflowGroupList = () => {
  const agnoConPrimary = "var(--primary-color, #1e3a8a)";

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchText, setSearchText] = useState("");
  const [orderBy, setOrderBy] = useState<string | undefined>();
  const [orderDirection, setOrderDirection] = useState<
    "ASC" | "DESC" | undefined
  >();
  const [editRecord, setEditRecord] = useState<any>(null);
  const [groupName, setGroupName] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  const permissions = useSelector(
    (state: RootState) => state.auth.permissions || [],
  );
  const canCreate = permissions.includes(permissionSchema.CREATE_WORKFLOW);
  const canEdit = permissions.includes(permissionSchema.UPDATE_WORKFLOW);
  const canDelete = permissions.includes(permissionSchema.DELETE_WORKFLOW);

  const { data, loading, refetch } = useQuery(GET_WORKFLOW_GROUPS, {
    variables: {
      limit: pageSize,
      offset: (currentPage - 1) * pageSize,
      searchText: searchText || undefined,
      orderBy: orderBy || undefined,
      orderDirection: orderDirection || undefined,
    },
    fetchPolicy: "network-only",
  });

  const [upsertGroup] = useMutation(UPSERT_WORKFLOW_GROUP, {
    onCompleted: (d) => {
      toast.success(d?.upsertWorkflowGroup?.message);
      setModalOpen(false);
      setGroupName("");
      setEditRecord(null);
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const [deleteGroup] = useMutation(DELETE_WORKFLOW_GROUP, {
    onCompleted: (d) => {
      toast.success(d?.deleteWorkflowGroup?.message);
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  useEffect(() => {
    !loading && disableLoader();
  }, [loading]);

  const handleSubmit = () => {
    if (!groupName.trim()) return toast.error("Group name is required");
    upsertGroup({
      variables: {
        id: editRecord?.id ? Number(editRecord.id) : undefined,
        name: groupName.trim(),
      },
    });
  };

  const openCreate = () => {
    setEditRecord(null);
    setGroupName("");
    setModalOpen(true);
  };
  const openEdit = (row: any) => {
    setEditRecord(row);
    setGroupName(row.name);
    setModalOpen(true);
  };

  const columns = useMemo(
    () => [
      {
        key: "name",
        title: "FOLDER NAME",
        dataIndex: "name",
        sorter: true,
        render: (text: string, row: any) => (
          <Link
            to={`/cx-designer/workflows/group/${row.id}`}
            className="text-dark fw-normal"
          >
            {text}
          </Link>
        ),
      },
      {
        key: "workflow_count",
        title: "TOTAL WORKFLOWS",
        dataIndex: "workflow_count",
        render: (v: number) => (
          <span className="text-dark fw-normal">{v || 0}</span>
        ),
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
                title="You do not have permission to edit workflow groups"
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
          const hasWorkflows = (row?.workflow_count || 0) > 0;
          const isDeletable = canDelete && !hasWorkflows;

          let tooltipTitle = "";
          if (!canDelete) {
            tooltipTitle =
              "You do not have permission to delete workflow groups";
          } else if (hasWorkflows) {
            tooltipTitle = "Empty group to delete";
          }

          items.push({
            key: "delete",
            disabled: !isDeletable,
            label: !isDeletable ? (
              <Tooltip title={tooltipTitle} placement="left">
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
                    text: `Do you want to delete "${row.name}"?`,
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
                      deleteGroup({ variables: { id: row.id } });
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
    [canEdit, canDelete, deleteGroup],
  );

  return (
    <>
      <div className="page-wrapper">
        <div className="content">
          <Breadcrumbs
            title="Workflows Groups"
            data={[{ title: "CX Designer" }, { title: "Workflows" }]}
            rightContent={
              <div className="d-flex my-xl-auto right-content align-items-center flex-wrap">
                <div className="mb-2 ms-3">
                  {!canCreate ? (
                    <Tooltip title="You do not have permission to create workflow groups">
                      <span className="d-inline-block pe-auto">
                        <Button
                          type="primary"
                          disabled
                          className="btn-theme-primary"
                        >
                          <i className="ti ti-circle-plus me-2" />
                          Add Group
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
                      Add Group
                    </Button>
                  )}
                </div>
              </div>
            }
          />
          <div className="card">
            <div className="card-body">
              <div className="mb-3">
                <Input
                  prefix={<SearchOutlined className="text-muted" />}
                  placeholder="Search groups..."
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
                rowKey="id"
                loading={loading}
                dataSource={data?.workflowGroups?.workflowGroups || []}
                columns={columns}
                serverPagination
                currentPage={currentPage}
                totalRecords={data?.workflowGroups?.totalCount}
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
        title={editRecord ? "Edit Workflow Group" : "Create Workflow Group"}
        onOk={handleSubmit}
        onCancel={() => {
          setModalOpen(false);
          setGroupName("");
          setEditRecord(null);
        }}
        okText={editRecord ? "Update" : "Create"}
        width={450}
      >
        <div className="mb-3">
          <label className="form-label">
            Group Name <span className="text-danger">*</span>
          </label>
          <Input
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            placeholder="e.g. Main Flows, Holiday Flows"
            size="large"
          />
        </div>
      </Modal>
    </>
  );
};

export default WorkflowGroupList;
