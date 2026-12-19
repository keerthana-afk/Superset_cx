import { useState } from "react";
import { Button, Input, Modal } from "antd";

/** Wrapper class the custom CSS is scoped to, so it never leaks into the rest of the app. */
export const DASH_SCOPE = "bi-dash-scope";

/** Applies a dashboard's custom CSS inside `.bi-dash-scope` (CSS nesting). */
export function DashboardCss({ css }: { css?: string | null }) {
  const text = (css || "").replace(/<\/?style/gi, "").replace(/@import[^;]*;?/gi, "").trim();
  if (!text) return null;
  return <style>{`.bi-studio .${DASH_SCOPE} {\n${text}\n}`}</style>;
}

const CLASSES: [string, string][] = [
  [".bi-report-tabs", "Main tab bar"],
  [".bi-sub-tabs", "Sub-tab bar"],
  [".bi-filter-bar", "Dashboard filter bar"],
  [".bi-widget", "Each chart / text card"],
  [".bi-widget-header", "Card title row"],
  [".bi-widget-body", "Card content"],
  [".bi-table", "Table charts"],
];

const EXAMPLE = `/* Main tabs */
.bi-report-tabs > .ant-tabs-nav .ant-tabs-tab { font-size: 15px; padding: 12px 6px; }
.bi-report-tabs .ant-tabs-tab-active .ant-tabs-tab-btn { color: #ea7600; }
.bi-report-tabs .ant-tabs-ink-bar { background: #ea7600; }

/* Sub-tabs */
.bi-sub-tabs > .ant-tabs-nav { margin-top: 10px; }

/* Chart cards: coloured left border */
.bi-widget { border-left: 6px solid #0f5132; }
.bi-widget-header { font-size: 16px; }

/* Tables */
.bi-table .ant-table-thead > tr > th { background: #f8fafc; font-size: 12px; }
`;

export function DashboardCssModal({ value, onClose, onSave }: {
  value: string;
  onClose: () => void;
  onSave: (css: string) => void;
}) {
  const [css, setCss] = useState(value);
  return (
    <Modal open width={760} title="Dashboard CSS" onCancel={onClose} onOk={() => onSave(css)} okText="Apply">
      <p className="text-sm text-gray-500 mb-2">
        Styles apply to this dashboard only. Write normal CSS rules; they are scoped to the dashboard automatically.
      </p>
      <div className="grid gap-x-4 gap-y-1 mb-3 text-xs" style={{ gridTemplateColumns: "auto 1fr" }}>
        {CLASSES.map(([cls, label]) => (
          <div key={cls} className="contents">
            <code>{cls}</code>
            <span className="text-gray-500">{label}</span>
          </div>
        ))}
      </div>
      <Input.TextArea
        aria-label="Dashboard CSS"
        value={css}
        onChange={(e) => setCss(e.target.value)}
        rows={16}
        spellCheck={false}
        style={{ fontFamily: "monospace", fontSize: 12 }}
        placeholder=".bi-widget { border-left: 6px solid #0f5132; }"
      />
      <div className="flex gap-2 mt-2">
        <Button size="small" onClick={() => setCss((c) => (c.trim() ? `${c.trim()}\n\n${EXAMPLE}` : EXAMPLE))}>Insert example</Button>
        <Button size="small" danger disabled={!css} onClick={() => setCss("")}>Clear</Button>
      </div>
    </Modal>
  );
}
