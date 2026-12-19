import React, { useState, useMemo } from 'react';
import { isSeededView } from './view/seeded-views';
import { useQuery, useMutation, useApolloClient } from '@apollo/client';
import {
  GET_CUSTOM_DASHBOARDS,
  GET_CUSTOM_VIEWS,
  UPDATE_CUSTOM_DASHBOARD,
  CREATE_CUSTOM_DASHBOARD,
  CREATE_CUSTOM_VIEW,
  DELETE_CUSTOM_DASHBOARD,
  DELETE_CUSTOM_VIEW,
  GET_DASHBOARD_FOLDERS,
  CREATE_DASHBOARD_FOLDER,
  DELETE_DASHBOARD_FOLDER,
  UPDATE_DASHBOARD_FOLDER,
  GET_VIEW_FOLDERS,
  CREATE_VIEW_FOLDER,
  DELETE_VIEW_FOLDER,
  UPDATE_VIEW_FOLDER,
  UPDATE_CUSTOM_VIEW,
} from '../../../core/data/queries/analytics/custom-dashboards';
import {
  Tabs,
  Card,
  Button,
  Table,
  Tooltip,
  Space,
  Modal,
  Form,
  Input,
  message,
  notification,
  Select,
  Dropdown,
  Spin,
  Alert,
} from 'antd';
import {
  DownloadOutlined,
  CloseOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import type { MenuProps } from 'antd';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import CommonBreadcrumb from '../../../common/breadcrumb';
import { all_routes as routes } from '../../../feature-module/router/all_routes';
import { usePermission } from '../../../hooks/use-permissions';
import { permissionSchema } from '../../../core/data/constants';
import { Folder, Eye, EyeOff, Search, Filter, Star } from 'lucide-react';
import {
  Trash2,
  Copy,
  Pencil,
  MonitorPlay,
  UploadCloud,
  DownloadCloud,
  Edit2,
  MoreVertical,
} from 'lucide-react';
import CommonTable from '../../../common/data-table';
import PaginationHandler from '../../../common/pagination';
import CustomInput from '../../../common/input';
import { useThemeColors } from '../../../hooks/use-theme-colors';
import Swal from 'sweetalert2';
import { DndProvider, useDrag, useDrop } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { mockWebhookData } from './mockData';

const ItemTypes = {
  DASHBOARD_ROW: 'dashboard_row',
  VIEW_ROW: 'view_row',
};

const LayoutThumbnail = ({ widgetsData }: { widgetsData?: any }) => {
  let widgets: any[] = [];
  try {
    widgets =
      typeof widgetsData === 'string' ? JSON.parse(widgetsData) : widgetsData;
  } catch (e) {}

  if (!widgets || !Array.isArray(widgets) || widgets.length === 0) {
    return (
      <div className='w-8 h-8 bg-slate-100 rounded-md flex p-0.5 gap-0.5 border border-slate-200 mx-auto'>
        <div className='w-1/2 h-full bg-slate-400 rounded-xs'></div>
        <div className='w-1/2 h-full bg-slate-400 rounded-xs'></div>
      </div>
    );
  }

  const maxW = 12;
  const maxH = Math.max(...widgets.map((w: any) => w.y + w.h), 1);

  return (
    <div className='w-8 h-8 bg-slate-100 rounded-md border border-slate-200 mx-auto relative overflow-hidden'>
      {widgets.map((w: any) => (
        <div
          key={w.i}
          className='absolute bg-slate-400 rounded-xs'
          style={{
            left: `${(w.x / maxW) * 100}%`,
            top: `${(w.y / maxH) * 100}%`,
            width: `${(w.w / maxW) * 100}%`,
            height: `${(w.h / maxH) * 100}%`,
            border: '0.5px solid #f1f5f9',
          }}
        />
      ))}
    </div>
  );
};
import { BiLayout } from 'react-icons/bi';

interface DraggableBodyRowProps extends React.HTMLAttributes<HTMLTableRowElement> {
  index: number;
  'data-row-key': string;
  record: any;
  moveDashboard: (dashboardId: string, targetFolderId: string | null) => void;
}

const DraggableBodyRow = ({
  record,
  moveDashboard,
  className,
  style,
  ...restProps
}: DraggableBodyRowProps) => {
  if (!record) return <tr className={className} style={style} {...restProps} />;

  const isFolder = record.isFolder;

  const [{ isDragging }, drag] = useDrag({
    type: ItemTypes.DASHBOARD_ROW,
    item: { id: record.key, isFolder: record.isFolder },
    canDrag: !isFolder && !record.isLocked, // only allow dragging non-locked dashboards, not folders
    collect: (monitor) => ({
      isDragging: monitor.isDragging(),
    }),
  });

  const [{ isOver, canDrop }, drop] = useDrop({
    accept: ItemTypes.DASHBOARD_ROW,
    canDrop: (item: any) => {
      // Don't drop on itself
      if (item.id === record.key) return false;
      if (record.isFolder && record.isLocked) return false;
      return true;
    },
    drop: (item: any) => {
      if (item.id !== record.key) {
        let targetFolderId = null;
        if (isFolder) {
          targetFolderId = record.key.replace('folder_', '');
        } else if (record.folder_id) {
          targetFolderId = record.folder_id;
        }
        moveDashboard(item.id, targetFolderId);
      }
    },
    collect: (monitor) => ({
      isOver: monitor.isOver(),
      canDrop: monitor.canDrop(),
    }),
  });

  const trRef = React.useRef<HTMLTableRowElement>(null);
  drag(drop(trRef));

  const dragStyle = isDragging ? { opacity: 0.5 } : {};
  let dropStyle = {};
  if (isOver && canDrop) {
    if (isFolder) {
      dropStyle = { border: '2px solid #3b82f6', backgroundColor: '#eff6ff' };
    } else {
      dropStyle = { borderBottom: '2px solid #3b82f6' };
    }
  }

  return (
    <tr
      ref={trRef}
      className={`${className} ${canDrop && isFolder ? 'droppable-folder' : ''}`}
      style={{
        ...style,
        ...dragStyle,
        ...dropStyle,
        cursor: isFolder ? 'default' : 'grab',
      }}
      {...restProps}
    />
  );
};

interface DraggableViewBodyRowProps extends React.HTMLAttributes<HTMLTableRowElement> {
  index: number;
  'data-row-key': string;
  record: any;
  moveView: (viewId: string, targetFolderId: string | null) => void;
}

const DraggableViewBodyRow = ({
  record,
  moveView,
  className,
  style,
  ...restProps
}: DraggableViewBodyRowProps) => {
  if (!record) return <tr className={className} style={style} {...restProps} />;

  const isFolder = record.isFolder;

  const [{ isDragging }, drag] = useDrag({
    type: ItemTypes.VIEW_ROW,
    item: { id: record.key, isFolder: record.isFolder },
    canDrag: !isFolder && !record.isLocked, // only allow dragging non-locked views, not folders
    collect: (monitor) => ({
      isDragging: monitor.isDragging(),
    }),
  });

  const [{ isOver, canDrop }, drop] = useDrop({
    accept: ItemTypes.VIEW_ROW,
    canDrop: (item: any) => {
      if (item.id === record.key) return false;
      if (record.isFolder && record.isLocked) return false;
      return true;
    },
    drop: (item: any) => {
      if (item.id !== record.key) {
        let targetFolderId = null;
        if (isFolder) {
          targetFolderId = record.key.replace('folder_', '');
        } else if (record.folder_id) {
          targetFolderId = record.folder_id;
        }
        moveView(item.id, targetFolderId);
      }
    },
    collect: (monitor) => ({
      isOver: monitor.isOver(),
      canDrop: monitor.canDrop(),
    }),
  });

  const trRef = React.useRef<HTMLTableRowElement>(null);
  drag(drop(trRef));

  const dragStyle = isDragging ? { opacity: 0.5 } : {};
  let dropStyle = {};
  if (isOver && canDrop) {
    if (isFolder) {
      dropStyle = { border: '2px solid #3b82f6', backgroundColor: '#eff6ff' };
    } else {
      dropStyle = { borderBottom: '2px solid #3b82f6' };
    }
  }

  return (
    <tr
      ref={trRef}
      className={`${className} ${canDrop && isFolder ? 'droppable-folder' : ''}`}
      style={{
        ...style,
        ...dragStyle,
        ...dropStyle,
        cursor: isFolder ? 'default' : 'grab',
      }}
      {...restProps}
    />
  );
};


const handleDuplicateImport = async (
  baseName,
  existingList,
  type,
  foldersData
) => {
  let finalName = baseName;
  let shouldUpdate = false;
  let existingItem = existingList.find((i) => i.name.toLowerCase() === finalName.toLowerCase());

  if (existingItem) {
    const existingFolder = foldersData?.find((f) => Number(f.id) === Number(existingItem.folder_id));
    const existingLocation = existingFolder ? `in folder "${existingFolder.name}"` : 'in the root';
    const result = await Swal.fire({
      title: `${type} Exists`,
      text: `A ${type.toLowerCase()} named "${finalName}" already exists ${existingLocation}. How do you want to proceed?`,
      icon: 'warning',
      showCancelButton: true,
      showDenyButton: true,
      confirmButtonColor: '#3085d6',
      denyButtonColor: '#28a745',
      confirmButtonText: 'Replace',
      denyButtonText: 'Save as New',
      cancelButtonText: 'Skip',
      reverseButtons: true,
    });

    if (result.isConfirmed) {
      shouldUpdate = true;
    } else if (result.isDenied) {
      const renameResult = await Swal.fire({
        title: 'Save as New',
        input: 'text',
        inputValue: `${finalName} (Copy)`,
        showCancelButton: true,
        inputValidator: (value) => {
          if (!value) return 'You need to write something!';
          if (existingList.find((i) => i.name.toLowerCase() === value.toLowerCase())) {
            return 'Name already exists!';
          }
          return null;
        }
      });
      if (renameResult.isConfirmed) {
        finalName = renameResult.value;
      } else {
        return null; // Cancelled
      }
    } else {
      return null; // Skipped
    }
  }

  return { finalName, shouldUpdate, existingItem };
};

const DashboardManagerTab = ({ onFolderChange }: { onFolderChange?: (folderName: string | null) => void }) => {
  const [notifApi, notifContextHolder] = notification.useNotification();
  const apolloClient = useApolloClient();
  const navigate = useNavigate();
  const location = useLocation();
  const workspaceId = '0';
  const { activeColor } = useThemeColors();
  const [searchText, setSearchText] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  
  const queryParams = new URLSearchParams(location.search);
  const urlFolderId = queryParams.get('folderId');
  const initialFolderId = urlFolderId ? parseInt(urlFolderId, 10) : null;
  const [currentFolderId, setCurrentFolderId] = useState<number | null>(initialFolderId);

  React.useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const newFolderId = searchParams.get('folderId');
    if (newFolderId) {
      setCurrentFolderId(parseInt(newFolderId, 10));
    }
  }, [location.search]);

  const [expandedRowKeys, setExpandedRowKeys] = useState<readonly React.Key[]>(
    [],
  );
  const [hasSetDefaultExpanded, setHasSetDefaultExpanded] = useState(false);
  const { checkPermission } = usePermission(); const isSuperAdmin = false;
  const canCreateDashboard = checkPermission(
    permissionSchema.MANAGE_CUSTOM_DASHBOARDS);
  const canUpdateDashboard = checkPermission(
    permissionSchema.MANAGE_CUSTOM_DASHBOARDS);
  const canDeleteDashboard = checkPermission(
    permissionSchema.MANAGE_CUSTOM_DASHBOARDS);

  const { data: dashboardsData, loading: dashboardsLoading } = useQuery(
    GET_CUSTOM_DASHBOARDS,
    {
      variables: { workspaceId: Number(workspaceId) },
      fetchPolicy: 'cache-and-network',
    },
  );

  const { data: foldersData, loading: foldersLoading } = useQuery(
    GET_DASHBOARD_FOLDERS,
    {
      variables: { workspaceId: Number(workspaceId) },
      fetchPolicy: 'cache-and-network',
    },
  );

  const [createFolder] = useMutation(CREATE_DASHBOARD_FOLDER, {
    onError: (error: any) => notifApi.error({ message: 'Error', description: (error?.graphQLErrors?.[0]?.message || error?.message || 'Failed to save').replace('GraphQL error: ', ''), placement: 'topRight', duration: 4 }),

    refetchQueries: [
      {
        query: GET_DASHBOARD_FOLDERS,
        variables: { workspaceId: Number(workspaceId) },
      },
    ],
  });

  const [deleteFolder] = useMutation(DELETE_DASHBOARD_FOLDER, {
    refetchQueries: [
      {
        query: GET_DASHBOARD_FOLDERS,
        variables: { workspaceId: Number(workspaceId) },
      },
      {
        query: GET_CUSTOM_DASHBOARDS,
        variables: { workspaceId: Number(workspaceId) },
      },
    ],
  });

  const [createFolderModalVisible, setCreateFolderModalVisible] =
    useState(false);
  const [folderForm] = Form.useForm();

  const [hiddenFolders, setHiddenFolders] = useState<number[]>(() => {
    try {
      return JSON.parse(
        localStorage.getItem('dashboard_hidden_folders') || '[]',
      );
    } catch {
      return [];
    }
  });
  const [showHiddenFolders, setShowHiddenFolders] = useState(false);

  const toggleHideFolder = (folderId: number) => {
    setHiddenFolders((prev) => {
      const next = prev.includes(folderId)
        ? prev.filter((id) => id !== folderId)
        : [...prev, folderId];
      localStorage.setItem('dashboard_hidden_folders', JSON.stringify(next));
      return next;
    });
  };
  const [editFolderModalVisible, setEditFolderModalVisible] = useState(false);
  const [folderToEdit, setFolderToEdit] = useState<any>(null);
  const [editFolderForm] = Form.useForm();

  const [updateDashboardFolder] = useMutation(UPDATE_DASHBOARD_FOLDER, {
    onError: (error: any) => notifApi.error({ message: 'Error', description: (error?.graphQLErrors?.[0]?.message || error?.message || 'Failed to save').replace('GraphQL error: ', ''), placement: 'topRight', duration: 4 }),

    refetchQueries: [
      {
        query: GET_DASHBOARD_FOLDERS,
        variables: { workspaceId: Number(workspaceId) },
      },
    ],
  });

  const importFileInputRef = React.useRef<HTMLInputElement>(null);
  const [importTargetFolder, setImportTargetFolder] = useState<number | null>(
    null,
  );

  const [cloneDrawerVisible, setCloneDrawerVisible] = useState(false);
  const [dashboardToClone, setDashboardToClone] = useState<any>(null);
  const [tempWsUrl, setTempWsUrl] = useState('');
  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      setTempWsUrl(window.localStorage.getItem('superadminWsUrl') || '');
    }
  }, []);
  const [selectedRowKeys, setSelectedRowKeys] = useState<any[]>([]);
  const [cloneForm] = Form.useForm();
  const [cloneFolderModalVisible, setCloneFolderModalVisible] = useState(false);
  const [folderToClone, setFolderToClone] = useState<any>(null);
  const [cloneFolderForm] = Form.useForm();

  const isImportingRef = React.useRef(false);

  const [createDashboard, { loading: cloning }] = useMutation(
    CREATE_CUSTOM_DASHBOARD,
    {
      onError: (error: any) => {
        if (!isImportingRef.current) {
          notifApi.error({ message: 'Error', description: (error?.graphQLErrors?.[0]?.message || error?.message || 'Failed to save').replace('GraphQL error: ', ''), placement: 'topRight', duration: 4 });
        }
      },

      refetchQueries: [
        {
          query: GET_CUSTOM_DASHBOARDS,
          variables: { workspaceId: Number(workspaceId) },
        },
      ],
      onCompleted: () => {
        if (isImportingRef.current) return;
        message.success('Dashboard cloned successfully!');
        setCloneDrawerVisible(false);
        cloneForm.resetFields();
      },
    },
  );

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      isImportingRef.current = true;
      try {
        const content = event.target?.result as string;
        const importedData = JSON.parse(content);

        if (!importedData) {
          throw new Error('Invalid JSON format');
        }

        // Helper: strip leading def_ or default_ prefix (case-insensitive) so imported dashboards are never locked
        const stripDefPrefix = (name: string) =>
          name.replace(/^(def_|default_|default_cms_dashboard)/i, '').trim();

        if (importedData.type === 'dashboard_folder') {
          let newFolderId = importTargetFolder;
          
          if (!newFolderId) {
            const folderName = stripDefPrefix(importedData.folder?.name || '');
            const folderRes = await createFolder({
              variables: {
                input: {
                  workspace_id: Number(workspaceId),
                  name: `${folderName || "Imported Folder"} (Imported ${Date.now()})`,
                  description: importedData.folder?.description || '',
                },
              },
            });
            newFolderId = folderRes.data?.createDashboardFolder?.id;
          }
          if (
            newFolderId &&
            importedData.dashboards &&
            Array.isArray(importedData.dashboards)
          ) {
            for (const dash of importedData.dashboards) {
              const dashInput = dash.dashboard || {};
              const baseDashName = stripDefPrefix(dashInput.name || '');
              const widgetsStr =
                typeof dash.widgets === 'string'
                  ? dash.widgets
                  : JSON.stringify(dash.widgets || {});
              await createDashboard({
                variables: {
                  input: {
                    workspace_id: Number(workspaceId),
                    name: `${baseDashName || 'Imported Dashboard'} (Imported)`,
                    description: dashInput.description || '',
                    layout_id: dashInput.layout_id || 'layout-1',
                    webhook_connector: dashInput.webhook_connector || null,
                    hide_billboard: dashInput.hide_billboard ?? true,
                    widgets: widgetsStr,
                    visibility: 'private',
                    is_default: false,
                    folder_id: newFolderId,
                  },
                },
              });
            }
          }
          message.success('Folder and dashboards imported successfully!');
        } else if (importedData.type === 'custom_dashboard_single') {
          const dashboardInput = importedData.dashboard || {};
          let baseName = stripDefPrefix(dashboardInput.name || 'Imported Dashboard');
          const widgetsStr = typeof importedData.widgets === 'string'
              ? importedData.widgets
              : JSON.stringify(importedData.widgets || {});
          
          const existingDashboards = dashboardsData?.getCustomDashboards || [];
          // Check globally across ALL folders - backend has global unique constraint
          let existingItem = existingDashboards.find(
            (d: any) => d.name.toLowerCase() === baseName.toLowerCase()
          );
          
          let shouldUpdate = false;

          if (existingItem) {
            const existingFolder = foldersData?.getDashboardFolders?.find((f: any) => Number(f.id) === Number(existingItem.folder_id));
            const existingLocation = existingFolder ? `in folder "${existingFolder.name}"` : 'in the root';
            const result = await Swal.fire({
              title: 'Dashboard Exists',
              text: `A dashboard named "${baseName}" already exists ${existingLocation}. How do you want to proceed?`,
              icon: 'warning',
              showCancelButton: true,
              showDenyButton: true,
              confirmButtonColor: '#3085d6',
              denyButtonColor: '#28a745',
              confirmButtonText: 'Replace',
              denyButtonText: 'Save as New',
              cancelButtonText: 'Cancel',
              reverseButtons: true,
            });

            if (result.isConfirmed) {
              shouldUpdate = true;
            } else if (result.isDenied) {
              const renameResult = await Swal.fire({
                title: 'Save as New',
                input: 'text',
                inputValue: `${baseName} (Copy)`,
                showCancelButton: true,
                inputValidator: (value) => {
                  if (!value) return 'You need to write something!';
                  if (existingDashboards.find((d: any) => d.name.toLowerCase() === value.toLowerCase())) {
                    return 'Name already exists!';
                  }
                  return null;
                }
              });
              if (renameResult.isConfirmed) {
                baseName = renameResult.value;
              } else {
                if (importFileInputRef.current) importFileInputRef.current.value = '';
                return;
              }
            } else {
              if (importFileInputRef.current) importFileInputRef.current.value = '';
              return;
            }
          }

          if (shouldUpdate && existingItem) {
            await updateDashboard({
              variables: {
                id: existingItem.id,
                input: {
                  workspace_id: Number(workspaceId),
                  name: baseName,
                  description: dashboardInput.description || '',
                  layout_id: dashboardInput.layout_id || 'layout-1',
                  webhook_connector: dashboardInput.webhook_connector || null,
                  hide_billboard: dashboardInput.hide_billboard ?? true,
                  widgets: widgetsStr,
                  visibility: existingItem.visibility || 'private',
                  folder_id: currentFolderId || null,
                },
              },
            });
            message.success('Dashboard replaced successfully!');
          } else {
            await createDashboard({
              variables: {
                input: {
                  workspace_id: Number(workspaceId),
                  name: baseName,
                  description: dashboardInput.description || '',
                  layout_id: dashboardInput.layout_id || 'layout-1',
                  webhook_connector: dashboardInput.webhook_connector || null,
                  hide_billboard: dashboardInput.hide_billboard ?? true,
                  widgets: widgetsStr,
                  visibility: 'private',
                  is_default: false,
                  folder_id: currentFolderId || null,
                },
              },
            });
            message.success('Dashboard imported successfully!');
          }
        } else if (importedData.type === 'custom_dashboards_bulk') {
          if (Array.isArray(importedData.folders)) {
            for (const folder of importedData.folders) {
              try {
                let newFolderId = importTargetFolder;
                
                if (!newFolderId) {
                  const folderRes = await createFolder({
                    variables: {
                      input: {
                        workspace_id: Number(workspaceId),
                        name: `${folder.name || "Imported Folder"} (Imported)`,
                        description: folder.description || '',
                      },
                    },
                  });
                  newFolderId = folderRes.data?.createDashboardFolder?.id;
                }
                if (newFolderId && Array.isArray(folder.dashboards)) {
                  for (const dashData of folder.dashboards) {
                    const dashboardInput = dashData.dashboard || {};
                    const baseName = stripDefPrefix(
                      dashboardInput.name || 'Imported Dashboard',
                    );
                    const widgetsStr =
                      typeof dashData.widgets === 'string'
                        ? dashData.widgets
                        : JSON.stringify(dashData.widgets || {});                    const duplicateCheck = await handleDuplicateImport(baseName, dashboardsData?.getCustomDashboards || [], 'Dashboard', foldersData?.getDashboardFolders || []);
                    if (!duplicateCheck) continue;

                    if (duplicateCheck.shouldUpdate && duplicateCheck.existingItem) {
                      await updateDashboard({
                        variables: {
                          id: duplicateCheck.existingItem.id,
                          input: {
                            workspace_id: Number(workspaceId),
                            name: duplicateCheck.finalName,
                            description: dashboardInput.description || '',
                            layout_id: dashboardInput.layout_id || 'layout-1',
                            webhook_connector: dashboardInput.webhook_connector || null,
                            hide_billboard: dashboardInput.hide_billboard ?? true,
                            widgets: widgetsStr,
                            visibility: duplicateCheck.existingItem.visibility || 'private',
                            folder_id: newFolderId ? Number(newFolderId) : null,
                          },
                        },
                      });
                    } else {
                      await createDashboard({
                        variables: {
                          input: {
                            workspace_id: Number(workspaceId),
                            name: duplicateCheck.finalName,
                            description: dashboardInput.description || '',
                            layout_id: dashboardInput.layout_id || 'layout-1',
                            webhook_connector: dashboardInput.webhook_connector || null,
                            hide_billboard: dashboardInput.hide_billboard ?? true,
                            widgets: widgetsStr,
                            visibility: 'private',
                            is_default: false,
                            folder_id: newFolderId ? Number(newFolderId) : null,
                          },
                        },
                      });
                    }
                  }
                }
              } catch (e) {}
            }
          }

          if (Array.isArray(importedData.dashboards)) {
            for (const dashData of importedData.dashboards) {
              const dashboardInput = dashData.dashboard || {};
              const baseName = stripDefPrefix(
                dashboardInput.name || 'Imported Dashboard',
              );
              const widgetsStr =
                typeof dashData.widgets === 'string'
                  ? dashData.widgets
                  : JSON.stringify(dashData.widgets || {});              const duplicateCheck = await handleDuplicateImport(baseName, dashboardsData?.getCustomDashboards || [], 'Dashboard', foldersData?.getDashboardFolders || []);
              if (!duplicateCheck) continue;

              const targetFolderId = (importTargetFolder ? Number(importTargetFolder) : null) || foldersData?.getDashboardFolders?.find((f: any) => f.name?.startsWith('Default_CMS_Dashboard'))?.id || foldersData?.getDashboardFolders?.[0]?.id;

              if (duplicateCheck.shouldUpdate && duplicateCheck.existingItem) {
                await updateDashboard({
                  variables: {
                    id: duplicateCheck.existingItem.id,
                    input: {
                      workspace_id: Number(workspaceId),
                      name: duplicateCheck.finalName,
                      description: dashboardInput.description || '',
                      layout_id: dashboardInput.layout_id || 'layout-1',
                      webhook_connector: dashboardInput.webhook_connector || null,
                      hide_billboard: dashboardInput.hide_billboard ?? true,
                      widgets: widgetsStr,
                      visibility: duplicateCheck.existingItem.visibility || 'private',
                      folder_id: targetFolderId,
                    },
                  },
                });
              } else {
                await createDashboard({
                  variables: {
                    input: {
                      workspace_id: Number(workspaceId),
                      name: duplicateCheck.finalName,
                      description: dashboardInput.description || '',
                      layout_id: dashboardInput.layout_id || 'layout-1',
                      webhook_connector: dashboardInput.webhook_connector || null,
                      hide_billboard: dashboardInput.hide_billboard ?? true,
                      widgets: widgetsStr,
                      visibility: 'private',
                      is_default: false,
                      folder_id: targetFolderId,
                    },
                  },
                });
              }
            }
          }
          message.success('Folders and dashboards imported successfully!');
        } else {
          if (!importedData.layout && !importedData.widgets) {
            throw new Error('Invalid dashboard JSON format');
          }

          const dashboardData = importedData.dashboard || {};
          const baseName = stripDefPrefix(dashboardData.name || '');

          let finalWidgetsString = '';

          if (Array.isArray(importedData.widgets) && importedData.layout) {
            const newMapping: Record<string, string> = {};
            importedData.widgets.forEach((w: any) => {
              if (w.slot && w.viewId) {
                newMapping[String(Number(w.slot) - 1)] = w.viewId;
              }
            });

            const updatedWidgets = {
              mapping: newMapping,
              layout: importedData.layout,
              design: importedData.design || {},
            };
            finalWidgetsString = JSON.stringify(updatedWidgets);
          } else {
            finalWidgetsString =
              typeof importedData.widgets === 'string'
                ? importedData.widgets
                : JSON.stringify(importedData.widgets || importedData);
          }

          await createDashboard({
            variables: {
              input: {
                workspace_id: Number(workspaceId),
                name: `${baseName} (Imported ${Date.now()})`,
                description: dashboardData.description || '',
                layout_id: 'layout-1',
                webhook_connector: null,
                hide_billboard: true,
                widgets: finalWidgetsString,
                visibility: 'private',
                is_default: false,
                folder_id: importTargetFolder ? Number(importTargetFolder) : null,
              },
            },
          });
          message.success('Dashboard imported successfully!');
        }
      } catch (err: any) {
        message.error('Import failed: ' + err.message);
      } finally {
        isImportingRef.current = false;
        if (importFileInputRef.current) importFileInputRef.current.value = '';
        setImportTargetFolder(null);
      }
    };
    reader.readAsText(file);
  };

  const handleExportFolder = (record: any) => {
    try {
      const fullRecord = dataSource.find((item: any) => item.key === record.key) || record;
      const folderData = {
        name: fullRecord.name,
        description: fullRecord.description,
      };

      const dashboards = (fullRecord.children || []).map((child: any) => {
        const raw = child.raw;
        let widgets = raw.widgets;
        if (typeof widgets === 'string') {
          try {
            widgets = JSON.parse(widgets);
          } catch (e) {}
        }
        return {
          dashboard: {
            name: raw.name,
            description: raw.description,
            layout_id: raw.layout_id,
            webhook_connector: raw.webhook_connector,
            hide_billboard: raw.hide_billboard,
          },
          widgets: widgets,
        };
      });

      const exportData = {
        type: 'dashboard_folder',
        exportedAt: new Date().toISOString(),
        folder: folderData,
        dashboards: dashboards,
      };

      const blob = new Blob([JSON.stringify(exportData, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `folder_${record.name.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      message.success('Folder exported as JSON!');
    } catch (err: any) {
      message.error('Export failed: ' + err.message);
    }
  };

  const handleExportSingleDashboard = (record: any) => {
    try {
      const raw = record.raw;
      let widgets = raw.widgets;
      if (typeof widgets === 'string') {
        try {
          widgets = JSON.parse(widgets);
        } catch (e) {}
      }

      const exportData = {
        type: 'custom_dashboard_single',
        exportedAt: new Date().toISOString(),
        dashboard: {
          name: raw.name,
          description: raw.description,
          layout_id: raw.layout_id,
          webhook_connector: raw.webhook_connector,
          hide_billboard: raw.hide_billboard,
        },
        widgets: widgets,
      };

      const blob = new Blob([JSON.stringify(exportData, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `dashboard_${record.name.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      message.success('Dashboard exported successfully!');
    } catch (err: any) {
      message.error('Export failed: ' + err.message);
    }
  };

  const handleBulkExport = () => {
    try {
      const dashboardsToExport = new Map<string, any>();

      dataSource.forEach((item: any) => {
        if (selectedRowKeys.includes(item.key)) {
          if (item.isFolder) {
            (item.children || []).forEach((child: any) => {
              dashboardsToExport.set(child.key, child);
            });
          } else {
            dashboardsToExport.set(item.key, item);
          }
        } else if (item.isFolder) {
          (item.children || []).forEach((child: any) => {
            if (selectedRowKeys.includes(child.key)) {
              dashboardsToExport.set(child.key, child);
            }
          });
        }
      });

      const selectedDashboards = Array.from(dashboardsToExport.values()).map(
        (child: any) => {
          const raw = child.raw;
          let widgets = raw.widgets;
          if (typeof widgets === 'string') {
            try {
              widgets = JSON.parse(widgets);
            } catch (e) {}
          }
          return {
            dashboard: {
              name: raw.name,
              description: raw.description,
              layout_id: raw.layout_id,
              webhook_connector: raw.webhook_connector,
              hide_billboard: raw.hide_billboard,
            },
            widgets: widgets,
          };
        },
      );

      if (selectedDashboards.length === 0) {
        message.warning('No dashboards selected for export');
        return;
      }

      const exportData = {
        type: 'custom_dashboards_bulk',
        exportedAt: new Date().toISOString(),
        folders: [
          {
            name: `Bulk Imported Dashboards ${new Date().getTime()}`,
            description: 'Dashboards imported from bulk export',
            dashboards: selectedDashboards,
          },
        ],
      };

      const blob = new Blob([JSON.stringify(exportData, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `dashboards_bulk_export_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      message.success(
        `${selectedDashboards.length} dashboards exported successfully!`,
      );
      setSelectedRowKeys([]);
    } catch (err: any) {
      message.error('Bulk export failed: ' + err.message);
    }
  };

  const [updateDashboard] = useMutation(UPDATE_CUSTOM_DASHBOARD, {
    onError: (error: any) => notifApi.error({ message: 'Error', description: (error?.graphQLErrors?.[0]?.message || error?.message || 'Failed to save').replace('GraphQL error: ', ''), placement: 'topRight', duration: 4 }),

    refetchQueries: [
      {
        query: GET_CUSTOM_DASHBOARDS,
        variables: { workspaceId: Number(workspaceId) },
      },
    ],
  });

  const [deleteDashboard] = useMutation(DELETE_CUSTOM_DASHBOARD, {
    refetchQueries: [
      {
        query: GET_CUSTOM_DASHBOARDS,
        variables: { workspaceId: Number(workspaceId) },
      },
    ],
    onCompleted: () => message.success('Dashboard deleted successfully!'),
    onError: (err) =>
      message.error(err.message || 'Failed to delete dashboard'),
  });

  const handleDelete = (record: any) => {
    const childDashboards = record.isFolder ? record.children || [] : [];

    Swal.fire({
      title:
        'Are you sure you want to delete this ' +
        (record.isFolder ? 'folder' : 'dashboard') +
        '?',
      text:
        record.isFolder && childDashboards.length > 0
          ? `This will also delete all ${childDashboards.length} dashboard(s) inside the folder. This action cannot be undone.`
          : 'This action cannot be undone.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: activeColor,
      cancelButtonColor: '#d33',
      confirmButtonText: 'Yes, Delete',
      reverseButtons: true,
      customClass: {
        container: 'swal2-container-high-zindex',
      },
      didOpen: () => {
        setTimeout(() => {
          const swalContainer = document.querySelector(
            '.swal2-container-high-zindex',
          ) as HTMLElement;
          if (swalContainer) {
            swalContainer.style.setProperty('z-index', '99999', 'important');
          }
        }, 10);
      },
    }).then(async (result) => {
      if (result.isConfirmed) {
        if (record.isFolder) {
          // First cascade-delete all child dashboards inside the folder
          for (const child of childDashboards) {
            try {
              await deleteDashboard({
                variables: { id: parseInt(child.key, 10) },
              });
            } catch (err) {
              console.error(
                'Failed to delete child dashboard:',
                child.key,
                err,
              );
            }
          }
          // Then delete the folder itself
          deleteFolder({
            variables: { id: parseInt(record.key.replace('folder_', ''), 10) },
          })
            .then(() => message.success('Folder deleted successfully!'))
            .catch((err) =>
              notifApi.error({ message: 'Error', description: (err.message || 'Failed to delete folder').replace('GraphQL error: ', ''), placement: 'topRight', duration: 4 }),
            );
        } else {
          deleteDashboard({ variables: { id: parseInt(record.key, 10) } });
        }
      }
    });
  };

  const handleEditFolderSubmit = (values: any) => {
    if (!folderToEdit) return;
    updateDashboardFolder({
      variables: {
        id: parseInt(folderToEdit.key.replace('folder_', ''), 10),
        input: {
          workspace_id: Number(workspaceId),
        name: values.name?.trim(),
          description: values.description,
          slide_timer_seconds: values.slide_timer_seconds ? Number(values.slide_timer_seconds) : 10,
        },
      },
    })
      .then(() => {
        message.success('Folder updated successfully!');
        setEditFolderModalVisible(false);
        editFolderForm.resetFields();
        setFolderToEdit(null);
      })
      .catch((err) => {
        notifApi.error({ message: 'Error', description: (err.message || 'Failed to update folder').replace('GraphQL error: ', ''), placement: 'topRight', duration: 4 });
      });
  };

  const handleCreateFolder = (values: any) => {
    createFolder({
      variables: {
        input: {
          workspace_id: Number(workspaceId),
          name: values.name?.trim(),
          description: values.description,
          slide_timer_seconds: values.slide_timer_seconds !== undefined && values.slide_timer_seconds !== '' ? Number(values.slide_timer_seconds) : 10,
        },
      },
    })
      .then(() => {
        message.success('Folder created successfully!');
        setCreateFolderModalVisible(false);
        folderForm.resetFields();
      })
      .catch((err) => {
        notifApi.error({ message: 'Error', description: (err.message || 'Failed to create folder').replace('GraphQL error: ', ''), placement: 'topRight', duration: 4 });
      });
  };

  const handleToggleDefault = (db: any) => {
    const nextIsDefault = !db.is_default;
    updateDashboard({
      variables: {
        id: db.id,
        input: {
          workspace_id: Number(workspaceId),
          name: db.name,
          description: db.description,
          layout_id: db.layout_id,
          webhook_connector: db.webhook_connector,
          hide_billboard: db.hide_billboard,
          widgets:
            typeof db.widgets === 'string'
              ? db.widgets
              : JSON.stringify(db.widgets),
          visibility: nextIsDefault ? 'public' : db.visibility,
          is_default: nextIsDefault,
        },
      },
    });
  };

  const handleMoveDashboard = (
    dashboardId: string,
    targetFolderId: string | null,
  ) => {
    // find dashboard
    const db = rawDashboards.find(
      (d: { key: string }) => d.key === dashboardId,
    )?.raw;
    if (!db) return;

    // Check if it's already in the target folder
    if (db.folder_id === (targetFolderId ? Number(targetFolderId) : null)) {
      return;
    }

    updateDashboard({
      variables: {
        id: db.id,
        input: {
          workspace_id: Number(workspaceId),
          name: db.name,
          description: db.description,
          layout_id: db.layout_id,
          webhook_connector: db.webhook_connector,
          hide_billboard: db.hide_billboard,
          widgets:
            typeof db.widgets === 'string'
              ? db.widgets
              : JSON.stringify(db.widgets),
          visibility: db.visibility,
          is_default: db.is_default,
          folder_id: targetFolderId ? Number(targetFolderId) : null,
        },
      },
    }).then(() => {
      message.success('Dashboard moved successfully!');
    });
  };

  const handleToggleVisibility = (db: any) => {
    const newVisibility = db.visibility === 'public' ? 'private' : 'public';
    updateDashboard({
      variables: {
        id: db.id,
        input: {
          workspace_id: Number(workspaceId),
          name: db.name,
          description: db.description,
          layout_id: db.layout_id,
          webhook_connector: db.webhook_connector,
          hide_billboard: db.hide_billboard,
          widgets:
            typeof db.widgets === 'string'
              ? db.widgets
              : JSON.stringify(db.widgets),
          is_default: db.is_default,
          visibility: newVisibility,
          status: newVisibility === 'public' ? 'published' : 'draft',
        },
      },
    });
  };

  const customDashboards = dashboardsData?.getCustomDashboards || [];
  const hasCustomDefault = customDashboards.some((db: any) => db.is_default);
  const currentCustomDefault = customDashboards.find(
    (db: any) => db.is_default,
  );

  const handleSystemDefaultClick = () => {
    if (currentCustomDefault) {
      updateDashboard({
        variables: {
          id: currentCustomDefault.id,
          input: {
            workspace_id: Number(workspaceId),
            name: currentCustomDefault.name,
            description: currentCustomDefault.description,
            layout_id: currentCustomDefault.layout_id,
            webhook_connector: currentCustomDefault.webhook_connector,
            hide_billboard: currentCustomDefault.hide_billboard,
            widgets:
              typeof currentCustomDefault.widgets === 'string'
                ? currentCustomDefault.widgets
                : JSON.stringify(currentCustomDefault.widgets),
            visibility: currentCustomDefault.visibility,
            is_default: false,
          },
        },
      });
    }
  };

  const handleCloneClick = (record: any) => {
    setDashboardToClone(record);
    cloneForm.setFieldsValue({
      name: `${record.name} (copy)`,
      description: record.description,
    });
    setCloneDrawerVisible(true);
  };

  const handleCloneFolderClick = (record: any) => {
    // Look up the full folder data including children, as displayData strips children
    const fullRecord = dataSource.find((item: any) => item.key === record.key) || record;
    setFolderToClone(fullRecord);
    cloneFolderForm.setFieldsValue({
      name: `${fullRecord.name} (copy)`,
      description: fullRecord.description,
    });
    setCloneFolderModalVisible(true);
  };

  const handleCloneFolderSubmit = async (values: any) => {
    if (!folderToClone) return;

    try {
      const folderRes = await createFolder({
        variables: {
          input: {
            workspace_id: Number(workspaceId),
            name: values.name?.trim(),
            description: values.description || '',
          },
        },
        onCompleted: undefined,
        refetchQueries: [],
      });
      const newFolderId = folderRes.data?.createDashboardFolder?.id;
      if (
        newFolderId &&
        folderToClone.children &&
        Array.isArray(folderToClone.children) &&
        folderToClone.children.length > 0
      ) {
        await Promise.all(
          folderToClone.children.map((child: any) => {
            const raw = child.raw || {};
            return createDashboard({
              variables: {
                input: {
                  workspace_id: Number(workspaceId),
                  name: `${raw.name} (copy)`,
                  description: raw.description || '',
                  layout_id: raw.layout_id || 'layout-1',
                  webhook_connector: raw.webhook_connector || null,
                  hide_billboard: raw.hide_billboard ?? true,
                  widgets:
                    typeof raw.widgets === 'string'
                      ? raw.widgets
                      : JSON.stringify(raw.widgets || {}),
                  visibility: 'private',
                  is_default: false,
                  folder_id: newFolderId,
                },
              },
              onCompleted: undefined,
              refetchQueries: [],
            });
          })
        );
      }

      await apolloClient.refetchQueries({
        include: [GET_DASHBOARD_FOLDERS, GET_CUSTOM_DASHBOARDS],
      });

      message.success('Folder copied successfully!');
      setCloneFolderModalVisible(false);
      setFolderToClone(null);
      cloneFolderForm.resetFields();
    } catch (err: any) {
      message.error('Failed to copy folder: ' + err.message);
    }
  };

  const handleCloneSubmit = (values: any) => {
    if (!dashboardToClone) return;

    const raw = dashboardToClone.raw || {};
    createDashboard({
      variables: {
        input: {
          workspace_id: Number(workspaceId),
          name: values.name?.trim(),
          description: values.description,
          layout_id: raw.layout_id || 'layout-1',
          webhook_connector: raw.webhook_connector || null,
          hide_billboard:
            raw.hide_billboard !== undefined ? raw.hide_billboard : true,
          widgets:
            typeof raw.widgets === 'string'
              ? raw.widgets
              : JSON.stringify(raw.widgets || []),
          visibility: 'private',
          is_default: false,
        },
      },
      onCompleted: () => {
        message.success('View cloned successfully!');
        setCloneDrawerVisible(false);
        setDashboardToClone(null);
        cloneForm.resetFields();
      },
    });
  };

  const rawDashboards = customDashboards.map((db: any) => ({
    key: String(db.id),
    name: db.name,
    description: db.description,

    is_default: db.is_default,
    visibility: db.visibility,
    status: db.status,
    folder_id: db.folder_id,
    isFolder: false,
    isLocked: (db.is_default || isSeededView(db.name) || Number(db.id) < 0) && !db.name?.endsWith('(Imported)') && !db.name?.endsWith('(copy)'),
    raw: db,
  }));

  const folders = foldersData?.getDashboardFolders || [];
  const filteredFolders = folders; // Folders are kept visible but locked for non-admins

  const groupedDataSource = filteredFolders.map(
    (folder: any, index: number, self: any[]) => {
      const isFirstOfItsName =
        self.findIndex((f) => f.name === folder.name) === index;
      const isLockedFolder =
        isFirstOfItsName &&
        !folder.name?.endsWith('(Imported)') &&
        !folder.name?.endsWith('(copy)') &&
        (folder.name?.toLowerCase().startsWith('default_cms_dashboard') ||
          folder.name?.toLowerCase().startsWith('def_') ||
          Number(folder.id) < 0);
      return {
        key: `folder_${folder.id}`,
        name: folder.name,
        description: folder.description,
        slide_timer_seconds: folder.slide_timer_seconds,
        isFolder: true,
        isLocked: isLockedFolder,
        children: rawDashboards
          .filter((db: any) => Number(db.folder_id) === Number(folder.id))
          .map((db: any) => ({
            ...db,
            // Each dashboard manages its own locked state — do NOT inherit parent folder lock
            // so dashboards inside a def_ folder remain editable/deletable if they themselves are not default
            isLocked: db.isLocked,
          })),
      };
    },
  );

  const uncategorizedDashboards = rawDashboards.filter((db: any) => {
    if (db.folder_id) return false;
    return true;
  });
  const dataSource = [...groupedDataSource, ...uncategorizedDashboards];

  React.useEffect(() => {
    if (
      !dashboardsLoading &&
      !foldersLoading &&
      dataSource.length > 0 &&
      !hasSetDefaultExpanded
    ) {
      const keysToExpand = dataSource
        .filter(
          (item: any) =>
            item.isFolder && item.children && item.children.length <= 3,
        )
        .map((item: any) => item.key);
      setExpandedRowKeys(keysToExpand);
      setHasSetDefaultExpanded(true);
    }
  }, [dataSource, dashboardsLoading, foldersLoading, hasSetDefaultExpanded]);

  const columns = [
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
      className: 'font-medium',
      render: (text: string, record: any) => {
        const childrenCount = record.children ? record.children.length : 0;
        return record.isFolder ? (
          <span
            className='font-bold text-gray-700 inline-flex items-center gap-2 align-middle cursor-pointer'
            onClick={() => {
              const fId = parseInt(record.key.replace('folder_', ''), 10) || record.id;
              setCurrentFolderId(fId);
            }}
          >
            <Folder className='text-blue-500 w-4 h-4' /> {text}
            {childrenCount > 3 && (
              <span className='text-gray-400 text-sm'>({childrenCount})</span>
            )}
          </span>
        ) : (
          <span
            className='text-blue-600 hover:text-blue-800 cursor-pointer hover:underline align-middle inline-flex items-center gap-2'
            onClick={() => {
              navigate(routes.analyticsDashboardPublish?.replace(':dashboardId', record.key) || '');
            }}
          >
            {text}
          </span>
        );
      },
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
      width: '40%',
      render: (text: string) => (
        <div className='line-clamp-2 text-gray-500' title={text}>
          {text}
        </div>
      ),
    },

    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      align: 'center' as const,
      render: (status: string, record: any) => {
        if (record.isFolder) return null;
        if (record.visibility === 'public') {
          return (
            <span className='px-2 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-700'>
              Published
            </span>
          );
        }
        const isPub = status === 'published';
        return (
          <span
            className={`px-2 py-1 rounded-full text-xs font-semibold ${isPub ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'}`}
          >
            {isPub ? 'Published' : 'Draft'}
          </span>
        );
      },
    },
    {
      title: 'Visibility',
      dataIndex: 'visibility',
      key: 'visibility',
      align: 'center' as const,
      render: (visibility: string, record: any) => {
        if (record.isFolder) return null;
        
        const isPublished = record.status === 'published' || visibility === 'public';
        
        return (
          <div className='flex justify-center'>
            {isPublished ? (
              <Eye
                className={`text-blue-500 w-5 h-5 transition-transform ${canUpdateDashboard ? 'cursor-pointer hover:scale-110' : 'opacity-50 cursor-not-allowed'}`}
                onClick={() =>
                  canUpdateDashboard && handleToggleVisibility(record.raw)
                }
              />
            ) : (
              <EyeOff
                className={`text-gray-400 w-5 h-5 transition-transform ${canUpdateDashboard ? 'cursor-pointer hover:scale-110' : 'opacity-50 cursor-not-allowed'}`}
                onClick={() =>
                  canUpdateDashboard && handleToggleVisibility(record.raw)
                }
              />
            )}
          </div>
        );
      },
    },
    {
      title: 'ACTIONS',
      key: 'actions',
      align: 'center' as const,
      render: (_: any, record: any) => {
        const items: MenuProps['items'] = [];

        if (canDeleteDashboard) {
          items.push({
            key: 'delete',
            icon: <Trash2 className='text-red-500! w-4 h-4' />,
            label: 'Delete',
            onClick: (e) => {
              e.domEvent.stopPropagation();
              handleDelete(record);
            },
          });
        }

        if (record.isFolder) {
          const isHidden = hiddenFolders.includes(
            parseInt(record.key.replace('folder_', ''), 10),
          );

          items.push({
            key: 'live-view',
            icon: <MonitorPlay className='text-purple-500 w-4 h-4' />,
            label: 'Live View',
            onClick: (e) => {
              e.domEvent.stopPropagation();
              const folderId = record.key.replace('folder_', '');
              const encodedId = folderId.startsWith('-')
                ? `n${folderId.slice(1)}`
                : folderId;
              navigate(
                `${routes.analyticsViewManager}?folderId=${encodedId}`
              );
            },
          });

          items.push({
            key: 'hide',
            icon: isHidden ? (
              <EyeOff className='text-gray-400 w-4 h-4' />
            ) : (
              <Eye className='text-blue-500 w-4 h-4' />
            ),
            label: isHidden ? 'Unhide Folder' : 'Hide Folder',
            onClick: (e) => {
              e.domEvent.stopPropagation();
              toggleHideFolder(parseInt(record.key.replace('folder_', ''), 10));
            },
          });

          if (canUpdateDashboard && !record.isLocked) {
            items.push({
              key: 'edit',
              icon: <Pencil className='text-blue-500 w-4 h-4' />,
              label: 'Edit Folder',
              onClick: (e) => {
                e.domEvent.stopPropagation();
                setFolderToEdit(record);
                editFolderForm.setFieldsValue({
                  name: record.name,
                  description: record.description,
                  slide_timer_seconds: record.slide_timer_seconds !== undefined && record.slide_timer_seconds !== null ? record.slide_timer_seconds : 10,
                });
                setEditFolderModalVisible(true);
              },
            });
          }

          items.push({
            key: 'export',
            icon: <DownloadCloud className='text-slate-500 w-4 h-4' />,
            label: 'Export Folder',
            onClick: (e) => {
              e.domEvent.stopPropagation();
              handleExportFolder(record);
            },
          });

          if (canCreateDashboard) {
            items.push({
              key: 'copy',
              icon: <Copy className='text-blue-500 w-4 h-4' />,
              label: 'Copy Folder',
              onClick: (e) => {
                e.domEvent.stopPropagation();
                handleCloneFolderClick(record);
              },
            });
            items.push({
              key: 'import',
              icon: <UploadCloud className='text-emerald-500 w-4 h-4' />,
              label: 'Import Dashboard',
              onClick: (e) => {
                e.domEvent.stopPropagation();
                setImportTargetFolder(
                  parseInt(record.key.replace('folder_', ''), 10),
                );
                importFileInputRef.current?.click();
              },
            });
          }
        } else {
          if (canUpdateDashboard) {
            items.push({
              key: 'edit-dash',
              icon: <Pencil className='text-blue-500 w-4 h-4' />,
              label: 'Edit',
              onClick: (e) => {
                e.domEvent.stopPropagation();
                // Encode negative IDs (default dashboards) as "n{abs}" because
                // React Router :param does not match paths with a leading minus sign
                const encodedId = record.key.startsWith('-')
                  ? `n${record.key.slice(1)}`
                  : record.key;
                navigate(routes.analyticsDashboardEdit?.replace(':dashboardId', encodedId) || '');
              },
            });
          }

          if (canCreateDashboard) {
            items.push({
              key: 'copy',
              icon: <Copy className='text-slate-500 w-4 h-4' />,
              label: 'Copy',
              onClick: (e) => {
                e.domEvent.stopPropagation();
                handleCloneClick(record);
              },
            });
          }

          items.push({
            key: 'export-dash',
            icon: <DownloadCloud className='text-slate-500 w-4 h-4' />,
            label: 'Export',
            onClick: (e) => {
              e.domEvent.stopPropagation();
              handleExportSingleDashboard(record);
            },
          });

          items.push({
            key: 'live-view',
            icon: <MonitorPlay className='text-indigo-600 w-4 h-4' />,
            label: 'Live View',
            onClick: (e) => {
              e.domEvent.stopPropagation();
              navigate(
                routes.analyticsDashboardPublish?.replace(
                  ':dashboardId',
                  record.key,
                )
              );
            },
          });
        }

        return (
          <div
            className='flex items-center justify-center'
            onClick={(e) => e.stopPropagation()}
          >
            <Dropdown
              menu={{ items }}
              trigger={['click']}
              placement='bottomRight'
            >
              <Button
                type='text'
                icon={<MoreVertical className='w-4 h-4 text-gray-500' />}
              />
            </Dropdown>
          </div>
        );
      },
    },
  ];

  const displayData = currentFolderId 
    ? (dataSource.find((f: any) => parseInt(f.key.replace('folder_', ''), 10) === currentFolderId)?.children || [])
    : dataSource.map((item: any) => ({ ...item, children: undefined }));

  const filteredDataSource = displayData.filter((item: any) => {
    if (
      item.isFolder &&
      hiddenFolders.includes(parseInt(item.key.replace('folder_', ''), 10)) &&
      !showHiddenFolders
    ) {
      return false;
    }
    return (
      !searchText || item.name.toLowerCase().includes(searchText.toLowerCase())
    );
  });
  const hiddenFolderRowsCount = dataSource.filter((item: any) => {
    if (!item.isFolder) return false;
    return hiddenFolders.includes(
      parseInt(item.key.replace('folder_', ''), 10),
    );
  }).length;
  const hasOnlyHiddenResults =
    !searchText &&
    !showHiddenFolders &&
    dataSource.length > 0 &&
    filteredDataSource.length === 0 &&
    hiddenFolderRowsCount > 0;

  const resetHiddenFolders = () => {
    setHiddenFolders([]);
    localStorage.removeItem('dashboard_hidden_folders');
  };

  const paginatedData = filteredDataSource.slice(
    (currentPage - 1) * pageSize,
    (currentPage - 1) * pageSize + pageSize,
  );

  return (
    <div className='py-4'>
      {notifContextHolder}
      <div className='flex flex-wrap justify-between items-center mb-4 gap-4'>
        <div className='flex items-center gap-2'>
          {currentFolderId && (
            <Button
              type='text'
              className='text-blue-600 font-bold px-0 mr-2'
              onClick={() => {
                setCurrentFolderId(null);
                navigate(routes.analyticsDashboardList, { replace: true });
              }}
            >
              &larr; Back
            </Button>
          )}
          <CustomInput
          placeholder='Search'
          prefix={<Search className='text-gray-400 w-4 h-4' />}
          value={searchText}
          onChange={(e: any) => {
            setSearchText(e.target.value);
            setCurrentPage(1);
          }}
          allowClear
          className='w-[300px]! h-10! custom-input-height'
        />
        </div>
        <div className='flex flex-wrap items-center gap-4'>
          {canCreateDashboard && (
            <>
              {selectedRowKeys.length > 0 && (
                <Button
                  className='flex items-center justify-center h-10 px-4 gap-1'
                  style={{
                    backgroundColor: '#f8fafc',
                    color: '#475569',
                    borderColor: '#cbd5e1',
                  }}
                  onClick={handleBulkExport}
                >
                  <DownloadCloud className='w-4 h-4' /> Export Selected (
                  {selectedRowKeys.length})
                </Button>
              )}
              {!currentFolderId && (
                <>
                  <Button
                    className='flex items-center justify-center h-10 px-4'
                    style={{
                      backgroundColor: activeColor,
                      color: '#fff',
                      borderColor: activeColor,
                    }}
                    onClick={() => setCreateFolderModalVisible(true)}
                  >
                    Create Folder
                  </Button>
                </>
              )}
              {currentFolderId && (
                <>
                  <Button
                    className='flex items-center justify-center h-10 px-4'
                    style={{
                      backgroundColor: activeColor,
                      color: '#fff',
                      borderColor: activeColor,
                    }}
                    onClick={() => {
                      navigate(routes.analyticsDashboardCreate, { state: { folderId: currentFolderId } });
                    }}
                  >
                    Create Dashboard
                  </Button>
                  <Button
                    className='flex items-center justify-center h-10 px-4 gap-1'
                    style={{
                      backgroundColor: activeColor,
                      color: '#fff',
                      borderColor: activeColor,
                    }}
                    onClick={() => {
                      setImportTargetFolder(currentFolderId ? Number(currentFolderId) : null);
                      importFileInputRef.current?.click();
                    }}
                  >
                    <UploadCloud className='w-4 h-4' /> Import Dashboard
                  </Button>
                </>
              )}
            </>
          )}
          <Button
            type='text'
            className={`flex items-center gap-1 ${showHiddenFolders ? 'text-blue-600 font-medium' : 'text-gray-500'}`}
            onClick={() => setShowHiddenFolders(!showHiddenFolders)}
          >
            {showHiddenFolders ? (
              <Eye className='w-4 h-4' />
            ) : (
              <EyeOff className='w-4 h-4' />
            )}{' '}
            Show Hidden
          </Button>
          <Button
            type='text'
            className='text-blue-500 flex items-center gap-1'
            onClick={() => setSearchText('')}
          >
            <Filter className='w-4 h-4' /> Clear All
          </Button>
          {false && (
            <div className='flex items-center gap-1 ml-4'>
              <Input
                placeholder='wss://demo.example.com/ws'
                className='h-10'
                style={{ width: '220px' }}
                value={tempWsUrl}
                onChange={(e) => setTempWsUrl(e.target.value)}
              />
              <Button
                className='h-10 bg-primary'
                type='primary'
                onClick={() => {
                  if (tempWsUrl && typeof window !== 'undefined') {
                    window.localStorage.setItem('superadminWsUrl', tempWsUrl);
                    message.success('WebSocket URL Saved!');
                  }
                }}
              >
                Connect
              </Button>
            </div>
          )}
        </div>
      </div>
      {hasOnlyHiddenResults && (
        <Alert
          className='mb-4'
          type='warning'
          showIcon
          message='All dashboard folders are hidden'
          description='No dashboards are visible because all folders are hidden for this browser session.'
          action={
            <Space>
              <Button size='small' onClick={() => setShowHiddenFolders(true)}>
                Show Hidden
              </Button>
              <Button size='small' type='primary' onClick={resetHiddenFolders}>
                Unhide All
              </Button>
            </Space>
          }
        />
      )}
      <DndProvider backend={HTML5Backend}>
        <Table
          rowSelection={{
            selectedRowKeys,
            onChange: setSelectedRowKeys,
            columnWidth: 80,
          }}
          dataSource={paginatedData}
          columns={columns}
          pagination={false}
          size='middle'
          loading={dashboardsLoading || foldersLoading}
          expandable={{
            expandIcon: () => null,
            expandedRowKeys: expandedRowKeys,
            onExpandedRowsChange: (keys) => setExpandedRowKeys(keys),
          }}
          components={{
            body: {
              row: (props: any) => {
                const flattenedData = dataSource.reduce(
                  (acc: any[], curr: any) => {
                    acc.push(curr);
                    if (curr.children) {
                      acc.push(...curr.children);
                    }
                    return acc;
                  },
                  [],
                );

                return (
                  <DraggableBodyRow
                    {...props}
                    record={flattenedData.find(
                      (r: any) => r.key === props['data-row-key'],
                    )}
                    moveDashboard={handleMoveDashboard}
                  />
                );
              },
            },
          }}
        />
      </DndProvider>
      <PaginationHandler
        currentPage={currentPage}
        totalRecords={filteredDataSource.length}
        pageSize={pageSize}
        onPageChange={(page: number, newPageSize: number) => {
          setCurrentPage(page);
          setPageSize(newPageSize);
        }}
        pageSizeOptions={['10', '20', '30', '50', '100']}
      />

      <Modal
        title='Edit Folder'
        width={400}
        onCancel={() => {
          setEditFolderModalVisible(false);
          setFolderToEdit(null);
        }}
        open={editFolderModalVisible}
        footer={
          <Space>
            <Button
              onClick={() => {
                setEditFolderModalVisible(false);
                setFolderToEdit(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type='primary'
              className='bg-blue-600'
              onClick={() => editFolderForm.submit()}
            >
              Save
            </Button>
          </Space>
        }
      >
        <Form
          form={editFolderForm}
          layout='vertical'
          onFinish={handleEditFolderSubmit}
        >
          <Form.Item
            label={
              <span className='font-medium text-gray-700'>
                Folder Name <span className='text-red-500'>*</span>
              </span>
            }
            name='name'
            rules={[
              { required: true, message: 'Please input the folder name!' },
            ]}
            required={false}
          >
            <Input placeholder='Enter folder name' />
          </Form.Item>
          <Form.Item label='Description' name='description'>
            <Input.TextArea
              placeholder='Enter description (optional)'
              rows={3}
            />
          </Form.Item>
          <Form.Item
            label={
              <span className='font-medium text-gray-700'>
                Slide Timer (Seconds) <span className='text-red-500'>*</span>
              </span>
            }
            name='slide_timer_seconds'
            initialValue={10}
            rules={[
              { required: true, message: 'Please enter the slide timer' },
            ]}
            required={false}
          >
            <Input type="number" min={1} placeholder='e.g., 10' />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title='Create Folder'
        width={400}
        onCancel={() => setCreateFolderModalVisible(false)}
        open={createFolderModalVisible}
        footer={
          <Space>
            <Button onClick={() => setCreateFolderModalVisible(false)}>
              Cancel
            </Button>
            <Button
              type='primary'
              className='bg-blue-600'
              onClick={() => folderForm.submit()}
            >
              Create
            </Button>
          </Space>
        }
      >
        <Form form={folderForm} layout='vertical' onFinish={handleCreateFolder}>
          <Form.Item
            label={
              <span className='font-medium text-gray-700'>
                Folder Name <span className='text-red-500'>*</span>
              </span>
            }
            name='name'
            rules={[
              { required: true, message: 'Please input the folder name!' },
            ]}
            required={false}
          >
            <Input placeholder='Enter folder name' />
          </Form.Item>
          <Form.Item label='Description' name='description'>
            <Input.TextArea
              placeholder='Enter description (optional)'
              rows={3}
            />
          </Form.Item>
          <Form.Item
            label={
              <span className='font-medium text-gray-700'>
                Slide Timer (Seconds) <span className='text-red-500'>*</span>
              </span>
            }
            name='slide_timer_seconds'
            initialValue={10}
            rules={[
              { required: true, message: 'Please enter the slide timer' },
            ]}
            required={false}
          >
            <Input type="number" min={1} placeholder='e.g., 10' />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title='Clone Folder'
        width={400}
        onCancel={() => {
          setCloneFolderModalVisible(false);
          setFolderToClone(null);
        }}
        open={cloneFolderModalVisible}
        footer={
          <Space>
            <Button
              onClick={() => {
                setCloneFolderModalVisible(false);
                setFolderToClone(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type='primary'
              className='bg-blue-600'
              onClick={() => cloneFolderForm.submit()}
            >
              Save
            </Button>
          </Space>
        }
      >
        <Form
          form={cloneFolderForm}
          layout='vertical'
          onFinish={handleCloneFolderSubmit}
        >
          <Form.Item
            label={
              <span className='font-medium text-gray-700'>
                Name <span className='text-red-500'>*</span>
              </span>
            }
            name='name'
            rules={[
              { required: true, message: 'Please input the new folder name!' },
            ]}
            required={false}
          >
            <Input placeholder='Enter folder name' />
          </Form.Item>
          <Form.Item label='Description' name='description'>
            <Input.TextArea
              placeholder='Enter description (optional)'
              rows={3}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title='Clone dashboard'
        width={400}
        onCancel={() => setCloneDrawerVisible(false)}
        open={cloneDrawerVisible}
        footer={
          <Space>
            <Button onClick={() => setCloneDrawerVisible(false)}>Cancel</Button>
            <Button
              type='primary'
              className='bg-blue-600'
              onClick={() => cloneForm.submit()}
              loading={cloning}
            >
              Save
            </Button>
          </Space>
        }
      >
        <Form form={cloneForm} layout='vertical' onFinish={handleCloneSubmit}>
          <Form.Item
            label={
              <span className='font-medium text-gray-700'>
                Name <span className='text-red-500'>*</span>
              </span>
            }
            name='name'
            rules={[{ required: true, message: 'Please input the new name!' }]}
            required={false}
          >
            <Input placeholder='Name' />
          </Form.Item>
          <Form.Item
            label={
              <span className='font-medium text-gray-700'>
                Description <span className='text-red-500'>*</span>
              </span>
            }
            name='description'
            rules={[
              { required: true, message: 'Please input the new description!' },
            ]}
            required={false}
          >
            <Input.TextArea placeholder='Description' rows={4} />
          </Form.Item>
        </Form>
      </Modal>

      <input
        type='file'
        ref={importFileInputRef}
        style={{ display: 'none' }}
        accept='.json'
        onChange={handleImportFile}
      />
    </div>
  );
};

const ViewManagerTab = () => {
  const [notifApi2, notifContextHolder2] = notification.useNotification();
  const apolloClient = useApolloClient();
  const navigate = useNavigate();
  const workspaceId = '0';
  const { activeColor } = useThemeColors();
  const [searchText, setSearchText] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [currentFolderId, setCurrentFolderId] = useState<number | null>(null);
  const [expandedRowKeys, setExpandedRowKeys] = useState<readonly React.Key[]>(
    [],
  );
  const [hasSetDefaultExpanded, setHasSetDefaultExpanded] = useState(false);
  const [dataTypeFilter, setDataTypeFilter] = useState<string>('All');
  const [groupFilter, setGroupFilter] = useState<string>('All');
  const [cloneViewModalVisible, setCloneViewModalVisible] = useState(false);
  const [viewToClone, setViewToClone] = useState<any>(null);
  const [selectedRowKeys, setSelectedRowKeys] = useState<any[]>([]);
  const { checkPermission } = usePermission(); const isSuperAdmin = false;
  const canCreateView = checkPermission(
    permissionSchema.MANAGE_CUSTOM_DASHBOARDS);
  const canUpdateView = checkPermission(
    permissionSchema.MANAGE_CUSTOM_DASHBOARDS);
  const canDeleteView = checkPermission(
    permissionSchema.MANAGE_CUSTOM_DASHBOARDS);
  const [cloneViewForm] = Form.useForm();
  const [showHiddenFolders, setShowHiddenFolders] = useState(false);
  const [hiddenFolders, setHiddenFolders] = useState<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('view_hidden_folders') || '[]');
    } catch {
      return [];
    }
  });
  const toggleHideFolder = (folderId: number) => {
    setHiddenFolders((prev) => {
      const next = prev.includes(folderId)
        ? prev.filter((id) => id !== folderId)
        : [...prev, folderId];
      localStorage.setItem('view_hidden_folders', JSON.stringify(next));
      return next;
    });
  };
  const [createFolderModalVisible, setCreateFolderModalVisible] =
    useState(false);
  const [editingFolder, setEditingFolder] = useState<any>(null);

  const [tempWsUrl, setTempWsUrl] = useState('');
  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      setTempWsUrl(window.localStorage.getItem('superadminWsUrl') || '');
    }
  }, []);
  const [folderForm] = Form.useForm();
  const [cloneFolderModalVisible, setCloneFolderModalVisible] = useState(false);
  const [folderToClone, setFolderToClone] = useState<any>(null);
  const [cloneFolderForm] = Form.useForm();
  const [importTargetFolder, setImportTargetFolder] = useState<string | null>(
    null,
  );

  // Build available groups from mockWebhookData for each data type
  const agentGroups = useMemo(
    () =>
      Array.from(
        new Set(
          (mockWebhookData.Agent || [])
            .map((r: any) => r.agentgroup)
            .filter(Boolean),
        ),
      ).sort() as string[],
    [],
  );
  const skillGroups = useMemo(
    () =>
      Array.from(
        new Set(
          (mockWebhookData.Skill || [])
            .map((r: any) => r.skillgroup)
            .filter(Boolean),
        ),
      ).sort() as string[],
    [],
  );
  const vdnGroups = useMemo(
    () =>
      Array.from(
        new Set(
          (mockWebhookData.VDN || [])
            .map((r: any) => r.vdngroup)
            .filter(Boolean),
        ),
      ).sort() as string[],
    [],
  );

  // Build group options based on selected dataType
  const groupOptions = useMemo(() => {
    if (dataTypeFilter === 'Agent') return agentGroups;
    if (dataTypeFilter === 'Skillset') return skillGroups;
    if (dataTypeFilter === 'VDN') return vdnGroups;
    return Array.from(
      new Set([...agentGroups, ...skillGroups, ...vdnGroups]),
    ).sort() as string[];
  }, [dataTypeFilter, agentGroups, skillGroups, vdnGroups]);

  const handleDataTypeChange = (val: string) => {
    setDataTypeFilter(val);
    setGroupFilter('All');
    setCurrentPage(1);
  };

  const { data: viewFoldersData, loading: foldersLoading } = useQuery(
    GET_VIEW_FOLDERS,
    {
      variables: { workspaceId: Number(workspaceId) },
      fetchPolicy: 'cache-and-network',
    },
  );

  const [createFolder] = useMutation(CREATE_VIEW_FOLDER, {
      onError: (error: any) => notifApi2.error({ message: 'Error', description: (error?.graphQLErrors?.[0]?.message || error?.message || 'Failed to save').replace('GraphQL error: ', ''), placement: 'topRight', duration: 4 }),

    refetchQueries: [
      {
        query: GET_VIEW_FOLDERS,
        variables: { workspaceId: Number(workspaceId) },
      },
    ],
    onCompleted: () => {
      message.success('Folder created successfully');
      setCreateFolderModalVisible(false);
      folderForm.resetFields();
    },
    // onError: (err) => message.error(err.message),
  });

  const [updateFolder] = useMutation(UPDATE_VIEW_FOLDER, {
      onError: (error: any) => notifApi2.error({ message: 'Error', description: (error?.graphQLErrors?.[0]?.message || error?.message || 'Failed to save').replace('GraphQL error: ', ''), placement: 'topRight', duration: 4 }),

    refetchQueries: [
      {
        query: GET_VIEW_FOLDERS,
        variables: { workspaceId: Number(workspaceId) },
      },
    ],
    onCompleted: () => {
      message.success('Folder updated successfully');
      setCreateFolderModalVisible(false);
      setEditingFolder(null);
      folderForm.resetFields();
    },
    // onError: (err) => message.error(err.message),
  });

  const [deleteFolder] = useMutation(DELETE_VIEW_FOLDER, {
    refetchQueries: [
      {
        query: GET_VIEW_FOLDERS,
        variables: { workspaceId: Number(workspaceId) },
      },
      {
        query: GET_CUSTOM_VIEWS,
        variables: { workspaceId: Number(workspaceId) },
      },
    ],
    onCompleted: () => message.success('Folder deleted successfully'),
    onError: (err) => message.error(err.message),
  });

  const [updateView] = useMutation(UPDATE_CUSTOM_VIEW, {
      onError: (error: any) => notifApi2.error({ message: 'Error', description: (error?.graphQLErrors?.[0]?.message || error?.message || 'Failed to save').replace('GraphQL error: ', ''), placement: 'topRight', duration: 4 }),

    refetchQueries: [
      {
        query: GET_CUSTOM_VIEWS,
        variables: { workspaceId: Number(workspaceId) },
      },
    ],
    // onError: (err) => message.error(err.message),
  });

  const handleFolderSubmit = (values: any) => {
    const folderName = values.name?.trim().toLowerCase();
    const isDuplicate = (viewFoldersData?.getViewFolders || []).some((f: any) => 
      f.name?.toLowerCase() === folderName && 
      (!editingFolder || parseInt(editingFolder.key.replace('folder_', ''), 10) !== f.id)
    );
    if (isDuplicate) {
      notifApi2.error({ message: 'Error', description: 'Folder name already exists. Please choose a unique name.', placement: 'topRight', duration: 4 });
      return;
    }

    if (editingFolder) {
      updateFolder({
        variables: {
          id: parseInt(editingFolder.key.replace('folder_', ''), 10),
          input: { workspace_id: Number(workspaceId), ...values, name: values.name?.trim() },
        },
      });
    } else {
      createFolder({
        variables: { input: { workspace_id: Number(workspaceId), ...values, name: values.name?.trim() } },
      });
    }
  };

  const handleMoveView = (
    viewIdStr: string,
    targetFolderIdStr: string | null,
  ) => {
    const viewId = parseInt(viewIdStr, 10);
    const targetFolderId = targetFolderIdStr
      ? parseInt(targetFolderIdStr, 10)
      : null;
    const view = customViews.find((v: any) => String(v.id) === viewIdStr);
    if (!view) return;

    // Check if it's already in the target folder
    if (view.folder_id === targetFolderId) {
      return;
    }

    updateView({
      variables: {
        id: viewId,
        input: {
          workspace_id: Number(workspaceId),
          folder_id: targetFolderId,
          name: view.name,
          description: view.description,
          type_of_view: view.type_of_view,
          type_of_data: view.type_of_data,
          websocket_connector: view.websocket_connector,
          campaign_id: view.campaign_id,
          measures:
            typeof view.measures === 'string'
              ? view.measures
              : JSON.stringify(view.measures),
          is_default: view.is_default,
        },
      },
    }).then(() => {
      message.success('View moved successfully!');
    });
  };

  const { data: viewsData, loading: viewsLoading } = useQuery(
    GET_CUSTOM_VIEWS,
    {
      variables: { workspaceId: Number(workspaceId) },
      fetchPolicy: 'cache-and-network',
    },
  );

  const { data: dashboardsData } = useQuery(GET_CUSTOM_DASHBOARDS, {
    variables: { workspaceId: Number(workspaceId) },
    fetchPolicy: 'cache-and-network',
  });

  const [updateDashboard] = useMutation(UPDATE_CUSTOM_DASHBOARD, {
    onError: (error: any) => notifApi2.error({ message: 'Error', description: (error?.graphQLErrors?.[0]?.message || error?.message || 'Failed to save').replace('GraphQL error: ', ''), placement: 'topRight', duration: 4 }),
  });

  const [deleteView] = useMutation(DELETE_CUSTOM_VIEW, {
    refetchQueries: [
      {
        query: GET_CUSTOM_VIEWS,
        variables: { workspaceId: Number(workspaceId) },
      },
    ],
    onCompleted: () => {
      message.success('View deleted successfully');
    },
    onError: (err) => {
      message.error(err.message || 'Failed to delete view');
    },
  });

  const [createView, { loading: isCloningView }] = useMutation(
    CREATE_CUSTOM_VIEW,
    {
        onError: (error: any) => notifApi2.error({ message: 'Error', description: (error?.graphQLErrors?.[0]?.message || error?.message || 'Failed to save').replace('GraphQL error: ', ''), placement: 'topRight', duration: 4 }),

      refetchQueries: [
        {
          query: GET_CUSTOM_VIEWS,
          variables: { workspaceId: Number(workspaceId) },
        },
      ],

      ////onError: (err) => {
      // message.error(err.message || 'Failed to clone view');
      //},
    },
  );

  const importViewFileInputRef = React.useRef<HTMLInputElement>(null);

  const handleImportViewFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const content = event.target?.result as string;
        const importedData = JSON.parse(content);

        // Helper: strip leading def_ or default_ prefix (case-insensitive) so imported views are never locked
        const stripDefPrefix = (name: string) =>
          name.replace(/^(def_|default_|def_view_manager)/i, '').trim();

        if (importedData.type === 'custom_views_bulk') {
          if (Array.isArray(importedData.folders)) {
            for (const folder of importedData.folders) {
              try {
                let newFolderId = importTargetFolder;
                if (!newFolderId) {
                  const rawFolderName = stripDefPrefix(folder.name || '');
                  const importedFolderName = `${rawFolderName || 'Imported Folder'} (Imported)`;
                const folderRes = await createFolder({
                  variables: {
                    input: {
                      workspace_id: Number(workspaceId),
                      name: importedFolderName,
                      description: folder.description || '',
                    },
                  },
                });
                  newFolderId = folderRes.data?.createViewFolder?.id;
                }
                if (newFolderId && Array.isArray(folder.views)) {
                  for (const viewData of folder.views) {
                    const baseName = stripDefPrefix(viewData.name || '');
                    await createView({
                      variables: {
                        input: {
                          workspace_id: Number(workspaceId),
                          name: `${baseName || "Imported View"} (Imported ${Date.now()})`,
                          description: viewData.description || '',
                          type_of_view: viewData.type_of_view || '',
                          type_of_data: viewData.type_of_data || '',
                          websocket_connector: viewData.websocket_connector
                            ? Number(viewData.websocket_connector)
                            : null,
                          campaign_id: viewData.campaign_id ?? null,
                          measures:
                            typeof viewData.measures === 'string'
                              ? viewData.measures
                              : JSON.stringify(viewData.measures || {}),
                          is_default: false,
                          folder_id: newFolderId,
                        },
                      },
                    });
                  }
                }
              } catch (e) {}
            }
          }

          if (Array.isArray(importedData.views)) {
            for (const viewData of importedData.views) {
              const baseName = stripDefPrefix(viewData.name || '');              const duplicateCheck = await handleDuplicateImport(baseName || 'Imported View', viewsData?.getCustomViews || [], 'View', viewFoldersData?.getViewFolders || []);
              if (!duplicateCheck) continue;
              
              if (duplicateCheck.shouldUpdate && duplicateCheck.existingItem) {
                await updateView({
                  variables: {
                    id: duplicateCheck.existingItem.id,
                    input: {
                      workspace_id: Number(workspaceId),
                      name: duplicateCheck.finalName,
                      description: viewData.description || '',
                      type_of_view: viewData.type_of_view || '',
                      type_of_data: viewData.type_of_data || '',
                      websocket_connector: viewData.websocket_connector ? Number(viewData.websocket_connector) : null,
                      campaign_id: viewData.campaign_id ?? null,
                      measures: typeof viewData.measures === 'string' ? viewData.measures : JSON.stringify(viewData.measures || {}),
                      folder_id: importTargetFolder ? Number(importTargetFolder) : null,
                    },
                  },
                });
              } else {
                await createView({
                  variables: {
                    input: {
                      workspace_id: Number(workspaceId),
                      name: duplicateCheck.finalName,
                      description: viewData.description || '',
                      type_of_view: viewData.type_of_view || '',
                      type_of_data: viewData.type_of_data || '',
                      websocket_connector: viewData.websocket_connector ? Number(viewData.websocket_connector) : null,
                      campaign_id: viewData.campaign_id ?? null,
                      measures: typeof viewData.measures === 'string' ? viewData.measures : JSON.stringify(viewData.measures || {}),
                      is_default: false,
                      folder_id: importTargetFolder ? Number(importTargetFolder) : null,
                    },
                  },
                });
              }
            }
          }
          message.success('Views and folders imported successfully!');
        } else if (importedData.type === 'custom_view' && importedData.view) {          const viewData = importedData.view;
          const baseName = stripDefPrefix(viewData.name || 'Imported View');
          
          const duplicateCheck = await handleDuplicateImport(baseName, viewsData?.getCustomViews || [], 'View', viewFoldersData?.getViewFolders || []);
          if (!duplicateCheck) {
            if (importViewFileInputRef.current) importViewFileInputRef.current.value = '';
            return;
          }

          if (duplicateCheck.shouldUpdate && duplicateCheck.existingItem) {
            await updateView({
              variables: {
                id: duplicateCheck.existingItem.id,
                input: {
                  workspace_id: Number(workspaceId),
                  name: duplicateCheck.finalName,
                  description: viewData.description || '',
                  type_of_view: viewData.type_of_view || '',
                  type_of_data: viewData.type_of_data || '',
                  websocket_connector: viewData.websocket_connector ? Number(viewData.websocket_connector) : null,
                  campaign_id: viewData.campaign_id ?? null,
                  measures: typeof viewData.measures === 'string' ? viewData.measures : JSON.stringify(viewData.measures || {}),
                  folder_id: currentFolderId ? Number(currentFolderId) : null,
                },
              },
            });
            message.success('View replaced successfully!');
          } else {
            await createView({
              variables: {
                input: {
                  workspace_id: Number(workspaceId),
                  name: duplicateCheck.finalName,
                  description: viewData.description || '',
                  type_of_view: viewData.type_of_view || '',
                  type_of_data: viewData.type_of_data || '',
                  websocket_connector: viewData.websocket_connector ? Number(viewData.websocket_connector) : null,
                  campaign_id: viewData.campaign_id ?? null,
                  measures: typeof viewData.measures === 'string' ? viewData.measures : JSON.stringify(viewData.measures || {}),
                  is_default: false,
                  folder_id: importTargetFolder ? Number(importTargetFolder) : null,
                },
              },
            });
            message.success('View imported successfully!');
          }
        } else {
          throw new Error('Invalid view JSON format');
        }
      } catch (err: any) {
        message.error('Import failed: ' + err.message);
      } finally {
        if (importViewFileInputRef.current)
          importViewFileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleDeleteFolder = async (record: any) => {
    try {
      const confirmed = await Swal.fire({
        title: 'Delete Folder?',
        text: 'Are you sure you want to delete this folder? All views inside will be moved to the root level.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: activeColor,
        cancelButtonColor: '#d33',
        confirmButtonText: 'Yes, delete it!',
        reverseButtons: true,
      });

      if (confirmed.isConfirmed) {
        const folderId = parseInt(record.key.replace('folder_', ''), 10);
        deleteFolder({ variables: { id: folderId } });
      }
    } catch (err: any) {
      message.error('Failed to delete folder');
    }
  };
  const handleExportView = (record: any) => {
    try {
      const viewData = {
        name: record.name,
        description: record.description,
        type_of_view: record.typeOfView,
        type_of_data: record.typeOfData,
        websocket_connector: record.raw.websocket_connector,
        campaign_id: record.raw.campaign_id,
        measures: record.raw.measures,
        is_default: record.raw.is_default,
      };

      const exportData = {
        type: 'custom_view',
        exportedAt: new Date().toISOString(),
        view: viewData,
      };

      const blob = new Blob([JSON.stringify(exportData, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `view_${record.name.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      message.success('Folder exported successfully!');
    } catch (err: any) {
      message.error('Export failed: ' + err.message);
    }
  };

  const handleExportFolder = (record: any) => {
    try {
      const fullRecord = dataSource.find((item: any) => item.key === record.key) || record;
      const folderData = {
        name: fullRecord.name,
        description: fullRecord.description,
      };

      const views = (fullRecord.children || []).map((child: any) => {
        const raw = child.raw || child;
        return {
          name: raw.name,
          description: raw.description,
          type_of_view: raw.type_of_view,
          type_of_data: raw.type_of_data,
          websocket_connector: raw.websocket_connector,
          campaign_id: raw.campaign_id,
          measures: raw.measures,
          is_default: raw.is_default,
        };
      });

      const exportData = {
        type: 'custom_views_bulk',
        exportedAt: new Date().toISOString(),
        folders: [
          {
            name: record.name,
            description: record.description,
            views: views,
          },
        ],
        views: [],
      };

      const blob = new Blob([JSON.stringify(exportData, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `folder_${record.name.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      message.success('Folder exported successfully!');
    } catch (err: any) {
      message.error('Export failed: ' + err.message);
    }
  };

  const handleBulkExport = () => {
    try {
      const foldersMap = new Map<string, any>();
      const rootViews: any[] = [];
      let totalExported = 0;

      dataSource.forEach((item: any) => {
        if (item.isFolder) {
          let hasSelectedChildren = false;
          const selectedChildren: any[] = [];
          const isFolderSelected = selectedRowKeys.includes(item.key);

          (item.children || []).forEach((child: any) => {
            if (isFolderSelected || selectedRowKeys.includes(child.key)) {
              selectedChildren.push(child);
              hasSelectedChildren = true;
            }
          });

          if (hasSelectedChildren) {
            foldersMap.set(item.key, {
              name: item.name,
              description: item.description,
              views: selectedChildren.map((child: any) => {
                const raw = child.raw || child;
                totalExported++;
                return {
                  name: raw.name,
                  description: raw.description,
                  type_of_view: raw.type_of_view,
                  type_of_data: raw.type_of_data,
                  websocket_connector: raw.websocket_connector,
                  campaign_id: raw.campaign_id,
                  measures: raw.measures,
                  is_default: raw.is_default,
                };
              }),
            });
          }
        } else {
          if (selectedRowKeys.includes(item.key)) {
            const raw = item.raw || item;
            totalExported++;
            rootViews.push({
              name: raw.name,
              description: raw.description,
              type_of_view: raw.type_of_view,
              type_of_data: raw.type_of_data,
              websocket_connector: raw.websocket_connector,
              campaign_id: raw.campaign_id,
              measures: raw.measures,
              is_default: raw.is_default,
            });
          }
        }
      });

      if (totalExported === 0) {
        message.warning('No views selected for export');
        return;
      }

      const exportData = {
        type: 'custom_views_bulk',
        exportedAt: new Date().toISOString(),
        folders: Array.from(foldersMap.values()),
        views: rootViews,
      };

      const blob = new Blob([JSON.stringify(exportData, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `views_bulk_export_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      message.success(`${totalExported} views exported successfully!`);
      setSelectedRowKeys([]);
    } catch (err: any) {
      message.error('Bulk export failed: ' + err.message);
    }
  };

  const handleDelete = async (record: any) => {
    const isFolder = record.isFolder;
    const folderId = isFolder ? parseInt(record.key.replace('folder_', ''), 10) : null;
    const childViews = isFolder ? (record.children || []) : [record];
    
    // Find all dashboards that map any of these views
    const dashboards = dashboardsData?.getCustomDashboards || [];
    const dashboardsToUpdate: any[] = [];
    
    dashboards.forEach((db: any) => {
      if (!db.widgets) return;
      try {
        const widgetsObj = typeof db.widgets === 'string' ? JSON.parse(db.widgets) : db.widgets;
        if (widgetsObj && widgetsObj.mapping) {
          const mappingValues = Object.values(widgetsObj.mapping).map(String);
          const hasMappedView = childViews.some((child: any) => {
            const vId = String(child.key || child.id || '');
            const vName = String(child.name || '');
            return mappingValues.includes(vId) || mappingValues.includes(vName);
          });
          if (hasMappedView) dashboardsToUpdate.push(db);
        }
      } catch(e) {}
    });

    const recordName = record.name || 'this';
    const typeStr = isFolder ? 'folder' : 'view';
    
    let htmlText = `Do you want to delete "<b>${recordName}</b>" ${typeStr}?`;
    if (isFolder && childViews.length > 0) {
        htmlText = `Do you want to delete "<b>${recordName}</b>" folder and all ${childViews.length} view(s) inside it?`;
    }
    if (dashboardsToUpdate.length > 0) {
        htmlText += `<br/><br/><span style="color: #d33; font-weight: 500;">It is mapped to ${dashboardsToUpdate.length} dashboard(s). Deleting will remove it from those dashboards!</span>`;
    }

    const confirmed = await Swal.fire({
      title: 'Are you sure?',
      html: htmlText,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#004d40',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Yes, delete it!',
      reverseButtons: true,
      customClass: {
        container: 'swal2-container-high-zindex',
      },
      didOpen: () => {
        setTimeout(() => {
          const swalContainer = document.querySelector('.swal2-container-high-zindex') as HTMLElement;
          if (swalContainer) swalContainer.style.setProperty('z-index', '99999', 'important');
        }, 10);
      },
    });

    if (!confirmed.isConfirmed) return;

    // 1. Remove views from dashboards
    if (dashboardsToUpdate.length > 0) {
      for (const db of dashboardsToUpdate) {
        try {
          const widgetsObj = typeof db.widgets === 'string' ? JSON.parse(db.widgets) : db.widgets;
          if (widgetsObj && widgetsObj.mapping && widgetsObj.layout) {
            const keysToRemove: string[] = [];
            Object.entries(widgetsObj.mapping).forEach(([k, v]) => {
              const valStr = String(v);
              const shouldRemove = childViews.some((child: any) => {
                const vId = String(child.key || child.id || '');
                const vName = String(child.name || '');
                return valStr === vId || valStr === vName;
              });
              if (shouldRemove) keysToRemove.push(k);
            });
            
            keysToRemove.forEach(k => delete widgetsObj.mapping[k]);
            widgetsObj.layout = widgetsObj.layout.filter((l: any) => !keysToRemove.includes(l.i));
            
            await updateDashboard({
              variables: {
                id: db.id,
                input: {
                  workspace_id: Number(workspaceId),
                  name: db.name,
                  widgets: JSON.stringify(widgetsObj),
                }
              }
            });
          }
        } catch(e) {
          console.error('Failed to update dashboard:', e);
        }
      }
    }

    // 2. Delete the views
    if (isFolder) {
      for (const child of childViews) {
        try {
          await deleteView({ variables: { id: parseInt(child.key, 10) } });
        } catch (err) {
          console.error('Failed to delete child view:', child.key, err);
        }
      }
      // 3. Delete folder
      deleteFolder({ variables: { id: folderId } });
    } else {
      deleteView({ variables: { id: parseInt(record.key || record.id, 10) } });
    }
  };

  const handleCloneFolderClick = (record: any) => {
    // Look up the full folder data including children, as displayData strips children
    const fullRecord = dataSource.find((item: any) => item.key === record.key) || record;
    setFolderToClone(fullRecord);
    cloneFolderForm.setFieldsValue({
      name: `${fullRecord.name} (copy)`,
      description: fullRecord.description,
    });
    setCloneFolderModalVisible(true);
  };

  const handleCloneFolderSubmit = async (values: any) => {
    if (!folderToClone) return;

    try {
      // Step 1: Create the new folder (suppress the default onCompleted
      // side-effects by overriding them; we show our own success at the end).
      const folderRes = await createFolder({
        variables: {
          input: {
            workspace_id: Number(workspaceId),
            name: values.name?.trim(),
            description: values.description || '',
          },
        },
        // Override default onCompleted so "Folder created successfully" toast
        // and modal-close side effects don't fire during a folder copy.
        onCompleted: undefined,
        refetchQueries: [],   // we will refetch everything at the end
      });
      const newFolderId = folderRes.data?.createViewFolder?.id;
      if (
        newFolderId &&
        folderToClone.children &&
        Array.isArray(folderToClone.children) &&
        folderToClone.children.length > 0
      ) {
        // Step 2: Copy all child views in parallel, suppressing per-view
        // onCompleted toasts so only one success message appears at the end.
        await Promise.all(
          folderToClone.children.map((child: any) => {
            const raw = child.raw || child;
            return createView({
              variables: {
                input: {
                  workspace_id: Number(workspaceId),
                  name: `${raw.name} (copy)`,
                  description: raw.description || '',
                  type_of_view: raw.type_of_view || '',
                  type_of_data: raw.type_of_data || '',
                  websocket_connector: raw.websocket_connector
                    ? Number(raw.websocket_connector)
                    : null,
                  campaign_id: raw.campaign_id ?? null,
                  measures:
                    typeof raw.measures === 'string'
                      ? raw.measures
                      : JSON.stringify(raw.measures || {}),
                  is_default: false,
                  folder_id: newFolderId,
                },
              },
              // Suppress the default "View cloned successfully!" toast and
              // modal-reset for each individual view during bulk copy.
              onCompleted: undefined,
              refetchQueries: [],   // bulk-refetch below
            });
          }),
        );
      }

      // Step 3: Refetch both folder list and views so the new folder with its
      // copied views appears immediately in the table.
      await apolloClient.refetchQueries({
        include: [GET_VIEW_FOLDERS, GET_CUSTOM_VIEWS],
      });

      message.success('Folder copied successfully!');
      setCloneFolderModalVisible(false);
      setFolderToClone(null);
      cloneFolderForm.resetFields();
    } catch (err: any) {
      message.error('Failed to copy folder: ' + err.message);
    }
  };


  const handleCloneViewClick = (record: any) => {
    setViewToClone(record);
    cloneViewForm.setFieldsValue({
      name: `${record.name} (copy)`,
      description: record.description,
    });
    setCloneViewModalVisible(true);
  };

  const handleCloneViewSubmit = (values: any) => {
    if (!viewToClone?.raw) return;

    const raw = viewToClone.raw;
    createView({
      variables: {
        input: {
          workspace_id: Number(workspaceId),
          name: values.name?.trim(),
          description: values.description,
          type_of_view: raw.type_of_view,
          type_of_data: raw.type_of_data,
          websocket_connector: raw.websocket_connector
            ? Number(raw.websocket_connector)
            : null,
          campaign_id: raw.campaign_id ?? null,
          measures:
            typeof raw.measures === 'string'
              ? raw.measures
              : JSON.stringify(raw.measures || {}),
          is_default: false,
        },
      },
    });
  };

  const customViews = viewsData?.getCustomViews || [];
  const viewFolders = viewFoldersData?.getViewFolders || [];

  const rawViews = customViews.map((view: any) => ({
    key: view.id.toString(),
    name: view.name,
    description: view.description,
    typeOfView: view.type_of_view,
    typeOfData: view.type_of_data,
    folder_id: view.folder_id,
    isFolder: false,
    isLocked: (view.is_default || isSeededView(view.name)) && !view.name?.endsWith('(Imported)') && !view.name?.endsWith('(copy)'),
    raw: view,
  }));

  const groupedDataSource = viewFolders.map(
    (folder: any, index: number, self: any[]) => {
      const isFirstOfItsName =
        self.findIndex((f) => f.name === folder.name) === index;
      const isLockedFolder =
        isFirstOfItsName &&
        !folder.name?.endsWith('(Imported)') &&
        !folder.name?.endsWith('(copy)') &&
        (folder.name?.toLowerCase() === 'def_view_manager' ||
          folder.name?.toLowerCase().startsWith('def_') ||
          folder.name?.toLowerCase().startsWith('default_'));
      return {
        key: `folder_${folder.id}`,
        name: folder.name,
        description: folder.description,
        isFolder: true,
        isLocked: isLockedFolder,
        children: rawViews
          .filter((v: any) => Number(v.folder_id) === Number(folder.id))
          .map((v: any) => ({
            ...v,
            // Views manage their own locked state; they do not inherit from parent folder lock
            isLocked: v.isLocked,
          })),
      };
    },
  );

  const uncategorizedViews = rawViews.filter((v: any) => !v.folder_id);

  let dataSource = [...groupedDataSource, ...uncategorizedViews];

  React.useEffect(() => {
    if (
      !viewsLoading &&
      !foldersLoading &&
      dataSource.length > 0 &&
      !hasSetDefaultExpanded
    ) {
      const keysToExpand = dataSource
        .filter(
          (item: any) =>
            item.isFolder && item.children && item.children.length <= 3,
        )
        .map((item: any) => item.key);
      setExpandedRowKeys(keysToExpand);
      setHasSetDefaultExpanded(true);
    }
  }, [dataSource, viewsLoading, foldersLoading, hasSetDefaultExpanded]);

  // Removed automatic empty folder hiding

  const columns = [
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
      className: 'font-medium',
      render: (text: string, record: any) => {
        if (record.isFolder) {
          const childrenCount = record.children ? record.children.length : 0;
          return (
            <div
              className='inline-flex items-center gap-2 align-middle cursor-pointer'
              onClick={() => {
                const fId = parseInt(record.key.replace('folder_', ''), 10) || record.id;
                setCurrentFolderId(fId);
              }}
            >
              <Folder className='w-5 h-5 text-blue-500' />
              <span className='text-gray-800 font-medium'>{text}</span>
              {childrenCount > 3 && (
                <span className='text-gray-400 text-sm'>({childrenCount})</span>
              )}
            </div>
          );
        }
        return (
          <div className='inline-flex items-center gap-2 align-middle'>
            <BiLayout className='w-4 h-4 text-gray-400' />
            <span
              className={`text-blue-600 hover:text-blue-800 ${canUpdateView || record.isLocked ? 'cursor-pointer hover:underline' : 'cursor-default'}`}
              onClick={() => {
                if (canUpdateView || record.isLocked) {
                  let url = routes.analyticsViewEditStandalone?.replace(
                    ':viewId',
                    record.key.toString(),
                  ) || '';
                  if (record.isLocked) {
                    url += '?locked=true';
                  }
                  navigate(url);
                }
              }}
            >
              {text}
            </span>
          </div>
        );
      },
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
      width: '35%',
      render: (text: string) => (
        <div className='line-clamp-2 text-gray-500' title={text}>
          {text}
        </div>
      ),
    },
    {
      title: 'Type of View',
      dataIndex: 'typeOfView',
      key: 'typeOfView',
    },
    {
      title: 'Type of Data',
      dataIndex: 'typeOfData',
      key: 'typeOfData',
    },
    {
      title: 'ACTIONS',
      key: 'actions',
      align: 'center' as const,
      render: (_: any, record: any) => {
        const items: MenuProps['items'] = [];

        if (canDeleteView) {
          items.push({
            key: 'delete',
            icon: <Trash2 className='text-red-500! w-4 h-4' />,
            label: 'Delete',
            onClick: (e) => {
              e.domEvent.stopPropagation();
              handleDelete(record);
            },
          });
        }

        if (record.isFolder) {
          if (canCreateView) {
            items.push({
              key: 'copy',
              icon: <Copy className='text-blue-500 w-4 h-4' />,
              label: 'Copy Folder',
              onClick: (e) => {
                e.domEvent.stopPropagation();
                handleCloneFolderClick(record);
              },
            });
          }
          if (canUpdateView && !record.isLocked) {
            items.push({
              key: 'edit',
              icon: <Pencil className='text-blue-500 w-4 h-4' />,
              label: 'Edit Folder',
              onClick: (e) => {
                e.domEvent.stopPropagation();
                setEditingFolder(record);
                folderForm.setFieldsValue({
                  name: record.name,
                  description: record.description,
                });
                setCreateFolderModalVisible(true);
              },
            });
          }

          const isHidden = hiddenFolders.includes(
            parseInt(record.key.replace('folder_', ''), 10),
          );
          items.push({
            key: 'hide',
            icon: isHidden ? (
              <EyeOff className='text-gray-400 w-4 h-4' />
            ) : (
              <Eye className='text-blue-500 w-4 h-4' />
            ),
            label: isHidden ? 'Unhide Folder' : 'Hide Folder',
            onClick: (e) => {
              e.domEvent.stopPropagation();
              toggleHideFolder(parseInt(record.key.replace('folder_', ''), 10));
            },
          });

          items.push({
            key: 'export',
            icon: <DownloadCloud className='text-slate-500 w-4 h-4' />,
            label: 'Export Folder',
            onClick: (e) => {
              e.domEvent.stopPropagation();
              handleExportFolder(record);
            },
          });
        } else {
          if (canUpdateView && !record.isLocked) {
            items.push({
              key: 'edit-view',
              icon: <Pencil className='text-blue-500 w-4 h-4' />,
              label: 'Edit View',
              onClick: (e) => {
                e.domEvent.stopPropagation();
                navigate(
                  routes.analyticsViewEditStandalone?.replace(':viewId', record.raw.id)
                );
              },
            });
          }
          if (canCreateView) {
            items.push({
              key: 'copy',
              icon: <Copy className='text-blue-500 w-4 h-4' />,
              label: 'Copy',
              onClick: (e) => {
                e.domEvent.stopPropagation();
                handleCloneViewClick(record);
              },
            });
          }

          items.push({
            key: 'export-view',
            icon: <DownloadCloud className='text-slate-500 w-4 h-4' />,
            label: 'Export View',
            onClick: (e) => {
              e.domEvent.stopPropagation();
              handleExportView(record);
            },
          });
        }

        return (
          <div
            className='flex items-center justify-center'
            onClick={(e) => e.stopPropagation()}
          >
            <Dropdown
              menu={{ items }}
              trigger={['click']}
              placement='bottomRight'
            >
              <Button
                type='text'
                icon={<MoreVertical className='w-4 h-4 text-gray-500' />}
              />
            </Dropdown>
          </div>
        );
      },
    },
  ];

  const displayData = currentFolderId 
    ? (dataSource.find((f: any) => parseInt(f.key.replace('folder_', ''), 10) === currentFolderId)?.children || [])
    : dataSource.map((item: any) => ({ ...item, children: undefined }));

  const filteredDataSource = displayData.filter((item: any) => {
    if (
      item.isFolder &&
      hiddenFolders.includes(parseInt(item.key.replace('folder_', ''), 10)) &&
      !showHiddenFolders
    ) {
      return false;
    }
    const matchesSearch =
      !searchText || item.name.toLowerCase().includes(searchText.toLowerCase());
    const matchesType =
      dataTypeFilter === 'All' || item.typeOfData === dataTypeFilter;
    let matchesGroup = true;
    if (groupFilter !== 'All') {
      if (item.typeOfData === 'Agent') {
        matchesGroup = agentGroups.includes(groupFilter);
      } else if (item.typeOfData === 'Skillset') {
        matchesGroup = skillGroups.includes(groupFilter);
      } else if (item.typeOfData === 'VDN') {
        matchesGroup = vdnGroups.includes(groupFilter);
      } else {
        matchesGroup = false;
      }
    }
    return matchesSearch && matchesType && matchesGroup;
  });

  const paginatedData = filteredDataSource.slice(
    (currentPage - 1) * pageSize,
    (currentPage - 1) * pageSize + pageSize,
  );

  return (
    <div className='py-4'>
      {notifContextHolder2}
      <div className='flex flex-wrap justify-between items-center mb-4 gap-3'>
        <div className='flex items-center gap-2 flex-wrap'>
          {currentFolderId && (
            <Button
              type='text'
              className='text-blue-600 font-bold px-0 mr-2'
              onClick={() => setCurrentFolderId(null)}
            >
              &larr; Back
            </Button>
          )}
          <CustomInput
            placeholder='Search'
            prefix={<Search className='text-gray-400 w-4 h-4' />}
            value={searchText}
            onChange={(e: any) => {
              setSearchText(e.target.value);
              setCurrentPage(1);
            }}
            allowClear
            className='w-[200px]! h-10! custom-input-height'
          />
          <Select
            value={dataTypeFilter}
            onChange={handleDataTypeChange}
            style={{ width: 140, height: 40 }}
            options={[
              { label: 'All Types', value: 'All' },
              { label: 'Agent', value: 'Agent' },
              { label: 'Skillset', value: 'Skillset' },
              { label: 'VDN', value: 'VDN' },
            ]}
            placeholder='Type of Data'
            showSearch
            optionFilterProp='label'
          />
          <Select
            value={groupFilter}
            onChange={(val) => {
              setGroupFilter(val);
              setCurrentPage(1);
            }}
            style={{ width: 160, height: 40 }}
            placeholder='Filter by Group'
            options={[
              { label: 'All Groups', value: 'All' },
              ...groupOptions.map((g: string) => ({ label: g, value: g })),
            ]}
          />
          {(dataTypeFilter !== 'All' || groupFilter !== 'All') && (
            <Button
              type='text'
              className='text-blue-500 flex items-center gap-1'
              onClick={() => {
                setDataTypeFilter('All');
                setGroupFilter('All');
                setCurrentPage(1);
              }}
            >
              <Filter className='w-4 h-4' /> Clear Filters
            </Button>
          )}
        </div>
        <div className='flex flex-wrap items-center gap-4'>
          {canCreateView && (
            <>
              {selectedRowKeys.length > 0 && (
                <Button
                  className='flex items-center justify-center h-10 px-4 gap-1'
                  style={{
                    backgroundColor: '#f8fafc',
                    color: '#475569',
                    borderColor: '#cbd5e1',
                  }}
                  onClick={handleBulkExport}
                >
                  <DownloadCloud className='w-4 h-4' /> Export Selected (
                  {selectedRowKeys.length})
                </Button>
              )}
              {!currentFolderId && (
                <>
                  <Button
                    className='flex items-center justify-center h-10 px-4'
                    style={{
                      backgroundColor: activeColor,
                      color: '#fff',
                      borderColor: activeColor,
                    }}
                    onClick={() => {
                      setEditingFolder(null);
                      folderForm.resetFields();
                      setCreateFolderModalVisible(true);
                    }}
                  >
                    Create Folder
                  </Button>
                  <Button
                    className='flex items-center justify-center h-10 px-4 gap-1'
                    style={{
                      backgroundColor: activeColor,
                      color: '#fff',
                      borderColor: activeColor,
                    }}
                    onClick={() => {
                      setImportTargetFolder(currentFolderId ? currentFolderId.toString() : null);
                      importViewFileInputRef.current?.click();
                    }}
                  >
                    <UploadCloud className='w-4 h-4' /> Import View
                  </Button>
                </>
              )}
              {currentFolderId && (
                <Button
                  className='flex items-center justify-center h-10 px-4'
                  style={{
                    backgroundColor: activeColor,
                    color: '#fff',
                    borderColor: activeColor,
                  }}
                  onClick={() => {
                    navigate(routes.analyticsViewCreateStandalone, { state: { folderId: currentFolderId } });
                  }}
                >
                  Create View
                </Button>
              )}
              {currentFolderId && (
                <Button
                  className='flex items-center justify-center h-10 px-4 gap-1'
                  style={{
                    backgroundColor: activeColor,
                    color: '#fff',
                    borderColor: activeColor,
                  }}
                  onClick={() => {
                    setImportTargetFolder(currentFolderId ? currentFolderId.toString() : null);
                    importViewFileInputRef.current?.click();
                  }}
                >
                  <UploadCloud className='w-4 h-4' /> Import View
                </Button>
              )}
            </>
          )}
          <Button
            type='text'
            className={`flex items-center gap-1 ${showHiddenFolders ? 'text-blue-600 font-medium' : 'text-gray-500'}`}
            onClick={() => setShowHiddenFolders(!showHiddenFolders)}
          >
            {showHiddenFolders ? (
              <Eye className='w-4 h-4' />
            ) : (
              <EyeOff className='w-4 h-4' />
            )}{' '}
            Show Hidden
          </Button>
          {false && (
            <div className='flex items-center gap-1 ml-4'>
              <Input
                placeholder='wss://demo.example.com/ws'
                className='h-10'
                style={{ width: '220px' }}
                value={tempWsUrl}
                onChange={(e) => setTempWsUrl(e.target.value)}
              />
              <Button
                className='h-10 bg-primary'
                type='primary'
                onClick={() => {
                  if (tempWsUrl && typeof window !== 'undefined') {
                    window.localStorage.setItem('superadminWsUrl', tempWsUrl);
                    message.success('WebSocket URL Saved!');
                  }
                }}
              >
                Connect
              </Button>
            </div>
          )}
        </div>
      </div>
      <DndProvider backend={HTML5Backend}>
        <Table
          rowSelection={{
            selectedRowKeys,
            onChange: setSelectedRowKeys,
            columnWidth: 80,
          }}
          dataSource={paginatedData}
          columns={columns}
          pagination={false}
          size='middle'
          loading={viewsLoading || foldersLoading}
          expandable={{
            expandIcon: () => null,
            expandedRowKeys: expandedRowKeys,
            onExpandedRowsChange: (keys) => setExpandedRowKeys(keys),
          }}
          components={{
            body: {
              row: (props: any) => {
                const flattenedData = dataSource.reduce(
                  (acc: any[], curr: any) => {
                    acc.push(curr);
                    if (curr.children) {
                      acc.push(...curr.children);
                    }
                    return acc;
                  },
                  [],
                );

                return (
                  <DraggableViewBodyRow
                    {...props}
                    record={flattenedData.find(
                      (r: any) => r.key === props['data-row-key'],
                    )}
                    moveView={handleMoveView}
                  />
                );
              },
            },
          }}
          rowClassName={(record) =>
            record.isFolder
              ? 'bg-gray-100 hover:bg-gray-100'
              : 'hover:bg-blue-50'
          }
        />
      </DndProvider>
      <PaginationHandler
        currentPage={currentPage}
        totalRecords={filteredDataSource.length}
        pageSize={pageSize}
        onPageChange={(page: number, newPageSize: number) => {
          setCurrentPage(page);
          setPageSize(newPageSize);
        }}
        pageSizeOptions={['10', '20', '30', '50', '100']}
      />

      <Modal
        title='Clone view'
        width={400}
        onCancel={() => {
          setCloneViewModalVisible(false);
          setViewToClone(null);
        }}
        open={cloneViewModalVisible}
        footer={
          <Space>
            <Button
              onClick={() => {
                setCloneViewModalVisible(false);
                setViewToClone(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type='primary'
              className='bg-blue-600'
              onClick={() => cloneViewForm.submit()}
              loading={isCloningView}
            >
              Save
            </Button>
          </Space>
        }
      >
        <Form
          form={cloneViewForm}
          layout='vertical'
          onFinish={handleCloneViewSubmit}
        >
          <Form.Item
            label={
              <span className='font-medium text-gray-700'>
                Name <span className='text-red-500'>*</span>
              </span>
            }
            name='name'
            rules={[{ required: true, message: 'Please input the new name!' }]}
            required={false}
          >
            <Input placeholder='Name' />
          </Form.Item>
          <Form.Item
            label={
              <span className='font-medium text-gray-700'>
                Description <span className='text-red-500'>*</span>
              </span>
            }
            name='description'
            rules={[
              { required: true, message: 'Please input the new description!' },
            ]}
            required={false}
          >
            <Input.TextArea placeholder='Description' rows={4} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title='Clone Folder'
        width={400}
        onCancel={() => {
          setCloneFolderModalVisible(false);
          setFolderToClone(null);
        }}
        open={cloneFolderModalVisible}
        footer={
          <Space>
            <Button
              onClick={() => {
                setCloneFolderModalVisible(false);
                setFolderToClone(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type='primary'
              className='bg-blue-600'
              onClick={() => cloneFolderForm.submit()}
            >
              Save
            </Button>
          </Space>
        }
      >
        <Form
          form={cloneFolderForm}
          layout='vertical'
          onFinish={handleCloneFolderSubmit}
        >
          <Form.Item
            label={
              <span className='font-medium text-gray-700'>
                Name <span className='text-red-500'>*</span>
              </span>
            }
            name='name'
            rules={[
              { required: true, message: 'Please input the new folder name!' },
            ]}
            required={false}
          >
            <Input placeholder='Enter folder name' />
          </Form.Item>
          <Form.Item label='Description' name='description'>
            <Input.TextArea
              placeholder='Enter description (optional)'
              rows={3}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={editingFolder ? 'Edit Folder' : 'Create Folder'}
        open={createFolderModalVisible}
        onCancel={() => {
          setCreateFolderModalVisible(false);
          setEditingFolder(null);
          folderForm.resetFields();
        }}
        onOk={() => folderForm.submit()}
      >
        <Form form={folderForm} layout='vertical' onFinish={handleFolderSubmit}>
          <Form.Item
            name='name'
            label={
              <span className='font-medium text-gray-700'>
                Folder Name <span className='text-red-500'>*</span>
              </span>
            }
            rules={[{ required: true, message: 'Please enter a folder name' }]}
            required={false}
          >
            <Input placeholder='Enter folder name' />
          </Form.Item>
          <Form.Item name='description' label='Description'>
            <Input.TextArea
              placeholder='Enter description (optional)'
              rows={3}
            />
          </Form.Item>
        </Form>
      </Modal>

      <input
        type='file'
        ref={importViewFileInputRef}
        style={{ display: 'none' }}
        accept='.json'
        onChange={handleImportViewFile}
      />
    </div>
  );
};

export const ViewManagerPage: React.FC = () => {
  const workspaceId = '0';
  const { checkPermission } = usePermission(); const isSuperAdmin = false;

  return (
    <div className='page-wrapper'>
      <div className='content'>
        <div className='p-0! flex justify-between items-start w-full'>
          <CommonBreadcrumb
            data={[
              { title: 'Analytics' },
              { title: 'View Manager' },
            ]}
            title='View Manager'
          />
        </div>

      <Card className='rounded-lg border p-0 dark:border-gray-700 shadow-sm w-full'>
        {/* <ViewManagerTab /> */}
      </Card>
    </div>
    </div>
  );
};

const AnalyticsDashboardPage: React.FC = () => {
  const workspaceId = '0';
  const { checkPermission } = usePermission(); const isSuperAdmin = false;
  const [currentFolderName, setCurrentFolderName] = useState<string | null>(null);

  return (
    <div className='page-wrapper'>
      <div className='content'>
      <div className='p-0! flex justify-between items-start w-full'>
        <CommonBreadcrumb
          data={[
            { title: 'Analytics' },
            currentFolderName 
              ? { title: 'Dashboard', link: routes.analyticsDashboardList }
              : { title: 'Dashboard' },
            ...(currentFolderName ? [{ title: currentFolderName }] : [])
          ]}
          title={currentFolderName ? currentFolderName : 'Dashboard'}
        />
      </div>

      <Card className='rounded-lg border p-0 dark:border-gray-700 shadow-sm w-full'>
        {/* <DashboardManagerTab onFolderChange={setCurrentFolderName} /> */}
      </Card>
    </div>
    </div>
  );
};

export default AnalyticsDashboardPage;
