import { useEffect, useMemo, useRef, useState } from "react";
import { useApolloClient, useQuery, useMutation } from "@apollo/client";
import JSZip from "jszip";
import Swal from "sweetalert2";
import { Button, Dropdown, Empty, Input, Modal, Spin } from "antd";
import type { MenuProps } from "antd";
import { toast } from "react-toastify";
import { useSelector } from "react-redux";
import {
  DownloadOutlined,
  MoreOutlined,
  SearchOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import { Table, ConfigProvider } from "antd";
import Breadcrumbs from "../../../common/breadcrumb";
import Footer from "../../../common/footer";
import { disableLoader } from "../../../utils/loader";
import { RootState } from "../../../core/data/redux/store";
import { permissionSchema } from "../../../core/data/constants";
import {
  GET_NODE_DICTIONARIES,
  UPSERT_NODE_DICTIONARY,
  DELETE_NODE_DICTIONARY,
} from "../../../core/data/queries/node-dictionaries";
import TemplateForm from "./template-form";
import dayjs from "dayjs";

const NodeConfigPage = () => {
  const permissions = useSelector(
    (state: RootState) => state.auth.permissions || [],
  );
  const canCreate =
    permissions.includes(permissionSchema.CREATE_PROPERTIES) ||
    permissions.includes(permissionSchema.UPDATE_PROPERTIES) ||
    permissions.includes(permissionSchema.UPDATE_NODE_CONFIG);
  const canEdit =
    permissions.includes(permissionSchema.UPDATE_PROPERTIES) ||
    permissions.includes(permissionSchema.UPDATE_NODE_CONFIG);

  // Custom Navy Blue color to match AgnoCon
  const agnoConPrimary = "var(--primary-color, #1e3a8a)";

  const [searchText, setSearchText] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<any>(null);
  const [selectedRowKeys, setSelectedRowKeys] = useState<any[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(5);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isRenameModalVisible, setIsRenameModalVisible] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [renameError, setRenameError] = useState("");
  const [renameLoading, setRenameLoading] = useState(false);
  const [pendingImportData, setPendingImportData] = useState<any>(null);

  const client = useApolloClient();

  useEffect(() => {
    disableLoader();
  }, []);

  const { data, loading, refetch } = useQuery(GET_NODE_DICTIONARIES, {
    variables: {
      limit: 10000,
      offset: 0,
      channel: "voice",
      searchText: searchText || null,
      orderBy: "created_at",
      orderDirection: "DESC",
    },
    fetchPolicy: "network-only",
  });

  const [upsert] = useMutation(UPSERT_NODE_DICTIONARY, {
    onCompleted: (d) => {
      toast.success(d?.upsertNodeDictionary?.message || "Saved");
      setModalOpen(false);
      setEditRecord(null);
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const [deleteTemplate] = useMutation(DELETE_NODE_DICTIONARY, {
    onCompleted: (d) => {
      toast.success(d?.deleteNodeDictionary?.message || "Deleted");
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const openCreate = () => {
    setEditRecord(null);
    setModalOpen(true);
  };
  const openEdit = (row: any) => {
    setEditRecord(row);
    setModalOpen(true);
  };

  const handleFormSubmit = async (values: any) => {
    const { name, type, channel, content, id } = values;
    upsert({
      variables: {
        id: id ? Number(id) : undefined,
        name,
        type,
        content: Array.isArray(content) ? content : [],
        channel: channel || "voice",
      },
    });
    return true;
  };

  const allTemplates = useMemo(() => {
    let list = (data?.nodeDictionaries?.nodeDictionaries || []).map(
      (t: any) => ({ ...t, key: t.id }),
    );
    if (searchText) {
      list = list.filter((t: any) =>
        t.name?.toLowerCase().includes(searchText.toLowerCase()),
      );
    }
    return list;
  }, [data, searchText]);

  useEffect(() => {
    const handler = setTimeout(async () => {
      if (!renameValue.trim() || !isRenameModalVisible) {
        setRenameError("");
        return;
      }
      setRenameLoading(true);
      try {
        const { data } = await client.query({
          query: GET_NODE_DICTIONARIES,
          variables: { searchText: renameValue.trim(), limit: 50 },
          fetchPolicy: "network-only",
        });
        const list = data?.nodeDictionaries?.nodeDictionaries || [];
        const exists = list.some(
          (item: any) =>
            item.name.toLowerCase() === renameValue.trim().toLowerCase(),
        );
        setRenameError(exists ? "Template name already exists." : "");
      } catch {
        // ignore
      } finally {
        setRenameLoading(false);
      }
    }, 500);
    return () => clearTimeout(handler);
  }, [renameValue, isRenameModalVisible, client]);

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const processFile = async (file: File, content: string) => {
      try {
        const parsed = JSON.parse(content);

        const processItem = async (d: any) => {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const {
            id: _id,
            key,
            created_at,
            created_by,
            updated_at,
            updated_by,
            creator,
            updator,
            __typename,
            ...upsertData
          } = d;
          const incomingName =
            upsertData.name ||
            file.name.replace(/\.json$/i, "").replace(/_property$/i, "");

          if (!incomingName) {
            toast.error(`Template name is missing.`);
            return;
          }

          const { data: searchData } = await client.query({
            query: GET_NODE_DICTIONARIES,
            variables: {
              searchText: incomingName,
              limit: 50,
              channel: "voice",
              orderBy: "created_at",
              orderDirection: "DESC",
            },
            fetchPolicy: "network-only",
          });

          const list = searchData?.nodeDictionaries?.nodeDictionaries || [];
          const existingItem = list.find(
            (item: any) =>
              item.name.toLowerCase() === incomingName.toLowerCase(),
          );

          if (existingItem) {
            const result = await Swal.fire({
              title: "Template Exists",
              text: `A template with the name "${incomingName}" already exists. How do you want to proceed?`,
              icon: "warning",
              showCancelButton: true,
              showDenyButton: true,
              confirmButtonColor: "#3085d6",
              denyButtonColor: "#28a745",
              confirmButtonText: "Replace",
              denyButtonText: "Save as New",
              cancelButtonText: "Cancel",
              reverseButtons: true,
            });

            if (result.isConfirmed) {
              await upsert({
                variables: {
                  ...upsertData,
                  id: Number(existingItem.id),
                  name: incomingName,
                  channel: upsertData.channel || "voice",
                },
              });
            } else if (result.isDenied) {
              setPendingImportData({
                ...upsertData,
                channel: upsertData.channel || "voice",
              });
              setRenameValue("");
              setRenameError("");
              setIsRenameModalVisible(true);
            }
          } else {
            await upsert({
              variables: {
                ...upsertData,
                name: incomingName,
                channel: upsertData.channel || "voice",
              },
            });
          }
        };

        if (Array.isArray(parsed)) {
          for (let i = 0; i < parsed.length; i++) {
            await processItem(parsed[i]);
          }
        } else {
          await processItem(parsed);
        }
      } catch {
        toast.error(`Failed to parse or import ${file.name}.`);
      }
    };

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      await new Promise<void>((resolve) => {
        const reader = new FileReader();
        reader.onload = async (ev) => {
          await processFile(file, ev.target?.result as string);
          resolve();
        };
        reader.readAsText(file);
      });
    }

    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleBulkExport = () => {
    if (selectedRowKeys.length === 0) return;
    const zip = new JSZip();

    allTemplates
      .filter((t: any) => selectedRowKeys.includes(t.key))
      .forEach((row: any) => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const {
          key,
          __typename,
          created_at,
          created_by,
          updated_at,
          updated_by,
          creator,
          updator,
          ...exportDataObj
        } = row;
        const dataStr = JSON.stringify(exportDataObj, null, 2);
        const fileName = `${row?.name || "export"}.json`;
        zip.file(fileName, dataStr);
      });

    zip.generateAsync({ type: "blob" }).then((content) => {
      const linkElement = document.createElement("a");
      linkElement.href = URL.createObjectURL(content);
      linkElement.download = "templates_export.zip";
      document.body.appendChild(linkElement);
      linkElement.click();
      document.body.removeChild(linkElement);
    });
  };

  const menuItems = (row: any): MenuProps["items"] => [
    ...(canEdit
      ? [
          {
            key: "edit",
            label: (
              <span
                className="d-flex align-items-center gap-2"
                style={{ color: agnoConPrimary }}
                onClick={() => openEdit(row)}
              >
                <i className="ti ti-edit" /> Edit
              </span>
            ),
          },
        ]
      : []),
    {
      key: "export",
      label: (
        <span
          className="d-flex align-items-center gap-2"
          style={{ color: agnoConPrimary }}
          onClick={() => {
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            const {
              key,
              __typename,
              created_at,
              created_by,
              updated_at,
              updated_by,
              creator,
              updator,
              ...exportData
            } = row;
            const dataStr = JSON.stringify(exportData, null, 2);
            const dataUri =
              "data:application/json;charset=utf-8," +
              encodeURIComponent(dataStr);
            const link = document.createElement("a");
            link.setAttribute("href", dataUri);
            link.setAttribute("download", `${row.name || "export"}.json`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
          }}
        >
          <i className="ti ti-upload" /> Export
        </span>
      ),
    },
    {
      key: "delete",
      label: (
        <span
          className="text-danger d-flex align-items-center gap-2"
          onClick={() => {
            if (row.name?.startsWith("System-")) {
              Swal.fire({
                icon: "error",
                title: "Cannot Delete Template",
                html: `Template "<strong>${row.name}</strong>" cannot be deleted because it is a default template.`,
                confirmButtonColor: "#3085d6",
                confirmButtonText: "OK",
              });
              return;
            }

            Swal.fire({
              title: "Are you sure?",
              text: `Do you want to delete "${row.name}" template`,
              icon: "warning",
              showCancelButton: true,
              confirmButtonColor: "#3085d6",
              cancelButtonColor: "#d33",
              confirmButtonText: "Yes, delete it!",
              reverseButtons: true,
            }).then(async (result) => {
              if (result.isConfirmed) {
                await deleteTemplate({ variables: { id: row.id } });
              }
            });
          }}
        >
          <i className="ti ti-trash" /> Delete
        </span>
      ),
    },
  ];

  const columns = useMemo(
    () => [
      {
        key: "name",
        title: "NAME",
        dataIndex: "name",
        sorter: (a: any, b: any) => a.name.localeCompare(b.name),
        render: (v: string, row: any) =>
          canEdit ? (
            <span
              className="text-dark cursor-pointer fw-normal"
              onClick={() => openEdit(row)}
            >
              {v}
            </span>
          ) : (
            <span className="text-dark fw-normal">{v}</span>
          ),
      },
      {
        key: "type",
        title: "TYPE",
        dataIndex: "type",
        sorter: (a: any, b: any) => (a.type || "").localeCompare(b.type || ""),
      },
      {
        key: "created_at",
        title: "CREATED AT",
        dataIndex: "created_at",
        sorter: (a: any, b: any) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
        render: (v: string) =>
          v ? dayjs(v).format("YYYY-MM-DD hh:mm A") : "—",
      },
      {
        key: "actions",
        title: "ACTIONS",
        width: 80,
        render: (_: any, row: any) => (
          <Dropdown
            menu={{ items: menuItems(row) }}
            trigger={["click"]}
            placement="bottomRight"
          >
            <Button type="text" icon={<MoreOutlined />} />
          </Dropdown>
        ),
      },
    ],
    [canEdit, deleteTemplate],
  );

  const rowSelection = {
    preserveSelectedRowKeys: true,
    selectedRowKeys,
    onChange: setSelectedRowKeys,
    selections: [
      {
        key: "all-data",
        text: "Select All Pages",
        onSelect: () => {
          setSelectedRowKeys(allTemplates.map((t: any) => t.id || t.key));
        },
      },
      {
        key: "clear-all",
        text: "Clear All Data",
        onSelect: () => {
          setSelectedRowKeys([]);
        },
      },
    ],
    onSelectAll: (selected: boolean) => {
      setTimeout(() => {
        if (selected) {
          setSelectedRowKeys(allTemplates.map((t: any) => t.id || t.key));
        } else {
          setSelectedRowKeys([]);
        }
      }, 0);
    },
  };

  return (
    <div className="page-wrapper">
      <div className="content">
        <Breadcrumbs
          title="Properties"
          data={[{ title: "CX Designer" }, { title: "Properties" }]}
          rightContent={
            <div className="d-flex align-items-center gap-2">
              {/* Hidden file input for import */}
              <input
                type="file"
                accept=".json"
                multiple
                ref={fileInputRef}
                style={{ display: "none" }}
                onChange={handleImport}
              />

              {selectedRowKeys.length > 0 && (
                <Button icon={<UploadOutlined />} onClick={handleBulkExport}>
                  Export ({selectedRowKeys.length})
                </Button>
              )}

              <Button
                icon={<DownloadOutlined />}
                onClick={() => fileInputRef.current?.click()}
                disabled={!canCreate || loading}
              >
                Import
              </Button>

              {canCreate && (
                <Button
                  type="primary"
                  onClick={openCreate}
                  className="btn-theme-primary"
                >
                  <i className="ti ti-circle-plus me-2" />
                  Create Template
                </Button>
              )}
            </div>
          }
        />

        <Spin spinning={loading} tip="Loading...">
          <div className="card">
            <div className="card-body">
              <div className="mb-3">
                <Input
                  prefix={<SearchOutlined style={{ color: "#aaa" }} />}
                  placeholder="Search templates..."
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  allowClear
                  style={{ maxWidth: 360 }}
                />
              </div>

              <Table
                bordered
                size="middle"
                rowKey={(record) => record.id || record.key}
                rowSelection={rowSelection}
                columns={columns}
                dataSource={allTemplates}
                loading={false}
                rowHoverable={false}
                showSorterTooltip={false}
                pagination={{
                  pageSize: 10,
                  position: ["bottomRight"],
                  showSizeChanger: true,
                  pageSizeOptions: ["10", "20", "30", "50"],
                  locale: { items_per_page: "" },
                  nextIcon: <i className="ti ti-chevron-right" />,
                  prevIcon: <i className="ti ti-chevron-left" />,
                  showTotal: (total, range) =>
                    `Showing ${range[0]} - ${range[1]} of ${total} entries`,
                }}
                locale={{
                  emptyText: (
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description="No Templates"
                    />
                  ),
                }}
              />
            </div>
          </div>
        </Spin>
      </div>

      <Footer />

      <Modal
        open={modalOpen}
        title={editRecord ? "Edit Template" : "Create Template"}
        onCancel={() => {
          setModalOpen(false);
          setEditRecord(null);
        }}
        footer={null}
        width="min(1100px, 92vw)"
        centered
        style={{ paddingBottom: 20 }}
        styles={{ body: { overflow: "hidden" } }}
        destroyOnClose
      >
        <TemplateForm
          name={editRecord?.name}
          type={editRecord?.type}
          channel="voice"
          content={editRecord?.content}
          id={editRecord?.id}
          handleSubmit={handleFormSubmit}
          handleClose={() => {
            setModalOpen(false);
            setEditRecord(null);
          }}
          canEdit={canEdit || canCreate}
          disableChannel
        />
      </Modal>

      <Modal
        title="Save Template As New"
        open={isRenameModalVisible}
        onCancel={() => {
          setIsRenameModalVisible(false);
          setRenameValue("");
          setRenameError("");
          setPendingImportData(null);
          if (fileInputRef.current) fileInputRef.current.value = "";
        }}
        okButtonProps={{
          disabled: !!renameError || renameLoading || !renameValue.trim(),
        }}
        onOk={async () => {
          if (renameError || renameLoading || !renameValue.trim()) return;
          try {
            await upsert({
              variables: {
                ...pendingImportData,
                name: renameValue.trim(),
                channel: pendingImportData?.channel || "voice",
              },
            });
            setIsRenameModalVisible(false);
            setRenameValue("");
            setRenameError("");
            setPendingImportData(null);
            if (fileInputRef.current) fileInputRef.current.value = "";
          } catch {
            toast.error("Failed to save as new template");
          }
        }}
        okText="Save"
      >
        <div className="mb-4 d-flex flex-column gap-2">
          <label className="fw-medium">
            Template Name <span className="text-danger">*</span>
          </label>
          <Input
            placeholder="Enter template name"
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            status={renameError ? "error" : ""}
          />
          {!!renameError && (
            <div className="small text-danger mt-1 d-flex align-items-center gap-1">
              <i className="ti ti-info-circle" /> {renameError}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};

export default NodeConfigPage;
