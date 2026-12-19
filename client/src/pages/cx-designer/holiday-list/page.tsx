import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useApolloClient } from "@apollo/client";
import Swal from "sweetalert2";
import {
  Button,
  Dropdown,
  Empty,
  Input,
  Modal,
  Select,
  Spin,
  Table,
  Tag,
} from "antd";
import type { MenuProps } from "antd";
import type { ColumnType } from "antd/es/table";
import { toast } from "react-toastify";
import { useSelector } from "react-redux";
import {
  MoreOutlined,
  SearchOutlined,
  UploadOutlined,
  DownloadOutlined,
} from "@ant-design/icons";
import ExcelJS from "exceljs";
import Breadcrumbs from "../../../common/breadcrumb";
import Footer from "../../../common/footer";
import { disableLoader } from "../../../utils/loader";
import { RootState } from "../../../core/data/redux/store";
import { permissionSchema } from "../../../core/data/constants";
import {
  GET_TEMPLATES,
  CREATE_CX_TEMPLATE,
  UPDATE_TEMPLATE,
  DELETE_TEMPLATE,
  GET_ALL_TAGS,
  SYNC_ENTITY_TAGS,
  GET_TREE_STRUCTURE,
  GET_ALL_TEMPLATE_CONTENT,
  ADD_TEMPLATE_CONTENT,
} from "../../../core/data/queries/templates";
import HolidayListForm from "./form";

interface HolidayListRecord {
  id: number;
  template_name: string;
  template_tags?: { tagname?: string[] };
  tags?: { id: number; name: string; color: string }[];
  template_enabled: boolean;
}

const HolidayListPage = () => {
  const permissions = useSelector(
    (state: RootState) => state.auth.permissions || [],
  );
  const canCreate =
    permissions.length === 0 ||
    permissions.includes(permissionSchema.CREATE_HOLIDAY_LIST);
  const canEdit =
    permissions.length === 0 ||
    permissions.includes(permissionSchema.UPDATE_HOLIDAY_LIST);
  const canDelete =
    permissions.length === 0 ||
    permissions.includes(permissionSchema.DELETE_HOLIDAY_LIST);

  const agnoConPrimary = "var(--primary-color, #1e3a8a)";

  const client = useApolloClient();
  const [searchText, setSearchText] = useState("");
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<HolidayListRecord | null>(
    null,
  );
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const formRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const workspaceId = 1;

  useEffect(() => {
    disableLoader();
  }, []);

  const { data: tagsData } = useQuery(GET_ALL_TAGS, {
    variables: { workspaceId },
  });

  const { data, loading, refetch } = useQuery(GET_TEMPLATES, {
    variables: {
      templateTypeId: 11,
      workspaceId,
      limit: pageSize,
      offset: (currentPage - 1) * pageSize,
      searchText: searchText || null,
      tagIds: selectedTagIds.length ? selectedTagIds : null,
    },
    fetchPolicy: "network-only",
  });

  const [createTemplate, { loading: creating }] = useMutation(
    CREATE_CX_TEMPLATE,
    {
      onCompleted: (d) => {
        toast.success(
          d?.createTemplate?.message || "Holiday list created successfully",
        );
        setIsCreateModalOpen(false);
        refetch();
      },
      onError: (e) =>
        toast.error(`Failed to create holiday list: ${e.message}`),
    },
  );

  const [updateTemplate, { loading: updating }] = useMutation(UPDATE_TEMPLATE, {
    onError: (e) => toast.error(`Failed to update holiday list: ${e.message}`),
  });

  const [syncEntityTags] = useMutation(SYNC_ENTITY_TAGS, {
    onError: (e) => toast.error(`Failed to sync tags: ${e.message}`),
  });

  const [addTemplateContent] = useMutation(ADD_TEMPLATE_CONTENT, {
    onError: (e) => toast.error(`Failed to add holiday detail: ${e.message}`),
  });

  const [deleteTemplate] = useMutation(DELETE_TEMPLATE, {
    onCompleted: (d) => {
      toast.success(
        d?.deleteTemplate?.message || "Holiday list deleted successfully",
      );
      refetch();
    },
    onError: (e) => toast.error(`Failed to delete holiday list: ${e.message}`),
  });

  const navigate = useNavigate();

  const handleCreateSubmit = async (values: any) => {
    const res = await createTemplate({
      variables: {
        input: {
          workspace_id: workspaceId,
          template_type_id: 11,
          template_name: values.template_name,
          root_name: values.root_name,
          tag_ids: values.tag_ids,
          template_enabled: true,
          template_data: {
            menu: [
              {
                name: values.root_name || values.template_name,
                type: "FOLDER",
                menu: [],
              },
            ],
          },
        },
      },
    });

    if (res?.data?.createTemplate?.id) {
      const newId = res.data.createTemplate.id;
      if (values.tag_ids?.length) {
        await syncEntityTags({
          variables: {
            input: {
              entity_type: "holiday_list",
              entity_id: newId,
              tag_ids: values.tag_ids,
            },
          },
        });
      }
      setIsCreateModalOpen(false);
      navigate(`/cx-designer/holiday-list/${newId}`);
      return true;
    }
    return false;
  };

  const handleEditSubmit = async (values: any) => {
    if (!editingRecord) return false;

    const res = await updateTemplate({
      variables: {
        input: {
          id: editingRecord.id,
          workspace_id: workspaceId,
          template_name: values.template_name,
          template_enabled: values.template_enabled,
        },
      },
    });

    if (res?.data?.updateTemplate?.success) {
      await syncEntityTags({
        variables: {
          input: {
            entity_type: "holiday_list",
            entity_id: editingRecord.id,
            tag_ids: values.tag_ids || [],
          },
        },
      });
      toast.success("Holiday list updated successfully!");
      setEditingRecord(null);
      refetch();
      return true;
    }
    return false;
  };

  const handleDelete = (row: HolidayListRecord) => {
    Swal.fire({
      title: "Are you sure?",
      text: `Do you want to delete "${row.template_name}" holiday list?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, delete it!",
      reverseButtons: true,
    }).then(async (result) => {
      if (result.isConfirmed) {
        await deleteTemplate({
          variables: {
            id: row.id,
            workspace_id: workspaceId,
          },
        });
      }
    });
  };

  const handleExportFormat = async () => {
    const wsData = [
      [
        "Template Name",
        "Root Folder Name",
        "Document Name",
        "Holiday Label",
        "Start Time",
        "End Time",
        "Enabled",
        "Tags",
      ],
      [
        "National Holidays 2026",
        "Holidays",
        "Q1 Holidays",
        "New Year's Day",
        "2026-01-01 00:00:00",
        "2026-01-01 23:59:59",
        "Yes",
        "national, festivals",
      ],
      [
        "National Holidays 2026",
        "Holidays",
        "Q4 Holidays",
        "Christmas Day",
        "2026-12-25 00:00:00",
        "2026-12-25 23:59:59",
        "Yes",
        "national, festivals",
      ],
      [
        "Company Holidays 2026",
        "Holidays",
        "Corporate",
        "Foundation Day",
        "2026-06-15 00:00:00",
        "2026-06-15 23:59:59",
        "Yes",
        "company, corporate",
      ],
    ];
    const workbook = new ExcelJS.Workbook();
    const ws = workbook.addWorksheet("Holiday List Template");
    wsData.forEach((row) => ws.addRow(row));
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "holiday_list_sample_format.xlsx";
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handleExportData = async () => {
    const allList = data?.getTemplates?.list || [];
    if (allList.length === 0) {
      toast.info("No holiday lists available to export");
      return;
    }

    const rowsToExport =
      selectedRowKeys.length > 0
        ? allList.filter((item: any) => selectedRowKeys.includes(item.id))
        : allList;

    if (rowsToExport.length === 0) {
      toast.info("No holiday lists selected to export");
      return;
    }

    setExporting(true);
    try {
      const exportRows: any[] = [];

      for (const item of rowsToExport) {
        let treeMenu: any[] = [];
        let rootName = item.root_name || "Holidays";

        try {
          const { data: treeRes } = await client.query({
            query: GET_TREE_STRUCTURE,
            variables: { templateId: item.id },
            fetchPolicy: "network-only",
          });

          if (treeRes?.getTreeStructure?.template_data) {
            let tData = treeRes.getTreeStructure.template_data;
            if (typeof tData === "string") {
              try {
                tData = JSON.parse(tData);
              } catch {
                tData = {};
              }
            }
            treeMenu = tData.menu || [];
            if (tData.root_name) rootName = tData.root_name;
          }
        } catch {
          // ignore tree fetch error
        }

        let allContentDetails: any[] = [];
        try {
          const { data: contentRes } = await client.query({
            query: GET_ALL_TEMPLATE_CONTENT,
            variables: { templateId: item.id },
            fetchPolicy: "network-only",
          });
          allContentDetails = contentRes?.getAllTemplateContent || [];
        } catch {
          // ignore content fetch error
        }

        // Map content details by document contentId or name
        const detailsMap = new Map<string, any[]>();
        allContentDetails.forEach((d: any) => {
          const cId = String(d.template_content_id);
          let raw = d.template_content_details || [];
          if (typeof raw === "string") {
            try {
              raw = JSON.parse(raw);
            } catch {
              raw = [];
            }
          }
          if (!Array.isArray(raw)) raw = [raw];
          detailsMap.set(cId, raw);
        });

        // Collect documents from tree menu
        const documents: { name: string; contentId: string }[] = [];
        const collectDocs = (nodes: any[]) => {
          nodes.forEach((n) => {
            if (n.type === "DOCUMENT") {
              documents.push({
                name: n.name,
                contentId: String(n.contentId || n.name),
              });
            }
            if (n.menu && Array.isArray(n.menu)) {
              collectDocs(n.menu);
            }
          });
        };
        collectDocs(treeMenu);

        const tagsString = (item.tags || []).map((t: any) => t.name).join(", ");
        const enabledStr = item.template_enabled ? "Yes" : "No";

        let itemExportCount = 0;

        if (documents.length > 0) {
          for (const doc of documents) {
            const holidays =
              detailsMap.get(doc.contentId) || detailsMap.get(doc.name) || [];

            if (holidays.length > 0) {
              for (const h of holidays) {
                exportRows.push({
                  ID: item.id,
                  "Template Name": item.template_name,
                  "Root Folder Name": rootName,
                  "Document Name": doc.name,
                  "Holiday Label": h["Holiday Label"] || h.holiday_label || "",
                  "Start Time": h["Start Time"] || h.start_time || "",
                  "End Time": h["End Time"] || h.end_time || "",
                  Enabled: enabledStr,
                  Tags: tagsString,
                });
                itemExportCount++;
              }
            } else {
              exportRows.push({
                ID: item.id,
                "Template Name": item.template_name,
                "Root Folder Name": rootName,
                "Document Name": doc.name,
                "Holiday Label": "",
                "Start Time": "",
                "End Time": "",
                Enabled: enabledStr,
                Tags: tagsString,
              });
              itemExportCount++;
            }
          }
        }

        // Fallback if no documents exist in tree
        if (itemExportCount === 0) {
          exportRows.push({
            ID: item.id,
            "Template Name": item.template_name,
            "Root Folder Name": rootName,
            "Document Name": `${item.template_name} Doc`,
            "Holiday Label": "",
            "Start Time": "",
            "End Time": "",
            Enabled: enabledStr,
            Tags: tagsString,
          });
        }
      }

      const workbook = new ExcelJS.Workbook();
      const ws = workbook.addWorksheet("Holiday Lists");
      ws.columns = [
        { header: "ID", key: "ID" },
        { header: "Template Name", key: "Template Name" },
        { header: "Root Folder Name", key: "Root Folder Name" },
        { header: "Document Name", key: "Document Name" },
        { header: "Holiday Label", key: "Holiday Label" },
        { header: "Start Time", key: "Start Time" },
        { header: "End Time", key: "End Time" },
        { header: "Enabled", key: "Enabled" },
        { header: "Tags", key: "Tags" },
      ];
      exportRows.forEach((row) => ws.addRow(row));

      const fileName =
        selectedRowKeys.length > 0
          ? "selected_holiday_lists.xlsx"
          : "holiday_lists.xlsx";

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success(
        `Exported ${exportRows.length} holiday record(s) across ${rowsToExport.length} list(s)!`,
      );
    } catch (err: any) {
      toast.error(`Export failed: ${err.message}`);
    } finally {
      setExporting(false);
    }
  };

  const handleImportTemplates = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    try {
      let rows: any[] = [];
      const fileName = file.name.toLowerCase();

      if (fileName.endsWith(".json")) {
        const text = await file.text();
        const parsed = JSON.parse(text);
        rows = Array.isArray(parsed) ? parsed : [parsed];
      } else {
        const buffer = await file.arrayBuffer();
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(buffer);
        const worksheet = workbook.worksheets[0];
        if (worksheet) {
          const headerRow = worksheet.getRow(1);
          const headers: string[] = [];
          headerRow.eachCell((cell, colNumber) => {
            headers[colNumber] = String(cell.value || "").trim();
          });

          worksheet.eachRow((row, rowNumber) => {
            if (rowNumber === 1) return;
            const rowData: Record<string, any> = {};
            row.eachCell((cell, colNumber) => {
              const header = headers[colNumber];
              if (header) {
                let val: any = cell.value;
                if (val && typeof val === "object") {
                  if ("result" in val) {
                    val = val.result;
                  } else if ("text" in val) {
                    val = val.text;
                  }
                }
                rowData[header] = val;
              }
            });
            rows.push(rowData);
          });
        }
      }

      if (!rows || rows.length === 0) {
        toast.warning("The selected file contains no data.");
        return;
      }

      // Group rows by Template Name
      const templateGroups = new Map<string, any[]>();
      for (const row of rows) {
        const tName = (
          row["Template Name"] ||
          row["template_name"] ||
          row["Holiday List Name"] ||
          row["Holiday List"] ||
          row["Name"] ||
          row["name"] ||
          ""
        )
          .toString()
          .trim();

        if (!tName) continue;

        if (!templateGroups.has(tName)) {
          templateGroups.set(tName, []);
        }
        templateGroups.get(tName)!.push(row);
      }

      if (templateGroups.size === 0) {
        toast.warning("No valid holiday list template names found in file.");
        return;
      }

      let createdCount = 0;
      let totalHolidaysAdded = 0;
      const allTagsList = tagsData?.allTags?.list || [];

      for (const [tName, groupRows] of templateGroups.entries()) {
        const firstRow = groupRows[0];
        const rName = (
          firstRow["Root Folder Name"] ||
          firstRow["root_name"] ||
          firstRow["Root Folder"] ||
          firstRow["Root"] ||
          "Holidays"
        )
          .toString()
          .trim();

        const enabledVal =
          firstRow["Enabled"] ??
          firstRow["template_enabled"] ??
          firstRow["enabled"];
        const isEnabled =
          enabledVal !== undefined
            ? String(enabledVal).trim().toLowerCase() === "yes" ||
              enabledVal === true ||
              enabledVal === 1
            : true;

        // Parse tags
        let tagIds: number[] = [];
        const tagsRaw =
          firstRow["Tags"] || firstRow["tags"] || firstRow["template_tags"];
        if (tagsRaw) {
          let tagNames: string[] = [];
          if (typeof tagsRaw === "string") {
            tagNames = tagsRaw
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean);
          } else if (Array.isArray(tagsRaw)) {
            tagNames = tagsRaw.map((s) => String(s).trim()).filter(Boolean);
          }

          tagIds = allTagsList
            .filter((t: any) =>
              tagNames.some((tn) => tn.toLowerCase() === t.name.toLowerCase()),
            )
            .map((t: any) => t.id);
        }

        // Group rows within template by Document Name
        const docGroups = new Map<string, any[]>();
        for (const r of groupRows) {
          const docName = (
            r["Document Name"] ||
            r["doc_name"] ||
            r["Tree Path"] ||
            `${tName} Doc`
          )
            .toString()
            .trim();

          if (!docGroups.has(docName)) {
            docGroups.set(docName, []);
          }
          docGroups.get(docName)!.push(r);
        }

        // Construct tree structure menu
        const docNodes: any[] = [];
        for (const [docName] of docGroups.entries()) {
          docNodes.push({
            name: docName,
            type: "DOCUMENT",
            contentId: docName,
          });
        }

        const initialTree = {
          name: tName,
          root_name: rName,
          menu: [
            {
              name: rName,
              type: "FOLDER",
              menu: docNodes,
            },
          ],
        };

        const res = await createTemplate({
          variables: {
            input: {
              workspace_id: workspaceId,
              template_type_id: 11,
              template_name: tName,
              root_name: rName,
              template_data: initialTree,
              template_enabled: isEnabled,
              tag_ids: tagIds.length ? tagIds : undefined,
            },
          },
        });

        const newTemplateId = res?.data?.createTemplate?.id;
        if (newTemplateId) {
          createdCount++;

          if (tagIds.length > 0) {
            await syncEntityTags({
              variables: {
                input: {
                  entity_type: "holiday_list",
                  entity_id: newTemplateId,
                  tag_ids: tagIds,
                },
              },
            });
          }

          // Insert holiday content details for each document
          for (const [docName, docRows] of docGroups.entries()) {
            for (let idx = 0; idx < docRows.length; idx++) {
              const r = docRows[idx];
              const label = (
                r["Holiday Label"] ||
                r["holiday_label"] ||
                r["Label"] ||
                ""
              )
                .toString()
                .trim();

              if (!label) continue;

              const startTime = (r["Start Time"] || r["start_time"] || "")
                .toString()
                .trim();
              const endTime = (r["End Time"] || r["end_time"] || "")
                .toString()
                .trim();

              const rowPayload = {
                id: Date.now() + idx + Math.floor(Math.random() * 1000),
                "Holiday Label": label,
                "Start Time": startTime,
                "End Time": endTime,
              };

              await addTemplateContent({
                variables: {
                  input: {
                    workspace_id: workspaceId,
                    template_id: newTemplateId,
                    template_content_id: docName,
                    template_content_details: rowPayload,
                  },
                },
              });
              totalHolidaysAdded++;
            }
          }
        }
      }

      if (createdCount > 0) {
        toast.success(
          `Imported ${createdCount} holiday list(s) with ${totalHolidaysAdded} holiday(s) successfully!`,
        );
        refetch();
      } else {
        toast.warning("Failed to import holiday lists.");
      }
    } catch (err: any) {
      toast.error(`Import failed: ${err.message}`);
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const menuItems = useCallback(
    (row: HolidayListRecord): MenuProps["items"] => [
      ...(canEdit
        ? [
            {
              key: "edit",
              label: (
                <span
                  className="d-flex align-items-center gap-2"
                  style={{ color: agnoConPrimary }}
                >
                  <i className="ti ti-edit" /> Edit
                </span>
              ),
              onClick: () => setEditingRecord(row),
            },
          ]
        : []),
      ...(canDelete
        ? [
            {
              key: "delete",
              label: (
                <span className="text-danger d-flex align-items-center gap-2">
                  <i className="ti ti-trash" /> Delete
                </span>
              ),
              onClick: () => handleDelete(row),
            },
          ]
        : []),
    ],
    [canEdit, canDelete],
  );

  const columns = useMemo(
    () => [
      {
        key: "template_name",
        title: "TEMPLATE NAME",
        dataIndex: "template_name",
        sorter: (a: HolidayListRecord, b: HolidayListRecord) =>
          a.template_name.localeCompare(b.template_name),
        render: (v: string, row: HolidayListRecord) => (
          <span
            className="text-dark cursor-pointer fw-normal"
            onClick={() => navigate(`/cx-designer/holiday-list/${row.id}`)}
          >
            {v}
          </span>
        ),
      },
      {
        key: "tags",
        title: "TAGS",
        dataIndex: "tags",
        render: (_: any, row: HolidayListRecord) => {
          if (!row.tags || row.tags.length === 0) {
            return <span className="text-muted">—</span>;
          }
          return (
            <div className="d-flex flex-wrap gap-1">
              {row.tags.map((t) => (
                <Tag key={t.id} color={t.color || "#3b82f6"}>
                  {t.name}
                </Tag>
              ))}
            </div>
          );
        },
      },
      {
        key: "template_enabled",
        title: "ENABLED",
        dataIndex: "template_enabled",
        render: (enabled: boolean) => (
          <Tag color={enabled ? "green" : "red"} style={{ borderRadius: 12 }}>
            {enabled ? "Yes" : "No"}
          </Tag>
        ),
      },
      {
        key: "actions",
        title: "ACTIONS",
        width: 80,
        render: (_: any, row: HolidayListRecord) => (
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
    [canEdit, menuItems],
  );

  const dataSource = useMemo(() => {
    return (data?.getTemplates?.list || []).map((item: any) => ({
      key: item.id,
      ...item,
    }));
  }, [data]);

  const rowSelection = {
    selectedRowKeys,
    onChange: (keys: React.Key[]) => setSelectedRowKeys(keys),
  };

  return (
    <div className="page-wrapper">
      <div className="content">
        <Breadcrumbs
          title="Holiday List"
          data={[{ title: "CX Designer" }, { title: "Holiday List" }]}
          rightContent={
            <div className="d-flex gap-2 align-items-center">
              <Button
                icon={<DownloadOutlined />}
                type="default"
                onClick={handleExportData}
              >
                {selectedRowKeys.length > 0
                  ? `Export (${selectedRowKeys.length})`
                  : "Export"}
              </Button>
              <input
                type="file"
                accept=".xlsx, .xls, .json"
                style={{ display: "none" }}
                ref={fileInputRef}
                onChange={handleImportTemplates}
              />
              <Button
                icon={<UploadOutlined />}
                type="default"
                onClick={() => fileInputRef.current?.click()}
              >
                Import
              </Button>
              {canCreate && (
                <Button
                  type="primary"
                  onClick={() => setIsCreateModalOpen(true)}
                  className="btn-theme-primary"
                >
                  <i className="ti ti-circle-plus me-2" />
                  Add Holiday List
                </Button>
              )}
            </div>
          }
        />

        <Spin
          spinning={loading || exporting || importing}
          tip={
            exporting
              ? "Exporting holiday lists & details..."
              : importing
                ? "Importing holiday lists & details..."
                : "Loading..."
          }
        >
          <div className="card">
            <div className="card-body">
              <div className="row mb-3 g-2 align-items-center justify-content-between">
                <div className="col-md-8 d-flex gap-2">
                  <Input
                    prefix={<SearchOutlined style={{ color: "#aaa" }} />}
                    placeholder="Search templates..."
                    value={searchText}
                    onChange={(e) => {
                      setSearchText(e.target.value);
                      setCurrentPage(1);
                    }}
                    allowClear
                    size="large"
                    style={{ maxWidth: 300 }}
                  />
                  <Select
                    mode="multiple"
                    style={{ minWidth: 220, maxWidth: 350 }}
                    placeholder="Filter by tags..."
                    value={selectedTagIds}
                    onChange={(vals) => {
                      setSelectedTagIds(vals);
                      setCurrentPage(1);
                    }}
                    options={(tagsData?.allTags?.list || []).map((t: any) => ({
                      label: (
                        <span className="d-flex align-items-center gap-1">
                          <span
                            className="d-inline-block rounded-circle"
                            style={{
                              width: 8,
                              height: 8,
                              backgroundColor: t.color || "#3b82f6",
                            }}
                          />
                          {t.name}
                        </span>
                      ),
                      value: t.id,
                    }))}
                    allowClear
                    size="large"
                    maxTagCount="responsive"
                  />
                </div>
              </div>

              <Table
                bordered
                size="middle"
                columns={columns}
                rowSelection={rowSelection}
                dataSource={dataSource}
                rowKey="id"
                pagination={{
                  current: currentPage,
                  pageSize,
                  total: data?.getTemplates?.total || 0,
                  position: ["bottomRight"],
                  showSizeChanger: true,
                  pageSizeOptions: ["10", "20", "30", "50"],
                  locale: { items_per_page: "" },
                  nextIcon: <i className="ti ti-chevron-right" />,
                  prevIcon: <i className="ti ti-chevron-left" />,
                  onChange: (page, pSize) => {
                    setCurrentPage(page);
                    setPageSize(pSize);
                  },
                  showTotal: (total, range) =>
                    `Showing ${range[0]} - ${range[1]} of ${total} entries`,
                }}
                locale={{
                  emptyText: (
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description="No Holiday Lists found"
                    />
                  ),
                }}
              />
            </div>
          </div>
        </Spin>
      </div>

      <Footer />

      {/* Create Modal */}
      <Modal
        open={isCreateModalOpen}
        title="Add New Holiday List"
        onCancel={() => setIsCreateModalOpen(false)}
        onOk={() => formRef.current?.submitForm()}
        okText="Create"
        confirmLoading={creating}
        destroyOnClose
      >
        <HolidayListForm
          ref={formRef}
          handleSubmit={handleCreateSubmit}
          handleClose={() => setIsCreateModalOpen(false)}
          workspaceId={workspaceId}
        />
      </Modal>

      {/* Edit Modal */}
      <Modal
        open={!!editingRecord}
        title="Edit Holiday List"
        onCancel={() => setEditingRecord(null)}
        onOk={() => formRef.current?.submitForm()}
        okText="Save"
        confirmLoading={updating}
        destroyOnClose
      >
        {editingRecord && (
          <HolidayListForm
            ref={formRef}
            isEditMode
            initialValues={{
              template_name: editingRecord.template_name,
              tag_ids: editingRecord.tags?.map((t) => t.id) || [],
              template_enabled: editingRecord.template_enabled,
            }}
            handleSubmit={handleEditSubmit}
            handleClose={() => setEditingRecord(null)}
            workspaceId={workspaceId}
          />
        )}
      </Modal>
    </div>
  );
};

export default HolidayListPage;
