// Test adapter only: execute the emitted web-worker algorithm in a real Node worker thread.
import { parentPort, workerData } from "node:worker_threads";
globalThis.self = {
  addEventListener(type, listener) {
    if (type === "message") parentPort.on("message", (data) => listener({ data }));
  },
  postMessage(response) {
    parentPort.postMessage(response);
  },
};
await import(workerData.scriptUrl);
parentPort.postMessage({ type: "ready" });
