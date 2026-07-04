"use client";

import type { Task, TaskStatus } from "@/types/task";
import { useTaskSummary } from "@/hooks/useTaskSummary";
import { SummaryMarkdown } from "./SummaryMarkdown";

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

export function TaskDetail({ task }: { task: Task | null }) {
  const summary = useTaskSummary(task?.id ?? null);

  if (!task) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center px-6">
        <div className="h-8 w-8 rounded-full border border-border-strong flex items-center justify-center mb-3">
          <svg className="h-3.5 w-3.5 text-ink-faint" viewBox="0 0 16 16" fill="none">
            <rect x="2.5" y="2.5" width="11" height="11" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
          </svg>
        </div>
        <p className="text-sm text-ink-muted">No task selected.</p>
        <p className="text-xs text-ink-faint mt-1">Choose a row to see details and the AI summary.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-auto">
      <div className="px-5 pt-5 pb-4 border-b border-border">
        <div className="font-mono text-[10.5px] text-ink-faint mb-1">{task.id}</div>
        <h2 className="text-[15px] font-semibold text-ink leading-snug">{task.title}</h2>
        <div className="mt-2 flex items-center gap-1.5 text-[12.5px] text-ink-muted">
          <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[task.status]}`} />
          {STATUS_LABEL[task.status]}
          <span className="text-ink-faint">·</span>
          <span className="uppercase font-mono text-[10.5px] tracking-wide">
            {task.type === "unknown" ? task.rawType : task.type}
          </span>
        </div>
      </div>

      <dl className="px-5 py-4 grid grid-cols-2 gap-y-2.5 text-[13px] border-b border-border">
        <dt className="text-ink-faint">Assignee</dt>
        <dd className="text-ink text-right">{task.assignee ? task.assignee.name : "Unassigned"}</dd>
        <dt className="text-ink-faint">Annotations</dt>
        <dd className="text-ink text-right font-mono tabular-nums">{task.annotationCount}</dd>
        <dt className="text-ink-faint">Updated</dt>
        <dd className="text-ink text-right font-mono tabular-nums text-[12px]">
          {new Date(task.updatedAt).toLocaleString()}
        </dd>
      </dl>

      <div className="px-5 py-4 flex-1">
        <h3 className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-faint mb-3">AI summary</h3>
        {summary.error ? (
          <div className="text-[13px] text-danger bg-danger-soft border border-danger/20 rounded-md px-3 py-2">
            Couldn't load the summary: {summary.error}
          </div>
        ) : (
          <>
            <SummaryMarkdown markdown={summary.text} />
            {summary.isStreaming && (
              <span className="inline-block w-1.5 h-3.5 bg-accent align-middle ml-0.5 animate-blink" />
            )}
          </>
        )}
      </div>
    </div>
  );
}
