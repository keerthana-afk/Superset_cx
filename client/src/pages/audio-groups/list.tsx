import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
const MySwal = withReactContent(Swal);
import JSZip from "jszip";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import CommonTable from "../../common/data-table";
import { useLazyQuery, useMutation, useQuery } from "@apollo/client";
import {
  DELETE_AUDIO_GROUP,
  GET_ALL_AUDIO_GROUP,
  UPSERT_AUDIO_GROUP,
} from "../../core/data/queries/audio-groups";
import { GET_UPLOADS } from "../../core/data/queries/uploads";
import CommonModal from "../../common/modal";
import {
  Button,
  Input,
  Popconfirm,
  Tooltip,
  Dropdown,
  MenuProps,
  Modal,
} from "antd";
import { toast } from "react-toastify";
import { useSelector } from "react-redux";
import { RootState } from "../../core/data/redux/store";
import _ from "lodash";
import Footer from "../../common/footer";
import Export from "../../common/export";
import { pdf } from "@react-pdf/renderer";
import PDFTemplate from "../../common/pdf-template";
import { exportToExcel } from "../../utils/common-function";
import Breadcrumbs from "../../common/breadcrumb";
import AudioGroupForm from "./form";
import { disableLoader } from "../../utils/loader";
import { permissionSchema } from "../../core/data/constants";

const sanitizeZipName = (name: string) =>
  name.replace(/[^a-z0-9_\-. ]/gi, "_");

const triggerZipDownload = (blob: Blob, fileName: string) => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = fileName.endsWith(".zip") ? fileName : `${fileName}.zip`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
};

const AudioGroupList = () => {
  const [orderBy, setOrderBy] = useState<string | undefined>();
  const [orderDirection, setOrderDirection] = useState<
    "ASC" | "DESC" | undefined
  >();
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [searchText, setSearchText] = useState<string>("");
  const [editingGroup, setEditingGroup] = useState<any | null>(null);
  const [downloadingGroupId, setDownloadingGroupId] = useState<number | null>(
    null,
  );
  const [downloadingAll, setDownloadingAll] = useState(false);

  const permissions = useSelector(
    (state: RootState) => state.auth.permissions || [],
  );

  const canDelete = permissions?.includes(permissionSchema.DELETE_AUDIO_GROUPS);
  const canEdit = permissions?.includes(permissionSchema.UPDATE_AUDIO_GROUPS);
  const canCreate = permissions?.includes(permissionSchema.CREATE_AUDIO_GROUPS);

  const [fetchGroupAudioFiles] = useLazyQuery(GET_UPLOADS, {
    fetchPolicy: "network-only",
  });

  const handleCopyLink = useCallback((row: any) => {
    const url = `${window.location.origin}/uploads?group_id=${row.id}&group_name=${encodeURIComponent(row.name)}`;
    navigator.clipboard.writeText(url);
    toast.success(`Group link for "${row.name}" copied to clipboard!`);
  }, []);

  const fetchEveryAudioFile = useCallback(
    async (groupId: number) => {
      const pageSize = 500;
      let offset = 0;
      let total = Number.POSITIVE_INFINITY;
      const files: any[] = [];

      while (offset < total) {
        const { data } = await fetchGroupAudioFiles({
          variables: {
            group_id: String(groupId),
            limit: pageSize,
            offset,
          },
        });
        const batch = data?.audioFiles?.audioFiles || [];
        total = data?.audioFiles?.totalCount ?? batch.length;
        files.push(...batch);
        if (!batch.length) break;
        offset += batch.length;
      }

      return files;
    },
    [fetchGroupAudioFiles],
  );

  const addFilesToZip = useCallback(
    async (zip: JSZip, files: any[], groupFolder?: string) => {
      const validFiles = files.filter((file) => file.file_path);
      const concurrency = 5;
      let added = 0;

      for (let i = 0; i < validFiles.length; i += concurrency) {
        const batch = validFiles.slice(i, i + concurrency);
        await Promise.all(
          batch.map(async (file) => {
            const response = await fetch(file.file_path);
            if (!response.ok) {
              throw new Error(`Failed to fetch ${file.file_name}`);
            }
            const blob = await response.blob();
            const langFolder = sanitizeZipName(
              file.language?.name || "Unknown",
            );
            const fileName = file.file_name || `audio_${file.id}.wav`;
            const entryPath = groupFolder
              ? `${groupFolder}/${langFolder}/${fileName}`
              : `${langFolder}/${fileName}`;
            zip.file(entryPath, blob);
            added += 1;
          }),
        );
      }

      return added;
    },
    [],
  );

  const handleDownloadGroup = useCallback(
    async (row: any) => {
      if (!row?.audio_files_count || Number(row?.audio_files_count) === 0) {
        toast.info(`No audio files found in "${row.name}" group.`);
        return;
      }
      setDownloadingGroupId(row.id);
      const toastId = `group-download-${row.id}`;
      toast.info("Preparing group download…", { autoClose: false, toastId });
      try {
        const files = await fetchEveryAudioFile(Number(row.id));
        if (!files.length) {
          toast.dismiss(toastId);
          toast.info("No audio files found to download.");
          return;
        }

        const zip = new JSZip();
        const fetchedCount = await addFilesToZip(zip, files);
        if (fetchedCount === 0) {
          toast.dismiss(toastId);
          toast.error("Failed to fetch audio files for download.");
          return;
        }

        const zipName = `${sanitizeZipName(row.name || "audio-group")}.zip`;
        const content = await zip.generateAsync({ type: "blob" });
        triggerZipDownload(content, zipName);
        toast.dismiss(toastId);
        toast.success(`Downloaded "${zipName}" with ${fetchedCount} file(s).`);
      } catch (err: any) {
        console.error("Download error:", err);
        toast.dismiss(toastId);
        toast.error(err?.message || "Failed to download audio group files.");
      } finally {
        setDownloadingGroupId(null);
      }
    },
    [addFilesToZip, fetchEveryAudioFile],
  );

  const [fetchExportData] = useLazyQuery(GET_ALL_AUDIO_GROUP, {
    variables: {
      limit: 10000,
      offset: 0,
      searchText: searchText || null,
      orderBy: orderBy || null,
      orderDirection: orderDirection || null,
    },
    fetchPolicy: "network-only",
  });

  const handleDownloadAllGroups = useCallback(async () => {
    setDownloadingAll(true);
    const toastId = "all-groups-download";
    toast.info("Preparing all audio groups…", { autoClose: false, toastId });
    try {
      const pageSize = 200;
      let offset = 0;
      let total = Number.POSITIVE_INFINITY;
      const groups: any[] = [];

      while (offset < total) {
        const { data } = await fetchExportData({
          variables: {
            limit: pageSize,
            offset,
            searchText: null,
            orderBy: "name",
            orderDirection: "ASC",
          },
          fetchPolicy: "network-only",
        });
        const batch = data?.audioGroups?.audioGroups || [];
        total = data?.audioGroups?.totalCount ?? batch.length;
        groups.push(...batch);
        if (!batch.length) break;
        offset += batch.length;
      }

      const groupsWithFiles = groups.filter(
        (group) => Number(group.audio_files_count) > 0,
      );
      if (!groupsWithFiles.length) {
        toast.dismiss(toastId);
        toast.info("No audio files found in any audio group.");
        return;
      }

      const zip = new JSZip();
      let fileCount = 0;
      let completedGroups = 0;

      for (const group of groupsWithFiles) {
        const files = await fetchEveryAudioFile(Number(group.id));
        const groupFolder = sanitizeZipName(group.name || `group-${group.id}`);
        fileCount += await addFilesToZip(zip, files, groupFolder);
        completedGroups += 1;
        toast.update(toastId, {
          render: `Downloading… ${completedGroups}/${groupsWithFiles.length} groups`,
          autoClose: false,
        });
      }

      if (fileCount === 0) {
        toast.dismiss(toastId);
        toast.error("Failed to fetch audio files for download.");
        return;
      }

      const content = await zip.generateAsync({ type: "blob" });
      triggerZipDownload(content, "audio-groups.zip");
      toast.dismiss(toastId);
      toast.success(
        `Downloaded ${groupsWithFiles.length} group(s) with ${fileCount} file(s).`,
      );
    } catch (err: any) {
      console.error("Download all groups error:", err);
      toast.dismiss(toastId);
      toast.error(err?.message || "Failed to download audio groups.");
    } finally {
      setDownloadingAll(false);
    }
  }, [addFilesToZip, fetchEveryAudioFile, fetchExportData]);

  const {
    data: audioGroupResponse,
    loading,
    refetch,
  } = useQuery(GET_ALL_AUDIO_GROUP, {
    variables: {
      limit: pageSize,
      offset: (currentPage - 1) * pageSize,
      searchText: searchText || null,
      orderBy: orderBy || null,
      orderDirection: orderDirection || null,
    },
    fetchPolicy: "network-only",
  });

  const [upsertAudioGroup] = useMutation(UPSERT_AUDIO_GROUP, {
    onCompleted: (data) => {
      toast.success(
        data?.upsertAudioGroup?.message || "Group upserted successfully",
      );
      refetch();
    },
    onError: (error: any) => {
      toast.error(error?.message);
    },
  });

  const [deleteAudioGroup] = useMutation(DELETE_AUDIO_GROUP, {
    onCompleted: (data) => {
      toast.success(
        data?.deleteAudioGroup?.message ||
          "Group has been deleted successfully",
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
      orderBy: orderBy || null,
      orderDirection: orderDirection || null,
    });
  };

  const handleDelete = useCallback(
    async (id: any) => {
      if (!canDelete) return;

      await deleteAudioGroup({
        variables: {
          id: Number(id),
        },
      });
    },
    [canDelete, deleteAudioGroup],
  );

  const columns = useMemo(
    () => [
      {
        key: "name",
        title: "FOLDER",
        dataIndex: "name",
        sorter: true,
        render: (text: string, record: any) => (
          <Link
            to={`/uploads?group_id=${record.id}&group_name=${encodeURIComponent(text)}`}
            className="text-dark fw-normal"
          >
            {text}
          </Link>
        ),
      },
      {
        key: "audio_files_count",
        title: "TOTAL AUDIOS",
        dataIndex: "audio_files_count",
        sorter: true,
      },
      {
        key: "actions",
        title: "ACTIONS",
        dataIndex: "actions",
        render: (__: any, row: any) => {
          const isDefaultGroup = [
            "ivrflowprompts",
            "queueflowprompts",
            "general",
          ].includes(row?.name?.toLowerCase());
          const hasAudioFiles = Number(row?.audio_files_count) > 0;
          const isDeleteDisabled =
            isDefaultGroup || hasAudioFiles || !canDelete;

          let deleteTooltipTitle = "";
          if (hasAudioFiles) {
            deleteTooltipTitle = "Empty folder to delete";
          } else if (isDefaultGroup) {
            deleteTooltipTitle = "Default groups cannot be deleted";
          } else if (!canDelete) {
            deleteTooltipTitle =
              "You do not have permission to delete audio groups";
          }

          const isEditDisabled = isDefaultGroup || !canEdit;
          let editTooltipTitle = "";
          if (isDefaultGroup) {
            editTooltipTitle = "Default groups cannot be renamed";
          } else if (!canEdit) {
            editTooltipTitle =
              "You do not have permission to edit audio groups";
          }

          const menuItems: MenuProps["items"] = [
            {
              key: "edit",
              disabled: isEditDisabled,
              label: isEditDisabled ? (
                <Tooltip title={editTooltipTitle} placement="left">
                  <span className="pe-auto d-inline-block w-100 text-muted">
                    Edit
                  </span>
                </Tooltip>
              ) : (
                "Edit"
              ),
              icon: (
                <i
                  className={`ti ti-pencil ${isEditDisabled ? "text-muted" : "text-theme-primary"}`}
                  style={{ fontSize: "15px" }}
                />
              ),
              onClick: () => !isEditDisabled && setEditingGroup(row),
            },
            {
              key: "copy_link",
              label: "Copy Link",
              icon: (
                <i
                  className="ti ti-link text-theme-primary"
                  style={{ fontSize: "15px" }}
                />
              ),
              onClick: () => handleCopyLink(row),
            },
            {
              key: "download_group",
              label:
                downloadingGroupId === row.id
                  ? "Downloading..."
                  : "Download Group",
              icon: (
                <i
                  className="ti ti-download text-theme-primary"
                  style={{ fontSize: "15px" }}
                />
              ),
              onClick: () => handleDownloadGroup(row),
            },
            {
              key: "delete",
              label: isDeleteDisabled ? (
                <Tooltip title={deleteTooltipTitle} placement="left">
                  <span
                    style={{
                      pointerEvents: "auto",
                      display: "inline-block",
                      width: "100%",
                    }}
                  >
                    <span className="text-muted">Delete</span>
                  </span>
                </Tooltip>
              ) : (
                <span 
                  className="text-danger"
                  onClick={(e) => {
                    e.stopPropagation();
                    MySwal.fire({
                      title: 'Are you sure?',
                      text: `Do you want to delete "${row?.name}" group?`,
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
                        handleDelete(row?.id);
                      }
                    });
                  }}
                >
                  Delete
                </span>
              ),
              icon: isDeleteDisabled ? (
                <Tooltip title={deleteTooltipTitle} placement="left">
                  <span
                    style={{ pointerEvents: "auto", display: "inline-block" }}
                  >
                    <i
                      className="ti ti-trash text-muted"
                      style={{ fontSize: "15px" }}
                    />
                  </span>
                </Tooltip>
              ) : (
                <i
                  className="ti ti-trash text-danger"
                  style={{ fontSize: "15px" }}
                />
              ),
              disabled: isDeleteDisabled,
            },
          ];

          return (
            <Dropdown
              menu={{ items: menuItems }}
              trigger={["click"]}
              placement="bottomRight"
            >
              <Button type="text" size="small">
                <i
                  className="ti ti-edit text-theme-primary"
                  style={{ fontSize: "16px" }}
                />
              </Button>
            </Dropdown>
          );
        },
      },
    ],
    [
      permissions,
      loading,
      canDelete,
      canEdit,
      upsertAudioGroup,
      handleDelete,
      handleCopyLink,
      handleDownloadGroup,
      downloadingGroupId,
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
            orderBy: orderBy || null,
            orderDirection: orderDirection || null,
          },
          fetchPolicy: "network-only",
        });
        const exportData = data?.audioGroups?.audioGroups;
        if (!exportData?.length) { toast.info("No records found to export"); return; }
        if (type === "excel") {
          exportToExcel(exportData, "", "AudioGroups", columns);
        } else {
          const blob = await pdf(
            <PDFTemplate
              data={exportData}
              fileName={"AudioGroups"}
              filters={{
                Search: searchText,
              }}
              header={columns.filter((item) => item.key !== "actions")}
            />,
          ).toBlob();
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = "AudioGroups.pdf";
          link.click();
          URL.revokeObjectURL(url);
        }
      } catch (error) {
        toast.error(`Failed to export ${type}`);
      }
    },
    [columns, fetchExportData, searchText, orderBy, orderDirection],
  );

  useEffect(() => {
    setCurrentPage(1);
    refetch({
      limit: pageSize,
      offset: 0,
      searchText: searchText || null,
      orderBy: orderBy || null,
      orderDirection: orderDirection || null,
    });
  }, [searchText, pageSize, refetch, orderBy, orderDirection]);

  useEffect(() => {
    !loading && disableLoader();
  }, [loading]);

  return (
    <>
      <style>{`
        .audio-groups-page .text-primary,
        .audio-groups-page a.text-primary,
        .audio-groups-page a {
          color: var(--primary-color) !important;
        }
        .audio-groups-page .btn-primary,
        .audio-groups-page .ant-btn-primary,
        .audio-groups-page button.btn-primary {
          background-color: var(--primary-color) !important;
          border-color: var(--primary-color) !important;
          color: #ffffff !important;
        }
        .audio-groups-page .btn-primary:hover,
        .audio-groups-page .ant-btn-primary:hover {
          opacity: 0.9;
        }
        .audio-groups-page .ant-pagination-item-active,
        .audio-groups-page .pagination .page-item.active .page-link,
        .audio-groups-page .page-item.active .page-link {
          background-color: var(--primary-color) !important;
          border-color: var(--primary-color) !important;
          color: #ffffff !important;
        }
        .audio-groups-page .ant-pagination-item-active a,
        .audio-groups-page .page-item.active .page-link {
          color: #ffffff !important;
        }
      `}</style>
      {/* Page Wrapper */}
      <div className="page-wrapper audio-groups-page">
        <div className="content">
          <Breadcrumbs
            title="Audio Groups"
            data={[
              { title: "CX Designer", link: "/cx-designer/workflows" },
              { title: "Audio Groups" },
            ]}
            rightContent={
              <div className="d-flex my-xl-auto right-content align-items-center flex-wrap ">
                <div className="mb-2 me-2">
                  <Button
                    type="primary"
                    loading={downloadingAll}
                    onClick={handleDownloadAllGroups}
                  >
                    Download All Groups
                  </Button>
                </div>
                {permissions?.includes(
                  permissionSchema.CREATE_AUDIO_GROUPS,
                ) && (
                  <div className="mb-2">
                    <CommonModal
                      title="Create Group"
                      triggerText="Add Group"
                      width={500}
                      okButtonProps={{
                        disabled: !permissions?.includes(
                          permissionSchema.CREATE_AUDIO_GROUPS,
                        ),
                        loading,
                      }}
                      view={
                        <AudioGroupForm
                          handleSubmit={async (data) => {
                            const response = await upsertAudioGroup({
                              variables: {
                                name: data?.name,
                              },
                            });
                            return !!response?.data?.upsertAudioGroup?.success;
                          }}
                          canEdit={
                            !!permissions?.includes(
                              permissionSchema.CREATE_AUDIO_GROUPS,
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
          {/* Group Lists */}
          <div className="card">
            <div className="card-body">
              <div className="row mb-3">
                <div className="col-lg-6 col-md-6">
                  <Input
                    placeholder="Search..."
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    allowClear
                    size="large"
                  />
                </div>
              </div>
              <CommonTable
                loading={loading}
                bordered
                size="middle"
                className="rounded-3 overflow-hidden"
                dataSource={audioGroupResponse?.audioGroups?.audioGroups || []}
                columns={columns}
                serverPagination={true}
                currentPage={currentPage}
                totalRecords={audioGroupResponse?.audioGroups?.totalCount}
                pageSize={pageSize}
                onPageChange={handlePageChange}
                Selection={false}
                onChange={(_: any, __: any, sorter: any, extra: any) => {
                  if (extra?.action !== "sort") return;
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
        {editingGroup && (
          <CommonModal
            title="Update Group"
            width={500}
            isOpen={!!editingGroup}
            onClose={() => setEditingGroup(null)}
            okText="Update"
            okButtonProps={{
              disabled: !permissions?.includes(
                permissionSchema.UPDATE_AUDIO_GROUPS,
              ),
              loading,
            }}
            view={
              <AudioGroupForm
                data={editingGroup}
                handleSubmit={async (data) => {
                  const response = await upsertAudioGroup({
                    variables: {
                      id: Number(editingGroup?.id),
                      name: data?.name,
                      icon: data?.icon,
                    },
                  });
                  if (response?.data?.upsertAudioGroup?.success) {
                    setEditingGroup(null);
                    return true;
                  }
                  return false;
                }}
                canEdit={
                  !!permissions?.includes(permissionSchema.CREATE_AUDIO_GROUPS)
                }
              />
            }
          />
        )}
        <Footer />
      </div>
      {/* /Page Wrapper */}
    </>
  );
};

export default AudioGroupList;
