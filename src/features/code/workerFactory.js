export function createRunner() {
  return new Worker(new URL("./runner.worker.js", import.meta.url));
}
