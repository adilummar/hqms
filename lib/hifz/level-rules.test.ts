import { test } from "node:test";
import assert from "node:assert/strict";
import { levelForBatch, subJuniorBatchOn, parseLevelConfig } from "./level-rules";
import { rankByLevel } from "../exams/hifz-level-ranks";
import { rankOf } from "../ranking";

test("levelForBatch: Sub-Junior batch, one older = Junior, older = Senior", () => {
  assert.equal(levelForBatch(16, 16), "sub_junior");
  assert.equal(levelForBatch(17, 16), "sub_junior"); // newer than reference still first year
  assert.equal(levelForBatch(15, 16), "junior");
  assert.equal(levelForBatch(14, 16), "senior");
  assert.equal(levelForBatch(11, 16), "senior");
  assert.equal(levelForBatch(null, 16), null);
  assert.equal(levelForBatch(15, null), null);
});

test("subJuniorBatchOn picks the period in force on the date", () => {
  const c = parseLevelConfig({ periods: [{ from: "2026-06-01", subJuniorBatch: 16 }, { from: "2025-06-01", subJuniorBatch: 15 }], overrides: {} });
  assert.equal(subJuniorBatchOn(c, "2026-09-10", 17), 16);
  assert.equal(subJuniorBatchOn(c, "2025-12-01", 17), 15);
  assert.equal(subJuniorBatchOn(c, "2024-01-01", 17), 15); // before first period → first period
  assert.equal(subJuniorBatchOn(parseLevelConfig(null), "2026-01-01", 16), 16); // none → newest batch
});

test("parseLevelConfig drops invalid parts", () => {
  const c = parseLevelConfig('{"periods":[{"from":"bad","subJuniorBatch":3},{"from":"2026-01-01","subJuniorBatch":-1}],"overrides":{"a":15,"b":"x"}}');
  assert.deepEqual(c, { periods: [], overrides: { a: 15 } });
  assert.deepEqual(parseLevelConfig("not json"), { periods: [], overrides: {} });
});

test("rankByLevel: level rank across classes by %, class rank within class, ties share", () => {
  const r = rankByLevel([
    { studentId: "a", classId: "HA", level: "sub_junior", total: 80, max: 100 },
    { studentId: "b", classId: "HB", level: "sub_junior", total: 45, max: 50 },  // 90% → 1st in level
    { studentId: "c", classId: "HA", level: "sub_junior", total: 80, max: 100 }, // tie with a
    { studentId: "d", classId: "HA", level: "junior", total: 99, max: 100 },     // different level
    { studentId: "e", classId: "HA", level: null, total: 100, max: 100 },        // no batch → unranked
  ]);
  assert.equal(r.get("b")!.levelRank, 1);
  assert.equal(r.get("a")!.levelRank, 2);
  assert.equal(r.get("c")!.levelRank, 2);
  assert.equal(r.get("a")!.levelOutOf, 3);
  assert.equal(r.get("a")!.classRank, 1); // b is in another class
  assert.equal(r.get("a")!.classOutOf, 2);
  assert.equal(r.get("d")!.levelRank, 1);
  assert.equal(r.get("d")!.levelOutOf, 1);
  assert.equal(r.get("e")!.levelRank, null);
});

test("rankByLevel: after a tie the next student takes the next number (1, 1, 2, 3)", () => {
  const row = (studentId: string, total: number) => ({ studentId, classId: "HA", level: "senior" as const, total, max: 100 });
  const r = rankByLevel([row("a", 81.5), row("b", 81.5), row("c", 79), row("d", 73.5)]);
  assert.deepEqual(["a", "b", "c", "d"].map((id) => r.get(id)!.levelRank), [1, 1, 2, 3]);
  assert.deepEqual(["a", "b", "c", "d"].map((id) => r.get(id)!.classRank), [1, 1, 2, 3]);
});

test("rankOf: ties survive decimal rounding; an empty list ranks first", () => {
  assert.equal(rankOf(0.3, [0.1 + 0.2, 0.3]), 1);
  assert.equal(rankOf(5, [9, 9, 7, 5]), 3);
  assert.equal(rankOf(5, []), 1);
});

test("juzCountsForExam: one-go / pre-memorized rows count even when typed in after the exam", async () => {
  const { juzCountsForExam } = await import("../exams/progress-card");
  const cut = "2026-10-09";
  assert.equal(juzCountsForExam({ started: "2026-09-01", done: "2026-10-01", notes: null }, cut), true);  // before exam
  assert.equal(juzCountsForExam({ started: "2026-11-23", done: "2026-11-23", notes: null }, cut), true);  // bulk-entered
  assert.equal(juzCountsForExam({ started: "2026-12-01", done: "2026-12-01", notes: "Pre-memorized before joining" }, cut), true);
  assert.equal(juzCountsForExam({ started: "2026-10-20", done: "2026-11-15", notes: null }, cut), false); // finished after exam
  assert.equal(juzCountsForExam({ started: null, done: "2026-11-23", notes: null }, cut), true); // typed in without a start date
  assert.equal(juzCountsForExam({ started: null, done: null, notes: null }, cut), true);
});
