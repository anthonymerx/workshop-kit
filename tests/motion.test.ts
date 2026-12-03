import assert from "node:assert/strict";
import { test } from "node:test";
import { easeOutCubic, SETTLE, springAtRest, springStep } from "../src/motion";

test("easeOutCubic runs from 0 to 1, fast then slow, and clamps", () => {
  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(1), 1);
  assert.ok(easeOutCubic(0.5) > 0.5);
  assert.equal(easeOutCubic(2), 1);
  assert.equal(easeOutCubic(-1), 0);
});

test("the settling spring comes to rest on its target without blowing up", () => {
  let state = { x: 0, v: 0 };
  let steps = 0;
  let overshoot = 0;
  while (!springAtRest(state, 100, 100) && steps < 240 * 5) {
    state = springStep(state, 100, SETTLE, 1 / 240);
    overshoot = Math.max(overshoot, state.x - 100);
    steps++;
  }
  assert.ok(springAtRest(state, 100, 100), "rests within five seconds");
  assert.ok(steps / 240 < 1.5, `settles in under 1.5 s (took ${(steps / 240).toFixed(2)} s)`);
  assert.ok(overshoot < 5, `overshoots by less than 5% (${overshoot.toFixed(2)})`);
  assert.ok(Number.isFinite(state.x) && Number.isFinite(state.v));
});

test("an undamped spring keeps oscillating, so rest is a real test", () => {
  let state = { x: 0, v: 0 };
  for (let i = 0; i < 240 * 3; i++)
    state = springStep(state, 1, { stiffness: 100, damping: 0, mass: 1 }, 1 / 240);
  assert.ok(!springAtRest(state, 1, 1));
});
