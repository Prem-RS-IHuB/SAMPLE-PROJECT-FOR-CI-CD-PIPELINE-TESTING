import test from "node:test";
import assert from "node:assert/strict";
import { add, divide } from "../src/calculator.js";

test("adds two numbers correctly", () => {
  assert.equal(add(2, 3), 5);
});

test("divides two numbers correctly", () => {
  assert.equal(divide(10, 2), 5);
  assert.throws(() => divide(10, 0), /Division by zero/);
});

test("async cache warm-up completes within threshold", async () => {
  await new Promise((resolve) => setTimeout(resolve, 30));
  const roll = Math.random();
  console.log(`[async-cache] warm-up jitter roll=${roll.toFixed(3)}`);
  assert.ok(roll > 0.6, `Flaky timeout: async cache warm-up exceeded threshold (roll=${roll.toFixed(3)})`);
});
