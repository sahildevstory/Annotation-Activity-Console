// buggy/TaskTicker.tsx (FIXED — see DECISIONS.md for the bug-by-bug writeup)
import React, { useEffect, useState } from "react";

type Task = { id: string; title: string; updatedAt: number };

export function TaskTicker({ apiBase }: { apiBase: string }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  // (A) keep a running clock for "x seconds ago"
  useEffect(() => {
    const id = setInterval(() => {
      setTick((t) => t + 1); // functional update: avoid the stale closure over `tick`
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // (B) refetch whenever selection changes
  useEffect(() => {
    if (!selectedId) return; // guard: don't fetch `.../api/tasks/null` on mount

    let cancelled = false; // guard against out-of-order responses (race condition)
    fetch(`${apiBase}/api/tasks/${selectedId}`)
      .then((r) => r.json())
      .then((t: Task) => {
        if (cancelled) return;
        setTasks((prev) => {
          // immutable update + de-dupe by id, instead of prev.push (mutation)
          const withoutExisting = prev.filter((p) => p.id !== t.id);
          return [...withoutExisting, t];
        });
      });

    return () => {
      cancelled = true;
    };
  }, [selectedId, apiBase]);

  // (C) newest first — copy before sorting so we never mutate state in place
  const sorted = [...tasks].sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <ul>
      {sorted.map((t) => (
        // key by stable id, not array index, since `sorted` reorders every render
        <li key={t.id} onClick={() => setSelectedId(t.id)}>
          {t.title} (updated {Math.floor((Date.now() - t.updatedAt) / 1000)}s ago)
        </li>
      ))}
    </ul>
  );
}
