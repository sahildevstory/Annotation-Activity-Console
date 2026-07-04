# Annotation Activity Console

An internal ops tool for annotation teams: a live task queue (image/audio/text),
a detail panel with a streamed, sanitized markdown AI summary, real-time updates
over WebSocket, and IndexedDB caching so the list appears instantly on reload.

This README explains **how it actually works** end to end — the data flow, each
moving part, and the visual design system — not just how to run it.

---

## 1. Run it

**Terminal 1 — mock server** (REST + WebSocket + SSE stream):
```bash
cd mock-server
npm install
npm run mock
```
Serves on `http://localhost:4000`, WS on `ws://localhost:4000/ws`. Requires Node 18+.

**Terminal 2 — the app**, from the project root:
```bash
npm install
npm run dev
```
Open http://localhost:3000.

**Tests:**
```bash
npm test
```

Env overrides if the mock runs elsewhere: `NEXT_PUBLIC_API_BASE`, `NEXT_PUBLIC_WS_URL`.

---

## 2. Architecture at a glance

```
mock-server (Express + ws)
   │  REST /api/tasks (messy payloads)
   │  WS   /ws         (live events)
   │  SSE  /api/tasks/:id/summary (streamed markdown, untrusted)
   ▼
src/lib/normalize.ts     ── turns messy RawTask → clean Task (discriminated union)
   ▼
src/store/tasksSlice.ts  ── Redux Toolkit, createEntityAdapter<Task>
   │        ▲
   │        │ dispatch(wsEventReceived) — from useTaskFeed (WS hook)
   │        │ dispatch(fetchTasksPage)  — REST fetch thunk
   │        │ dispatch(hydrateFromCache)— from IndexedDB on mount
   ▼
src/store/selectors.ts   ── memoized filter/sort/derived views (createSelector)
   ▼
src/components/Console.tsx      ── page shell, orchestrates everything below
   ├── Filters.tsx               ── search/type/status/sort controls
   ├── TaskList.tsx               ── table, pagination, row-flash-on-update
   └── TaskDetail.tsx             ── meta panel + streamed summary
         └── useTaskSummary.ts    ── SSE consumer (fetch + ReadableStream, abortable)
               └── SummaryMarkdown.tsx ── sanitizes + renders the stream
```

Nothing outside `normalize.ts` ever touches a raw API shape — every component,
selector, and hook only ever sees the clean `Task` type.

---

## 3. Data flow, step by step

### On page load
1. `Console` mounts. Two things fire in parallel:
   - `loadTaskListFromCache()` reads the last cached page out of IndexedDB
     (via `localforage`) and, if present, dispatches `hydrateFromCache` —
     the list appears **immediately**, marked stale (`isStale: true`).
   - `dispatch(fetchTasksPage(1))` hits the real REST endpoint. When it
     resolves, `isStale` clears and the cache banner disappears.
2. `useTaskFeed()` opens the WebSocket connection and starts listening.
3. Whichever finishes first is what the user sees; there's never a blank
   screen if a cache entry exists.

### Fetching a page (`tasksSlice.ts` → `fetchTasksPage`)
- Calls `GET /api/tasks?page=N&pageSize=20`.
- The raw `RawTasksResponse.items` (messy) goes through `normalizeTasks()`
  before it ever reaches the reducer.
- `tasksAdapter.setAll()` replaces the current page's entities. Pagination
  here is **page-replace**, not infinite-scroll-append (a deliberate scope
  cut — see `DECISIONS.md`).
- After loading, any previously-queued `pendingEvents` (see below) that now
  match a loaded task are replayed and applied.

### Normalizing messy data (`lib/normalize.ts`)
Each messy field has one small pure function, each returning `{ value, ok }`:
| Field | Messy input | Normalizer | Fallback if unrecognized |
|---|---|---|---|
| `status` | `"InProgress"`, `"QA"`, `"BLOCKED"`, mixed case | `normalizeStatus` | `"todo"` |
| `type` | `"video"` (not a real type) | `normalizeType` | `"unknown"` (keeps `rawType`) |
| `updatedAt` | epoch-ms number **or** ISO string | `normalizeTimestamp` | `0` (sorts last) |
| `annotationCount` | number **or** numeric string, sometimes negative | `normalizeCount` | `0` |

If **any** field had to be coerced, `normalizeTask` sets `hasDataIssues: true`
on the resulting `Task` — the UI shows a small ⚠ next to the title instead of
silently hiding the problem.

### Real-time updates (`useTaskFeed.ts` + `tasksSlice.ts`)
- Opens `ws://localhost:4000/ws`. On `message`, parses and validates the frame
  shape (`isWsEvent`), then dispatches `wsEventReceived`.
- Three event kinds: `task.updated`, `task.assigned`, `annotation.created`.
  The slice's `applyEvent()` reducer logic:
  - If the referenced task **is** loaded → apply the change in place
    (status/assignee/annotation count) via `tasksAdapter.updateOne`.
  - If it's **not** loaded yet (the mock deliberately references tasks beyond
    the current page) → push it onto `state.pendingEvents` instead of
    dropping it. It's replayed the next time a new page loads or another
    event arrives (`reconcilePendingEvents`).
- On `close`/`error`, reconnects with exponential backoff (1s → 2s → 4s...
  capped at 15s). The connection status (`wsConnected`) drives the header
  "live"/"reconnecting" indicator and the ambient ticker line.
- **Row flash**: `TaskList` keeps a `ref` of each task's previous `updatedAt`.
  When a re-render shows a different value for the same id, that row gets a
  one-shot CSS flash (`animate-flashrow`) for ~900ms — this is how a live
  update becomes *visible*, not just correct.

### Streamed AI summary (`useTaskSummary.ts` + `SummaryMarkdown.tsx`)
- Selecting a task calls `GET /api/tasks/:id/summary`, an SSE-style endpoint.
- Uses `fetch` + `response.body.getReader()` (not `EventSource`) specifically
  because `fetch` gives an `AbortController`. Switching tasks — or the
  component unmounting — aborts the in-flight stream in the effect cleanup;
  an aborted fetch is treated as expected, not surfaced as an error.
- Each SSE frame (`data: "<json-string-chunk>"`) is parsed and appended to
  `state.text`, so **markdown renders incrementally as chunks arrive**, not
  only once the stream finishes.
- **Sanitization (two layers, both before anything reaches the DOM):**
  1. `react-markdown` is used *without* `rehype-raw` — raw HTML inside
     markdown is parsed as inert text by design, never turned into live DOM.
  2. Defense in depth: the raw chunk text is also run through
     `DOMPurify.sanitize(text, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] })` before
     it reaches the parser, stripping any literal tags (the mock's
     `<img onerror>` / `<script>` payloads) entirely.
  - Net effect: the injected XSS payloads in the mock stream render as
    nothing (or inert text), never execute.

### Client-side cache (`lib/cache.ts`)
- `localforage` (IndexedDB-backed) instance, one key: the last successfully
  fetched page (`tasks`, `page`, `pageSize`, `total`, `cachedAt`).
- Written after every successful `fetchTasksPage` (fire-and-forget, wrapped
  in try/catch — a cache write failure never breaks the app).
- Read once on mount to paint instantly; the app *always* still fetches from
  the network afterward, so the cache is a speed boost, never a source of
  truth.

---

## 4. Design system ("ops console" direction)

The UI is built for fast scanning of dense, live data — closer to
Linear/Grafana/Datadog than a marketing page. Tokens live in
`tailwind.config.js` and `app/globals.css`.

**Color** (`tailwind.config.js → theme.extend.colors`)
| Token | Value | Used for |
|---|---|---|
| `bg` | `#0B0D11` | page background — graphite, not pure black |
| `surface` / `surface-raised` | `#14171C` / `#1A1E24` | table hover, code blocks |
| `border` / `border.strong` | `#23272E` / `#333944` | hairlines, hover borders |
| `ink` / `ink.muted` / `ink.faint` | `#E7E9ED` / `#8A93A3` / `#5B6472` | text hierarchy |
| `accent` | `#5B7FFF` | selection, focus rings, the live ticker |
| `signal` | `#F5A623` | reserved *only* for "live"/attention/stale states |
| `danger` / `success` | `#F2555A` / `#34D399` | errors, "done" status |
| `typeimage` / `typeaudio` / `typetext` | blue / violet / teal | per-type badges |

Accent and signal are kept strictly separated on purpose — blue always means
"interactive/selected," amber always means "pay attention" (live pulse, stale
banner). Mixing those would make the live indicator ambiguous.

**Typography**
- Mono stack (`font-mono`: JetBrains Mono → SF Mono → Menlo, all system
  fonts, no network fetch needed) for anything data-shaped: task IDs,
  timestamps, counts, uppercase table headers, type badges. This is what
  makes a dense table of numbers/ids actually scannable at a glance.
- Sans stack (`font-sans`, system UI) for titles and the summary prose body.

**Signature interaction** — the one deliberate animation budget:
- A 1px ticker line under the header sweeps an accent-colored gradient while
  the WebSocket is connected (`animate-sweep`), standing in for a heartbeat.
- When a live event actually changes a row (not just any re-render), that
  row's background flashes amber and fades over 900ms (`animate-flashrow`
  keyframe in `tailwind.config.js`, triggered from `TaskList.tsx`'s
  `useEffect` comparing each task's previous vs. current `updatedAt`).
- Everything else is intentionally quiet: no hover-lift, no page transitions,
  no decorative motion — so the one real-time signal stays legible.

**Status/type encoding**
- Status: a small colored dot + label (todo=gray, in_progress=blue,
  qa=amber, blocked=red, done=green) — cheaper to scan in a dense table than
  solid-fill chips.
- Type: an outlined badge per known type; the `"unknown"` type (the mock's
  intentionally-unrecognized `"video"` type) renders with a **dashed**
  border — a visual tell that this row's data was messy, matching the
  `hasDataIssues` warning icon.

**Accessibility / restraint**
- Visible focus rings everywhere (`:focus-visible` in `globals.css`).
- `prefers-reduced-motion: reduce` collapses all animation durations to near-zero.
- Loading state is a real skeleton (pulsing placeholder rows), not a spinner.
- Empty/no-selection states have actual guidance copy, not "No data."

---

## 5. Key files

| File | Responsibility |
|---|---|
| `src/types/task.ts` | Domain model: `Task` discriminated union, `RawTask`, `WsEvent` |
| `src/lib/normalize.ts` | Raw → clean coercion, one function per messy field |
| `src/lib/cache.ts` | IndexedDB read/write via `localforage` |
| `src/store/tasksSlice.ts` | Entity adapter, fetch thunk, WS event reducers, pending-event queue |
| `src/store/selectors.ts` | Memoized filter/sort/derived-metric selectors |
| `src/hooks/useTaskFeed.ts` | WS subscription, reconnect/backoff |
| `src/hooks/useTaskSummary.ts` | SSE stream consumer, abort-on-switch |
| `src/components/Console.tsx` | Page shell, data orchestration, live ticker |
| `src/components/TaskList.tsx` | Table, pagination, row-flash-on-update |
| `src/components/TaskDetail.tsx` | Meta panel + summary section |
| `src/components/SummaryMarkdown.tsx` | Sanitization + markdown rendering |
| `buggy/TaskTicker.tsx` | Fixed version of the Part 2 bug-hunt component |
| `buggy/TaskTicker.original.tsx` | Unmodified original, kept for diffing |
| `DECISIONS.md` | Full reasoning write-up (tradeoffs, bug-by-bug fixes, AI usage) |

---

## 6. What's intentionally out of scope

- No infinite-scroll append or virtualization — 20–100 rows/page doesn't need it.
- No optimistic "assign to me" — the mock doesn't expose a real assignment endpoint.
- Streamed summaries aren't cached in IndexedDB (listed as a bonus item).

See `DECISIONS.md` for the full tradeoff discussion and the bug-hunt writeup.