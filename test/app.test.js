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
