import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.Reader;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.sql.Clob;
import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.ResultSetMetaData;
import java.sql.Timestamp;
import java.sql.Types;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executors;

/**
 * CX ETL Scheduler - InterSystems Cache JDBC bridge.
 *
 * Read-only helper that lets the Node.js ETL engine read AACC CCMS_STAT through the
 * existing cache-jdbc driver. It listens on 127.0.0.1 only, every request must carry the
 * shared token (X-Bridge-Token), and it stores no credentials: Node sends them per request.
 *
 * Run:  java -cp cache-jdbc-2.0.0.jar CacheBridge.java
 * Env:  ETL_CACHE_BRIDGE_TOKEN (required), ETL_CACHE_BRIDGE_PORT (default 7071)
 *
 * Endpoints (POST JSON unless noted):
 *   GET /health
 *   /test     {url,user,password}
 *   /tables   {url,user,password,schema?}
 *   /columns  {url,user,password,schema?,table}
 *   /query    {url,user,password,sql,params:[{t:'ts'|'s'|'n'|'null',v}],fetchSize,maxRows}
 *             -> NDJSON: {"columns":[...]}  then one JSON array per row, then {"done":true,"count":n}
 */
public class CacheBridge {

    private static final String DRIVER = "com.intersys.jdbc.CacheDriver";
    private static final DateTimeFormatter TS = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss.SSS");
    private static String token;

    public static void main(String[] args) throws Exception {
        token = System.getenv("ETL_CACHE_BRIDGE_TOKEN");
        if (token == null || token.trim().isEmpty()) {
            System.err.println("ETL_CACHE_BRIDGE_TOKEN is not set. Refusing to start without a token.");
            System.exit(2);
        }
        int port = 7071;
        String p = System.getenv("ETL_CACHE_BRIDGE_PORT");
        if (p != null && !p.trim().isEmpty()) port = Integer.parseInt(p.trim());

        String driverInfo;
        try {
            Class<?> c = Class.forName(DRIVER);
            java.sql.Driver d = (java.sql.Driver) c.getDeclaredConstructor().newInstance();
            driverInfo = DRIVER + " " + d.getMajorVersion() + "." + d.getMinorVersion();
        } catch (Throwable t) {
            driverInfo = null;
            System.err.println("WARNING: " + DRIVER + " not found on the classpath: " + t);
        }
        final String driverText = driverInfo;
        DriverManager.setLoginTimeout(15);

        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", port), 32);
        server.setExecutor(Executors.newFixedThreadPool(8));
        server.createContext("/", ex -> {
            try {
                if (!authorized(ex)) {
                    sendJson(ex, 401, "{\"error\":\"unauthorized\"}");
                    return;
                }
                String path = ex.getRequestURI().getPath();
                if ("/health".equals(path)) {
                    sendJson(ex, 200, "{\"ok\":" + (driverText != null) + ",\"driver\":" + str(driverText) + "}");
                    return;
                }
                if (!"POST".equalsIgnoreCase(ex.getRequestMethod())) {
                    sendJson(ex, 405, "{\"error\":\"POST required\"}");
                    return;
                }
                Map<String, Object> body = asMap(new Json(readBody(ex.getRequestBody())).parse());
                switch (path) {
                    case "/test": test(ex, body); break;
                    case "/tables": tables(ex, body); break;
                    case "/columns": columns(ex, body); break;
                    case "/query": query(ex, body); break;
                    default: sendJson(ex, 404, "{\"error\":\"not found\"}");
                }
            } catch (Throwable t) {
                try {
                    sendJson(ex, 400, "{\"error\":" + str(message(t)) + "}");
                } catch (Throwable ignored) {
                    // response already started
                }
            } finally {
                ex.close();
            }
        });
        server.start();
        System.out.println("CacheBridge listening on 127.0.0.1:" + port + (driverText != null ? " (" + driverText + ")" : " (driver missing)"));
    }

    private static boolean authorized(HttpExchange ex) throws Exception {
        String h = ex.getRequestHeaders().getFirst("X-Bridge-Token");
        if (h == null) return false;
        return MessageDigest.isEqual(h.getBytes(StandardCharsets.UTF_8), token.getBytes(StandardCharsets.UTF_8));
    }

    private static Connection open(Map<String, Object> b) throws Exception {
        Class.forName(DRIVER);
        String url = String.valueOf(b.get("url"));
        if (!url.startsWith("jdbc:Cache://")) throw new IllegalArgumentException("Only jdbc:Cache:// URLs are allowed");
        Connection c = DriverManager.getConnection(url, String.valueOf(b.getOrDefault("user", "")), String.valueOf(b.getOrDefault("password", "")));
        c.setReadOnly(true);
        return c;
    }

    private static void test(HttpExchange ex, Map<String, Object> b) throws Exception {
        try (Connection c = open(b)) {
            DatabaseMetaData m = c.getMetaData();
            sendJson(ex, 200, "{\"ok\":true,\"version\":" + str(m.getDatabaseProductName() + " " + m.getDatabaseProductVersion())
                    + ",\"catalog\":" + str(c.getCatalog()) + "}");
        }
    }

    private static void tables(HttpExchange ex, Map<String, Object> b) throws Exception {
        String schema = b.get("schema") == null ? null : String.valueOf(b.get("schema"));
        StringBuilder sb = new StringBuilder("{\"tables\":[");
        try (Connection c = open(b); ResultSet rs = c.getMetaData().getTables(null, schema, "%", new String[] { "TABLE", "VIEW" })) {
            boolean first = true;
            while (rs.next()) {
                String s = rs.getString("TABLE_SCHEM");
                if (s != null && (s.startsWith("%") || s.equalsIgnoreCase("INFORMATION_SCHEMA") || s.startsWith("Ens"))) continue;
                if (!first) sb.append(',');
                first = false;
                sb.append("{\"schema\":").append(str(s)).append(",\"name\":").append(str(rs.getString("TABLE_NAME")))
                        .append(",\"type\":").append(str(rs.getString("TABLE_TYPE"))).append('}');
            }
        }
        sendJson(ex, 200, sb.append("]}").toString());
    }

    private static void columns(HttpExchange ex, Map<String, Object> b) throws Exception {
        String schema = b.get("schema") == null ? null : String.valueOf(b.get("schema"));
        String table = String.valueOf(b.get("table"));
        StringBuilder sb = new StringBuilder("{\"columns\":[");
        try (Connection c = open(b); ResultSet rs = c.getMetaData().getColumns(null, schema, table, "%")) {
            boolean first = true;
            while (rs.next()) {
                if (!first) sb.append(',');
                first = false;
                sb.append("{\"name\":").append(str(rs.getString("COLUMN_NAME"))).append(",\"typeName\":")
                        .append(str(rs.getString("TYPE_NAME"))).append(",\"size\":").append(rs.getInt("COLUMN_SIZE"))
                        .append(",\"nullable\":").append(rs.getInt("NULLABLE") != DatabaseMetaData.columnNoNulls).append('}');
            }
        }
        sendJson(ex, 200, sb.append("]}").toString());
    }

    private static void query(HttpExchange ex, Map<String, Object> b) throws Exception {
        String sql = String.valueOf(b.get("sql")).trim();
        String head = sql.toLowerCase();
        if (!(head.startsWith("select") || head.startsWith("with"))) throw new IllegalArgumentException("Only SELECT queries are allowed");
        int fetchSize = b.get("fetchSize") instanceof Number ? ((Number) b.get("fetchSize")).intValue() : 1000;
        int maxRows = b.get("maxRows") instanceof Number ? ((Number) b.get("maxRows")).intValue() : 0;
        List<Object> params = b.get("params") instanceof List ? asList(b.get("params")) : new ArrayList<>();

        try (Connection c = open(b); PreparedStatement ps = c.prepareStatement(sql)) {
            ps.setFetchSize(fetchSize);
            if (maxRows > 0) ps.setMaxRows(maxRows);
            for (int i = 0; i < params.size(); i++) {
                Map<String, Object> prm = asMap(params.get(i));
                String t = String.valueOf(prm.get("t"));
                Object v = prm.get("v");
                switch (t) {
                    case "ts": ps.setTimestamp(i + 1, Timestamp.valueOf(String.valueOf(v))); break;
                    case "n":
                        if (v instanceof BigDecimal && ((BigDecimal) v).scale() <= 0) ps.setLong(i + 1, ((BigDecimal) v).longValue());
                        else ps.setBigDecimal(i + 1, (BigDecimal) v);
                        break;
                    case "null": ps.setNull(i + 1, Types.VARCHAR); break;
                    default: ps.setString(i + 1, String.valueOf(v));
                }
            }
            try (ResultSet rs = ps.executeQuery()) {
                ResultSetMetaData md = rs.getMetaData();
                int n = md.getColumnCount();
                ex.getResponseHeaders().set("Content-Type", "application/x-ndjson; charset=utf-8");
                ex.sendResponseHeaders(200, 0);
                OutputStream out = ex.getResponseBody();
                StringBuilder sb = new StringBuilder("{\"columns\":[");
                for (int i = 1; i <= n; i++) {
                    if (i > 1) sb.append(',');
                    sb.append("{\"name\":").append(str(md.getColumnLabel(i))).append(",\"typeName\":").append(str(md.getColumnTypeName(i))).append('}');
                }
                write(out, sb.append("]}\n").toString());
                long count = 0;
                try {
                    StringBuilder chunk = new StringBuilder();
                    while (rs.next()) {
                        chunk.append('[');
                        for (int i = 1; i <= n; i++) {
                            if (i > 1) chunk.append(',');
                            chunk.append(value(rs, i, md.getColumnType(i)));
                        }
                        chunk.append("]\n");
                        count++;
                        if (count % 500 == 0) {
                            write(out, chunk.toString());
                            chunk.setLength(0);
                            out.flush();
                        }
                    }
                    write(out, chunk.toString());
                    write(out, "{\"done\":true,\"count\":" + count + "}\n");
                } catch (Throwable t) {
                    write(out, "{\"error\":" + str(message(t)) + "}\n");
                }
                out.flush();
            }
        }
    }

    private static String value(ResultSet rs, int i, int type) throws Exception {
        switch (type) {
            case Types.TIMESTAMP:
            case Types.TIMESTAMP_WITH_TIMEZONE: {
                Timestamp t = rs.getTimestamp(i);
                return t == null ? "null" : str(t.toLocalDateTime().format(TS));
            }
            case Types.DATE: {
                java.sql.Date d = rs.getDate(i);
                return d == null ? "null" : str(d.toLocalDate().toString());
            }
            case Types.TINYINT:
            case Types.SMALLINT:
            case Types.INTEGER:
            case Types.BIGINT: {
                long l = rs.getLong(i);
                return rs.wasNull() ? "null" : Long.toString(l);
            }
            case Types.DECIMAL:
            case Types.NUMERIC: {
                BigDecimal d = rs.getBigDecimal(i);
                return d == null ? "null" : d.toPlainString();
            }
            case Types.FLOAT:
            case Types.REAL:
            case Types.DOUBLE: {
                double d = rs.getDouble(i);
                return rs.wasNull() || Double.isNaN(d) || Double.isInfinite(d) ? "null" : Double.toString(d);
            }
            case Types.BIT:
            case Types.BOOLEAN: {
                boolean v = rs.getBoolean(i);
                return rs.wasNull() ? "null" : Boolean.toString(v);
            }
            case Types.CLOB: {
                Clob c = rs.getClob(i);
                if (c == null) return "null";
                try (Reader r = c.getCharacterStream()) {
                    StringBuilder sb = new StringBuilder();
                    char[] buf = new char[4096];
                    int k;
                    while ((k = r.read(buf)) > 0) sb.append(buf, 0, k);
                    return str(sb.toString());
                }
            }
            default: {
                Object o = rs.getObject(i);
                return o == null ? "null" : str(o.toString());
            }
        }
    }

    // ---------- small helpers ----------

    private static String message(Throwable t) {
        String m = t.getMessage();
        return t.getClass().getSimpleName() + (m == null ? "" : ": " + m);
    }

    private static void write(OutputStream out, String s) throws IOException {
        out.write(s.getBytes(StandardCharsets.UTF_8));
    }

    private static void sendJson(HttpExchange ex, int status, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        ex.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = ex.getResponseBody()) {
            os.write(bytes);
        }
    }

    private static String readBody(InputStream in) throws IOException {
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) {
            bo.write(buf, 0, n);
            if (bo.size() > 1_000_000) throw new IOException("Request too large");
        }
        return new String(bo.toByteArray(), StandardCharsets.UTF_8);
    }

    private static String str(String s) {
        if (s == null) return "null";
        StringBuilder sb = new StringBuilder("\"");
        for (int i = 0; i < s.length(); i++) {
            char ch = s.charAt(i);
            switch (ch) {
                case '"': sb.append("\\\""); break;
                case '\\': sb.append("\\\\"); break;
                case '\n': sb.append("\\n"); break;
                case '\r': sb.append("\\r"); break;
                case '\t': sb.append("\\t"); break;
                default:
                    if (ch < 0x20) sb.append(String.format("\\u%04x", (int) ch));
                    else sb.append(ch);
            }
        }
        return sb.append('"').toString();
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> asMap(Object o) {
        if (!(o instanceof Map)) throw new IllegalArgumentException("JSON object expected");
        return (Map<String, Object>) o;
    }

    @SuppressWarnings("unchecked")
    private static List<Object> asList(Object o) {
        return (List<Object>) o;
    }

    /** Minimal JSON parser for request bodies (objects, arrays, strings, numbers, booleans, null). */
    static final class Json {
        private final String s;
        private int i;

        Json(String s) { this.s = s; }

        Object parse() {
            Object v = value();
            ws();
            if (i != s.length()) throw new IllegalArgumentException("Trailing JSON content");
            return v;
        }

        private void ws() { while (i < s.length() && Character.isWhitespace(s.charAt(i))) i++; }

        private Object value() {
            ws();
            if (i >= s.length()) throw new IllegalArgumentException("Unexpected end of JSON");
            char c = s.charAt(i);
            if (c == '{') return object();
            if (c == '[') return array();
            if (c == '"') return string();
            if (s.startsWith("true", i)) { i += 4; return Boolean.TRUE; }
            if (s.startsWith("false", i)) { i += 5; return Boolean.FALSE; }
            if (s.startsWith("null", i)) { i += 4; return null; }
            return number();
        }

        private Map<String, Object> object() {
            Map<String, Object> m = new LinkedHashMap<>();
            i++;
            ws();
            if (s.charAt(i) == '}') { i++; return m; }
            while (true) {
                ws();
                String k = string();
                ws();
                if (s.charAt(i++) != ':') throw new IllegalArgumentException("':' expected");
                m.put(k, value());
                ws();
                char c = s.charAt(i++);
                if (c == '}') return m;
                if (c != ',') throw new IllegalArgumentException("',' expected");
            }
        }

        private List<Object> array() {
            List<Object> l = new ArrayList<>();
            i++;
            ws();
            if (s.charAt(i) == ']') { i++; return l; }
            while (true) {
                l.add(value());
                ws();
                char c = s.charAt(i++);
                if (c == ']') return l;
                if (c != ',') throw new IllegalArgumentException("',' expected");
            }
        }

        private String string() {
            if (s.charAt(i) != '"') throw new IllegalArgumentException("String expected");
            i++;
            StringBuilder sb = new StringBuilder();
            while (true) {
                char c = s.charAt(i++);
                if (c == '"') return sb.toString();
                if (c == '\\') {
                    char e = s.charAt(i++);
                    switch (e) {
                        case 'n': sb.append('\n'); break;
                        case 'r': sb.append('\r'); break;
                        case 't': sb.append('\t'); break;
                        case 'b': sb.append('\b'); break;
                        case 'f': sb.append('\f'); break;
                        case 'u': sb.append((char) Integer.parseInt(s.substring(i, i + 4), 16)); i += 4; break;
                        default: sb.append(e);
                    }
                } else sb.append(c);
            }
        }

        private BigDecimal number() {
            int start = i;
            while (i < s.length() && "+-0123456789.eE".indexOf(s.charAt(i)) >= 0) i++;
            if (start == i) throw new IllegalArgumentException("Unexpected JSON character at " + i);
            return new BigDecimal(s.substring(start, i));
        }
    }
}
