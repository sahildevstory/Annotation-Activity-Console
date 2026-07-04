// Normalized domain model. This is what the rest of the app consumes —
// never the raw API shape.

export type TaskStatus = "todo" | "in_progress" | "qa" | "blocked" | "done";

export type TaskType = "image" | "audio" | "text" | "unknown";

export interface Assignee {
  id: string;
  name: string;
}

interface BaseTask {
  id: string;
  title: string;
  status: TaskStatus;
  assignee: Assignee | null;
  annotationCount: number;
  updatedAt: number; // always normalized to epoch ms
  meta: Record<string, unknown>;
  /** true if we had to coerce/guess anything about this record */
  hasDataIssues: boolean;
}

export interface ImageTask extends BaseTask {
  type: "image";
}
export interface AudioTask extends BaseTask {
  type: "audio";
}
export interface TextTask extends BaseTask {
  type: "text";
}
export interface UnknownTypeTask extends BaseTask {
  type: "unknown";
  /** the raw, un-recognized type string from the API, kept for debugging/UI */
  rawType: string;
}

export type Task = ImageTask | AudioTask | TextTask | UnknownTypeTask;

// Raw shapes coming off the wire — deliberately loose, mirrors the mock server.
export interface RawTask {
  id: string;
  title: string;
  type: string;
  status: string;
  assignee: { id: string; name: string } | null;
  annotationCount: number | string;
  updatedAt: number | string;
  meta?: Record<string, unknown>;
}

export interface RawTasksResponse {
  page: number;
  pageSize: number;
  total: number;
  items: RawTask[];
}

export interface WsTaskUpdated {
  kind: "task.updated";
  payload: { id: string; status: string; updatedAt: number };
}
export interface WsTaskAssigned {
  kind: "task.assigned";
  payload: { id: string; assignee: { id: string; name: string } | null };
}
export interface WsAnnotationCreated {
  kind: "annotation.created";
  payload: { taskId: string; by: string; at: number };
}
export type WsEvent = WsTaskUpdated | WsTaskAssigned | WsAnnotationCreated;
