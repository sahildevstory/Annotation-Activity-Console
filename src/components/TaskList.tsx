"use client";

import { useEffect, useRef, useState } from "react";
import type { Task, TaskStatus, TaskType } from "@/types/task";

interface Props {
  tasks: Task[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}

const STATUS_DOT: Record<TaskStatus, string> = {
  todo: "bg-ink-faint",
  in_progress: "bg-accent",
  qa: "bg-signal",
  blocked: "bg-danger",
  done: "bg-success",
};

const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: "Todo",
  in_progress: "In progress",
  qa: "QA",
  blocked: "Blocked",
  done: "Done",
};

const TYPE_STYLE: Record<Exclude<TaskType, "unknown">, string> = {
  image: "text-typeimage border-typeimage/30 bg-typeimage/10",
  audio: "text-typeaudio border-typeaudio/30 bg-typeaudio/10",
  text: "text-typetext border-typetext/30 bg-typetext/10",
};

function TypeBadge({ task }: { task: Task }) {
  if (task.type === "unknown") {
    return (
      <span className="inline-flex items-center rounded border border-dashed border-ink-faint/50 text-ink-faint px-1.5 py-0.5 text-[10.5px] font-mono uppercase tracking-wide">
        {task.rawType}
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10.5px] font-mono uppercase tracking-wide ${TYPE_STYLE[task.type]}`}>
      {task.type}
    </span>
  );
}

function timeAgo(ms: number): string {
  const diff = Math.max(0, Date.now() - ms);
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return new Date(ms).toLocaleDateString();
}

export function TaskList({ tasks, selectedId, onSelect, page, pageSize, total, onPageChange }: Props) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const prevUpdatedAtRef = useRef<Record<string, number>>({});
  const [flashingIds, setFlashingIds] = useState<Set<string>>(new Set());

  // Signature interaction: when a live WS event changes a row's updatedAt,
  // briefly flash that row so updates are visibly legible, not just silent.
  useEffect(() => {
    const changed = new Set<string>();
    for (const t of tasks) {
      const prev = prevUpdatedAtRef.current[t.id];
      if (prev !== undefined && prev !== t.updatedAt) changed.add(t.id);
      prevUpdatedAtRef.current[t.id] = t.updatedAt;
    }
    if (changed.size === 0) return;
    setFlashingIds(changed);
    const timer = setTimeout(() => setFlashingIds(new Set()), 900);
    return () => clearTimeout(timer);
  }, [tasks]);

  if (tasks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center px-6">
        <div className="h-8 w-8 rounded-full border border-border-strong flex items-center justify-center mb-3">
          <svg className="h-3.5 w-3.5 text-ink-faint" viewBox="0 0 16 16" fill="none">
            <circle cx="7" cy="7" r="5" stroke="currentColor" strokeWidth="1.4" />
            <path d="M11 11L14 14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        </div>
        <p className="text-sm text-ink-muted">No tasks match the current filters.</p>
        <p className="text-xs text-ink-faint mt-1">Try widening the type or status filter.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="overflow-auto flex-1">
        <table className="w-full text-[13px] border-collapse">
          <thead className="sticky top-0 z-10 bg-bg">
            <tr className="border-b border-border">
              {["Title", "Type", "Status", "Assignee", "Annotations", "Updated"].map((h) => (
                <th key={h} className="px-4 py-2 text-left font-mono text-[10px] uppercase tracking-[0.08em] text-ink-faint font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tasks.map((t) => {
              const selected = selectedId === t.id;
              const flashing = flashingIds.has(t.id);
              return (
                <tr
                  key={t.id}
                  onClick={() => onSelect(t.id)}
                  className={`relative cursor-pointer border-b border-border/60 transition-colors group ${
                    selected ? "bg-accent-soft" : "hover:bg-surface"
                  } ${flashing ? "animate-flashrow" : ""}`}
                >
                  <td className="relative px-4 py-2.5">
                    <span
                      className={`absolute left-0 top-0 bottom-0 w-0.5 ${selected ? "bg-accent" : "bg-transparent"}`}
                    />
                    <div className="flex items-center gap-1.5">
                      <span className="text-ink truncate max-w-[220px]">{t.title}</span>
                      {t.hasDataIssues && (
                        <span
                          title="Some fields on this task were malformed and were coerced to safe defaults"
                          className="text-signal text-[11px] leading-none"
                        >
                          ⚠
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-[10.5px] text-ink-faint mt-0.5">{t.id}</div>
                  </td>
                  <td className="px-4 py-2.5">
                    <TypeBadge task={t} />
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="inline-flex items-center gap-1.5 text-ink-muted">
                      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[t.status]}`} />
                      {STATUS_LABEL[t.status]}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-ink-muted">
                    {t.assignee ? t.assignee.name : <span className="text-ink-faint">Unassigned</span>}
                  </td>
                  <td className="px-4 py-2.5 font-mono tabular-nums text-ink-muted">{t.annotationCount}</td>
                  <td className="px-4 py-2.5 font-mono tabular-nums text-ink-faint text-[12px]">{timeAgo(t.updatedAt)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="shrink-0 flex items-center justify-between px-4 py-2 border-t border-border font-mono text-[11px] text-ink-faint">
        <span>
          Page {page} / {totalPages} · {total} tasks
        </span>
        <div className="flex gap-1.5">
          <button
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="px-2 py-1 border border-border rounded hover:border-border-strong hover:text-ink disabled:opacity-30 disabled:hover:border-border transition-colors"
          >
            Prev
          </button>
          <button
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="px-2 py-1 border border-border rounded hover:border-border-strong hover:text-ink disabled:opacity-30 disabled:hover:border-border transition-colors"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
