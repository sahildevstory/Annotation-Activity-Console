import type { RawTask, Task, TaskStatus, TaskType } from "@/types/task";

/**
 * Status normalization.
 * The mock returns inconsistent casing/spelling: "in_progress", "InProgress",
 * "done", "QA", "todo", "BLOCKED". We lowercase + strip separators, then map
 * known aliases. Anything unrecognized falls back to "todo" (the safest,
 * least-destructive default for an annotation queue) and is flagged via
 * hasDataIssues rather than silently disappearing.
 */
const STATUS_ALIASES: Record<string, TaskStatus> = {
  todo: "todo",
  inprogress: "in_progress",
  in_progress: "in_progress",
  qa: "qa",
  blocked: "blocked",
  done: "done",
};

export function normalizeStatus(raw: string): { status: TaskStatus; ok: boolean } {
  const key = raw.trim().toLowerCase().replace(/[\s_-]+/g, "");
  const status = STATUS_ALIASES[key];
  return status ? { status, ok: true } : { status: "todo", ok: false };
}

/**
 * Type normalization -> discriminated union tag.
 * Known types pass through; anything else (e.g. "video") becomes "unknown"
 * and we keep the raw string around for display/debugging.
 */
const KNOWN_TYPES: TaskType[] = ["image", "audio", "text"];

export function normalizeType(raw: string): { type: TaskType; ok: boolean } {
  const t = raw.trim().toLowerCase();
  if ((KNOWN_TYPES as string[]).includes(t)) {
    return { type: t as TaskType, ok: true };
  }
  return { type: "unknown", ok: false };
}

/**
 * Timestamps arrive as either epoch-ms numbers or ISO strings. We normalize
 * to epoch ms (a plain number) internally since it's cheapest to sort/compare.
 * Invalid/unparseable values fall back to 0 (epoch) and are flagged so callers
 * can decide to sort them last / show a warning instead of crashing.
 */
export function normalizeTimestamp(raw: number | string): { ms: number; ok: boolean } {
  if (typeof raw === "number" && Number.isFinite(raw)) return { ms: raw, ok: true };
  if (typeof raw === "string") {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) return { ms: parsed, ok: true };
  }
  return { ms: 0, ok: false };
}

/**
 * annotationCount sometimes arrives as a string ("12") instead of a number.
 * We coerce via Number() and guard against NaN. Negative/garbage counts are
 * clamped to 0 rather than propagated, since a negative annotation count has
 * no valid meaning in the UI.
 */
export function normalizeCount(raw: number | string): { count: number; ok: boolean } {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n < 0) return { count: 0, ok: false };
  return { count: n, ok: true };
}

export function normalizeTask(raw: RawTask): Task {
  const { type, ok: typeOk } = normalizeType(raw.type);
  const { status, ok: statusOk } = normalizeStatus(raw.status);
  const { ms: updatedAt, ok: tsOk } = normalizeTimestamp(raw.updatedAt);
  const { count: annotationCount, ok: countOk } = normalizeCount(raw.annotationCount);

  const hasDataIssues = !typeOk || !statusOk || !tsOk || !countOk;

  const base = {
    id: raw.id,
    title: raw.title ?? `Untitled (${raw.id})`,
    status,
    assignee: raw.assignee ?? null,
    annotationCount,
    updatedAt,
    meta: raw.meta ?? {},
    hasDataIssues,
  };

  if (type === "unknown") {
    return { ...base, type: "unknown", rawType: raw.type };
  }
  return { ...base, type };
}

export function normalizeTasks(raw: RawTask[]): Task[] {
  return raw.map(normalizeTask);
}
