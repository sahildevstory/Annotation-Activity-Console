"use client";

import type { TaskFilters } from "@/store/selectors";

interface Props {
  filters: TaskFilters;
  onChange: (next: TaskFilters) => void;
}

function Select({
  value,
  onChange,
  children,
}: {
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="appearance-none bg-surface border border-border text-ink text-[12.5px] font-mono rounded-md pl-2.5 pr-7 py-1.5 hover:border-border-strong focus:border-accent transition-colors cursor-pointer"
      >
        {children}
      </select>
      <svg
        className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-3 w-3 text-ink-faint"
        viewBox="0 0 12 12"
        fill="none"
      >
        <path d="M2.5 4.5L6 8l3.5-3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

export function Filters({ filters, onChange }: Props) {
  return (
    <div className="shrink-0 flex flex-wrap gap-2 items-center px-5 py-2.5 border-b border-border bg-bg">
      <div className="relative flex-1 min-w-[160px] max-w-[280px]">
        <svg
          className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-faint"
          viewBox="0 0 16 16"
          fill="none"
        >
          <circle cx="7" cy="7" r="5" stroke="currentColor" strokeWidth="1.4" />
          <path d="M11 11L14 14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
        <input
          type="text"
          placeholder="Search tasks…"
          value={filters.search}
          onChange={(e) => onChange({ ...filters, search: e.target.value })}
          className="w-full bg-surface border border-border text-ink placeholder:text-ink-faint text-[12.5px] rounded-md pl-8 pr-2.5 py-1.5 hover:border-border-strong focus:border-accent transition-colors"
        />
      </div>

      <div className="h-4 w-px bg-border mx-0.5" />

      <Select value={filters.type} onChange={(v) => onChange({ ...filters, type: v as TaskFilters["type"] })}>
        <option value="all">All types</option>
        <option value="image">Image</option>
        <option value="audio">Audio</option>
        <option value="text">Text</option>
        <option value="unknown">Unknown</option>
      </Select>

      <Select value={filters.status} onChange={(v) => onChange({ ...filters, status: v as TaskFilters["status"] })}>
        <option value="all">All statuses</option>
        <option value="todo">Todo</option>
        <option value="in_progress">In progress</option>
        <option value="qa">QA</option>
        <option value="blocked">Blocked</option>
        <option value="done">Done</option>
      </Select>

      <div className="h-4 w-px bg-border mx-0.5" />

      <Select value={filters.sortBy} onChange={(v) => onChange({ ...filters, sortBy: v as TaskFilters["sortBy"] })}>
        <option value="updatedAt">Updated</option>
        <option value="annotationCount">Annotations</option>
      </Select>

      <button
        onClick={() => onChange({ ...filters, sortDir: filters.sortDir === "asc" ? "desc" : "asc" })}
        aria-label={`Sort ${filters.sortDir === "asc" ? "ascending" : "descending"}`}
        className="h-[30px] w-[30px] flex items-center justify-center bg-surface border border-border rounded-md text-ink-muted hover:border-border-strong hover:text-ink transition-colors"
      >
        <svg
          className={`h-3.5 w-3.5 transition-transform ${filters.sortDir === "asc" ? "rotate-180" : ""}`}
          viewBox="0 0 16 16"
          fill="none"
        >
          <path d="M8 3v10M8 13l-4-4M8 13l4-4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}
