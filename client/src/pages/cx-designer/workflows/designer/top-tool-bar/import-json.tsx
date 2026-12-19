import { useCallback } from "react";
import Swal from "sweetalert2";
import { toast } from "react-toastify";
import JSZip from "jszip";

interface UseImportJsonProps {
  flow_id: string | number;
  version_id: string | number;
  nodes: any[];
  importWorkflowDraft: any;
  onImportComplete: (pages: any[], version_meta?: any) => void;
}

export const useImportJson = ({
  flow_id,
  version_id,
  nodes,
  importWorkflowDraft,
  onImportComplete,
}: UseImportJsonProps) => {
  const executeImport = useCallback(
    async (importData: any) => {
      try {
        const result = await importWorkflowDraft({
          variables: {
            flowId: Number(flow_id),
            versionId: Number(version_id),
            importData,
          },
        });

        if (result.data?.importWorkflowDraft?.success) {
          toast.success("Workflow imported successfully");
          onImportComplete(
            result.data.importWorkflowDraft.pages || [],
            result.data.importWorkflowDraft.version_meta,
          );
        } else {
          throw new Error(
            result.data?.importWorkflowDraft?.message || "Import failed",
          );
        }
      } catch (error: any) {
        console.error(error);
        toast.error("Import failed: " + error.message);
      }
    },
    [flow_id, version_id, importWorkflowDraft, onImportComplete],
  );

  const handleImport = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>, fileInputRef: any) => {
      const file = event.target.files?.[0];
      if (!file) return;

      const nonDefaultNodes = nodes.filter(
        (n) => n.type !== "start" && n.type !== "properties",
      );

      if (nonDefaultNodes.length > 0) {
        toast.warn("Import is only allowed on an empty canvas.");
        if (fileInputRef.current) fileInputRef.current.value = "";
        return;
      }

      try {
        let importData: any = null;

        if (file.name.endsWith(".zip")) {
          const zip = await JSZip.loadAsync(file);
          const rawFile =
            zip.file("raw.json") ||
            Object.values(zip.files).find(
              (f) => !f.dir && f.name.endsWith(".json"),
            );
          if (!rawFile) {
            throw new Error(
              "No JSON configuration file found inside ZIP archive.",
            );
          }
          const content = await rawFile.async("string");
          importData = JSON.parse(content);
        } else {
          const content = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target?.result as string);
            reader.onerror = (e) => reject(e);
            reader.readAsText(file);
          });
          importData = JSON.parse(content);
        }

        const result = await Swal.fire({
          title: "Are you sure to import the workflow?",
          icon: "info",
          showCancelButton: true,
          confirmButtonText: "Proceed",
          cancelButtonText: "Cancel",
        });

        if (result.isConfirmed) {
          Swal.fire({
            title: "Importing Workflow...",
            html: "Please wait while we process your workflow file.",
            allowOutsideClick: false,
            allowEscapeKey: false,
            didOpen: () => {
              Swal.showLoading();
            },
          });
          await executeImport(importData);
          Swal.close();
        }
      } catch (error: any) {
        toast.error("Failed to parse file for import: " + error.message);
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    },
    [nodes, executeImport],
  );

  return { handleImport };
};

export default useImportJson;
