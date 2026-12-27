export function createRunner() {
  return new Worker(new URL("./runner.worker.ts", import.meta.url));
}
