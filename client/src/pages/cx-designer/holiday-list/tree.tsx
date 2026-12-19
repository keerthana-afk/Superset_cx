import React, { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation } from "@apollo/client";
import {
  Button,
  Card,
  Dropdown,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Spin,
  Table,
  Tag,
  Tree,
  DatePicker,
  Tooltip,
} from "antd";
import type { TreeDataNode, MenuProps } from "antd";
import {
  FileTextOutlined,
  FolderOpenOutlined,
  FolderOutlined,
  MoreOutlined,
  SearchOutlined,
  ArrowLeftOutlined,
  AppstoreOutlined,
  CalendarOutlined,
  FileDoneOutlined,
} from "@ant-design/icons";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import dayjs from "dayjs";
import Breadcrumbs from "../../../common/breadcrumb";
import Footer from "../../../common/footer";
import { disableLoader } from "../../../utils/loader";
import {
  GET_TREE_STRUCTURE,
  UPDATE_TREE_STRUCTURE,
  GET_ALL_TEMPLATE_CONTENT,
  ADD_TEMPLATE_CONTENT,
  UPDATE_TEMPLATE_CONTENT,
  DELETE_TEMPLATE_CONTENT,
} from "../../../core/data/queries/templates";

interface TreeNodeData {
  name: string;
  type: "FOLDER" | "DOCUMENT";
  contentId?: string | number;
  menu?: TreeNodeData[];
}

const DEFAULT_HOLIDAY_FIELDS = [
  { label: "Holiday Label", dataType: "string", required: true },
  { label: "Start Time", dataType: "datetime", required: true },
  { label: "End Time", dataType: "datetime", required: true },
];

const HolidayListTreePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const templateId = parseInt(id || "0", 10);
  const workspaceId = 1;

  const [treeMenu, setTreeMenu] = useState<TreeNodeData[]>([]);
  const [templateName, setTemplateName] = useState<string>("Holiday List Tree");
  const [selectedDoc, setSelectedDoc] = useState<TreeNodeData | null>(null);
  const [expandedKeys, setExpandedKeys] = useState<string[]>([]);
  const [searchText, setSearchText] = useState("");

  // Modal states
  const [isAddFolderModalOpen, setIsAddFolderModalOpen] = useState(false);
  const [isAddDocModalOpen, setIsAddDocModalOpen] = useState(false);
  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [isRowModalOpen, setIsRowModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<any | null>(null);

  const [targetParentNode, setTargetParentNode] = useState<TreeNodeData | null>(
    null,
  );
  const [targetRenameNode, setTargetRenameNode] = useState<TreeNodeData | null>(
    null,
  );

  const [form] = Form.useForm();
  const [rowForm] = Form.useForm();

  useEffect(() => {
    disableLoader();
  }, []);

  // Fetch Tree structure
  const {
    data: treeData,
    loading: treeLoading,
    refetch: refetchTree,
  } = useQuery(GET_TREE_STRUCTURE, {
    variables: { templateId },
    skip: !templateId,
    fetchPolicy: "network-only",
  });

  // Fetch Template Content (Rows)
  const {
    data: contentData,
    loading: contentLoading,
    refetch: refetchContent,
  } = useQuery(GET_ALL_TEMPLATE_CONTENT, {
    variables: { templateId },
    skip: !templateId,
    fetchPolicy: "network-only",
  });

  const [updateTreeStructure, { loading: savingTree }] = useMutation(
    UPDATE_TREE_STRUCTURE,
    {
      onCompleted: (d) => {
        if (d?.updateTreeStrucuture?.success) {
          toast.success("Tree updated successfully");
          refetchTree();
        }
      },
      onError: (e) => toast.error(`Failed to update tree: ${e.message}`),
    },
  );

  const [addTemplateContent, { loading: addingContent }] = useMutation(
    ADD_TEMPLATE_CONTENT,
    {
      onCompleted: (d) => {
        if (d?.addTemplateContent?.success) {
          toast.success("Holiday added successfully");
          setIsRowModalOpen(false);
          rowForm.resetFields();
          refetchContent();
        }
      },
      onError: (e) => toast.error(`Failed to add holiday: ${e.message}`),
    },
  );

  const [updateTemplateContent, { loading: updatingContent }] = useMutation(
    UPDATE_TEMPLATE_CONTENT,
    {
      onCompleted: (d) => {
        if (d?.updateTemplateContent?.success) {
          toast.success("Holiday updated successfully");
          setIsRowModalOpen(false);
          setEditingRow(null);
          rowForm.resetFields();
          refetchContent();
        }
      },
      onError: (e) => toast.error(`Failed to update holiday: ${e.message}`),
    },
  );

  const [deleteTemplateContent] = useMutation(DELETE_TEMPLATE_CONTENT, {
    onCompleted: (d) => {
      if (d?.deleteTemplateContent?.success) {
        toast.success("Holiday deleted successfully");
        refetchContent();
      }
    },
    onError: (e) => toast.error(`Failed to delete holiday: ${e.message}`),
  });

  // Load Tree Data into state
  useEffect(() => {
    if (treeData?.getTreeStructure) {
      const res = treeData.getTreeStructure;
      if (res.template_name) setTemplateName(res.template_name);

      let parsedMenu: TreeNodeData[] = [];
      if (res.template_data) {
        let tData = res.template_data;
        if (typeof tData === "string") {
          try {
            tData = JSON.parse(tData);
          } catch {
            tData = {};
          }
        }
        parsedMenu = tData.menu || [];
        
        // Handle bad/legacy backend data structure where 'label' is used instead of 'name' and 'type' is missing
        const fixNodeFormat = (nodes: any[], isRoot = false): TreeNodeData[] => {
          return nodes.map((node) => ({
            name: node.name || node.label || "Unnamed",
            type: node.type || (isRoot ? "FOLDER" : (node.menu ? "FOLDER" : "DOCUMENT")),
            contentId: node.contentId || node.id,
            menu: node.menu ? fixNodeFormat(node.menu) : undefined,
          }));
        };
        if (parsedMenu.length > 0) {
          parsedMenu = fixNodeFormat(parsedMenu, true);
        }
      }

      // Default fallback menu if empty
      if (!parsedMenu || parsedMenu.length === 0) {
        const rootDocId = `doc_${Date.now()}`;
        parsedMenu = [
          {
            name: res.template_name || "Holidays",
            type: "FOLDER",
            menu: [
              {
                name: `${res.template_name || "Holidays"} Doc`,
                type: "DOCUMENT",
                contentId: rootDocId,
              },
            ],
          },
        ];
      }

      setTreeMenu(parsedMenu);

      // Default select first document found
      const findFirstDoc = (nodes: TreeNodeData[]): TreeNodeData | null => {
        for (const n of nodes) {
          if (n.type === "DOCUMENT") return n;
          if (n.menu) {
            const found = findFirstDoc(n.menu);
            if (found) return found;
          }
        }
        return null;
      };

      const doc = findFirstDoc(parsedMenu);
      if (doc) setSelectedDoc(doc);

      // Expand all folder keys by default
      const keys: string[] = [];
      const collectKeys = (nodes: TreeNodeData[]) => {
        nodes.forEach((n) => {
          if (n.type === "FOLDER") {
            keys.push(n.name);
            if (n.menu) collectKeys(n.menu);
          }
        });
      };
      collectKeys(parsedMenu);
      setExpandedKeys(keys);
    }
  }, [treeData]);

  // Calculate statistics
  const { totalFolders, totalDocs } = useMemo(() => {
    let folders = 0;
    let docs = 0;
    const countNodes = (nodes: TreeNodeData[]) => {
      nodes.forEach((n) => {
        if (n.type === "FOLDER") {
          folders++;
          if (n.menu) countNodes(n.menu);
        } else if (n.type === "DOCUMENT") {
          docs++;
        }
      });
    };
    countNodes(treeMenu);
    return { totalFolders: folders, totalDocs: docs };
  }, [treeMenu]);

  // Save current tree menu back to backend
  const saveTreeToBackend = async (newMenu: TreeNodeData[]) => {
    const rootName = newMenu[0]?.name || templateName || "Holidays";
    await updateTreeStructure({
      variables: {
        input: {
          template_id: templateId,
          workspace_id: workspaceId,
          template_data: {
            name: templateName,
            root_name: rootName,
            menu: newMenu,
            field_structure: DEFAULT_HOLIDAY_FIELDS,
          },
        },
      },
    });
  };

  // Tree Node Actions
  const handleAddSubNode = (
    parentNode: TreeNodeData | null,
    type: "FOLDER" | "DOCUMENT",
    name: string,
  ): boolean => {
    const trimmedName = name.trim();

    // Get siblings at the target level to check for duplicates
    const getSiblings = (nodes: TreeNodeData[]): TreeNodeData[] | null => {
      if (!parentNode) return nodes; // root level
      for (const n of nodes) {
        if (n.name === parentNode.name && n.type === "FOLDER") {
          return n.menu || [];
        }
        if (n.menu) {
          const found = getSiblings(n.menu);
          if (found !== null) return found;
        }
      }
      return null;
    };

    const siblings = getSiblings(JSON.parse(JSON.stringify(treeMenu)));
    if (siblings) {
      const isDuplicate = siblings.some(
        (s) => s.name.trim().toLowerCase() === trimmedName.toLowerCase()
      );
      if (isDuplicate) {
        toast.error(`A ${type === "FOLDER" ? "folder" : "document"} named "${trimmedName}" already exists here. Please use a different name.`);
        return false;
      }
    }

    const newChild: TreeNodeData = {
      name: trimmedName,
      type,
      ...(type === "DOCUMENT"
        ? { contentId: `doc_${Date.now()}` }
        : { menu: [] }),
    };

    const clone = JSON.parse(JSON.stringify(treeMenu));

    if (!parentNode) {
      clone.push(newChild);
    } else {
      const addRecursively = (nodes: TreeNodeData[]) => {
        for (const n of nodes) {
          if (n.name === parentNode.name && n.type === "FOLDER") {
            if (!n.menu) n.menu = [];
            n.menu.push(newChild);
            return true;
          }
          if (n.menu && addRecursively(n.menu)) return true;
        }
        return false;
      };
      addRecursively(clone);
    }

    setTreeMenu(clone);
    saveTreeToBackend(clone);
    if (type === "DOCUMENT") setSelectedDoc(newChild);
    return true;
  };

  const handleRenameNode = (targetNode: TreeNodeData, newName: string): boolean => {
    const trimmedName = newName.trim();

    // Find siblings of the targetNode to check for duplicates
    const findSiblings = (nodes: TreeNodeData[], parent: TreeNodeData | null = null): TreeNodeData[] | null => {
      // Check root level
      const rootIdx = nodes.findIndex(
        (n) => n.name === targetNode.name && n.type === targetNode.type
      );
      if (rootIdx !== -1) return nodes;
      // Search inside folders
      for (const n of nodes) {
        if (n.menu) {
          const childIdx = n.menu.findIndex(
            (c) => c.name === targetNode.name && c.type === targetNode.type
          );
          if (childIdx !== -1) return n.menu;
          const deeper = findSiblings(n.menu, n);
          if (deeper) return deeper;
        }
      }
      return null;
    };

    const siblings = findSiblings(treeMenu);
    if (siblings) {
      const isDuplicate = siblings.some(
        (s) =>
          s.name.trim().toLowerCase() === trimmedName.toLowerCase() &&
          !(s.name === targetNode.name && s.type === targetNode.type)
      );
      if (isDuplicate) {
        toast.error(`A node named "${trimmedName}" already exists at this level. Please use a different name.`);
        return false;
      }
    }

    const clone = JSON.parse(JSON.stringify(treeMenu));
    const renameRecursively = (nodes: TreeNodeData[]) => {
      for (const n of nodes) {
        if (n.name === targetNode.name && n.type === targetNode.type) {
          n.name = trimmedName;
          return true;
        }
        if (n.menu && renameRecursively(n.menu)) return true;
      }
      return false;
    };
    renameRecursively(clone);
    setTreeMenu(clone);
    saveTreeToBackend(clone);
    if (selectedDoc?.name === targetNode.name) {
      setSelectedDoc({ ...selectedDoc, name: trimmedName });
    }
    return true;
  };

  const handleDeleteNode = (targetNode: TreeNodeData) => {
    const clone = JSON.parse(JSON.stringify(treeMenu));
    const deleteRecursively = (nodes: TreeNodeData[]): boolean => {
      const idx = nodes.findIndex(
        (n) => n.name === targetNode.name && n.type === targetNode.type,
      );
      if (idx !== -1) {
        nodes.splice(idx, 1);
        return true;
      }
      for (const n of nodes) {
        if (n.menu && deleteRecursively(n.menu)) return true;
      }
      return false;
    };
    deleteRecursively(clone);
    setTreeMenu(clone);
    saveTreeToBackend(clone);
    if (selectedDoc?.name === targetNode.name) {
      setSelectedDoc(null);
    }
  };

  // Convert menu structure into AntD Tree nodes
  const renderAntTreeData = (
    nodes: TreeNodeData[],
    parentNode: TreeNodeData | null = null,
  ): TreeDataNode[] => {
    return nodes.map((n) => {
      const isFolder = n.type === "FOLDER";
      const hasChildren = isFolder && (n.menu?.length || 0) > 0;
      const isDeletable = !hasChildren;

      // If it's a folder, target is the folder itself. If document, target is its parent (sibling level).
      const targetForAdding = isFolder ? n : parentNode;

      const menuItems: MenuProps["items"] = [
        {
          key: "addFolder",
          label: "Add Folder",
          icon: <FolderOutlined />,
          onClick: () => {
            setTargetParentNode(targetForAdding);
            setIsAddFolderModalOpen(true);
          },
        },
        {
          key: "addDoc",
          label: "Add Document",
          icon: <FileTextOutlined />,
          onClick: () => {
            setTargetParentNode(targetForAdding);
            setIsAddDocModalOpen(true);
          },
        },
        {
          key: "rename",
          label: "Rename",
          onClick: () => {
            setTargetRenameNode(n);
            form.setFieldsValue({ name: n.name });
            setIsRenameModalOpen(true);
          },
        },
        {
          key: "delete",
          disabled: !isDeletable,
          label: !isDeletable ? (
            <Tooltip title="Empty folder to delete" placement="left">
              <span className="d-flex align-items-center gap-2 cursor-not-allowed opacity-50 pe-auto w-100">
                <i className="ti ti-trash" /> Delete
              </span>
            </Tooltip>
          ) : (
            <span className="text-danger d-flex align-items-center gap-2">
              <i className="ti ti-trash" /> Delete
            </span>
          ),
          onClick: () => {
            if (!isDeletable) return;
            Swal.fire({
              title: "Are you sure?",
              text: `Do you want to delete "${n.name}" ${
                isFolder ? "folder" : "document"
              }?`,
              icon: "warning",
              showCancelButton: true,
              confirmButtonColor: "#1e3a8a",
              cancelButtonColor: "#d33",
              confirmButtonText: "Yes, delete it!",
              reverseButtons: true,
            }).then((result) => {
              if (result.isConfirmed) {
                handleDeleteNode(n);
              }
            });
          },
        },
      ];

      return {
        key: `${n.name}_${n.type}`,
        title: (
          <div style={{ position: "relative", paddingRight: 28, minWidth: 0 }}>
            <span className="d-flex align-items-center gap-2" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {isFolder ? (
                <FolderOpenOutlined className="text-theme-primary" style={{ flexShrink: 0 }} />
              ) : (
                <FileTextOutlined style={{ color: "#7c3aed", flexShrink: 0 }} />
              )}
              <span
                className={isFolder ? "fw-semibold text-dark" : "text-body"}
                style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
              >
                {n.name}
              </span>
              {!isFolder && (
                <Tag color="purple" style={{ fontSize: 10, flexShrink: 0 }}>
                  Doc
                </Tag>
              )}
            </span>
            <Dropdown
              menu={{ items: menuItems }}
              trigger={["click"]}
              placement="bottomRight"
            >
              <Button
                type="text"
                size="small"
                icon={<MoreOutlined />}
                onClick={(e) => e.stopPropagation()}
                style={{
                  position: "absolute",
                  right: 0,
                  top: "50%",
                  transform: "translateY(-50%)",
                }}
              />
            </Dropdown>
          </div>
        ),
        children: n.menu ? renderAntTreeData(n.menu, n) : undefined,
        isLeaf: !isFolder,
      };
    });
  };

  // Content Details Rows for the currently selected document
  const currentContentDetails = useMemo(() => {
    if (!selectedDoc || !contentData?.getAllTemplateContent) return [];
    const docId = String(selectedDoc.contentId || selectedDoc.name);
    const detail = contentData.getAllTemplateContent.find(
      (d: any) =>
        String(d.template_content_id) === docId ||
        String(d.template_content_id) === selectedDoc.name,
    );
    if (!detail) return [];

    let rows = detail.template_content_details || [];
    if (typeof rows === "string") {
      try {
        rows = JSON.parse(rows);
      } catch {
        rows = [];
      }
    }
    return rows.map((r: any, i: number) => ({ id: r.id || i + 1, ...r }));
  }, [selectedDoc, contentData]);

  const filteredContentRows = useMemo(() => {
    if (!searchText) return currentContentDetails;
    const lower = searchText.toLowerCase();
    return currentContentDetails.filter((r: any) =>
      Object.values(r).some((v) => String(v).toLowerCase().includes(lower)),
    );
  }, [currentContentDetails, searchText]);

  // Handle Add/Edit Row (Holiday Entry)
  const handleSaveRow = async (values: any) => {
    if (!selectedDoc) return;
    const docId = String(selectedDoc.contentId || selectedDoc.name);

    const rowPayload = {
      id: editingRow ? editingRow.id : Date.now(),
      "Holiday Label": values.holiday_label,
      "Start Time": values.start_time
        ? dayjs(values.start_time).format("YYYY-MM-DD HH:mm:ss")
        : "",
      "End Time": values.end_time
        ? dayjs(values.end_time).format("YYYY-MM-DD HH:mm:ss")
        : "",
    };

    if (editingRow) {
      await updateTemplateContent({
        variables: {
          input: {
            workspace_id: workspaceId,
            template_id: templateId,
            template_content_id: docId,
            content_detail_id: String(editingRow.id),
            template_content_details: rowPayload,
          },
        },
      });
    } else {
      await addTemplateContent({
        variables: {
          input: {
            workspace_id: workspaceId,
            template_id: templateId,
            template_content_id: docId,
            template_content_details: rowPayload,
          },
        },
      });
    }
  };

  const handleDeleteRow = async (rowId: any) => {
    if (!selectedDoc) return;
    const docId = String(selectedDoc.contentId || selectedDoc.name);
    await deleteTemplateContent({
      variables: {
        input: {
          workspace_id: workspaceId,
          template_id: templateId,
          template_content_id: docId,
          content_detail_id: String(rowId),
        },
      },
    });
  };

  const columns = [
    {
      title: "Holiday Label",
      dataIndex: "Holiday Label",
      key: "holiday_label",
      render: (v: string) => (
        <span className="fw-semibold text-dark">{v || "—"}</span>
      ),
    },
    {
      title: "Start Time",
      dataIndex: "Start Time",
      key: "start_time",
      render: (v: string) => v || "—",
    },
    {
      title: "End Time",
      dataIndex: "End Time",
      key: "end_time",
      render: (v: string) => v || "—",
    },
    {
      title: "Actions",
      key: "actions",
      align: "center" as const,
      width: 120,
      render: (_: any, record: any) => (
        <div className="d-flex justify-content-center gap-2">
          <Button
            type="text"
            size="small"
            onClick={() => {
              setEditingRow(record);
              rowForm.setFieldsValue({
                holiday_label: record["Holiday Label"],
                start_time: record["Start Time"]
                  ? dayjs(record["Start Time"])
                  : null,
                end_time: record["End Time"] ? dayjs(record["End Time"]) : null,
              });
              setIsRowModalOpen(true);
            }}
          >
            <i className="ti ti-edit text-primary fs-16" />
          </Button>
          <Popconfirm
            title="Delete Holiday"
            description="Are you sure you want to delete this holiday?"
            onConfirm={() => handleDeleteRow(record.id)}
            okText="Yes"
            cancelText="No"
          >
            <Button type="text" size="small" danger>
              <i className="ti ti-trash fs-16" />
            </Button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <div className="page-wrapper">
      <div className="content">
        <Breadcrumbs
          title={templateName}
          data={[
            { title: "CX Designer" },
            { title: "Holiday List", link: "/cx-designer/holiday-list" },
            { title: "Holiday List Tree" },
          ]}
          rightContent={
            <Button
              icon={<ArrowLeftOutlined />}
              onClick={() => navigate("/cx-designer/holiday-list")}
            >
              Back to Holiday Lists
            </Button>
          }
        />

        {/* Top Summary Statistics Cards */}
        <div className="row mb-4">
          <div className="col-md-4">
            <div className="card border-0 shadow-sm rounded-3 p-3">
              <div className="d-flex align-items-center gap-3">
                <div className="p-3 bg-light-primary rounded-circle text-primary fs-20">
                  <FolderOpenOutlined />
                </div>
                <div>
                  <div className="text-muted small fw-semibold text-uppercase">
                    TOTAL FOLDERS
                  </div>
                  <div className="fs-20 fw-bold text-dark">{totalFolders}</div>
                </div>
              </div>
            </div>
          </div>
          <div className="col-md-4">
            <div className="card border-0 shadow-sm rounded-3 p-3">
              <div className="d-flex align-items-center gap-3">
                <div className="p-3 bg-light-info rounded-circle text-info fs-20">
                  <FileDoneOutlined />
                </div>
                <div>
                  <div className="text-muted small fw-semibold text-uppercase">
                    TOTAL DOCUMENTS
                  </div>
                  <div className="fs-20 fw-bold text-dark">{totalDocs}</div>
                </div>
              </div>
            </div>
          </div>
          <div className="col-md-4">
            <div className="card border-0 shadow-sm rounded-3 p-3">
              <div className="d-flex align-items-center gap-3">
                <div className="p-3 bg-light-success rounded-circle text-success fs-20">
                  <AppstoreOutlined />
                </div>
                <div>
                  <div className="text-muted small fw-semibold text-uppercase">
                    TOTAL FIELDS
                  </div>
                  <div className="fs-20 fw-bold text-dark">3</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <Spin spinning={treeLoading || savingTree} tip="Loading tree...">
          <div className="row g-3">
            {/* Left Side Tree View Panel */}
            <div className="col-md-4">
              <div className="card shadow-sm border-0 h-100">
                <div className="card-header bg-white border-bottom py-3 d-flex align-items-center justify-content-between">
                  <h6 className="mb-0 fw-bold">{templateName} Tree</h6>
                  <Button
                    type="primary"
                    size="small"
                    onClick={() => {
                      setTargetParentNode(null);
                      setIsAddFolderModalOpen(true);
                    }}
                    className="btn-theme-primary"
                  >
                    <i className="ti ti-circle-plus me-2" />
                    Add Folder
                  </Button>
                </div>
                <div
                  className="card-body p-2"
                  style={{ minHeight: 400, maxHeight: 650, overflowY: "auto" }}
                >
                  {treeMenu.length > 0 ? (
                    <Tree
                      showLine={{ showLeafIcon: false }}
                      defaultExpandAll
                      expandedKeys={expandedKeys}
                      onExpand={(keys) => setExpandedKeys(keys as string[])}
                      treeData={renderAntTreeData(treeMenu)}
                      onSelect={(_, info: any) => {
                        const keyStr = String(info.node.key);
                        const nodeName = keyStr.split("_")[0];
                        const findSelected = (
                          nodes: TreeNodeData[],
                        ): TreeNodeData | null => {
                          for (const n of nodes) {
                            if (n.name === nodeName) return n;
                            if (n.menu) {
                              const f = findSelected(n.menu);
                              if (f) return f;
                            }
                          }
                          return null;
                        };
                        const selected = findSelected(treeMenu);
                        if (selected && selected.type === "DOCUMENT") {
                          setSelectedDoc(selected);
                        }
                      }}
                    />
                  ) : (
                    <div className="text-center text-muted p-4">
                      No folders created yet.
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right Side Document Details Panel */}
            <div className="col-md-8">
              <div className="card shadow-sm border-0 h-100">
                <div className="card-header bg-white border-bottom py-3 d-flex align-items-center justify-content-between">
                  <h6 className="mb-0 fw-bold">
                    <FileTextOutlined className="me-2 text-primary" />
                    Holiday List Details:{" "}
                    {selectedDoc ? selectedDoc.name : "Select a document"}
                  </h6>
                  {selectedDoc && (
                    <Button
                      type="primary"
                      onClick={() => {
                        setEditingRow(null);
                        rowForm.resetFields();
                        setIsRowModalOpen(true);
                      }}
                      style={{
                        backgroundColor: "#1e3a8a",
                        borderColor: "#1e3a8a",
                      }}
                    >
                      <i className="ti ti-circle-plus me-2" />
                      Add Row
                    </Button>
                  )}
                </div>
                <div className="card-body p-3">
                  {selectedDoc ? (
                    <>
                      <div className="d-flex justify-content-between align-items-center mb-3">
                        <h5 className="mb-0 fw-bold text-dark">Holidays</h5>
                        <Input
                          prefix={<SearchOutlined className="text-muted" />}
                          placeholder="Search holidays..."
                          value={searchText}
                          onChange={(e) => setSearchText(e.target.value)}
                          style={{ width: 250 }}
                          allowClear
                        />
                      </div>

                      <Spin
                        spinning={
                          contentLoading || addingContent || updatingContent
                        }
                      >
                        <Table
                          bordered
                          size="middle"
                          columns={columns}
                          dataSource={filteredContentRows}
                          rowKey="id"
                          pagination={{
                            pageSize: 10,
                            showSizeChanger: true,
                            showTotal: (total, range) =>
                              `Showing ${range[0]} - ${range[1]} of ${total} entries`,
                            locale: { items_per_page: "" },
                            pageSizeOptions: ["10", "20", "30", "50"],
                            nextIcon: <i className="ti ti-chevron-right" />,
                            prevIcon: <i className="ti ti-chevron-left" />,
                          }}
                        />
                      </Spin>
                    </>
                  ) : (
                    <div className="text-center p-5 text-muted">
                      Select a document from the left tree view to manage
                      holiday entries.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </Spin>
      </div>

      <Footer />

      {/* Add Folder Modal */}
      <Modal
        open={isAddFolderModalOpen}
        title="Add New Folder"
        onCancel={() => { setIsAddFolderModalOpen(false); form.resetFields(); }}
        onOk={() => {
          form.validateFields().then((vals) => {
            const success = handleAddSubNode(targetParentNode, "FOLDER", vals.name);
            if (success) {
              setIsAddFolderModalOpen(false);
              form.resetFields();
            }
          });
        }}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="name"
            label="Folder Name"
            rules={[{ required: true, message: "Please enter folder name" }]}
          >
            <Input placeholder="e.g. Holidays 2026" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Add Document Modal */}
      <Modal
        open={isAddDocModalOpen}
        title="Add New Document"
        onCancel={() => { setIsAddDocModalOpen(false); form.resetFields(); }}
        onOk={() => {
          form.validateFields().then((vals) => {
            const success = handleAddSubNode(targetParentNode, "DOCUMENT", vals.name);
            if (success) {
              setIsAddDocModalOpen(false);
              form.resetFields();
            }
          });
        }}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="name"
            label="Document Name"
            rules={[{ required: true, message: "Please enter document name" }]}
          >
            <Input placeholder="e.g. National Holidays" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Rename Modal */}
      <Modal
        open={isRenameModalOpen}
        title="Rename Node"
        onCancel={() => { setIsRenameModalOpen(false); form.resetFields(); }}
        onOk={() => {
          form.validateFields().then((vals) => {
            if (targetRenameNode) {
              const success = handleRenameNode(targetRenameNode, vals.name);
              if (success) {
                setIsRenameModalOpen(false);
                form.resetFields();
              }
            }
          });
        }}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="name"
            label="New Name"
            rules={[{ required: true, message: "Please enter name" }]}
          >
            <Input />
          </Form.Item>
        </Form>
      </Modal>

      {/* Add/Edit Holiday Row Modal */}
      <Modal
        open={isRowModalOpen}
        title={editingRow ? "Edit Holiday" : "Add New Holiday"}
        onCancel={() => setIsRowModalOpen(false)}
        onOk={() => {
          rowForm.validateFields().then((vals) => {
            handleSaveRow(vals);
          });
        }}
        confirmLoading={addingContent || updatingContent}
      >
        <Form form={rowForm} layout="vertical">
          <Form.Item
            name="holiday_label"
            label="Holiday Label"
            rules={[{ required: true, message: "Please enter holiday label" }]}
          >
            <Input placeholder="e.g. New Year's Day" />
          </Form.Item>

          <Form.Item
            name="start_time"
            label="Start Time"
            rules={[{ required: true, message: "Please select start time" }]}
          >
            <DatePicker
              showTime
              style={{ width: "100%" }}
              format="YYYY-MM-DD HH:mm:ss"
            />
          </Form.Item>

          <Form.Item
            name="end_time"
            label="End Time"
            dependencies={['start_time']}
            rules={[
              { required: true, message: "Please select end time" },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || !getFieldValue('start_time') || getFieldValue('start_time').valueOf() <= value.valueOf()) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('End time must be after start time'));
                },
              }),
            ]}
          >
            <DatePicker
              showTime
              style={{ width: "100%" }}
              format="YYYY-MM-DD HH:mm:ss"
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default HolidayListTreePage;
