import { useCallback, useEffect, useMemo, useState } from "react";
import { useLazyQuery, useMutation, useQuery } from "@apollo/client";
import {
  GET_WORKFLOW_FLOW,
  GET_WORKFLOW_CANVAS,
  GET_WORKFLOW_VERSIONS,
  PUBLISH_WORKFLOW_VERSION,
} from "../../../../core/data/queries/cx-designer/workflows";
import { toast } from "react-toastify";
import { useDispatch } from "react-redux";
import { disableLoader } from "../../../../utils/loader";
import { useNavigate, useParams } from "react-router-dom";
import { all_routes as routes } from "../../../../feature-module/router/all_routes";
import { setDataLayout as setHeaderCollapse } from "../../../../core/data/redux/themeSettingSlice";
import { toggleMiniSidebar } from "../../../../core/data/redux/sidebarSlice";
import App from "./App";

// App.tsx's version dropdown/lock-check reads `value`/`label` (the shape
// Agnocon's workFlowVersions query aliased server-side); COJ's
// GET_WORKFLOW_VERSIONS returns raw version_id/version_name instead, so we
// alias them here rather than changing the shared GraphQL schema.
const normalizeVersions = (rawVersions: any[]) =>
  (rawVersions || []).map((v: any) => {
    const name = v.version_name === "v1.0 Draft" ? "1.0" : v.version_name;
    return {
      ...v,
      version_name: name,
      value: v.version_id,
      label: name,
    };
  });

const WorkflowDesignerPage = () => {
  const [genericError, setGenericError] = useState(false);
  const dispatch = useDispatch();

  const { id, flow } = useParams();
  const navigate = useNavigate();

  const sessionVersionKey = `activeVersion_${id}_${flow}`;

  // Detect if the page was loaded via a reload/refresh operation
  const isReload = useMemo(() => {
    if (typeof window === "undefined") return false;
    try {
      const navs = window.performance?.getEntriesByType?.("navigation");
      return (navs?.[0] as any)?.type === "reload";
    } catch {
      return false;
    }
  }, []);

  // Retrieve stored version if reload, otherwise clear it on fresh navigations
  const initialVersionId = useMemo(() => {
    if (typeof window === "undefined") return null;
    if (isReload) {
      return sessionStorage.getItem(sessionVersionKey);
    } else {
      sessionStorage.removeItem(sessionVersionKey);
      return null;
    }
  }, [isReload, sessionVersionKey]);

  const [selectedVersionId, setSelectedVersionId] = useState<number | null>(
    initialVersionId ? Number(initialVersionId) : null,
  );

  const { data: versionsQueryData, refetch: refetchWorkflowVersions } =
    useQuery(GET_WORKFLOW_VERSIONS, {
      variables: {
        flowId: Number(flow),
      },
      fetchPolicy: "network-only",
      skip: !flow,
    });

  const workflowVersions = useMemo(() => {
    const rawData = versionsQueryData?.workflowVersions?.versions || [];
    return normalizeVersions(rawData);
  }, [versionsQueryData]);

  const { data: workflowEditorResponse, refetch: workflowEditorRefetch } =
    useQuery(GET_WORKFLOW_CANVAS, {
      variables: {
        flowId: Number(flow),
        versionId:
          selectedVersionId ||
          (initialVersionId ? Number(initialVersionId) : 0),
      },
      fetchPolicy: "network-only",
      onError: (error) => {
        console.error("Workflow Editor Query Error:", error);
        const graphQLError = error.graphQLErrors?.[0];
        const details: string = graphQLError?.extensions?.details as string;
        if (
          details?.includes("not found") ||
          error.message.includes("not found")
        ) {
          setGenericError(true);
        } else {
          setGenericError(true);
        }
      },
    });

  const {
    data: workflowResponse,
    loading,
    refetch,
  } = useQuery(GET_WORKFLOW_FLOW, {
    variables: {
      flowId: Number(flow),
    },
    fetchPolicy: "network-only",
    onError: (error) => {
      const graphQLError = error.graphQLErrors?.[0];
      const details: string = graphQLError?.extensions?.details as string;
      if (
        details?.includes("not found") ||
        error.message.includes("not found")
      ) {
        setGenericError(true);
      }
    },
  });

  const [updateVersionStatus] = useMutation(PUBLISH_WORKFLOW_VERSION, {
    fetchPolicy: "network-only",
    onCompleted: (data: any) => {
      toast.success(data?.publishWorkflowVersion?.message);
      refetch({
        flowId: Number(flow),
      });
      refetchWorkflowVersions({
        flowId: Number(flow),
      });
    },
  });

  useEffect(() => {
    refetch({
      offset: 0,
    });
  }, [refetch]);

  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    !loading && disableLoader();
  }, [loading]);

  const handleVersionChange = useCallback(
    (version: any) => {
      const vId = version?.value ? Number(version.value) : null;
      setSelectedVersionId(vId);
      if (vId) {
        sessionStorage.setItem(sessionVersionKey, vId.toString());
      } else {
        sessionStorage.removeItem(sessionVersionKey);
      }

      refetch({
        flowId: Number(flow),
      });
      workflowEditorRefetch({
        flowId: Number(flow),
        versionId: vId || 0,
      });
      refetchWorkflowVersions({
        flowId: Number(flow),
      });
    },
    [
      flow,
      refetch,
      workflowEditorRefetch,
      refetchWorkflowVersions,
      sessionVersionKey,
    ],
  );

  const handleVersionSave = useCallback(
    async (flow_id: any, version_id: any, flow_name?: string) => {
      if (flow_name) {
        navigate(
          routes.workflowDesigner
            ?.replace(":id", id as string)
            .replace(":flow", flow_name),
        );
        return;
      }
      // Refetch all three data sources so status updates immediately in the UI without reload
      await Promise.all([
        workflowEditorRefetch({
          flowId: Number(flow_id),
          versionId: Number(version_id),
        }),
        refetch({ flowId: Number(flow_id) }),
        refetchWorkflowVersions({ flowId: Number(flow_id) }),
      ]);
    },
    [id, navigate, workflowEditorRefetch, refetch, refetchWorkflowVersions],
  );

  const handleStatusChange = useCallback(
    async (status: any, is_current = false) => {
      await updateVersionStatus({
        variables: {
          versionId:
            workflowResponse?.workflowFlow?.current_version?.version_id,
        },
      });
    },
    [
      updateVersionStatus,
      workflowResponse?.workflowFlow?.flow_id,
      workflowResponse?.workflowFlow?.current_version?.version_id,
    ],
  );

  const activeVersion = useMemo(() => {
    if (selectedVersionId != null) {
      const found = workflowVersions?.find(
        (v: any) =>
          String(v.version_id) === String(selectedVersionId) ||
          String(v.value) === String(selectedVersionId),
      );
      if (found) return found;
      const currentVer = workflowResponse?.workflowFlow?.current_version;
      const isMatchCurrent =
        currentVer &&
        (String(currentVer.version_id) === String(selectedVersionId) ||
          String(currentVer.value) === String(selectedVersionId));
      return {
        version_id: Number(selectedVersionId),
        value: Number(selectedVersionId),
        version_name: `Version ${selectedVersionId}`,
        label: `Version ${selectedVersionId}`,
        status: isMatchCurrent ? currentVer?.status : "draft",
        is_current: isMatchCurrent ? currentVer?.is_current : false,
      };
    }
    return workflowResponse?.workflowFlow?.current_version;
  }, [
    selectedVersionId,
    workflowVersions,
    workflowResponse?.workflowFlow?.current_version,
  ]);

  const workflowEditorData = useMemo(() => {
    const canvas = workflowEditorResponse?.workflowCanvas;
    const flowData = workflowResponse?.workflowFlow;

    // Parse globals_json from the canvas globals — this is where languages, audio group,
    // global variables and session variables are stored after save/publish.
    const rawGlobalsJson = canvas?.globals?.globals_json;
    let versionMeta: any = {};
    if (rawGlobalsJson) {
      if (typeof rawGlobalsJson === "string") {
        try {
          versionMeta = JSON.parse(rawGlobalsJson);
        } catch {
          versionMeta = {};
        }
      } else if (typeof rawGlobalsJson === "object") {
        versionMeta = rawGlobalsJson;
      }
    }

    return {
      flow_id: flowData?.flow_id,
      flow_name: flowData?.flow_name,
      version_id:
        activeVersion?.version_id ||
        activeVersion?.value ||
        flowData?.current_version?.version_id,
      version_name:
        (activeVersion?.version_name ||
          activeVersion?.label ||
          flowData?.current_version?.version_name) === "v1.0 Draft"
          ? "1.0"
          : activeVersion?.version_name ||
            activeVersion?.label ||
            flowData?.current_version?.version_name,
      globals: canvas?.globals,
      version_meta: versionMeta,
      pages: canvas?.pages || [],
      status: activeVersion?.status || flowData?.status,
      is_current:
        activeVersion?.is_current ??
        flowData?.current_version?.is_current ??
        false,
      group_id: id,
      workflow_type_id: flowData?.workflow_type_id,
    };
  }, [
    id,
    activeVersion,
    workflowEditorResponse?.workflowCanvas,
    workflowResponse?.workflowFlow,
  ]);

  useEffect(() => {
    dispatch(setHeaderCollapse("mini"));
    return () => {
      dispatch(setHeaderCollapse("default"));
    };
  }, [dispatch]);

  if (genericError)
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-gray-50">
        <div className="p-6 bg-white rounded-lg shadow-lg max-w-md w-full">
          <h2 className="text-xl font-semibold text-red-600 mb-2">
            Error Loading Workflow
          </h2>
          <p className="text-gray-600 mb-4">
            We encountered an issue while loading the workflow details.
          </p>
          <div className="p-3 bg-red-50 text-red-700 rounded text-sm font-mono overflow-auto max-h-40 mb-4">
            {/* Access error from state if possible, or just generic message */}
            Check console for details, or database might be missing specific
            columns.
          </div>
          <button
            onClick={() => navigate(-1)}
            className="px-4 py-2 bg-gray-200 hover:bg-gray-300 rounded text-gray-800 transition-colors"
          >
            Go Back
          </button>
        </div>
      </div>
    );

  if (loading || !workflowEditorResponse?.workflowCanvas) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-gray-50">
        <div className="loading-spinner-wrapper">
          <div className="spinner-bar" />
        </div>
        <h2 className="text-xl font-semibold text-gray-700 mt-4">
          Preparing Designer...
        </h2>
        <p className="text-gray-500">
          Syncing your pages, nodes, and high-performance workflow engine.
        </p>
      </div>
    );
  }

  return (
    <div
      className="page-wrapper designer-page-wrapper h-screen"
      style={{ padding: 0 }}
    >
      <div
        className="content designer-content h-full"
        style={{ padding: 0, margin: 0 }}
      >
        <App
          data={workflowEditorData}
          versions={workflowVersions || []}
          onVersionChange={handleVersionChange}
          onStatusChange={handleStatusChange}
          onVersionSave={handleVersionSave}
        />
      </div>
    </div>
  );
};

export default WorkflowDesignerPage;
