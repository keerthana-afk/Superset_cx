// All ETL date logic works in the server's local wall-clock time, the same way the
// Java scheduler used LocalDate/LocalDateTime.

export const startOfDay = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const addDays = (d: Date, n: number): Date => {
  const r = new Date(d.getTime());
  r.setDate(r.getDate() + n);
  return r;
};

export const addMonths = (d: Date, n: number): Date => new Date(d.getFullYear(), d.getMonth() + n, d.getDate());

const pad = (n: number, width = 2) => {
  let s = String(Math.abs(n));
  while (s.length < width) s = "0" + s;
  return s;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Java-style patterns: yyyy MM MMM dd HH mm ss SSS
export const formatDate = (d: Date, pattern = "yyyy-MM-dd HH:mm:ss"): string =>
  pattern.replace(/yyyy|MMM|MM|dd|HH|mm|ss|SSS/g, (tok) => {
    switch (tok) {
      case "yyyy":
        return String(d.getFullYear());
      case "MMM":
        return MONTHS[d.getMonth()];
      case "MM":
        return pad(d.getMonth() + 1);
      case "dd":
        return pad(d.getDate());
      case "HH":
        return pad(d.getHours());
      case "mm":
        return pad(d.getMinutes());
      case "ss":
        return pad(d.getSeconds());
      case "SSS":
        return pad(d.getMilliseconds(), 3);
      default:
        return tok;
    }
  });

export const isValidDate = (d: any): d is Date => d instanceof Date && !isNaN(d.getTime());

// Parses ISO and the common database text formats as LOCAL time.
export const parseDate = (value: any): Date | null => {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) return isValidDate(value) ? value : null;
  if (typeof value === "number") {
    const d = new Date(value);
    return isValidDate(d) ? d : null;
  }
  const s = String(value).trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?)?$/);
  if (m) {
    const ms = m[7] ? Number((m[7] + "00").slice(0, 3)) : 0;
    return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0), ms);
  }
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?: (\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (m) {
    return new Date(+m[3], +m[1] - 1, +m[2], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  }
  // ISO with zone, RFC formats, etc.
  const d = new Date(s);
  return isValidDate(d) ? d : null;
};

// Same text as Python's str(timedelta) and the Java DataMovementLogger: 0:00:05.123000
export const formatDuration = (ms: number): string => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const micros = Math.max(0, Math.round(ms - total * 1000)) * 1000;
  const base = `${h}:${pad(m)}:${pad(s)}`;
  return micros > 0 ? `${base}.${pad(micros, 6)}` : base;
};
