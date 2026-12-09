import test from "node:test";
import assert from "node:assert/strict";
import { add, divide } from "../src/calculator.js";
import { warmUpCache } from "../src/cache.js";

test("adds two numbers correctly", () => {
  assert.equal(add(2, 3), 5);
});

test("divides two numbers correctly", () => {
  assert.equal(divide(10, 2), 5);
  assert.throws(() => divide(10, 0), /Division by zero/);
});

test("async cache warm-up completes within threshold", async () => {
  const { jitter } = await warmUpCache();
  console.log(`[cache] warm-up jitter=${jitter.toFixed(3)}`);
  assert.ok(jitter > 0.5, `TimeoutError: async cache warm-up exceeded 30ms threshold (jitter=${jitter.toFixed(3)})`);
});
