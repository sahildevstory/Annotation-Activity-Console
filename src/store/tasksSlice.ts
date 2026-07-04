import { createAsyncThunk, createEntityAdapter, createSlice, PayloadAction } from "@reduxjs/toolkit";
import type { RootState } from "./store";
import type { RawTasksResponse, Task, WsEvent } from "@/types/task";
import { normalizeTasks } from "@/lib/normalize";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:4000";

const tasksAdapter = createEntityAdapter<Task>({
  sortComparer: (a, b) => b.updatedAt - a.updatedAt,
});

export interface TasksExtraState {
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
  page: number;
  pageSize: number;
  total: number;
  hasLoadedFromCache: boolean;
  isStale: boolean;
  // events that referenced a task we hadn't loaded yet, kept so we can
  // apply them retroactively once/if that task shows up.
  pendingEvents: WsEvent[];
  wsConnected: boolean;
}

const initialState = tasksAdapter.getInitialState<TasksExtraState>({
  status: "idle",
  error: null,
  page: 1,
  pageSize: 20,
  total: 0,
  hasLoadedFromCache: false,
  isStale: false,
  pendingEvents: [],
  wsConnected: false,
});

export const fetchTasksPage = createAsyncThunk(
  "tasks/fetchPage",
  async (page: number) => {
    const res = await fetch(`${API_BASE}/api/tasks?page=${page}&pageSize=20`);
    if (!res.ok) throw new Error(`Failed to load tasks (status ${res.status})`);
    const data: RawTasksResponse = await res.json();
    return { ...data, tasks: normalizeTasks(data.items) };
  }
);

type TasksState = typeof initialState;

function applyEvent(state: TasksState, event: WsEvent) {
  switch (event.kind) {
    case "task.updated": {
      const existing = state.entities[event.payload.id];
      if (!existing) {
        state.pendingEvents.push(event);
        return;
      }
      const { status } = normalizeStatusInline(event.payload.status);
      tasksAdapter.updateOne(state, {
        id: event.payload.id,
        changes: { status, updatedAt: event.payload.updatedAt },
      });
      break;
    }
    case "task.assigned": {
      const existing = state.entities[event.payload.id];
      if (!existing) {
        state.pendingEvents.push(event);
        return;
      }
      tasksAdapter.updateOne(state, {
        id: event.payload.id,
        changes: { assignee: event.payload.assignee },
      });
      break;
    }
    case "annotation.created": {
      const existing = state.entities[event.payload.taskId];
      if (!existing) {
        state.pendingEvents.push(event);
        return;
      }
      tasksAdapter.updateOne(state, {
        id: event.payload.taskId,
        changes: { annotationCount: existing.annotationCount + 1 },
      });
      break;
    }
  }
}

// small local copy to avoid importing normalize.ts's full surface into the slice;
// mirrors the alias table in lib/normalize.ts intentionally kept in one place logically,
// but WS payload status also needs the same normalization.
import { normalizeStatus as normalizeStatusInline } from "@/lib/normalize";

const tasksSlice = createSlice({
  name: "tasks",
  initialState,
  reducers: {
    hydrateFromCache(state, action: PayloadAction<{ tasks: Task[]; total: number; page: number; pageSize: number }>) {
      tasksAdapter.setAll(state, action.payload.tasks);
      state.total = action.payload.total;
      state.page = action.payload.page;
      state.pageSize = action.payload.pageSize;
      state.hasLoadedFromCache = true;
      state.isStale = true;
    },
    wsConnected(state, action: PayloadAction<boolean>) {
      state.wsConnected = action.payload;
    },
    wsEventReceived(state, action: PayloadAction<WsEvent>) {
      applyEvent(state, action.payload);
    },
    reconcilePendingEvents(state) {
      const stillPending: WsEvent[] = [];
      for (const ev of state.pendingEvents) {
        const id = ev.kind === "annotation.created" ? ev.payload.taskId : ev.payload.id;
        if (state.entities[id]) {
          applyEvent(state, ev);
        } else {
          stillPending.push(ev);
        }
      }
      state.pendingEvents = stillPending;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchTasksPage.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(fetchTasksPage.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.isStale = false;
        state.hasLoadedFromCache = false;
        state.total = action.payload.total;
        state.page = action.payload.page;
        state.pageSize = action.payload.pageSize;
        tasksAdapter.setAll(state, action.payload.tasks);
        // newly loaded tasks might satisfy events we queued earlier
        const stillPending: WsEvent[] = [];
        for (const ev of state.pendingEvents) {
          const id = ev.kind === "annotation.created" ? ev.payload.taskId : ev.payload.id;
          if (state.entities[id]) {
            applyEvent(state, ev);
          } else {
            stillPending.push(ev);
          }
        }
        state.pendingEvents = stillPending;
      })
      .addCase(fetchTasksPage.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.error.message ?? "Unknown error";
      });
  },
});

export const { hydrateFromCache, wsConnected, wsEventReceived, reconcilePendingEvents } = tasksSlice.actions;
export default tasksSlice.reducer;

export const tasksSelectors = tasksAdapter.getSelectors<RootState>((state) => state.tasks);
