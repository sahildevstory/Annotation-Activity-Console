// "use client";

// import { useEffect, useMemo, useState } from "react";
// import { useDispatch, useSelector } from "react-redux";
// import type { AppDispatch, RootState } from "@/store/store";
// import { fetchTasksPage, hydrateFromCache } from "@/store/tasksSlice";
// import { selectFilteredSortedTasks, selectTasksMeta, selectTaskById, type TaskFilters } from "@/store/selectors";
// import { useTaskFeed } from "@/hooks/useTaskFeed";
// import { loadTaskListFromCache, saveTaskListToCache } from "@/lib/cache";
// import { Filters } from "./Filters";
// import { TaskList } from "./TaskList";
// import { TaskDetail } from "./TaskDetail";

// const DEFAULT_FILTERS: TaskFilters = {
//   type: "all",
//   status: "all",
//   search: "",
//   sortBy: "updatedAt",
//   sortDir: "desc",
// };

// export function Console() {
//   const dispatch = useDispatch<AppDispatch>();
//   const meta = useSelector(selectTasksMeta);
//   const [filters, setFilters] = useState<TaskFilters>(DEFAULT_FILTERS);
//   const [selectedId, setSelectedId] = useState<string | null>(null);

//   const tasks = useSelector((s: RootState) => selectFilteredSortedTasks(s, filters));
//   const selectedTask = useSelector(selectedId ? selectTaskById(selectedId) : () => null);

//   useTaskFeed();

//   // 1) show cached data immediately, 2) revalidate from network
//   useEffect(() => {
//     let cancelled = false;
//     loadTaskListFromCache().then((cached) => {
//       if (cancelled || !cached) return;
//       dispatch(hydrateFromCache(cached));
//     });
//     dispatch(fetchTasksPage(1));
//     return () => {
//       cancelled = true;
//     };
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [dispatch]);

//   // persist latest successful fetch to IndexedDB
//   useEffect(() => {
//     if (meta.status !== "succeeded") return;
//     saveTaskListToCache({ tasks, total: meta.total, page: meta.page, pageSize: meta.pageSize });
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [meta.status, meta.page, meta.total]);

//   const staleBanner = useMemo(() => {
//     if (meta.hasLoadedFromCache) return "Showing cached data — revalidating";
//     if (meta.status === "failed") return `Couldn't reach the server: ${meta.error}`;
//     return null;
//   }, [meta]);

//   return (
//     <div className="flex flex-col h-screen bg-bg">
//       <header className="shrink-0">
//         <div className="flex items-center justify-between px-5 pt-4 pb-3">
//           <div>
//             <div className="font-mono text-[10px] tracking-[0.18em] text-ink-faint uppercase mb-0.5">
//               Operations
//             </div>
//             <h1 className="text-[15px] font-semibold text-ink tracking-tight">Annotation Activity Console</h1>
//           </div>
//           <div className="flex items-center gap-2 font-mono text-[11px]">
//             <span
//               className={`relative flex h-1.5 w-1.5 rounded-full ${
//                 meta.wsConnected ? "bg-success" : "bg-signal"
//               }`}
//             >
//               {meta.wsConnected && (
//                 <span className="absolute inline-flex h-full w-full rounded-full bg-success opacity-60 animate-ping" />
//               )}
//             </span>
//             <span className={meta.wsConnected ? "text-ink-muted" : "text-signal"}>
//               {meta.wsConnected ? "live" : "reconnecting"}
//             </span>
//           </div>
//         </div>

//         {/* signature element: an ambient ticker line standing in for the WS heartbeat */}
//         <div className="relative h-px bg-border overflow-hidden">
//           {meta.wsConnected && (
//             <div className="absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-transparent via-accent to-transparent animate-sweep" />
//           )}
//         </div>
//       </header>

//       {staleBanner && (
//         <div className="shrink-0 px-5 py-1.5 text-[12px] font-mono flex items-center gap-2 bg-signal-soft text-signal border-b border-border">
//           <span className="h-1 w-1 rounded-full bg-signal" />
//           {staleBanner}
//         </div>
//       )}

//       <Filters filters={filters} onChange={setFilters} />

//       <div className="flex flex-1 overflow-hidden">
//         <div className="flex-1 border-r border-border overflow-hidden">
//           {meta.status === "loading" && !meta.hasLoadedFromCache && tasks.length === 0 ? (
//             <ListSkeleton />
//           ) : (
//             <TaskList
//               tasks={tasks}
//               selectedId={selectedId}
//               onSelect={setSelectedId}
//               page={meta.page}
//               pageSize={meta.pageSize}
//               total={meta.total}
//               onPageChange={(p) => dispatch(fetchTasksPage(p))}
//             />
//           )}
//         </div>
//         <div className="w-[380px] shrink-0 overflow-hidden bg-surface">
//           <TaskDetail task={selectedTask ?? null} />
//         </div>
//       </div>
//     </div>
//   );
// }

// function ListSkeleton() {
//   return (
//     <div className="p-3 space-y-2">
//       {Array.from({ length: 10 }).map((_, i) => (
//         <div key={i} className="h-9 rounded bg-surface animate-pulse" style={{ animationDelay: `${i * 40}ms` }} />
//       ))}
//     </div>
//   );
// }
"use client";

import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "@/store/store";
import { fetchTasksPage, hydrateFromCache } from "@/store/tasksSlice";
import { selectFilteredSortedTasks, selectTasksMeta, selectTaskById, type TaskFilters } from "@/store/selectors";
import { useTaskFeed } from "@/hooks/useTaskFeed";
import { loadTaskListFromCache, saveTaskListToCache } from "@/lib/cache";
import { Filters } from "./Filters";
import { TaskList } from "./TaskList";
import { TaskDetail } from "./TaskDetail";

const DEFAULT_FILTERS: TaskFilters = {
  type: "all",
  status: "all",
  search: "",
  sortBy: "updatedAt",
  sortDir: "desc",
};

export function Console() {
  const dispatch = useDispatch<AppDispatch>();
  const meta = useSelector(selectTasksMeta);
  const [filters, setFilters] = useState<TaskFilters>(DEFAULT_FILTERS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  const tasks = useSelector((s: RootState) => selectFilteredSortedTasks(s, filters));
  const selectedTask = useSelector(selectedId ? selectTaskById(selectedId) : () => null);

  useTaskFeed();

  // Handle mobile detail view
  const handleTaskSelect = (id: string) => {
    setSelectedId(id);
    setIsDetailOpen(true);
    // On mobile, this will trigger the detail slide-in
  };

  const handleCloseDetail = () => {
    setIsDetailOpen(false);
    // Delay clearing selection to allow animation
    setTimeout(() => setSelectedId(null), 300);
  };

  // 1) show cached data immediately, 2) revalidate from network
  useEffect(() => {
    let cancelled = false;
    loadTaskListFromCache().then((cached) => {
      if (cancelled || !cached) return;
      dispatch(hydrateFromCache(cached));
    });
    dispatch(fetchTasksPage(1));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch]);

  // persist latest successful fetch to IndexedDB
  useEffect(() => {
    if (meta.status !== "succeeded") return;
    saveTaskListToCache({ tasks, total: meta.total, page: meta.page, pageSize: meta.pageSize });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta.status, meta.page, meta.total]);

  const staleBanner = useMemo(() => {
    if (meta.hasLoadedFromCache) return "Showing cached data — revalidating";
    if (meta.status === "failed") return `Couldn't reach the server: ${meta.error}`;
    return null;
  }, [meta]);

  return (
    <div className="flex flex-col h-screen bg-bg">
      <header className="shrink-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between px-4 sm:px-5 pt-4 pb-3 gap-2 sm:gap-0">
          <div>
            <div className="font-mono text-[10px] tracking-[0.18em] text-ink-faint uppercase mb-0.5">
              Operations
            </div>
            <h1 className="text-[15px] font-semibold text-ink tracking-tight">
              Annotation Activity Console
            </h1>
          </div>
          <div className="flex items-center gap-2 font-mono text-[11px]">
            <span
              className={`relative flex h-1.5 w-1.5 rounded-full ${
                meta.wsConnected ? "bg-success" : "bg-signal"
              }`}
            >
              {meta.wsConnected && (
                <span className="absolute inline-flex h-full w-full rounded-full bg-success opacity-60 animate-ping" />
              )}
            </span>
            <span className={meta.wsConnected ? "text-ink-muted" : "text-signal"}>
              {meta.wsConnected ? "live" : "reconnecting"}
            </span>
          </div>
        </div>

        {/* signature element: an ambient ticker line standing in for the WS heartbeat */}
        <div className="relative h-px bg-border overflow-hidden">
          {meta.wsConnected && (
            <div className="absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-transparent via-accent to-transparent animate-sweep" />
          )}
        </div>
      </header>

      {staleBanner && (
        <div className="shrink-0 px-4 sm:px-5 py-1.5 text-[12px] font-mono flex items-center gap-2 bg-signal-soft text-signal border-b border-border">
          <span className="h-1 w-1 rounded-full bg-signal flex-shrink-0" />
          <span className="truncate">{staleBanner}</span>
        </div>
      )}

      <Filters filters={filters} onChange={setFilters} />

      <div className="flex flex-1 overflow-hidden relative">
        {/* Task List - takes full width on mobile, flex-1 on desktop */}
        <div className="flex-1 overflow-hidden w-full">
          {meta.status === "loading" && !meta.hasLoadedFromCache && tasks.length === 0 ? (
            <ListSkeleton />
          ) : (
            <TaskList
              tasks={tasks}
              selectedId={selectedId}
              onSelect={handleTaskSelect}
              page={meta.page}
              pageSize={meta.pageSize}
              total={meta.total}
              onPageChange={(p) => dispatch(fetchTasksPage(p))}
            />
          )}
        </div>

        {/* Task Detail - slides in on mobile, fixed width on desktop */}
        <div
          className={`
            fixed inset-y-0 right-0 w-full sm:w-[380px] sm:relative sm:inset-auto
            transform transition-transform duration-300 ease-in-out z-50 sm:z-auto
            bg-surface border-l border-border shadow-xl sm:shadow-none
            ${isDetailOpen ? "translate-x-0" : "translate-x-full sm:translate-x-0"}
            ${!selectedId && "sm:hidden"}
          `}
        >
          {/* Mobile close button */}
          <button
            onClick={handleCloseDetail}
            className="absolute top-4 right-4 sm:hidden z-10 p-2 rounded-lg bg-surface hover:bg-border transition-colors"
            aria-label="Close details"
          >
            <svg className="w-5 h-5 text-ink" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          <TaskDetail task={selectedTask ?? null} />
        </div>

        {/* Mobile overlay */}
        {isDetailOpen && (
          <div
            className="fixed inset-0 bg-black/20 sm:hidden z-40"
            onClick={handleCloseDetail}
            aria-hidden="true"
          />
        )}
      </div>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="p-3 space-y-2">
      {Array.from({ length: 10 }).map((_, i) => (
        <div 
          key={i} 
          className="h-9 rounded bg-surface animate-pulse" 
          style={{ animationDelay: `${i * 40}ms` }} 
        />
      ))}
    </div>
  );
}