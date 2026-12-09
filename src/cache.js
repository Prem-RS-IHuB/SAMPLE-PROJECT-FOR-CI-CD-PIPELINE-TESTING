/**
 * Simulates an async cache warm-up operation.
 */
export async function warmUpCache() {
  await new Promise((resolve) => setTimeout(resolve, 30));
  return { ready: true, jitter: Math.random() };
}
