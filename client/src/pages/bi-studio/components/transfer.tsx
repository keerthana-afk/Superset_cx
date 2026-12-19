/**
 * Import / export of BI assets (Superset ZIP bundles), shared by the
 * Dashboards, Charts, Datasets and Data Sources tabs of BI Studio.
 */
import { useState } from "react";
import { useMutation } from "@apollo/client";
import { Alert, Button, Checkbox, Input, Modal, Upload, message } from "antd";
import { BI_EXPORT_ASSETS, BI_IMPORT_ASSETS } from "../../../core/data/queries/bi-studio";
import { gqlError } from "../studio-shell";

export type AssetKind = "dashboard" | "chart" | "dataset" | "database";

const LABEL: Record<AssetKind, { one: string; many: string; includes: string }> = {
  dashboard: { one: "dashboard", many: "dashboards", includes: "Includes their charts, datasets and data source connections." },
  chart: { one: "chart", many: "charts", includes: "Includes their datasets and data source connections." },
  dataset: { one: "dataset", many: "datasets", includes: "Includes their data source connections." },
  database: { one: "data source", many: "data sources", includes: "Passwords are not included in the file." },
};

function downloadBase64(base64: string, filename: string, type = "application/zip") {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const readAsBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

/** Export button: exports the given ids as one ZIP. Renders as an icon when `iconOnly`. */
export function ExportButton({
  kind,
  ids,
  iconOnly,
  label,
}: {
  kind: AssetKind;
  ids: number[];
  iconOnly?: boolean;
  label?: string;
}) {
  const [exportAssets, { loading }] = useMutation(BI_EXPORT_ASSETS);
  const run = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!ids.length) return;
    try {
      const res = await exportAssets({ variables: { kind, ids } });
      const file = res.data?.biExportAssets;
      downloadBase64(file.base64, file.filename, file.contentType);
      message.success(`Exported ${ids.length} ${ids.length === 1 ? LABEL[kind].one : LABEL[kind].many}`);
    } catch (err) {
      message.error(gqlError(err));
    }
  };
  if (iconOnly) {
    return <Button size="small" type="text" title={`Export ${LABEL[kind].one}`} loading={loading} icon={<i className="ti ti-download" />} onClick={run} />;
  }
  return (
    <Button icon={<i className="ti ti-download" />} loading={loading} disabled={!ids.length} onClick={run} title={LABEL[kind].includes}>
      {label || (ids.length ? `Export (${ids.length})` : "Export")}
    </Button>
  );
}

/** Import button + dialog. Calls onDone() after a successful import. */
export function ImportButton({ kind, onDone }: { kind: AssetKind; onDone?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button icon={<i className="ti ti-upload" />} onClick={() => setOpen(true)}>
        Import
      </Button>
      {open && (
        <ImportModal
          kind={kind}
          onClose={(imported) => {
            setOpen(false);
            if (imported) onDone?.();
          }}
        />
      )}
    </>
  );
}

function ImportModal({ kind, onClose }: { kind: AssetKind; onClose: (imported: boolean) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [overwrite, setOverwrite] = useState(false);
  const [needsPasswords, setNeedsPasswords] = useState<string[]>([]);
  const [passwords, setPasswords] = useState<Record<string, string>>({});
  const [result, setResult] = useState<any>(null);
  const [importAssets, { loading }] = useMutation(BI_IMPORT_ASSETS);

  const run = async () => {
    if (!file) return;
    setResult(null);
    try {
      const base64 = await readAsBase64(file);
      const res = await importAssets({ variables: { kind, input: { base64, filename: file.name, overwrite, passwords } } });
      const r = res.data?.biImportAssets;
      if (r?.ok) {
        message.success(`Imported ${file.name}`);
        onClose(true);
        return;
      }
      if (r?.needsPasswords?.length) setNeedsPasswords(r.needsPasswords);
      setResult(r);
    } catch (err) {
      setResult({ ok: false, message: gqlError(err) });
    }
  };

  const missing = needsPasswords.some((f) => !passwords[f]);

  return (
    <Modal
      open
      title={`Import ${LABEL[kind].many}`}
      onCancel={() => onClose(false)}
      okText="Import"
      okButtonProps={{ disabled: !file || missing, loading }}
      onOk={run}
      destroyOnClose
    >
      <div className="text-sm text-gray-500 mb-3">
        Choose a ZIP file exported from BI Studio (or Superset). {kind !== "database" && LABEL[kind].includes.replace("Includes their", "Any")}
        {kind !== "database" && " inside it are imported too."}
      </div>
      <Upload.Dragger
        accept=".zip,application/zip"
        maxCount={1}
        beforeUpload={(f) => {
          setFile(f);
          setResult(null);
          setNeedsPasswords([]);
          setPasswords({});
          return false;
        }}
        onRemove={() => {
          setFile(null);
          setResult(null);
          setNeedsPasswords([]);
        }}
        fileList={file ? [{ uid: "1", name: file.name, status: "done" } as any] : []}
      >
        <p className="ant-upload-drag-icon">
          <i className="ti ti-file-zip" style={{ fontSize: 36, color: "var(--primary-color)" }} />
        </p>
        <p className="ant-upload-text">Click or drag a ZIP file here</p>
      </Upload.Dragger>

      <Checkbox className="mt-3" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)}>
        Overwrite existing items with the same name
      </Checkbox>

      {needsPasswords.length > 0 && (
        <div className="mt-3">
          <div className="font-medium mb-1">Data source passwords</div>
          <div className="text-xs text-gray-500 mb-2">Passwords are never stored in export files. Enter them to recreate these connections.</div>
          {needsPasswords.map((f) => (
            <div key={f} className="mb-2">
              <div className="text-xs mb-1">{f.replace(/^databases\//, "").replace(/\.ya?ml$/i, "").replace(/_/g, " ")}</div>
              <Input.Password value={passwords[f] || ""} onChange={(e) => setPasswords((p) => ({ ...p, [f]: e.target.value }))} placeholder="Password" />
            </div>
          ))}
        </div>
      )}

      {result && !result.ok && (
        <Alert
          className="mt-3"
          type={result.needsPasswords?.length ? "warning" : "error"}
          showIcon
          message={result.message}
          description={
            !result.needsPasswords?.length && result.issues?.length ? (
              <ul className="mb-0 ps-3 text-xs">
                {result.issues.slice(0, 8).map((i: any) => (
                  <li key={i.file}>
                    <b>{i.file}</b>: {i.message}
                  </li>
                ))}
              </ul>
            ) : undefined
          }
        />
      )}
    </Modal>
  );
}
