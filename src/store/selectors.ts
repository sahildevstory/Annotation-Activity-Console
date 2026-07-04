import { createSelector } from "@reduxjs/toolkit";
import type { RootState } from "./store";
import { tasksSelectors } from "./tasksSlice";
import type { Task, TaskStatus, TaskType } from "@/types/task";

export interface TaskFilters {
  type: TaskType | "all";
  status: TaskStatus | "all";
  search: string;
  sortBy: "updatedAt" | "annotationCount";
  sortDir: "asc" | "desc";
}

export const selectAllTasks = (state: RootState) => tasksSelectors.selectAll(state);
export const selectTaskById = (id: string) => (state: RootState) => tasksSelectors.selectById(state, id);
export const selectTasksMeta = (state: RootState) => ({
  status: state.tasks.status,
  error: state.tasks.error,
  page: state.tasks.page,
  pageSize: state.tasks.pageSize,
  total: state.tasks.total,
  isStale: state.tasks.isStale,
  hasLoadedFromCache: state.tasks.hasLoadedFromCache,
  wsConnected: state.tasks.wsConnected,
});

const selectFiltersArg = (_: RootState, filters: TaskFilters) => filters;

export const selectFilteredSortedTasks = createSelector(
  [selectAllTasks, selectFiltersArg],
  (tasks: Task[], filters: TaskFilters) => {
    let result = tasks;

    if (filters.type !== "all") {
      result = result.filter((t) => t.type === filters.type);
    }
    if (filters.status !== "all") {
      result = result.filter((t) => t.status === filters.status);
    }
    if (filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      result = result.filter((t) => t.title.toLowerCase().includes(q));
    }

    const dir = filters.sortDir === "asc" ? 1 : -1;
    result = [...result].sort((a, b) => (a[filters.sortBy] - b[filters.sortBy]) * dir);

    return result;
  }
);

/** Bonus-ish derived metric: count of tasks per status, for a small chart. */
export const selectTaskCountsByStatus = createSelector([selectAllTasks], (tasks: Task[]) => {
  const counts: Record<TaskStatus, number> = { todo: 0, in_progress: 0, qa: 0, blocked: 0, done: 0 };
  for (const t of tasks) counts[t.status] += 1;
  return counts;
});
