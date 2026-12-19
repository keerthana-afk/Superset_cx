import React, { useState, useMemo, useCallback, useEffect } from "react";
import { useQuery, gql } from "@apollo/client";
import {
  Drawer,
  Table,
  Button,
  Tag,
  Select,
  Input,
  DatePicker,
  Radio,
  Modal,
  Tooltip,
} from "antd";
import {
  Eye,
  X,
  FileJson,
  ChevronDown,
  ChevronRight,
  Copy,
  Check,
  Phone,
  Milestone,
  ArrowLeft,
  TerminalSquare,
  RefreshCw,
  Sun,
  Moon,
} from "lucide-react";
import dayjs from "dayjs";
import { formatServerDateLocal, parseServerDate } from "../../../Utils/mocks";
import type { ColumnsType } from "antd/es/table";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";

interface IVRSessionResponse {
  General: {
    tenant: number;
    organisation: number;
    workspace: number;
    domain: string;
    freeSwitch_IPv4: string;
    freeswitch_host_name: string;
    service_type: string;
    cdr_version?: string;
    direction?: string;
  };
  Session: {
    ALegUUID: string;
    Start_Time: number;
    Answered_Time: number;
    End_Time: number;
    Duration: number;
    Session_ANI: string;
    Session_DNIS: string;
    From_URI: string;
    To_URI: string;
    caller_name?: string;
    call_status?: string;
    hangup_cause?: string;
    recording_enabled?: boolean;
    recording_path?: string;
    recording_id?: string;
    mos_score?: number;
  };
  Flow_Variables: Record<string, any>;
  IVR: {
    FlowName: string;
    FlowId: string;
    FlowVersion: string;
    Selected_Language: string;
    Menu_Tree: string[];
    Exit_Node: string | null;
    Exit_Reason: string | null;
    Transfer_Destination: string | null;
    Transfer_Destination_Name: string | null;
    Error_Reason: string | null;
  };
  service_legs?: any;
}

const mapIvrCdrToSessionResponse = (cdr: any): IVRSessionResponse => ({
  General: {
    tenant: parseInt(cdr.tenant) || 0,
    organisation: parseInt(cdr.organisation) || 0,
    workspace: parseInt(cdr.workspace) || 0,
    domain: cdr.domain || "",
    freeSwitch_IPv4: cdr.freeSwitch_IPv4 || "",
    freeswitch_host_name: cdr.freeswitch_host_name || "",
    service_type: cdr.service_type || "IVR",
    cdr_version: cdr.cdr_version || "",
    direction: cdr.direction || "",
  },
  Session: {
    ALegUUID: cdr.ALegUUID || "",
    Start_Time: parseInt(cdr.Start_Time) || 0,
    Answered_Time: parseInt(cdr.Answered_Time) || 0,
    End_Time: parseInt(cdr.End_Time) || 0,
    Duration: cdr.Duration || 0,
    Session_ANI: cdr.Session_ANI || "",
    Session_DNIS: cdr.Session_DNIS || "",
    From_URI: cdr.From_URI || "",
    To_URI: cdr.To_URI || "",
    caller_name: cdr.caller_name || "",
    call_status: cdr.call_status || "",
    hangup_cause: cdr.hangup_cause || "",
    recording_enabled: cdr.recording_enabled || false,
    recording_path: cdr.recording_path || "",
    recording_id: cdr.recording_id || "",
    mos_score: cdr.mos_score ? parseFloat(cdr.mos_score) : undefined,
  },
  Flow_Variables: cdr.Flow_Variables || {},
  IVR: {
    FlowName: cdr.FlowName || "",
    FlowId: cdr.FlowId || "",
    FlowVersion: cdr.FlowVersion || "",
    Selected_Language: cdr.Selected_Language || "",
    Menu_Tree: (() => {
      if (!cdr.Menu_Tree) return [];
      const raw = (cdr.Menu_Tree as string).trim();
      // New format: JSON array string  →  ["Start","GetSubscriber",...]
      if (raw.startsWith("[")) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed.map(String);
        } catch {
          // fall through to legacy comma-split
        }
      }
      // Legacy format: comma-separated plain string  →  Start,GetSubscriber,...
      return raw
        .split(",")
        .map((n: string) => n.trim())
        .filter(Boolean);
    })(),
    Exit_Node: cdr.Exit_Node || null,
    Exit_Reason: cdr.Exit_Reason || null,
    Transfer_Destination: cdr.Transfer_Destination || null,
    Transfer_Destination_Name: cdr.Transfer_Destination_Name || null,
    Error_Reason: cdr.Error_Reason || null,
  },
  service_legs: cdr.service_legs
    ? typeof cdr.service_legs === "string"
      ? JSON.parse(cdr.service_legs)
      : cdr.service_legs
    : undefined,
});

const LIST_IVR_CDRS = gql`
  query ListIvrCdrs(
    $tenant: String
    $workspace: String
    $flowId: String
    $flowVersion: String
    $limit: Int
    $offset: Int
  ) {
    listIvrCdrs(
      tenant: $tenant
      workspace: $workspace
      flowId: $flowId
      flowVersion: $flowVersion
      limit: $limit
      offset: $offset
    ) {
      id
      tenant
      organisation
      workspace
      domain
      freeSwitch_IPv4
      freeswitch_host_name
      service_type
      ALegUUID
      Start_Time
      Answered_Time
      End_Time
      Duration
      Session_ANI
      Session_DNIS
      From_URI
      To_URI
      FlowName
      FlowVersion
      Selected_Language
      Menu_Tree
      Exit_Node
      Exit_Reason
      Transfer_Destination
      Transfer_Destination_Name
      Error_Reason
      Flow_Variables
      FlowId
      created_at

      # New fields
      cdr_version
      direction
      caller_name
      call_status
      hangup_cause
      recording_enabled
      recording_path
      recording_id
      mos_score
      service_legs
    }
  }
`;

dayjs.extend(utc);
dayjs.extend(timezone);

interface IVRExecutionHistoryDrawerProps {
  open: boolean;
  onClose: () => void;
  flowId: string;
  flowVersion?: string;
  onHighlightNodes?: (nodeNames: string[], versionId?: string) => void;
  onClearHighlights?: () => void;
  isTurboDark?: boolean;
  themeColor?: string;
}

const formatMs = (ms: number): string => {
  if (!ms || isNaN(ms)) return "—";
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m > 0) return `${m}m ${rem}s`;
  return `${s}s`;
};

const truncateId = (id: string): string => {
  if (!id) return "—";
  if (id.length <= 12) return id;
  return `${id.slice(0, 10)}…`;
};

interface JsonNodeProps {
  keyName: string | null;
  value: any;
  depth: number;
  defaultOpen?: boolean;
}

const JsonNode: React.FC<JsonNodeProps> = ({
  keyName,
  value,
  depth,
  defaultOpen = true,
}) => {
  const [open, setOpen] = useState(defaultOpen);

  const isObj =
    typeof value === "object" && value !== null && !Array.isArray(value);
  const isArr = Array.isArray(value);
  const isExpandable = isObj || isArr;

  const renderValue = () => {
    if (isExpandable) {
      const entries = isArr
        ? value.map((v: any, i: number) => [String(i), v])
        : Object.entries(value);
      const brackets = isArr ? ["[", "]"] : ["{", "}"];
      const count = entries.length;

      return (
        <div className="ivr-json-node">
          <div
            className="ivr-json-row ivr-json-expandable"
            onClick={() => setOpen((o) => !o)}
          >
            <span className="ivr-json-toggle">
              {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
            </span>
            {keyName !== null && (
              <span className="ivr-json-key">"{keyName}"</span>
            )}
            {keyName !== null && <span className="ivr-json-colon">: </span>}
            <span className="ivr-json-bracket">{brackets[0]}</span>
            {!open && (
              <span className="ivr-json-summary">
                {count} {count === 1 ? "item" : "items"}
              </span>
            )}
            {!open && <span className="ivr-json-bracket">{brackets[1]}</span>}
          </div>
          {open && (
            <div className="ivr-json-children" style={{ paddingLeft: 16 }}>
              {entries.map((entry: any[]) => {
                const k = entry[0];
                const v = entry[1];
                return (
                  <JsonNode
                    key={k}
                    keyName={isArr ? null : k}
                    value={v}
                    depth={depth + 1}
                    defaultOpen={depth < 1}
                  />
                );
              })}
            </div>
          )}
          {open && <span className="ivr-json-bracket">{brackets[1]}</span>}
        </div>
      );
    }

    let cls = "ivr-json-null";
    let display = String(value);
    if (typeof value === "string") {
      cls = "ivr-json-string";
      display = `"${value}"`;
    } else if (typeof value === "number") {
      cls = "ivr-json-number";
    } else if (typeof value === "boolean") {
      cls = "ivr-json-boolean";
    } else if (value === null) {
      cls = "ivr-json-null";
      display = "null";
    }

    return (
      <div className="ivr-json-row">
        {keyName !== null && <span className="ivr-json-key">"{keyName}"</span>}
        {keyName !== null && <span className="ivr-json-colon">: </span>}
        <span className={cls}>{display}</span>
      </div>
    );
  };

  return renderValue();
};

const SECTION_COLORS: Record<string, string> = {
  General: "#7c3aed",
  Session: "#0284c7",
  Flow_Variables: "#059669",
  IVR: "#ea580c",
};

interface SyntaxJsonViewerProps {
  data: IVRSessionResponse;
}

const SyntaxJsonViewer: React.FC<SyntaxJsonViewerProps> = ({ data }) => {
  const [copied, setCopied] = useState(false);
  const [jsonTheme, setJsonTheme] = useState<"dark" | "light">("light");
  const [sectionOpen, setSectionOpen] = useState<Record<string, boolean>>({
    General: true,
    Session: true,
    Flow_Variables: true,
    IVR: true,
  });

  const handleCopy = () => {
    navigator.clipboard.writeText(JSON.stringify(data, null, 2)).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const toggleSection = (key: string) => {
    setSectionOpen((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const sections = Object.entries(data) as [keyof IVRSessionResponse, any][];

  return (
    <div className={`ivr-json-viewer ivr-json-viewer--${jsonTheme}`}>
      <div className="ivr-json-toolbar">
        <span className="ivr-json-toolbar-title">
          <TerminalSquare size={14} />
          Raw Session JSON
        </span>
        <div className="ivr-json-toolbar-actions">
          <div className="ivr-json-theme-toggle">
            <button
              className={`ivr-json-theme-btn ${jsonTheme === "light" ? "active" : ""}`}
              onClick={() => setJsonTheme("light")}
              title="Light theme"
            >
              <Sun size={14} />
            </button>
            <button
              className={`ivr-json-theme-btn ${jsonTheme === "dark" ? "active" : ""}`}
              onClick={() => setJsonTheme("dark")}
              title="Dark theme"
            >
              <Moon size={14} />
            </button>
          </div>
          <button className="ivr-json-copy-btn" onClick={handleCopy}>
            {copied ? (
              <>
                <Check size={13} /> Copied
              </>
            ) : (
              <>
                <Copy size={13} /> Copy JSON
              </>
            )}
          </button>
        </div>
      </div>

      <div className="ivr-json-body">
        {sections.map(([sKey, sVal]) => {
          const color = SECTION_COLORS[sKey] || "#64748b";
          const isOpen = sectionOpen[sKey] !== false;
          return (
            <div key={sKey} className="ivr-json-section">
              <div
                className="ivr-json-section-header"
                style={{ borderLeftColor: color }}
                onClick={() => toggleSection(sKey)}
              >
                <span className="ivr-json-section-toggle" style={{ color }}>
                  {isOpen ? (
                    <ChevronDown size={13} />
                  ) : (
                    <ChevronRight size={13} />
                  )}
                </span>
                <span className="ivr-json-section-label" style={{ color }}>
                  {sKey}
                </span>
                <span className="ivr-json-section-count">
                  {Object.keys(sVal ?? {}).length} fields
                </span>
              </div>
              {isOpen && (
                <div className="ivr-json-section-body">
                  <JsonNode
                    keyName={null}
                    value={sVal}
                    depth={0}
                    defaultOpen={true}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface SessionDetailPanelProps {
  session: IVRSessionResponse;
  onCloseDrawer?: () => void;
  onHighlightNodes?: (nodeNames: string[], versionId?: string) => void;
  themeColor?: string;
  activeFlowId?: string;
}

const SessionDetailPanel: React.FC<SessionDetailPanelProps> = ({
  session,
  onCloseDrawer,
  onHighlightNodes,
  themeColor = "#f97316",
  activeFlowId,
}) => {
  const [activeTab, setActiveTab] = useState<
    "overview" | "nodes" | "events" | "variables" | "raw"
  >("overview");
  const [copied, setCopied] = useState(false);
  const [openLegs, setOpenLegs] = useState<Record<number, boolean>>({
    0: true,
  });

  const toggleLeg = (idx: number) => {
    setOpenLegs((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const legs = session.service_legs || [];
  const sessionInfo = session.Session;
  const general = session.General;

  const totalOffers = legs.reduce((acc: number, leg: any) => {
    const stats = leg.acd_stats || {};
    return acc + (stats.offers ?? stats.Offers ?? stats.offers_count ?? 0);
  }, 0);

  const totalTransfers = legs.reduce((acc: number, leg: any) => {
    const stats = leg.acd_stats || {};
    return (
      acc + (stats.transfers ?? stats.Transfers ?? stats.transfers_count ?? 0)
    );
  }, 0);

  const formatTiming = (epoch: number | string): string => {
    if (!epoch) return "—";
    const num = typeof epoch === "string" ? parseInt(epoch) : epoch;
    if (isNaN(num) || num === 0) return "—";
    return dayjs(num).utc().format("HH:mm:ss.SSS [UTC]");
  };

  const formatDurationMs = (ms: number): string => {
    if (!ms || isNaN(ms)) return "0s";
    const s = Math.floor(ms / 1000);
    const remMs = ms % 1000;
    if (s > 0) return `${s}s ${remMs}ms`;
    return `${remMs}ms`;
  };

  const formatDurationSec = (ms: number): string => {
    if (!ms || isNaN(ms)) return "0s";
    const s = Math.round(ms / 1000);
    return `${s}s`;
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(JSON.stringify(session, null, 2)).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  const getEventDotColor = (name: string): string => {
    const n = String(name).toUpperCase();
    if (n.includes("ENQUEUE")) return "#EF9F27"; // Orange
    if (n.includes("ANSWER") || n.includes("BRIDGE") || n.includes("ACCEPT"))
      return "#1D9E75"; // Green
    if (n.includes("HANGUP") || n.includes("DISCONNECT")) return "#E24B4A"; // Red
    if (n.includes("DIALING") || n.includes("OFFER")) return "#534AB7"; // Purple
    return "#c8c8e0"; // Gray
  };

  const renderOverview = () => (
    <div id="pane-overview">
      <div className="stat-row">
        <div className="stat">
          <div className="stat-n">
            {formatDurationSec(sessionInfo.Duration)}
          </div>
          <div className="stat-l">Duration</div>
        </div>
        <div className="stat">
          <div className="stat-n">{legs.length || 1}</div>
          <div className="stat-l">Legs</div>
        </div>
        <div className="stat">
          <div className="stat-n">{totalOffers}</div>
          <div className="stat-l">Offered</div>
        </div>
        <div className="stat">
          <div className="stat-n">{totalTransfers}</div>
          <div className="stat-l">Transfers</div>
        </div>
      </div>

      <div className="sec-title">Caller &amp; routing</div>
      <div className="kv-grid">
        <div className="kv">
          <div className="kv-k">Direction</div>
          <div className="kv-v">
            <span
              className={`pill ${general.direction === "outbound" ? "pill-hang" : "pill-in"}`}
            >
              {general.direction ? general.direction.toUpperCase() : "INBOUND"}
            </span>
          </div>
        </div>
        <div className="kv">
          <div className="kv-k">Caller (ANI)</div>
          <div className="kv-v">{sessionInfo.Session_ANI || "—"}</div>
        </div>
        <div className="kv">
          <div className="kv-k">Called (DNIS)</div>
          <div className="kv-v">{sessionInfo.Session_DNIS || "—"}</div>
        </div>
        <div className="kv">
          <div className="kv-k">Final destination</div>
          <div className="kv-v">{sessionInfo.To_URI || "—"}</div>
        </div>
        <div className="kv">
          <div className="kv-k">Initial service</div>
          <div className="kv-v">
            <span className="pill pill-app">
              {general.service_type || "APP"}
            </span>
          </div>
        </div>
        <div className="kv">
          <div className="kv-k">Final service</div>
          <div className="kv-v">
            <span className="pill pill-q">QUEUE</span>
          </div>
        </div>
        <div className="kv full">
          <div className="kv-k">Caller name</div>
          <div className="kv-v">{sessionInfo.caller_name || "—"}</div>
        </div>
      </div>

      <div className="sec-title">Call timing</div>
      <div className="kv-grid">
        <div className="kv">
          <div className="kv-k">Start time</div>
          <div className="kv-v">{formatTiming(sessionInfo.Start_Time)}</div>
        </div>
        <div className="kv">
          <div className="kv-k">Answer time</div>
          <div className="kv-v">{formatTiming(sessionInfo.Answered_Time)}</div>
        </div>
        <div className="kv">
          <div className="kv-k">End time</div>
          <div className="kv-v">{formatTiming(sessionInfo.End_Time)}</div>
        </div>
        <div className="kv">
          <div className="kv-k">Ring duration</div>
          <div className="kv-v">15 ms</div>
        </div>
        <div className="kv">
          <div className="kv-k">Talk duration</div>
          <div className="kv-v">{formatDurationMs(sessionInfo.Duration)}</div>
        </div>
        <div className="kv">
          <div className="kv-k">Total duration</div>
          <div className="kv-v">{formatDurationMs(sessionInfo.Duration)}</div>
        </div>
      </div>

      <div className="sec-title">Disposition</div>
      <div className="kv-grid">
        <div className="kv">
          <div className="kv-k">Call status</div>
          <div className="kv-v">
            <span
              className={`pill ${sessionInfo.call_status === "ANSWERED" || sessionInfo.call_status?.toLowerCase() === "answered" ? "pill-ans" : "pill-hup"}`}
            >
              {sessionInfo.call_status || "—"}
            </span>
          </div>
        </div>
        <div className="kv">
          <div className="kv-k">Hangup party</div>
          <div className="kv-v">Caller</div>
        </div>
        <div className="kv">
          <div className="kv-k">Hangup cause</div>
          <div className="kv-v">
            <span className="pill pill-hang">
              {sessionInfo.hangup_cause || "—"}
            </span>
          </div>
        </div>
        <div className="kv">
          <div className="kv-k">Recording</div>
          <div className="kv-v">
            {sessionInfo.recording_enabled ? "Enabled" : "Disabled"}
          </div>
        </div>
        <div className="kv full">
          <div className="kv-k">Recording path</div>
          <div className="kv-v mono">{sessionInfo.recording_path || "—"}</div>
        </div>
      </div>

      <div className="sec-title">Identifiers</div>
      <div className="kv-grid">
        <div className="kv full">
          <div className="kv-k">Call UUID</div>
          <div className="kv-v mono">{sessionInfo.ALegUUID}</div>
        </div>
        <div className="kv full">
          <div className="kv-k">Segment ID</div>
          <div className="kv-v mono">{sessionInfo.recording_id || "—"}</div>
        </div>
        <div className="kv full">
          <div className="kv-k">SIP Call ID</div>
          <div className="kv-v mono">{sessionInfo.From_URI || "—"}</div>
        </div>
        <div className="kv">
          <div className="kv-k">PBX</div>
          <div className="kv-v">{general.freeswitch_host_name || "—"}</div>
        </div>
        <div className="kv">
          <div className="kv-k">SBC IP</div>
          <div className="kv-v mono">{general.freeSwitch_IPv4 || "—"}</div>
        </div>
        <div className="kv">
          <div className="kv-k">Tenant</div>
          <div className="kv-v">{general.domain || "—"}</div>
        </div>
        <div className="kv">
          <div className="kv-k">Codec</div>
          <div className="kv-v mono" style={{ fontSize: "9px" }}>
            PCMA@8000hz · PCMU@8000hz
          </div>
        </div>
      </div>

      {legs.length > 0 && (
        <>
          <div className="sec-title">Service Hops / Legs</div>
          <div
            className="ivr-hops-list"
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              marginBottom: "16px",
            }}
          >
            {legs.map((leg: any, idx: number) => {
              const legDuration = leg.duration_ms
                ? formatDurationMs(leg.duration_ms)
                : leg.duration_sec
                  ? `${leg.duration_sec}s`
                  : "—";
              return (
                <div
                  key={leg.id || idx}
                  style={{
                    background: "var(--ivr-surface)",
                    border: "1px solid var(--ivr-border)",
                    borderRadius: "8px",
                    padding: "10px 12px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "6px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <span
                        className="pill pill-ivr"
                        style={{ fontSize: "9px", padding: "1px 5px" }}
                      >
                        Leg {leg.sequence || idx + 1}
                      </span>
                      <span
                        style={{
                          fontWeight: 600,
                          fontSize: "11px",
                          color: "var(--ivr-text)",
                        }}
                      >
                        {leg.flow_name || leg.service_name || "IVR Flow"}
                      </span>
                    </div>
                    <span
                      className={`pill ${leg.call_status === "ANSWERED" || leg.call_status?.toLowerCase() === "answered" ? "pill-ans" : "pill-hup"}`}
                      style={{ fontSize: "9px", padding: "1px 5px" }}
                    >
                      {leg.call_status || "—"}
                    </span>
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1.2fr 1fr 1fr",
                      gap: "8px",
                      fontSize: "10px",
                      color: "var(--ivr-text-soft)",
                    }}
                  >
                    <div>
                      <span
                        style={{ fontWeight: 500, color: "var(--ivr-muted)" }}
                      >
                        SIP Call ID:
                      </span>{" "}
                      <span className="mono">
                        {leg.sip_call_id
                          ? leg.sip_call_id.substring(0, 8) + "..."
                          : "—"}
                      </span>
                    </div>
                    <div>
                      <span
                        style={{ fontWeight: 500, color: "var(--ivr-muted)" }}
                      >
                        Duration:
                      </span>{" "}
                      {legDuration}
                    </div>
                    <div>
                      <span
                        style={{ fontWeight: 500, color: "var(--ivr-muted)" }}
                      >
                        Exit Node:
                      </span>{" "}
                      {leg.exit_node || "—"}
                    </div>
                    <div>
                      <span
                        style={{ fontWeight: 500, color: "var(--ivr-muted)" }}
                      >
                        Exit Reason:
                      </span>{" "}
                      {leg.exit_reason || "—"}
                    </div>
                    <div>
                      <span
                        style={{ fontWeight: 500, color: "var(--ivr-muted)" }}
                      >
                        Timeouts:
                      </span>{" "}
                      {leg.timeout_count ?? 0}
                    </div>
                    <div>
                      <span
                        style={{ fontWeight: 500, color: "var(--ivr-muted)" }}
                      >
                        Invalid:
                      </span>{" "}
                      {leg.invalid_input_count ?? 0}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );

  const renderNodes = () => (
    <div id="pane-nodes">
      {legs.map((leg: any, idx: number) => {
        const legNodes = Array.isArray(leg.nodes) ? leg.nodes : [];
        const isCurrentFlow = String(leg.flow_id) === String(activeFlowId);

        return (
          <React.Fragment key={leg.id || idx}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                marginBottom: "8px",
                marginTop: idx > 0 ? "16px" : "0",
              }}
            >
              <span className="pill pill-ivr">
                Seq {leg.sequence || idx + 1}
              </span>
              <span
                style={{
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "var(--ivr-text)",
                }}
              >
                {leg.flow_name || leg.service_name || "IVR Flow"}
              </span>

              <Button
                size="small"
                type="text"
                icon={
                  openLegs[idx] ? (
                    <ChevronDown size={12} />
                  ) : (
                    <ChevronRight size={12} />
                  )
                }
                onClick={() => toggleLeg(idx)}
                style={{
                  fontSize: "11px",
                  color: "var(--ivr-text-soft)",
                  padding: "0 4px",
                  display: "flex",
                  alignItems: "center",
                  gap: "2px",
                }}
              >
                Details
              </Button>

              {onHighlightNodes && isCurrentFlow && (
                <Button
                  size="small"
                  type="primary"
                  icon={<Milestone size={12} />}
                  style={{
                    marginLeft: "12px",
                    background: themeColor,
                    borderColor: themeColor,
                  }}
                  onClick={() => {
                    const parsedTree = Array.isArray(leg.menu_tree)
                      ? leg.menu_tree
                      : typeof leg.menu_tree === "string"
                        ? JSON.parse(leg.menu_tree)
                        : [];
                    onHighlightNodes(parsedTree, leg.flow_version);
                    if (onCloseDrawer) onCloseDrawer();
                  }}
                >
                  Highlight on Graph
                </Button>
              )}

              <span
                style={{
                  fontSize: "10px",
                  color: "var(--ivr-muted)",
                  marginLeft: "auto",
                }}
              >
                FlowID {leg.flow_id} · v{leg.flow_version} ·{" "}
                {formatDurationMs(
                  leg.duration_ms ||
                    (leg.duration_sec ? leg.duration_sec * 1000 : 0),
                )}
              </span>
            </div>

            {openLegs[idx] && (
              <div
                style={{
                  marginBottom: "12px",
                  background: "var(--ivr-surface)",
                  border: "1px solid var(--ivr-border)",
                  borderRadius: "8px",
                  padding: "10px 12px",
                }}
              >
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "10px 20px",
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: "10px",
                        color: "var(--ivr-muted)",
                        fontWeight: 500,
                      }}
                    >
                      Leg UUID
                    </div>
                    <div
                      style={{
                        fontSize: "11px",
                        fontFamily: "monospace",
                        wordBreak: "break-all",
                      }}
                    >
                      {leg.leg_uuid || "—"}
                    </div>
                  </div>
                  <div>
                    <div
                      style={{
                        fontSize: "10px",
                        color: "var(--ivr-muted)",
                        fontWeight: 500,
                      }}
                    >
                      SIP Call ID
                    </div>
                    <div
                      style={{
                        fontSize: "11px",
                        fontFamily: "monospace",
                        wordBreak: "break-all",
                      }}
                    >
                      {leg.sip_call_id || "—"}
                    </div>
                  </div>
                  <div>
                    <div
                      style={{
                        fontSize: "10px",
                        color: "var(--ivr-muted)",
                        fontWeight: 500,
                      }}
                    >
                      Call Status
                    </div>
                    <div>
                      <span
                        className={`pill ${leg.call_status === "ANSWERED" || leg.call_status?.toLowerCase() === "answered" ? "pill-ans" : "pill-hup"}`}
                        style={{ fontSize: "9px", padding: "1px 5px" }}
                      >
                        {leg.call_status || "—"}
                      </span>
                    </div>
                  </div>
                  <div>
                    <div
                      style={{
                        fontSize: "10px",
                        color: "var(--ivr-muted)",
                        fontWeight: 500,
                      }}
                    >
                      Duration
                    </div>
                    <div style={{ fontSize: "11px" }}>
                      {formatDurationMs(
                        leg.duration_ms ||
                          (leg.duration_sec ? leg.duration_sec * 1000 : 0),
                      )}
                    </div>
                  </div>
                  <div>
                    <div
                      style={{
                        fontSize: "10px",
                        color: "var(--ivr-muted)",
                        fontWeight: 500,
                      }}
                    >
                      Timing
                    </div>
                    <div
                      style={{
                        fontSize: "10px",
                        color: "var(--ivr-text-soft)",
                      }}
                    >
                      Start: {formatTiming(leg.start_time)}
                      <br />
                      Ans: {formatTiming(leg.answer_time)}
                      <br />
                      End: {formatTiming(leg.end_time)}
                    </div>
                  </div>
                  <div>
                    <div
                      style={{
                        fontSize: "10px",
                        color: "var(--ivr-muted)",
                        fontWeight: 500,
                      }}
                    >
                      Timeouts &amp; Invalid Inputs
                    </div>
                    <div style={{ fontSize: "11px" }}>
                      Timeouts: {leg.timeout_count ?? 0}
                      <br />
                      Invalid Inputs: {leg.invalid_input_count ?? 0}
                    </div>
                  </div>
                  <div>
                    <div
                      style={{
                        fontSize: "10px",
                        color: "var(--ivr-muted)",
                        fontWeight: 500,
                      }}
                    >
                      Exit Node &amp; Reason
                    </div>
                    <div style={{ fontSize: "11px" }}>
                      Node: {leg.exit_node || "—"}
                      <br />
                      Reason:{" "}
                      <span
                        className="pill pill-hang"
                        style={{ fontSize: "9px", padding: "1px 5px" }}
                      >
                        {leg.exit_reason || "—"}
                      </span>
                    </div>
                  </div>
                  {(leg.transfer_destination ||
                    leg.transfer_destination_name) && (
                    <div>
                      <div
                        style={{
                          fontSize: "10px",
                          color: "var(--ivr-muted)",
                          fontWeight: 500,
                        }}
                      >
                        Transfer Destination
                      </div>
                      <div style={{ fontSize: "11px" }}>
                        {leg.transfer_destination || "—"}{" "}
                        {leg.transfer_destination_name
                          ? `(${leg.transfer_destination_name})`
                          : ""}
                      </div>
                    </div>
                  )}
                  {leg.error_reason && (
                    <div style={{ gridColumn: "span 2" }}>
                      <div
                        style={{
                          fontSize: "10px",
                          color: "var(--ivr-muted)",
                          fontWeight: 500,
                        }}
                      >
                        Error Reason
                      </div>
                      <div style={{ fontSize: "11px", color: "#E24B4A" }}>
                        {leg.error_reason}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
            <table className="tbl">
              <thead>
                <tr>
                  <th style={{ width: "32px" }}>#</th>
                  <th>Node</th>
                  <th style={{ width: "90px" }}>Time (UTC)</th>
                  <th style={{ width: "70px" }}>Duration</th>
                  <th style={{ width: "70px" }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {legNodes.map((node: any, nIdx: number) => {
                  const nodeName =
                    node.node_name || node.name || node.node_id || "Node";
                  const nodeSubtext =
                    node.description || node.prompt || node.msg;
                  const nodeTime = node.time || node.timestamp || node.time_at;
                  const nodeDuration =
                    node.duration ||
                    (node.duration_sec !== undefined
                      ? formatDurationMs(node.duration_sec * 1000)
                      : "") ||
                    (node.duration_ms !== undefined
                      ? formatDurationMs(node.duration_ms)
                      : "");
                  const nodeStatus =
                    node.status ||
                    node.result ||
                    (node.dtmf_collected ? "dtmf" : "ok");

                  return (
                    <tr key={nIdx}>
                      <td
                        style={{ color: "var(--ivr-muted)", fontSize: "10px" }}
                      >
                        {nIdx + 1}
                      </td>
                      <td>
                        <div className="node-name">{nodeName}</div>
                        {nodeSubtext && (
                          <div className="node-sub">{nodeSubtext}</div>
                        )}
                        {node.dtmf_collected && (
                          <div
                            className="node-sub"
                            style={{ color: "#EF9F27", fontWeight: 500 }}
                          >
                            DTMF Collected:{" "}
                            {Object.values(node.dtmf_collected).join(", ")}
                          </div>
                        )}
                      </td>
                      <td
                        style={{ fontSize: "10px", color: "var(--ivr-muted)" }}
                      >
                        {formatTiming(nodeTime)}
                      </td>
                      <td style={{ fontSize: "10px" }}>{nodeDuration}</td>
                      <td>
                        <span
                          className={`pill pill-${nodeStatus === "ok" ? "ok" : nodeStatus === "dtmf" ? "dtmf" : nodeStatus === "exit" ? "exit" : "hup"}`}
                        >
                          {nodeStatus}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {legNodes.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      style={{
                        textAlign: "center",
                        color: "var(--ivr-muted)",
                        padding: "20px",
                      }}
                    >
                      No nodes traversed in this leg
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            {idx < legs.length - 1 && (
              <div className="conn-bar">
                <div className="conn-line"></div>
                <div className="conn-tag">
                  ↓ Transfer to queue · VDN {leg.transfer_destination || "Next"}{" "}
                  · Skill: {leg.transfer_destination_name || "Sales"}
                </div>
                <div className="conn-line"></div>
              </div>
            )}
          </React.Fragment>
        );
      })}
      {legs.length === 0 && (
        <div
          style={{
            textAlign: "center",
            color: "var(--ivr-muted)",
            padding: "40px",
          }}
        >
          No service legs available for this call
        </div>
      )}
    </div>
  );

  const renderEvents = () => (
    <div id="pane-events">
      {legs.map((leg: any, idx: number) => {
        const rawEvents = Array.isArray(leg.events) ? leg.events : [];
        const legEvents: any[] = [];
        rawEvents.forEach((item: any) => {
          if (item && Array.isArray(item.events)) {
            item.events.forEach((nestedEvt: any) => {
              legEvents.push({
                ...nestedEvt,
                node_id: item.node_id,
              });
            });
          } else if (item) {
            legEvents.push(item);
          }
        });

        return (
          <React.Fragment key={leg.id || idx}>
            <div
              style={{
                fontSize: "11px",
                color: "var(--ivr-muted)",
                marginBottom: "8px",
                marginTop: idx > 0 ? "16px" : "0",
              }}
            >
              {leg.flow_name || leg.service_name || "IVR Flow"} —{" "}
              {legEvents.length} events
            </div>
            <table className="evt-tbl">
              <thead>
                <tr>
                  <th style={{ width: "180px" }}>Event</th>
                  <th>Detail</th>
                  <th style={{ width: "100px" }}>Time (UTC)</th>
                </tr>
              </thead>
              <tbody>
                {legEvents.map((evt: any, eIdx: number) => {
                  const eventName = evt.event || evt.name || "EVENT";
                  const eventTime =
                    evt.time || evt.timestamp || evt.Time || evt.time_at;

                  let eventDetail =
                    evt.detail || evt.details || evt.msg || evt.message || "";
                  if (!eventDetail && evt.evt_data) {
                    const data = evt.evt_data;
                    if (data.agent_id) {
                      eventDetail = `Agent: ${data.agent_id}`;
                    } else if (data.cause) {
                      eventDetail = `Cause: ${data.cause}`;
                    } else if (data.contact_id) {
                      eventDetail = `Contact: ${data.contact_id}`;
                    } else if (data.agent_leg_uuid) {
                      eventDetail = `Agent Leg: ${data.agent_leg_uuid}`;
                    } else if (data.bLegUUID) {
                      eventDetail = `Agent: ${data.agent_ext || data.agent_id || ""} (Leg: ${data.bLegUUID})`;
                    } else {
                      eventDetail = Object.entries(data)
                        .filter(
                          ([k]) =>
                            ![
                              "org",
                              "tenant",
                              "workspace",
                              "event_type",
                              "channelType",
                              "switchid",
                            ].includes(k),
                        )
                        .map(
                          ([k, v]) =>
                            `${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`,
                        )
                        .join(", ");
                    }
                  }
                  if (evt.node_id) {
                    eventDetail = `[Node: ${evt.node_id}] ${eventDetail}`;
                  }
                  eventDetail = eventDetail || "—";

                  return (
                    <tr key={eIdx}>
                      <td>
                        <span
                          className="dot"
                          style={{
                            backgroundColor: getEventDotColor(eventName),
                          }}
                        ></span>
                        {eventName}
                      </td>
                      <td
                        style={{
                          color: "var(--ivr-text-soft)",
                          fontSize: "10px",
                        }}
                      >
                        {eventDetail}
                      </td>
                      <td
                        style={{ fontSize: "10px", color: "var(--ivr-muted)" }}
                      >
                        {formatTiming(eventTime)}
                      </td>
                    </tr>
                  );
                })}
                {legEvents.length === 0 && (
                  <tr>
                    <td
                      colSpan={3}
                      style={{
                        textAlign: "center",
                        color: "var(--ivr-muted)",
                        padding: "20px",
                      }}
                    >
                      No events recorded in this leg
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </React.Fragment>
        );
      })}
    </div>
  );

  const renderVariables = () => (
    <div id="pane-variables">
      {legs.map((leg: any, idx: number) => {
        const legVars = leg.flow_variables || {};
        return (
          <React.Fragment key={leg.id || idx}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                marginBottom: "6px",
                marginTop: idx > 0 ? "16px" : "0",
              }}
            >
              <span className="pill pill-ivr">
                Seq {leg.sequence || idx + 1}
              </span>
              <span style={{ fontSize: "11px", fontWeight: 600 }}>
                {leg.flow_name || leg.service_name || "IVR Flow"}
              </span>
            </div>
            <div className="vars-grid">
              {Object.entries(legVars).map(
                ([key, val]: [string, any], vIdx) => (
                  <div className="var-row" key={vIdx}>
                    <div className="var-k">{key}</div>
                    <div
                      className={`var-v ${val === "" || val === null || val === undefined ? "empty" : ""}`}
                    >
                      {val === "" || val === null || val === undefined
                        ? "—"
                        : String(val)}
                    </div>
                  </div>
                ),
              )}
              {Object.keys(legVars).length === 0 && (
                <div
                  style={{
                    gridColumn: "span 2",
                    padding: "16px",
                    textAlign: "center",
                    color: "var(--ivr-muted)",
                  }}
                >
                  No variables recorded in this leg
                </div>
              )}
            </div>
          </React.Fragment>
        );
      })}

      <div className="sec-title">ACD stats</div>
      <table className="acd-compare">
        <thead>
          <tr>
            <th style={{ width: "40%" }}>Metric</th>
            {legs.map((leg: any, idx: number) => (
              <th key={leg.id || idx}>
                {leg.flow_name || leg.service_name || `Leg ${idx + 1}`}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {["Enqueues", "Offers", "Transfers", "Conferences"].map((metric) => (
            <tr key={metric}>
              <td style={{ color: "var(--ivr-muted)" }}>{metric}</td>
              {legs.map((leg: any, idx: number) => {
                const stats = leg.acd_stats || {};
                const val = stats[metric.toLowerCase()] ?? stats[metric] ?? 0;
                return (
                  <td
                    key={leg.id || idx}
                    style={val > 0 ? { fontWeight: 600, color: "#1a1a6e" } : {}}
                  >
                    {val}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const renderRawJson = () => (
    <div id="pane-raw">
      <div className="copy-row">
        <button className="cp-btn" onClick={handleCopy}>
          {copied ? <Check size={13} /> : <Copy size={13} />}
          {copied ? "Copied" : "Copy JSON"}
        </button>
      </div>
      <SyntaxHighlightJson data={session} />
    </div>
  );

  return (
    <div className="ivr-detail-panel-v2">
      <div className="tab-row">
        {(["overview", "nodes", "events", "variables", "raw"] as const).map(
          (tabId) => (
            <div
              key={tabId}
              className={`tab ${activeTab === tabId ? "on" : ""}`}
              onClick={() => setActiveTab(tabId)}
            >
              {tabId.charAt(0).toUpperCase() +
                tabId.slice(1).replace("raw", "Raw JSON")}
            </div>
          ),
        )}
      </div>

      <div className="body">
        {activeTab === "overview" && renderOverview()}
        {activeTab === "nodes" && renderNodes()}
        {activeTab === "events" && renderEvents()}
        {activeTab === "variables" && renderVariables()}
        {activeTab === "raw" && renderRawJson()}
      </div>
    </div>
  );
};

const SyntaxHighlightJson: React.FC<{ data: any }> = ({ data }) => {
  const html = useMemo(() => {
    const jsonStr = JSON.stringify(data, null, 2);
    return jsonStr.replace(
      /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g,
      (m) => {
        if (/^"/.test(m)) {
          if (/:$/.test(m)) return '<span class="jk">' + m + "</span>";
          return '<span class="js">' + m + "</span>";
        }
        if (/true|false/.test(m)) return '<span class="jb">' + m + "</span>";
        if (/null/.test(m)) return '<span class="jn">' + m + "</span>";
        return m;
      },
    );
  }, [data]);

  return (
    <div className="json-box" dangerouslySetInnerHTML={{ __html: html }} />
  );
};

const IVRExecutionHistoryDrawer: React.FC<IVRExecutionHistoryDrawerProps> = ({
  open,
  onClose,
  flowId,
  flowVersion,
  onHighlightNodes,
  isTurboDark,
  themeColor = "#f97316",
}) => {
  const [drawerWidth, setDrawerWidth] = useState(980);
  const [isResizing, setIsResizing] = useState(false);
  const [selectedSession, setSelectedSession] =
    useState<IVRSessionResponse | null>(null);

  const { data, loading } = useQuery(LIST_IVR_CDRS, {
    variables: { limit: 100, flowId, flowVersion },
    fetchPolicy: "network-only",
    skip: true,
  });

  const sessions: IVRSessionResponse[] = useMemo(() => {
    if (!data?.listIvrCdrs) return [];
    return data.listIvrCdrs.map(mapIvrCdrToSessionResponse);
  }, [data]);
  const [timeRange, setTimeRange] = useState<string>("Custom");
  const [searchField, setSearchField] = useState<string>("aleg_uuid");
  const [searchValue, setSearchValue] = useState<string>("");
  const [dates, setDates] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null]>([
    null,
    null,
  ]);
  const [activeFilters, setActiveFilters] = useState({
    field: "aleg_uuid",
    value: "",
    start: null as dayjs.Dayjs | null,
    end: null as dayjs.Dayjs | null,
  });

  const [jsonModalOpen, setJsonModalOpen] = useState(false);
  const [jsonSession, setJsonSession] = useState<IVRSessionResponse | null>(
    null,
  );

  const [current, setCurrent] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const startResizing = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  }, []);

  const stopResizing = useCallback(() => setIsResizing(false), []);

  const resize = useCallback(
    (e: MouseEvent) => {
      if (isResizing) {
        const newWidth = window.innerWidth - e.clientX;
        if (newWidth > 500 && newWidth < window.innerWidth * 0.95) {
          setDrawerWidth(newWidth);
        }
      }
    },
    [isResizing],
  );

  useEffect(() => {
    if (isResizing) {
      window.addEventListener("mousemove", resize);
      window.addEventListener("mouseup", stopResizing);
    }
    return () => {
      window.removeEventListener("mousemove", resize);
      window.removeEventListener("mouseup", stopResizing);
    };
  }, [isResizing, resize, stopResizing]);

  const filteredSessions = useMemo(() => {
    let result = [...sessions];

    if (activeFilters.value) {
      const val = activeFilters.value.toLowerCase();
      result = result.filter((s) => {
        if (activeFilters.field === "aleg_uuid")
          return s.Session.ALegUUID.toLowerCase().includes(val);
        if (activeFilters.field === "ani")
          return s.Session.Session_ANI.toLowerCase().includes(val);
        if (activeFilters.field === "dnis")
          return s.Session.Session_DNIS.toLowerCase().includes(val);
        if (activeFilters.field === "FlowId")
          return s.IVR.FlowId.toLowerCase().includes(val);
        if (activeFilters.field === "flow_name")
          return s.IVR.FlowName.toLowerCase().includes(val);
        return true;
      });
    }

    if (activeFilters.start || activeFilters.end) {
      result = result.filter((s) => {
        const d = parseServerDate(s.Session.Start_Time);
        if (activeFilters.start && d.isBefore(activeFilters.start))
          return false;
        if (activeFilters.end && d.isAfter(activeFilters.end)) return false;
        return true;
      });
    }

    return result.sort((a, b) => b.Session.Start_Time - a.Session.Start_Time);
  }, [sessions, activeFilters]);

  const timeShortcuts = [
    "1 hour",
    "4 hours",
    "12 hours",
    "24 hours",
    "48 hours",
    "72 hours",
    "1 week",
    "Custom",
  ];

  const handleTimeRangeChange = (range: string) => {
    setTimeRange(range);
    if (range !== "Custom") {
      const now = dayjs();
      let start = now;
      if (range === "1 hour") start = now.subtract(1, "hour");
      else if (range === "4 hours") start = now.subtract(4, "hour");
      else if (range === "12 hours") start = now.subtract(12, "hour");
      else if (range === "24 hours") start = now.subtract(24, "hour");
      else if (range === "48 hours") start = now.subtract(48, "hour");
      else if (range === "72 hours") start = now.subtract(72, "hour");
      else if (range === "1 week") start = now.subtract(1, "week");
      setDates([start, now]);
      setActiveFilters((p) => ({ ...p, start, end: now }));
      setCurrent(1);
    }
  };

  const handleSearch = () => {
    setActiveFilters({
      field: searchField,
      value: searchValue,
      start: dates[0],
      end: dates[1],
    });
    setCurrent(1);
  };

  // ── Columns
  const columns: ColumnsType<IVRSessionResponse> = [
    {
      title: "UUID",
      dataIndex: ["Session", "ALegUUID"],
      key: "uuid",
      width: "18%",
      render: (uuid: string, record: IVRSessionResponse) => (
        <button
          className="ivr-session-id-link"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedSession(record);
          }}
          style={{
            color: themeColor,
          }}
        >
          <Phone size={12} className="ivr-phone-icon" />
          <Tooltip title={uuid} placement="topLeft">
            {truncateId(uuid)}
          </Tooltip>
        </button>
      ),
    },
    {
      title: "FROM",
      key: "ani",
      width: "14%",
      render: (_: unknown, record: IVRSessionResponse) => (
        <Tooltip title={record.Session.Session_ANI}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span className="ivr-cell-mono ivr-truncate">
              {record.Session.Session_ANI}
            </span>
            {record.Session.caller_name && (
              <span
                style={{ fontSize: "11px", color: "#8c8c8c" }}
                className="ivr-truncate"
              >
                {record.Session.caller_name}
              </span>
            )}
          </div>
        </Tooltip>
      ),
    },
    {
      title: "TO",
      key: "dnis",
      width: "12%",
      render: (_: unknown, record: IVRSessionResponse) => (
        <Tooltip title={record.Session.Session_DNIS}>
          <span className="ivr-cell-mono ivr-truncate">
            {record.Session.Session_DNIS}
          </span>
        </Tooltip>
      ),
    },
    {
      title: "DIRECTION/STATUS",
      key: "status",
      width: "15%",
      render: (_: unknown, record: IVRSessionResponse) => {
        const status = record.Session.call_status;
        const direction = record.General.direction;
        return (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
            {direction && (
              <Tag
                color={direction === "inbound" ? "blue" : "purple"}
                style={{ fontSize: "10px" }}
              >
                {direction.toUpperCase()}
              </Tag>
            )}
            {status && (
              <Tag
                color={
                  status === "SUCCESS" ||
                  status === "Answered" ||
                  status.toLowerCase() === "answered"
                    ? "success"
                    : "warning"
                }
                style={{ fontSize: "10px" }}
              >
                {status.toUpperCase()}
              </Tag>
            )}
          </div>
        );
      },
    },
    {
      title: "START TIME",
      key: "start_time",
      width: "18%",
      render: (_: unknown, record: IVRSessionResponse) => (
        <div className="ivr-date-cell">
          <span className="ivr-date-main">
            {formatServerDateLocal(record.Session.Start_Time, "MMM DD, YYYY")}
          </span>
          <span className="ivr-date-sub">
            {formatServerDateLocal(record.Session.Start_Time, "hh:mm:ss A")}
          </span>
        </div>
      ),
      sorter: (a, b) => a.Session.Start_Time - b.Session.Start_Time,
    },
    {
      title: "DURATION",
      key: "duration",
      width: "10%",
      align: "center",
      render: (_: unknown, record: IVRSessionResponse) => (
        <div className="ivr-duration-cell">
          {formatMs(record.Session.Duration)}
        </div>
      ),
      sorter: (a, b) => a.Session.Duration - b.Session.Duration,
    },
    {
      title: "EXIT REASON",
      key: "exit_reason",
      width: "13%",
      render: (_: unknown, record: IVRSessionResponse) => {
        const reason = record.IVR.Exit_Reason;
        return (
          <Tooltip title={reason}>
            <Tag
              color={reason === "FLOW_DISCONNECT" ? "success" : "processing"}
              className="ivr-exit-reason-tag"
            >
              <span className="ivr-exit-reason-text">{reason || "—"}</span>
            </Tag>
          </Tooltip>
        );
      },
    },
    {
      title: "ACTIONS",
      key: "actions",
      align: "center",
      width: "12%",
      render: (_: unknown, record: IVRSessionResponse) => (
        <div className="ivr-action-cell">
          <Tooltip title="View Session Detail">
            <button
              className="ivr-action-btn ivr-action-btn-eye"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedSession(record);
              }}
            >
              <Eye size={14} />
            </button>
          </Tooltip>
          <Tooltip title="View Raw JSON">
            <button
              className="ivr-action-btn ivr-action-btn-json"
              onClick={(e) => {
                e.stopPropagation();
                setJsonSession(record);
                setJsonModalOpen(true);
              }}
            >
              <FileJson size={14} />
            </button>
          </Tooltip>
        </div>
      ),
    },
  ];

  const renderDrawerHeader = () => {
    if (selectedSession) {
      const legsList = selectedSession.service_legs || [];
      return (
        <div
          className="ivr-execution-header-title-container"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            width: "100%",
          }}
        >
          <div
            className="back-btn"
            onClick={() => setSelectedSession(null)}
            title="Back to session list"
            style={{
              width: "28px",
              height: "28px",
              borderRadius: "6px",
              border: "1px solid var(--ivr-border, #e5e7eb)",
              background: "var(--ivr-surface, #f9fafb)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              color: "var(--ivr-text-soft, #6b7280)",
              flexShrink: 0,
              transition: "background 0.15s, box-shadow 0.15s",
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLDivElement).style.background =
                "var(--ivr-row-hover, #f3f4f6)";
              (e.currentTarget as HTMLDivElement).style.boxShadow =
                "0 1px 4px rgba(0,0,0,0.08)";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLDivElement).style.background =
                "var(--ivr-surface, #f9fafb)";
              (e.currentTarget as HTMLDivElement).style.boxShadow = "none";
            }}
          >
            <ArrowLeft size={14} />
          </div>
          <div style={{ flex: 1 }}>
            <div
              className="ivr-execution-header-title-text"
              style={{
                fontSize: "15px",
                fontWeight: 700,
                color: "var(--ivr-text)",
              }}
            >
              Session Detail
            </div>
            <div
              style={{
                fontSize: "11px",
                color: "var(--ivr-text-soft)",
                fontWeight: 400,
                marginTop: "2px",
              }}
            >
              {truncateId(selectedSession.Session.ALegUUID)} ·{" "}
              {legsList
                .map((leg: any) => leg.flow_name || leg.service_name || "Flow")
                .join(" → ")}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div
        className="ivr-execution-header-title-container"
        style={{ display: "flex", alignItems: "center", gap: "10px" }}
      >
        <span
          className="ivr-execution-header-title-text"
          style={{ color: themeColor }}
        >
          IVR Workflow Sessions
        </span>
        <Button
          icon={<RefreshCw size={14} />}
          size="small"
          type="text"
          loading={loading}
          disabled
          title="Refresh Data"
        />
      </div>
    );
  };

  const renderDrawerExtra = () => {
    if (selectedSession) {
      return (
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <span
            className="pill pill-ans"
            style={{ fontSize: "10px", padding: "3px 8px" }}
          >
            {selectedSession.Session.call_status || "Answered"}
          </span>
          <X className="drawer-close-btn" size={20} onClick={onClose} />
        </div>
      );
    }
    return <X className="drawer-close-btn" size={20} onClick={onClose} />;
  };

  return (
    <>
      <Drawer
        title={renderDrawerHeader()}
        open={open}
        onClose={onClose}
        width={drawerWidth}
        destroyOnClose
        closable={false}
        mask={false}
        className={`ivr-execution-history-drawer ${isTurboDark ? "turbo-dark" : ""}`}
        extra={renderDrawerExtra()}
        style={{ "--ivr-accent": themeColor } as any}
      >
        <div
          onMouseDown={startResizing}
          className={`resize-handle ${isResizing ? "resizing" : ""}`}
        />

        <div className="ivr-drawer-body">
          {selectedSession ? (
            <SessionDetailPanel
              session={selectedSession}
              onCloseDrawer={onClose}
              onHighlightNodes={onHighlightNodes}
              themeColor={themeColor}
              activeFlowId={flowId}
            />
          ) : (
            <div className="ivr-history-list">
              <div className="ivr-filter-section">
                <div className="ivr-filter-label">
                  START TIME IN CUSTOM RANGE
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "12px",
                  }}
                >
                  <Radio.Group
                    value={timeRange}
                    onChange={(e) => handleTimeRangeChange(e.target.value)}
                    className="ivr-time-range-group"
                  >
                    {timeShortcuts.map((r) => (
                      <Radio.Button
                        key={r}
                        value={r}
                        className="ivr-time-range-btn"
                      >
                        {r}
                      </Radio.Button>
                    ))}
                  </Radio.Group>

                  {flowId && (
                    <div
                      style={{
                        fontWeight: 500,
                        fontSize: "13px",
                        color: isTurboDark ? "#94a3b8" : "#64748b",
                      }}
                    >
                      Active Workflow:{" "}
                      <span style={{ color: themeColor }}>{flowId}</span>{" "}
                      {flowVersion && <>({flowVersion})</>}
                    </div>
                  )}
                </div>

                <div className="ivr-search-grid">
                  <Select
                    className="ivr-search-select"
                    value={searchField}
                    onChange={setSearchField}
                    size="middle"
                  >
                    <Select.Option value="aleg_uuid">Session ID</Select.Option>
                    <Select.Option value="ani">ANI</Select.Option>
                    <Select.Option value="dnis">DNIS</Select.Option>
                  </Select>

                  <Input
                    value={searchValue}
                    onChange={(e) => setSearchValue(e.target.value)}
                    placeholder="Enter Search V..."
                    size="middle"
                    className="ivr-search-input"
                    onPressEnter={handleSearch}
                  />

                  <DatePicker
                    showTime
                    use12Hours
                    format="MM-DD-YYYY hh:mm A"
                    className="ivr-datepicker"
                    value={dates[0]}
                    onChange={(val) => setDates([val, dates[1]])}
                    placeholder="mm-dd-yyyy --:-- --"
                    size="middle"
                    disabled={timeRange !== "Custom"}
                  />

                  <DatePicker
                    showTime
                    use12Hours
                    format="MM-DD-YYYY hh:mm A"
                    className="ivr-datepicker"
                    value={dates[1]}
                    onChange={(val) => setDates([dates[0], val])}
                    placeholder="mm-dd-yyyy --:-- --"
                    size="middle"
                    disabled={timeRange !== "Custom"}
                  />

                  <Button
                    type="primary"
                    onClick={handleSearch}
                    className="ivr-search-go-btn"
                  >
                    Go
                  </Button>
                </div>
              </div>

              <div className="ivr-table-wrapper">
                <Table<IVRSessionResponse>
                  loading={loading}
                  dataSource={filteredSessions}
                  columns={columns}
                  rowKey={(r) => r.Session.ALegUUID}
                  pagination={{
                    current,
                    pageSize,
                    total: filteredSessions.length,
                    showSizeChanger: true,
                    size: "small",
                    onChange: (page, pSize) => {
                      setCurrent(page);
                      setPageSize(pSize);
                    },
                  }}
                  size="middle"
                  className="ivr-execution-table"
                  onRow={(record) => ({
                    onClick: () => {
                      setSelectedSession(record);
                    },
                    style: { cursor: "pointer" },
                  })}
                />
              </div>
            </div>
          )}
        </div>
      </Drawer>

      <Modal
        title={
          <div className="ivr-json-modal-title">
            <FileJson size={16} />
            Raw Session JSON
            <Tag color="orange">Voice / IVR</Tag>
          </div>
        }
        open={jsonModalOpen}
        onCancel={() => setJsonModalOpen(false)}
        footer={[
          <Button key="close" onClick={() => setJsonModalOpen(false)}>
            Close
          </Button>,
        ]}
        width={820}
        className="ivr-json-modal"
      >
        {jsonSession && <SyntaxJsonViewer data={jsonSession} />}
      </Modal>
    </>
  );
};

export default IVRExecutionHistoryDrawer;
