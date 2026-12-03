import assert from "node:assert/strict";
import { test } from "node:test";
import {
  circleTrack,
  clampValue,
  keyValue,
  lineTrack,
  pathTrack,
  pullTrack,
  quantize,
  resolveValue,
  snapValue,
  turnTrack,
} from "../src/track";

const grab = { value: 0, point: { x: 0, y: 0 } };
const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

test("a line track projects onto the segment and clamps beyond its ends", () => {
  const t = lineTrack({ x: 0, y: 0 }, { x: 100, y: 0 }, 0, 10, 0.5);
  near(t.project({ x: 50, y: 40 }, grab), 5);
  near(t.project({ x: -30, y: 0 }, grab), 0);
  near(t.project({ x: 130, y: -5 }, grab), 10);
  assert.deepEqual(t.position?.(2.5), { x: 25, y: 0 });
  const diagonal = lineTrack({ x: 0, y: 0 }, { x: 10, y: 10 }, 0, 1, 0.1);
  near(diagonal.project({ x: 10, y: 0 }, grab), 0.5);
});

test("a circle track measures clockwise degrees from +x, wraps, and keeps an arc's nearer end", () => {
  const full = circleTrack({ x: 0, y: 0 }, 10);
  near(full.project({ x: 0, y: 10 }, grab), 90);
  near(full.project({ x: 0, y: -10 }, grab), 270);
  const p = full.position?.(180);
  near(p?.x ?? 0, -10);
  const arc = circleTrack({ x: 0, y: 0 }, 10, 0, 90, 1, false);
  near(arc.project({ x: 10, y: -1 }, grab), 0, 1e-9);
  near(arc.project({ x: -1, y: 10 }, grab), 90, 1e-9);
});

test("a path track finds the nearest point of any curve", () => {
  // A parabola y = x² for x in [-2, 2]; the point (1.5, 0.5) is nearest x ≈ 0.80.
  const t = pathTrack((v) => ({ x: v, y: v * v }), -2, 2, 0.01);
  const v = t.project({ x: 1.5, y: 0.5 }, grab);
  // Check against a brute-force minimum.
  let best = -2;
  for (let x = -2; x <= 2; x += 1e-5)
    if ((x - 1.5) ** 2 + (x * x - 0.5) ** 2 < (best - 1.5) ** 2 + (best * best - 0.5) ** 2) best = x;
  near(v, best, 1e-4);
});

test("relative tracks follow the pointer's movement, not its position", () => {
  const turn = turnTrack(0, 360, 1, 0.5, true);
  near(turn.project({ x: 140, y: 999 }, { value: 30, point: { x: 100, y: 0 } }), 50);
  const pull = pullTrack(() => ({ x: 0, y: 0 }), 0, 100, 1, 1);
  // Grabbed at (10, 0): moving outward to (25, 3) adds 15; moving inward subtracts.
  near(pull.project({ x: 25, y: 3 }, { value: 20, point: { x: 10, y: 0 } }), 35);
  near(pull.project({ x: 4, y: 0 }, { value: 20, point: { x: 10, y: 0 } }), 14);
});

test("values clamp, wrap, quantize and snap", () => {
  assert.equal(clampValue(12, { min: 0, max: 10 }), 10);
  assert.equal(clampValue(Number.NaN, { min: 2, max: 10 }), 2);
  assert.equal(clampValue(370, { min: 0, max: 360, wrap: true }), 10);
  assert.equal(clampValue(-5, { min: 0, max: 360, wrap: true }), 355);
  assert.equal(quantize(0.30000000000000004, { min: 0, step: 0.1 }), 0.3);
  assert.equal(quantize(7.26, { min: 1, step: 0.25 }), 7.25);
  assert.equal(snapValue(14.8, [12, 15], 0.3), 15);
  assert.equal(snapValue(14.6, [12, 15], 0.3), 14.6);
  assert.equal(snapValue(13.4, [12, 15], 2), 12, "the nearer of two snaps in reach wins");
});

test("keys move by a step, Shift and Page by ten, Home and End to the limits", () => {
  const t = lineTrack({ x: 0, y: 0 }, { x: 1, y: 0 }, 0, 10, 0.5);
  assert.equal(keyValue(3, "ArrowRight", t), 3.5);
  assert.equal(keyValue(3, "ArrowUp", t), 3.5);
  assert.equal(keyValue(3, "ArrowLeft", t), 2.5);
  assert.equal(keyValue(3, "ArrowRight", t, true), 8);
  assert.equal(keyValue(3, "PageDown", t), 0);
  assert.equal(keyValue(3, "Home", t), 0);
  assert.equal(keyValue(3, "End", t), 10);
  const angle = circleTrack({ x: 0, y: 0 }, 1, 0, 360, 5);
  assert.equal(keyValue(0, "ArrowLeft", angle), 355, "an angle wraps round");
  assert.equal(
    keyValue(10, "End", angle),
    355,
    "End on a full circle is the last step before 360, which is 0",
  );
});

test("marks catch a drag, but arrow keys can always step off a mark", () => {
  const t = lineTrack({ x: 0, y: 0 }, { x: 1, y: 0 }, 900, 4500, 10);
  assert.equal(resolveValue(1213, t, "pointer", [1200, 1500], 30), 1200, "a drag near a mark is caught");
  assert.equal(resolveValue(1210, t, "keyboard", [1200, 1500], 30), 1210, "a key step off a mark stays off");
  assert.equal(
    resolveValue(1247, t, "pointer", [1200, 1500], 30),
    1250,
    "beyond the catch, the value rounds to the step",
  );
  const half = lineTrack({ x: 0, y: 0 }, { x: 1, y: 0 }, 0, 10, 0.5);
  assert.equal(
    resolveValue(5.25, half, "pointer", [5], 0.4),
    5,
    "snapping looks at the raw value, not the rounded one",
  );
});
