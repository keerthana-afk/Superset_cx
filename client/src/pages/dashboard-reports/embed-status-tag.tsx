import { Tag, Tooltip } from "antd";

/**
 * Superset embed status (as of the last Sync / Save):
 *  - Active      : embedding on + at least one allowed domain → users can open it
 *  - No domains  : embedding on but empty list → blocked (would allow any origin)
 *  - Not active  : embedding off in Superset → blocked until an admin saves domains
 * Grafana dashboards are not governed by Superset embedding → nothing rendered.
 */
export const isEmbedActive = (d: any) => d?.source !== "superset" || Boolean(d?.embedding_enabled);

const EmbedStatusTag = ({ dashboard, compact = false }: { dashboard: any; compact?: boolean }) => {
  if (!dashboard || dashboard.source !== "superset") return null;
  const status = dashboard.embedding_ready
    ? { color: "green", label: "Active", tip: "Embedding active with allowed domains" }
    : dashboard.embedding_enabled
      ? { color: "orange", label: "No domains", tip: "Embedding on but no allowed domains — blocked" }
      : { color: "red", label: "Not active", tip: "Embedding not active in Superset — blocked" };
  return (
    <Tooltip title={status.tip}>
      <Tag color={status.color} className={`m-0 flex-shrink-0 ${compact ? "fs-10 px-1" : "fs-12"}`}>
        {status.label}
      </Tag>
    </Tooltip>
  );
};

export default EmbedStatusTag;
