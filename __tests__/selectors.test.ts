import { makeStore } from "@/store/store";
import { hydrateFromCache } from "@/store/tasksSlice";
import { selectFilteredSortedTasks } from "@/store/selectors";
import type { Task } from "@/types/task";

const tasks: Task[] = [
  { id: "1", title: "Alpha", type: "image", status: "todo", assignee: null, annotationCount: 1, updatedAt: 100, meta: {}, hasDataIssues: false },
  { id: "2", title: "Beta", type: "text", status: "done", assignee: null, annotationCount: 5, updatedAt: 300, meta: {}, hasDataIssues: false },
  { id: "3", title: "Gamma", type: "image", status: "done", assignee: null, annotationCount: 2, updatedAt: 200, meta: {}, hasDataIssues: false },
];

function setup() {
  const store = makeStore();
  store.dispatch(hydrateFromCache({ tasks, total: tasks.length, page: 1, pageSize: 20 }));
  return store;
}

describe("selectFilteredSortedTasks", () => {
  it("filters by status and sorts by updatedAt desc by default", () => {
    const store = setup();
    const result = selectFilteredSortedTasks(store.getState(), {
      type: "all",
      status: "done",
      search: "",
      sortBy: "updatedAt",
      sortDir: "desc",
    });
    expect(result.map((t) => t.id)).toEqual(["2", "3"]);
  });

  it("filters by search text case-insensitively", () => {
    const store = setup();
    const result = selectFilteredSortedTasks(store.getState(), {
      type: "all",
      status: "all",
      search: "gam",
      sortBy: "updatedAt",
      sortDir: "desc",
    });
    expect(result.map((t) => t.id)).toEqual(["3"]);
  });
});
