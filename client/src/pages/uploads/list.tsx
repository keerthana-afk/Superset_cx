import { useLazyQuery, useMutation, useQuery } from "@apollo/client";
import { useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { useCallback, useMemo, useRef, useState, useEffect } from "react";
import { RcFile } from "antd/es/upload";
import { Button, Tooltip, Popconfirm, Card, Spin } from "antd";
import {
  AppstoreOutlined,
  UnorderedListOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { FaRegTrashAlt, FaArrowLeft, FaFolder } from "react-icons/fa";
import { toast } from "react-toastify";
import { RootState } from "../../core/data/redux/store";
import { permissionSchema } from "../../core/data/constants";
import {
  UPSERT_UPLOAD,
  GET_UPLOADS,
  DELETE_UPLOAD,
  DELETE_MULTIPLE_UPLOADS,
  GET_UPLOAD_OPTIONS,
} from "../../core/data/queries/uploads";

import CommonTable from "../../common/data-table";
import Breadcrumbs from "../../common/breadcrumb";
import Footer from "../../common/footer";
import DragDropUploader from "../uploads/drag-drop-uploader";
import { DragDropUploaderHandle } from "../uploads/drag-drop-uploader";
import CommonModal from "../../common/modal";
import { disableLoader } from "../../utils/loader";
import CustomInput from "../../common/input";
import CustomSelect from "../../common/select";

const Uploads = () => {
  const [searchParams] = useSearchParams();
  const groupIdFromUrl = searchParams.get("group_id");
  const groupNameFromUrl = searchParams.get("group_name");

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [filters, setFilters] = useState<any>({
    group_id: groupIdFromUrl || undefined,
  });

  const [viewType, setViewType] = useState<"grid" | "list">("list");
  const [selectedGridLanguage, setSelectedGridLanguage] = useState<
    string | null
  >(null);

  const audioRefs = useRef<(HTMLAudioElement | null)[]>([]);
  const dragDropUploaderRef = useRef<DragDropUploaderHandle | null>(null);

  const permissions = useSelector(
    (state: RootState) => state.auth.permissions || [],
  );
  const canDelete = permissions.includes(permissionSchema.DELETE_AUDIO_GROUPS);
  const canUpload = permissions.includes(permissionSchema.CREATE_AUDIO_GROUPS);
  const {
    data: uploadResponse,
    loading,
    refetch,
  } = useQuery(GET_UPLOADS, {
    variables: {
      includeMappings: true,
      limit: pageSize,
      offset: (currentPage - 1) * pageSize,
      ...filters,
    },
    fetchPolicy: "network-only",
  });

  const { data: allFolderUploadsData, refetch: refetchFolderCounts } = useQuery(
    GET_UPLOADS,
    {
      variables: {
        includeMappings: false,
        limit: 100000,
        offset: 0,
        group_id: filters.group_id,
        search: filters.search,
      },
      fetchPolicy: "network-only",
    },
  );

  const { data: options } = useQuery(GET_UPLOAD_OPTIONS);

  const languageOptions = useMemo(() => {
    return (options?.getLanguages?.languages || []).map((lang: any) => ({
      value: String(lang.value),
      label: lang.label,
    }));
  }, [options]);

  const refetchUploads = useCallback(() => {
    refetch({
      includeMappings: true,
      limit: pageSize,
      offset: (currentPage - 1) * pageSize,
      ...filters,
    });
    refetchFolderCounts();
  }, [pageSize, currentPage, filters, refetch, refetchFolderCounts]);

  const [uploadAudioFile] = useMutation(UPSERT_UPLOAD, {
    onCompleted: () => refetchUploads(),
    onError: (error) => {
      console.error("Upload Error:", error);
    },
  });

  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

  const [fetchAllFilesForSelection] = useLazyQuery(GET_UPLOADS, {
    fetchPolicy: "network-only",
  });

  const [deleteAudioFile] = useMutation(DELETE_UPLOAD);
  const [deleteMultipleUploads] = useMutation(DELETE_MULTIPLE_UPLOADS);

  const handleSelectAll = useCallback(
    async (selected: boolean) => {
      if (selected) {
        try {
          const totalCount = uploadResponse?.audioFiles?.totalCount || 0;
          const { data } = await fetchAllFilesForSelection({
            variables: {
              includeMappings: false,
              limit: totalCount > 0 ? totalCount : 100000,
              offset: 0,
              ...filters,
            },
          });
          const allFiles = data?.audioFiles?.audioFiles || [];
          const defaultGroups = [
            "ivrflowprompts",
            "queueflowprompts",
            "general",
          ];
          const isGroupDefault = defaultGroups.includes(
            (groupNameFromUrl || "").toLowerCase(),
          );

          if (isGroupDefault) {
            setSelectedRowKeys([]);
            return;
          }

          const selectableIds = allFiles
            .filter((file: any) => {
              const isDefaultGroup = defaultGroups.includes(
                (
                  groupNameFromUrl ||
                  file?.audio_group?.name ||
                  ""
                ).toLowerCase(),
              );
              return !isDefaultGroup;
            })
            .map((file: any) => file.id);

          setSelectedRowKeys(selectableIds);
        } catch (error) {
          console.error("Error selecting all files:", error);
        }
      } else {
        setSelectedRowKeys([]);
      }
    },
    [uploadResponse, fetchAllFilesForSelection, filters, groupNameFromUrl],
  );

  useEffect(() => {
    setFilters((prev: any) => ({
      ...prev,
      group_id: groupIdFromUrl || undefined,
    }));
    setSelectedRowKeys([]);
  }, [groupIdFromUrl]);

  useEffect(() => {
    refetchUploads();
  }, [currentPage, pageSize, filters, refetchUploads]);

  const uploadChunkError = (res: any): string | null => {
    if (!res || res.data?.uploadAudioFile !== true) {
      const raw = res?.errors || res?.error;
      if (Array.isArray(raw)) return raw[0]?.message || "Upload request failed";
      return raw?.message || "Upload request failed";
    }
    if (Array.isArray(res.errors) && res.errors.length) {
      return res.errors[0]?.message || "Upload request failed";
    }
    return null;
  };

  const handleUpload = async (
    files: RcFile[],
    language_id: number,
    group_id: number,
    onProgress?: (uploadedCount: number, totalCount: number) => void,
  ): Promise<any> => {
    try {
      const CHUNK_SIZE = 50;
      let saved = 0;
      const failures: string[] = [];

      for (let i = 0; i < files.length; i += CHUNK_SIZE) {
        const chunk = files.slice(i, i + CHUNK_SIZE);
        try {
          const res: any = await uploadAudioFile({
            variables: { files: chunk, language_id, group_id },
          });
          const errorText = uploadChunkError(res);
          if (errorText) {
            const names = chunk.map((file) => file.name);
            console.error(
              `[audio-upload] Not saved (${names.length} files). ${errorText}`,
            );
            console.error(`[audio-upload] Missing: ${names.join(", ")}`);
            failures.push(errorText);
          } else {
            saved += chunk.length;
            onProgress?.(saved, files.length);
          }
        } catch (chunkError: any) {
          const names = chunk.map((file) => file.name);
          const reason = chunkError?.message || "Upload request failed";
          console.error(
            `[audio-upload] Not saved (${names.length} files). ${reason}`,
          );
          console.error(`[audio-upload] Missing: ${names.join(", ")}`);
          failures.push(reason);
        }
      }

      if (failures.length) {
        return {
          errors: [
            {
              message: `${saved} of ${files.length} files were saved. ${failures[0]}`,
            },
          ],
        };
      }

      return { data: { uploadAudioFile: true } };
    } catch (err: any) {
      console.error("Upload Error:", err);
      return { errors: [{ message: err?.message || "Network error" }] };
    }
  };

  const handleDelete = useCallback(
    async (audioFile: any) => {
      try {
        const res = await deleteAudioFile({ variables: { id: audioFile.id } });
        if (res?.data?.deleteAudioFile) {
          toast.success(`"${audioFile.file_name}" deleted successfully`);
          setSelectedRowKeys((prev) =>
            prev.filter((key) => key !== audioFile.id),
          );
          refetchUploads();
        } else {
          toast.error(
            res?.errors?.[0]?.message || "Failed to delete audio file",
          );
        }
      } catch (err: any) {
        toast.error(err?.message || "Something went wrong!");
      }
    },
    [deleteAudioFile, refetchUploads],
  );

  const handleBulkDelete = useCallback(async () => {
    if (!selectedRowKeys.length) return;
    try {
      const res = await deleteMultipleUploads({
        variables: { ids: selectedRowKeys },
      });
      if (res?.data?.deleteAudioFiles) {
        toast.success(
          `${selectedRowKeys.length} audio file(s) deleted successfully`,
        );
        setSelectedRowKeys([]);
        refetchUploads();
      } else {
        toast.error(
          res?.errors?.[0]?.message || "Failed to delete selected audio files",
        );
      }
    } catch (err: any) {
      toast.error(err?.message || "Something went wrong!");
    }
  }, [deleteMultipleUploads, selectedRowKeys, refetchUploads]);

  const handlePageChange = (page: number, pageSize: number) => {
    setCurrentPage(page);
    setPageSize(pageSize);
  };

  const handleFilterChange = (name: string, value: any) => {
    setFilters((prevFilters: any) => ({
      ...prevFilters,
      [name]: value,
    }));
    setCurrentPage(1);
  };

  const formatFileSize = (bytes: number): string => {
    if (!bytes) return "0 Bytes";
    const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${sizes[i]}`;
  };

  const languageFolders = useMemo(() => {
    const filesList =
      allFolderUploadsData?.audioFiles?.audioFiles ||
      uploadResponse?.audioFiles?.audioFiles;
    if (!filesList) return [];

    const grouped = filesList.reduce((acc: any, file: any) => {
      const langKey = file.language?.name || "Unknown";
      if (!acc[langKey]) {
        acc[langKey] = {
          name: file.language?.name || "Unknown",
          count: 0,
          langId: file.language?.id,
        };
      }
      acc[langKey].count += 1;
      return acc;
    }, {});

    return Object.entries(grouped);
  }, [
    allFolderUploadsData?.audioFiles?.audioFiles,
    uploadResponse?.audioFiles?.audioFiles,
  ]);

  const drillDownFiles = useMemo(() => {
    const filesList =
      allFolderUploadsData?.audioFiles?.audioFiles ||
      uploadResponse?.audioFiles?.audioFiles;
    if (!selectedGridLanguage || !filesList) return [];

    return filesList.filter(
      (file: any) =>
        (file.language?.name || "Unknown") === selectedGridLanguage,
    );
  }, [
    allFolderUploadsData?.audioFiles?.audioFiles,
    uploadResponse?.audioFiles?.audioFiles,
    selectedGridLanguage,
  ]);

  const columns = useMemo(
    () => [
      {
        key: "file_name",
        title: "FILE NAME",
        dataIndex: "file_name",
        sorter: true,
      },
      {
        key: "file_size",
        title: "FILE SIZE",
        dataIndex: "file_size",
        render: (size: number) => formatFileSize(size),
        sorter: true,
      },
      {
        key: "language_id",
        title: "LANGUAGE",
        dataIndex: "language_id",
        render: (_: any, record: any) => record.language?.name || "N/A",
        sorter: true,
      },
      {
        key: "actions",
        title: "ACTIONS",
        dataIndex: "actions",
        render: (_: any, audioFile: any, index: number) => {
          const isDefaultGroup = [
            "ivrflowprompts",
            "queueflowprompts",
            "general",
          ].includes(
            (
              groupNameFromUrl ||
              audioFile?.audio_group?.name ||
              ""
            ).toLowerCase(),
          );

          const isDeleteEnabled =
            canDelete &&
            !isDefaultGroup &&
            !(
              !!audioFile?.activeLocations?.length ||
              !!audioFile?.activePromotions?.length
            );
          let tooltipContent = isDefaultGroup ? (
            <div>Audio files in default groups cannot be deleted.</div>
          ) : !isDeleteEnabled ? (
            <div>Cannot delete, currently used.</div>
          ) : null;
          return (
            <div className="action-icon d-inline-flex gap-2 align-items-center justify-content-center">
              <Tooltip title={`Play '${audioFile.file_name}'`}>
                <audio
                  ref={(el) => (audioRefs.current[index] = el)}
                  src={audioFile.file_path}
                  controls
                  style={{ height: "32px", maxWidth: "200px" }}
                />
              </Tooltip>
              {canDelete && (
                <Popconfirm
                  title="Are you sure?"
                  description={`Delete "${audioFile.file_name}"?`}
                  onConfirm={() => handleDelete(audioFile)}
                  okText="Yes"
                  cancelText="Cancel"
                  okType="danger"
                  disabled={!isDeleteEnabled}
                >
                  <Tooltip title={tooltipContent || "Delete Audio File"}>
                    <span className="d-inline-block pe-auto">
                      <Button
                        type="text"
                        size="small"
                        disabled={!isDeleteEnabled}
                      >
                        <FaRegTrashAlt
                          className={isDeleteEnabled ? "text-danger" : ""}
                        />
                      </Button>
                    </span>
                  </Tooltip>
                </Popconfirm>
              )}
            </div>
          );
        },
      },
    ],
    [canDelete, handleDelete],
  );

  useEffect(() => {
    !loading && disableLoader();
  }, [loading]);

  return (
    <div className="page-wrapper">
      <Spin spinning={loading} tip="Loading...">
        <div className="content">
          <Breadcrumbs
            title="Audio Files"
            data={[
              { title: "CX Designer", link: "/cx-designer/workflows" },
              { title: "Audio Groups", link: "/audio-groups" },
              { title: groupNameFromUrl || "Audio Files" },
            ]}
            rightContent={
              <div className="d-flex my-xl-auto right-content align-items-center flex-wrap gap-2">
                <div className="d-flex align-items-center bg-light rounded p-1 me-2">
                  <Button
                    type={viewType === "grid" ? "primary" : "text"}
                    size="small"
                    icon={<AppstoreOutlined />}
                    onClick={() => {
                      setSelectedGridLanguage(null);
                      setViewType("grid");
                    }}
                    className={
                      viewType === "grid"
                        ? "bg-primary text-white"
                        : "text-secondary"
                    }
                  />
                  <Button
                    type={viewType === "list" ? "primary" : "text"}
                    size="small"
                    icon={<UnorderedListOutlined />}
                    onClick={() => setViewType("list")}
                    className={
                      viewType === "list"
                        ? "bg-primary text-white"
                        : "text-secondary"
                    }
                  />
                </div>
                <div className="mb-2 ms-3">
                  {canUpload && (
                    <CommonModal
                      width={700}
                      title="Upload Audio File"
                      triggerText="Upload Audio File"
                      view={
                        <DragDropUploader
                          ref={dragDropUploaderRef}
                          options={options}
                          defaultGroupId={
                            groupIdFromUrl ? Number(groupIdFromUrl) : undefined
                          }
                          defaultGroupName={groupNameFromUrl || undefined}
                          multiple
                          onUpload={handleUpload}
                          onSuccess={(message) => {
                            toast.success(message);
                            refetchUploads();
                          }}
                        />
                      }
                      okText="Upload"
                    />
                  )}
                </div>
              </div>
            }
          />

          <div className="card rounded-lg p-0 mt-3">
            <div className="card-header p-3 border-0 d-flex gap-3 align-items-center justify-content-between flex-wrap">
              <div className="d-flex align-items-center gap-3 flex-wrap">
                <CustomInput
                  placeholder="Search file name..."
                  prefix={<SearchOutlined className="text-muted" />}
                  value={filters?.search || ""}
                  onChange={(e) =>
                    handleFilterChange("search", e?.target.value)
                  }
                  allowClear
                  size="large"
                  style={{ width: "240px" }}
                />
                {viewType === "list" && (
                  <CustomSelect
                    size="large"
                    placeholder="Search by language"
                    value={
                      filters?.language_id !== undefined &&
                      filters?.language_id !== null
                        ? String(filters.language_id)
                        : undefined
                    }
                    onChange={(value) =>
                      handleFilterChange(
                        "language_id",
                        value !== undefined && value !== null
                          ? String(value)
                          : undefined,
                      )
                    }
                    optionFilterProp="label"
                    options={languageOptions}
                    allowClear
                    style={{ width: "240px" }}
                  />
                )}
              </div>
              {selectedRowKeys.length > 0 && canDelete && (
                <Popconfirm
                  title={`Delete ${selectedRowKeys.length} selected file(s)?`}
                  description="Are you sure you want to delete the selected audio files?"
                  onConfirm={handleBulkDelete}
                  okText="Yes, Delete"
                  cancelText="Cancel"
                  okButtonProps={{ danger: true }}
                >
                  <Button
                    danger
                    type="primary"
                    icon={<FaRegTrashAlt />}
                    className="d-flex align-items-center gap-2"
                  >
                    Delete Selected ({selectedRowKeys.length})
                  </Button>
                </Popconfirm>
              )}
            </div>

            <div className="card-body p-3">
              {viewType === "list" ? (
                <CommonTable
                  rowKey="id"
                  loading={loading}
                  dataSource={uploadResponse?.audioFiles?.audioFiles || []}
                  columns={columns}
                  serverPagination
                  currentPage={currentPage}
                  totalRecords={uploadResponse?.audioFiles?.totalCount}
                  pageSize={pageSize}
                  onPageChange={handlePageChange}
                  Selection={canDelete}
                  rowSelection={
                    canDelete
                      ? {
                          selectedRowKeys,
                          onChange: (newKeys: React.Key[]) =>
                            setSelectedRowKeys(newKeys),
                          onSelectAll: (selected: boolean) =>
                            handleSelectAll(selected),
                          getCheckboxProps: (record: any) => {
                            const isDefaultGroup = [
                              "ivrflowprompts",
                              "queueflowprompts",
                              "general",
                            ].includes(
                              (
                                groupNameFromUrl ||
                                record?.audio_group?.name ||
                                ""
                              ).toLowerCase(),
                            );
                            return {
                              disabled: isDefaultGroup,
                            };
                          },
                        }
                      : undefined
                  }
                  onChange={(_: any, __: any, sorter: any, extra: any) => {
                    if (extra?.action !== "sort") return;
                    if (sorter.field) {
                      handleFilterChange("orderBy", sorter.field);
                      handleFilterChange(
                        "orderDirection",
                        sorter.order === "ascend" ? "ASC" : "DESC",
                      );
                    } else {
                      handleFilterChange("orderBy", undefined);
                      handleFilterChange("orderDirection", undefined);
                    }
                  }}
                />
              ) : !selectedGridLanguage ? (
                <div className="row g-3">
                  {languageFolders.map(([langKey, langInfo]: [string, any]) => (
                    <div
                      className="col-12 col-sm-6 col-md-4 col-lg-3 col-xl-2"
                      key={langKey}
                    >
                      <Card
                        hoverable
                        className="text-center border-light shadow-sm transition-all"
                        onClick={() => {
                          setSelectedGridLanguage(langKey);
                        }}
                      >
                        <div className="d-flex flex-column align-items-center py-2">
                          <FaFolder
                            className="text-warning mb-2"
                            style={{ fontSize: "2rem" }}
                          />
                          <span className="fw-semibold text-dark">
                            {(langInfo.name || "UNKNOWN").toUpperCase()}
                          </span>
                          <span
                            className="text-muted"
                            style={{ fontSize: "11px" }}
                          >
                            {langInfo.count}{" "}
                            {langInfo.count === 1 ? "file" : "files"}
                          </span>
                        </div>
                      </Card>
                    </div>
                  ))}
                  {languageFolders.length === 0 && !loading && (
                    <div className="col-12 text-center text-muted py-5">
                      <FaFolder
                        className="text-light mb-2"
                        style={{ fontSize: "3rem" }}
                      />
                      <p>No data</p>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <div className="mb-3">
                    <Button
                      type="text"
                      icon={<FaArrowLeft />}
                      onClick={() => setSelectedGridLanguage(null)}
                      className="text-secondary d-flex align-items-center gap-1 p-0"
                    >
                      Back
                    </Button>
                  </div>
                  <div className="row g-3">
                    {drillDownFiles.map((file: any, index: number) => (
                      <div
                        className="col-12 col-sm-6 col-lg-4 col-xl-3"
                        key={file.id}
                      >
                        <Card
                          size="small"
                          className="shadow-sm transition-all h-100"
                          actions={[
                            canDelete && (
                              <Popconfirm
                                key="delete"
                                title="Are you sure?"
                                onConfirm={() => handleDelete(file)}
                                okText="Yes"
                                cancelText="Cancel"
                                okType="danger"
                              >
                                <FaRegTrashAlt className="text-danger cursor-pointer mx-auto" />
                              </Popconfirm>
                            ),
                          ].filter(Boolean)}
                        >
                          <Card.Meta
                            title={
                              <div className="d-flex flex-column">
                                <span
                                  className="text-truncate"
                                  style={{ fontSize: "14px" }}
                                  title={file.file_name}
                                >
                                  {file.file_name}
                                </span>
                                <span
                                  className="text-muted fw-normal mt-1"
                                  style={{ fontSize: "11px" }}
                                >
                                  {file.language?.name || "Unknown"} •{" "}
                                  {formatFileSize(file.file_size)}
                                </span>
                              </div>
                            }
                            description={
                              <div className="mt-3">
                                <audio
                                  ref={(el) => {
                                    audioRefs.current[index] = el;
                                  }}
                                  src={file.file_path}
                                  controls
                                  preload="none"
                                  className="w-100"
                                  style={{ height: "32px" }}
                                >
                                  Your browser does not support audio.
                                </audio>
                              </div>
                            }
                          />
                        </Card>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </Spin>
      <Footer />
    </div>
  );
};

export default Uploads;
