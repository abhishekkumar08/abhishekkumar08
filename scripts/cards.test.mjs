import assert from "node:assert/strict";
import test from "node:test";
import { streaks } from "./cards.mjs";

test("streaks: total, longest, current (today empty still counts)", () => {
  const days = [["2026-01-01", 2], ["2026-01-02", 1], ["2026-01-03", 0], ["2026-01-04", 3], ["2026-01-05", 1], ["2026-01-06", 0]];
  const s = streaks(days);
  assert.equal(s.total, 7);
  assert.equal(s.longest.n, 2);
  assert.deepEqual(s.current, { n: 2, start: "2026-01-04", end: "2026-01-05" });
});

test("streaks: no activity", () => {
  const s = streaks([["2026-01-01", 0], ["2026-01-02", 0]]);
  assert.equal(s.current.n, 0);
  assert.equal(s.longest.n, 0);
});
