import { render, screen, fireEvent } from "@testing-library/react";
import { Provider } from "react-redux";
import { useState } from "react";
import { makeStore } from "@/store/store";
import { hydrateFromCache } from "@/store/tasksSlice";
import { useSelector } from "react-redux";
import type { RootState } from "@/store/store";
import { selectFilteredSortedTasks, type TaskFilters } from "@/store/selectors";
import { TaskList } from "@/components/TaskList";
import type { Task } from "@/types/task";

const tasks: Task[] = [
  { id: "1", title: "Alpha image task", type: "image", status: "todo", assignee: null, annotationCount: 1, updatedAt: 100, meta: {}, hasDataIssues: false },
  { id: "2", title: "Beta text task", type: "text", status: "done", assignee: null, annotationCount: 5, updatedAt: 300, meta: {}, hasDataIssues: false },
];

function Harness() {
  const [filters, setFilters] = useState<TaskFilters>({
    type: "all",
    status: "all",
    search: "",
    sortBy: "updatedAt",
    sortDir: "desc",
  });
  const filtered = useSelector((s: RootState) => selectFilteredSortedTasks(s, filters));

  return (
    <div>
      <button onClick={() => setFilters((f) => ({ ...f, type: "text" }))}>filter-text</button>
      <TaskList tasks={filtered} selectedId={null} onSelect={() => {}} page={1} pageSize={20} total={tasks.length} onPageChange={() => {}} />
    </div>
  );
}

test("filtering updates the visible rows", () => {
  const store = makeStore();
  store.dispatch(hydrateFromCache({ tasks, total: tasks.length, page: 1, pageSize: 20 }));

  render(
    <Provider store={store}>
      <Harness />
    </Provider>
  );

  expect(screen.getByText(/Alpha image task/)).toBeInTheDocument();
  expect(screen.getByText(/Beta text task/)).toBeInTheDocument();

  fireEvent.click(screen.getByText("filter-text"));

  expect(screen.queryByText(/Alpha image task/)).not.toBeInTheDocument();
  expect(screen.getByText(/Beta text task/)).toBeInTheDocument();
});
