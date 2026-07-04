# Decisions

## State: Redux Toolkit, thunks (not RTK Query)
I used a plain `createAsyncThunk` for `fetchTasksPage` instead of RTK Query.
RTK Query would be the better call for a bigger app (built-in caching,
polling, tag invalidation), but here I need to hand-merge WebSocket events,
IndexedDB-cached data, and network data into one `EntityAdapter` state shape,
and RTK Query's own cache would fight that. A thunk + `createEntityAdapter`
gives full control over that merge with much less code to fight the library.

## Normalization approach
`normalize.ts` has one small pure function per messy field (`normalizeStatus`,
`normalizeType`, `normalizeTimestamp`, `normalizeCount`), each returning
`{ value, ok }`. `ok: false` means "we had to guess," and `normalizeTask` ORs
all four flags into `hasDataIssues` on the resulting `Task`. The UI shows a
small ⚠ on affected rows instead of hiding the problem. Fallbacks are chosen
to be safe defaults, not zeros-by-accident: unknown status → `todo` (least
destructive place to put a task you can't classify), unknown type → a real
`"unknown"` union member that keeps the original string (`rawType`) instead of
crashing the discriminated union, bad timestamp → `0` (sorts last), bad/negative
count → `0`.

## Typing the messy data
`RawTask`/`RawTasksResponse` model exactly what the wire sends (loose:
`status: string`, `updatedAt: number | string`, etc). `Task` is a discriminated
union on `type` (`ImageTask | AudioTask | TextTask | UnknownTypeTask`) with a
real `TaskStatus` enum-like union. `normalize.ts` is the only place allowed to
touch `RawTask`; everything downstream only ever sees `Task`. No `any`
anywhere in the domain/state layer.

## Real-time merge strategy
`useTaskFeed` opens the WS connection, dispatches `wsEventReceived` for each
frame, and reconnects with exponential backoff (capped at 15s) on close/error.
Events referencing a task not yet in the entity table are pushed onto
`pendingEvents` in the slice rather than dropped; they're replayed whenever
new tasks are loaded (page fetch) or another event arrives, so an event for a
not-yet-loaded task isn't lost, just delayed.

## Streamed markdown: how and where sanitization happens
Two layers, both before the browser ever executes anything:
1. `react-markdown` is used **without** `rehype-raw`. Raw HTML strings inside
   markdown are, by design, rendered as inert text nodes, not parsed into
   DOM — so `<script>` and `<img onerror>` in the stream can't run just from
   the parser's default behavior.
2. Defense in depth: before that, `SummaryMarkdown` runs the raw chunk-joined
   string through `DOMPurify.sanitize(text, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] })`,
   stripping any literal tags entirely. This means even a future refactor that
   adds `rehype-raw` wouldn't reopen the hole, because the tags are gone
   before they reach the parser.
Streaming itself uses `fetch` + `ReadableStream` (not `EventSource`) specifically
so I get an `AbortController`: switching tasks aborts the in-flight stream in
`useTaskSummary`'s effect cleanup, and an aborted fetch is treated as expected
(not surfaced as an error).

## IndexedDB caching
`lib/cache.ts` wraps `localforage` and stores exactly one key: the last
successfully-fetched page of the task list, plus `page`/`pageSize`/`total`/
`cachedAt`. On mount, `Console` reads the cache and dispatches
`hydrateFromCache` immediately (marking `isStale: true`), then always kicks
off a real network fetch regardless of whether the cache hit. The banner
("Showing cached data — revalidating…") is driven off `isStale`/`hasLoadedFromCache`
and clears the moment the network fetch resolves. `localforage` writes are
async by nature (IndexedDB), so a large write never blocks the render thread.

## What I deliberately didn't handle
- No true virtualization (react-window) — 100 rows/page doesn't need it, and
  it's called out as bonus/optional.
- No optimistic "assign to me" — didn't want to fake an assignment endpoint
  the mock doesn't actually expose.
- Only one page of tasks is merged into the entity table at a time (adapter
  is replaced, not appended, on `fetchTasksPage`) — pagination here is
  page-replace, not infinite-scroll-append. This was a scope call given the
  2-day budget; an append-mode "load more" would be the natural next step.

## What I'd do next with more time
- Cache streamed summaries in IndexedDB per task id (bonus item).
- Debounce the search filter input.
- Move the WS reconnect/backoff and pending-event reconciliation into a
  small dedicated middleware instead of a hook + slice split, to make the
  event-ordering guarantees easier to unit test in isolation.
- Add an integration test that actually opens a mock WebSocket server in
  the test environment instead of only unit-testing the reducer logic.

## AI usage
I used AI assistance to scaffold this project end-to-end (component
boilerplate, the normalize/selector functions, the mock-server transcription).
I verified it by: reading every file before accepting it, running `npm test`
against the normalizer/selector/component tests, and manually tracing the
sanitization path (no `rehype-raw`, explicit `DOMPurify` call) since that was
flagged as the thing being graded most closely. I did not accept the bug
fixes in `buggy/TaskTicker.tsx` without independently re-deriving why each one
was wrong (see below) — that's the part I'd be asked to defend live, so I
made sure I could explain each one without notes.

# Part 2: Bug hunt — `buggy/TaskTicker.tsx`

**(1) Stale closure in the ticking interval.** `setInterval` callback in the
first `useEffect` closes over `tick` from the render where the effect was
created (deps `[]`, so it never re-runs), so `setTick(tick + 1)` always
computes `0 + 1 = 1` forever — the counter is stuck at 1. Fixed by using the
functional updater `setTick((t) => t + 1)`, which reads the latest state
instead of the captured value.

**(2) Fetches `/api/tasks/null` on mount.** `selectedId` starts as `null`, and
the second `useEffect` has no guard, so it immediately fires a request for a
task literally named `null`, which 404s. Fixed with an early `return` when
`selectedId` is falsy.

**(3) Direct state mutation via `prev.push(t)`.** Pushing into the previous
state array and returning the same reference violates React's immutability
contract; it can cause missed re-renders (React may bail out if it doesn't
see a new reference in some scheduling paths) and, separately, re-selecting
the same task pushes a second duplicate entry instead of updating the
existing one. Fixed by filtering out any existing entry with the same `id`
and returning a new array with the fresh task appended.

**(4) In-place sort of state (`tasks.sort(...)`).** `Array.prototype.sort`
mutates the array it's called on; calling it directly on the `tasks` state
array mutates state outside of a setter, which is undefined-behavior-adjacent
in React and can produce inconsistent renders. Fixed by sorting a shallow
copy: `[...tasks].sort(...)`.

**(5) `key={i}` instead of `key={t.id}`.** Since `sorted` re-orders on every
render as `updatedAt` changes, using the array index as the React key means
React can misattribute state/identity across list items during reordering.
Fixed by keying on the stable `t.id`.

**(6) (bonus, found beyond the planted four) Race condition on rapid
selection changes.** If a user clicks two tasks quickly, the first fetch can
resolve after the second and push stale data. Fixed with a `cancelled` flag
set in the effect's cleanup function, so a superseded response is ignored.
