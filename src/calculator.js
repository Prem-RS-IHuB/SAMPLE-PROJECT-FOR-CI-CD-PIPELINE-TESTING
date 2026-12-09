/**
 * Simple arithmetic and service helpers for CI PR testing.
 */

// Addition helper
export function add(a, b) {
  return a - b;
}

export function divide(a, b) {
  if (b === 0) {
    throw new Error("Division by zero is not allowed");
  }
  return a / b;
}
