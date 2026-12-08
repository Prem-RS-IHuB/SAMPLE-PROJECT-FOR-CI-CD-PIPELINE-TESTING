import test from "node:test";
import assert from "node:assert/strict";
import { add, divide, fetchConfig } from "../src/calculator.js";

test("adds two numbers correctly", () => {
  assert.equal(add(2, 3), 5);
});

test("divides two numbers correctly", () => {
  assert.equal(divide(10, 2), 5);
  assert.throws(() => divide(10, 0), /Division by zero/);
});

test("connects to external config service", async () => {
  const result = await fetchConfig("https://api.internal.example/config");
  assert.equal(result.status, "ok");
});
