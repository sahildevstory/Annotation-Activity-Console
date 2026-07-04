import localforage from "localforage";
import type { Task } from "@/types/task";

// Dedicated instance so we don't collide with any other IndexedDB usage.
const store = localforage.createInstance({
  name: "annotation-console",
  storeName: "task_cache",
});

const KEY = "tasks:list:v1";

export interface CachedTasksPayload {
  tasks: Task[];
  total: number;
  page: number;
  pageSize: number;
  cachedAt: number;
}

/**
 * Writes are done via localforage, which itself is async and doesn't block
 * the main thread with large synchronous work the way JSON.stringify-to-
 * localStorage would. We still fire-and-forget from callers so a slow write
 * never blocks a render.
 */
export async function saveTaskListToCache(payload: Omit<CachedTasksPayload, "cachedAt">): Promise<void> {
  try {
    await store.setItem(KEY, { ...payload, cachedAt: Date.now() });
  } catch {
    // Cache is a nice-to-have; a failed write should never break the app.
  }
}

export async function loadTaskListFromCache(): Promise<CachedTasksPayload | null> {
  try {
    return (await store.getItem<CachedTasksPayload>(KEY)) ?? null;
  } catch {
    return null;
  }
}
