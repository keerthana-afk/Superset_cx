# COJ IVR Client — cx-designer integration: fixes applied

This package contains the `coj_client` React app with the cx-designer module
fixed and cleaned up per your requirements. `node_modules` and `build` are
NOT included — you must run `npm install` before building/running.

## 1. Install

```bash
cd client
npm install --legacy-peer-deps
```

Only **one new dependency** was added on top of what was already in
`package.json`:

- `bootstrap-daterangepicker` (peer dependency required by
  `react-bootstrap-daterangepicker`, which was already listed but its own
  dependency was missing)

Everything else needed was already declared in `package.json`.

## 2. Bugs fixed (pre-existing, found while making the build pass)

- **`src/core/data/constants/index.ts`** — a line had been pasted in as
  UTF-16 text inside a UTF-8 file (showed up as literal null bytes),
  breaking the TypeScript compiler for the _entire_ project. Decoded and
  repaired.
- **`src/pages/cx-designer/workflows/designer/nodes/validate-config.tsx`**
  — a `const { Text } = Typography;` statement sat between two import
  blocks, which fails ESLint's `import/first` rule and CI builds
  (`CI=true` treats warnings as errors). Moved below the imports.
- **Missing constants** used by the designer's conversation-preview panel:
  `getContrastColor`, `PRESET_BG_COLORS`, `PRESET_BG_IMAGES`,
  `PRESET_ACCENT_COLORS` — existed in the Agnocon source but were never
  copied into COJ's `core/data/constants`. Added.
- **`decryptConfig`** — used by `top-tool-bar/export-json.tsx`, existed
  only in Agnocon (and used Vite's `import.meta.env`, which breaks CRA's
  webpack build). Re-implemented in `src/utils/common-function.ts` using
  CRA's `process.env.REACT_APP_CRYPTO_SECRET_KEY` and the already-installed
  `crypto-js` package.

## 3. Backend-schema mismatches fixed (using your actual COJ_Server GraphQL schema)

- **`GET_AUDIO_GROUPS_OPTIONS`** (`core/data/queries/audio-groups`) was
  querying a field `getAudioGroups` that doesn't exist on your schema.
  Your backend only exposes `audioGroups(limit, offset, ...)` returning
  `{ totalCount, audioGroups: [...] }`. Fixed the query and its consumer in
  `nodes/property-config.tsx`.
- **`GET_NODE_PROPERTIES`** (`core/data/queries/workflow-module`) was
  badly mismatched: used a `$nodeType` argument your schema doesn't accept,
  requested fields (`property_key`, `default_value`, `options`) that don't
  exist on your `NodeProperty` type, and expected a flat array when your
  backend returns `{ totalCount, nodeProperties: [...] }`. Rewrote the
  query to match your real schema (aliased as `getNodeProperties` so the
  6 consumer files needed minimal changes) and fixed the data-access path
  and invalid variables in all 6 files that use it:
  `App.tsx`, `nodes/property-config.tsx`, `nodes/event-handler-config.tsx`,
  `nodes/menu-config.tsx`, `nodes/prompt-collect-config.tsx`,
  `nodes/queue-to-config.tsx`.
- **`nodes/database-queries`** — the existing file was a placeholder stub
  with a schema that didn't match what `nodes/database-config.tsx` actually
  calls. Replaced with the full real query set
  (`GET_MSSQL_DATABASES`, `GET_MSSQL_TABLES`, `GET_MSSQL_COLUMNS`,
  `EXECUTE_MSSQL_QUERY`, `GET_MYSQL_*`, `GET_POSTGRES_*`, etc.).
  **⚠️ Your backend currently has NO resolvers implementing these
  operations** (checked `src/schema` and `src/resolvers` in COJ_Server —
  nothing for `identityProviders`, `getMssqlDatabases`, etc.). The
  Database node will compile and appear in the palette, but will error at
  runtime if a user tries to use it. Either implement these resolvers, or
  let me know and I'll remove the Database node the same way the digital
  nodes were removed (see below).
- Also fixed a **pre-existing latent bug** in `property-config.tsx`: the
  property label/value lookup referenced `f.label`/`f.value`, fields that
  never existed in any version of the query. Fixed to use the real
  `property` / `property_label` fields.

## 4. Digital-only features removed (per your request — voice/IVR only)

Cleanly removed, including all imports, JSX, state, and palette entries —
verified with a project-wide grep that nothing references the deleted
files:

- **Send Message** — deleted `nodes/sendmessage-config.tsx`,
  `palettes/node-palettes/send-message.tsx`
- **Form Builder** — deleted the entire `form-builder/` folder. The one
  file that was also shared with the voice conversation-preview panel
  (`locales.ts`, a language-name lookup) was moved to a new
  `workflows/designer/shared/` folder before the rest was deleted.
- **Digital Page designer** — deleted
  `palettes/node-palettes/page-node.tsx`. Note: `nodes/page-connector-config.tsx`
  and the `pageconnector` / `pageentry` node types were **kept** — those
  are the voice IVR page-navigation nodes, a different feature despite the
  similar name.
- **Notify** — deleted `nodes/notify-config.tsx`

Also removed now-unused icon imports (`Bell`, `MessageSquareCode`,
`LayoutDashboard`, `Monitor`) that would otherwise trip CRA's
warnings-as-errors build.

## 5. Status as of this package

- `tsc --noEmit`: **0 errors**
- Production build (`npm run build`): was progressing past all previously
  found errors in this environment, but the build takes 25–30+ minutes for
  this codebase and kept getting interrupted by environment restarts
  before finishing. **Please run `npm run build` yourself to get a
  confirmed clean result** — if anything surfaces, send me the exact
  error output and I'll fix it immediately.

## 6. Still outstanding / needs your input

- **Database node backend support** — see section 3 above.
- Voice-only pieces that exist in Agnocon but are still missing in COJ
  (`audio-group/`, `audio-prompts/`, `settings/page.tsx`,
  `templates/list.tsx`, skill-members management) were not yet ported —
  each needs its query paths adapted to `core/data/queries/...` and
  verified against your backend schema the same way the fixes above were
  done. Let me know if you want these next.
