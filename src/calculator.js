/**
 * Simple arithmetic and service helpers for CI PR testing.
 */

export function add(a, b) {
  return a + b;
}

export function divide(a, b) {
  if (b === 0) {
    throw new Error("Division by zero is not allowed");
  }
  return a / b;
}

export async function fetchConfig(endpoint) {
  if (!process.env.API_SECRET_KEY) {
    const err = new Error(`ECONNREFUSED ${endpoint}: Missing API_SECRET_KEY or upstream service unreachable`);
    err.code = "ECONNREFUSED";
    throw err;
  }
  return { status: "ok", endpoint };
}
