import { normalizeTask, normalizeStatus, normalizeTimestamp, normalizeCount, normalizeType } from "@/lib/normalize";
import type { RawTask } from "@/types/task";

describe("normalizeStatus", () => {
  it("maps known aliases regardless of casing/separators", () => {
    expect(normalizeStatus("InProgress")).toEqual({ status: "in_progress", ok: true });
    expect(normalizeStatus("in_progress")).toEqual({ status: "in_progress", ok: true });
    expect(normalizeStatus("QA")).toEqual({ status: "qa", ok: true });
    expect(normalizeStatus("BLOCKED")).toEqual({ status: "blocked", ok: true });
  });

  it("falls back to todo for unrecognized values and flags it", () => {
    expect(normalizeStatus("banana")).toEqual({ status: "todo", ok: false });
  });
});

describe("normalizeType", () => {
  it("passes through known types", () => {
    expect(normalizeType("image")).toEqual({ type: "image", ok: true });
  });
  it("falls back to unknown for unrecognized types", () => {
    expect(normalizeType("video")).toEqual({ type: "unknown", ok: false });
  });
});

describe("normalizeTimestamp", () => {
  it("passes through epoch ms numbers", () => {
    expect(normalizeTimestamp(1719600000000)).toEqual({ ms: 1719600000000, ok: true });
  });
  it("parses ISO strings", () => {
    const result = normalizeTimestamp("2024-06-28T16:00:00.000Z");
    expect(result.ok).toBe(true);
    expect(result.ms).toBe(Date.parse("2024-06-28T16:00:00.000Z"));
  });
  it("falls back to 0 for garbage input", () => {
    expect(normalizeTimestamp("not-a-date")).toEqual({ ms: 0, ok: false });
  });
});

describe("normalizeCount", () => {
  it("coerces numeric strings", () => {
    expect(normalizeCount("12")).toEqual({ count: 12, ok: true });
  });
  it("clamps negative/garbage to 0", () => {
    expect(normalizeCount("-5")).toEqual({ count: 0, ok: false });
    expect(normalizeCount("abc")).toEqual({ count: 0, ok: false });
  });
});

describe("normalizeTask", () => {
  it("produces a clean Task and flags data issues when anything was coerced", () => {
    const raw: RawTask = {
      id: "t1",
      title: "Task 1",
      type: "video", // unknown
      status: "InProgress",
      assignee: null,
      annotationCount: "3",
      updatedAt: "2024-06-28T16:00:00.000Z",
    };
    const task = normalizeTask(raw);
    expect(task.type).toBe("unknown");
    if (task.type === "unknown") expect(task.rawType).toBe("video");
    expect(task.status).toBe("in_progress");
    expect(task.annotationCount).toBe(3);
    expect(task.hasDataIssues).toBe(true);
  });

  it("does not flag issues when all fields are well-formed", () => {
    const raw: RawTask = {
      id: "t2",
      title: "Task 2",
      type: "text",
      status: "done",
      assignee: { id: "u1", name: "Asha" },
      annotationCount: 5,
      updatedAt: 1719600000000,
    };
    const task = normalizeTask(raw);
    expect(task.hasDataIssues).toBe(false);
  });
});
