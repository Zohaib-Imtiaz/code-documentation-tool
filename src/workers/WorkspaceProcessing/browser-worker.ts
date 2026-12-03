import type { WorkerTransport } from "core/BackgroundTasks/worker-pool.d";
import type { WorkspaceWorkerResponse } from "workers/WorkspaceProcessing/workspace-protocol.d";

/** Creates the lazily bundled module worker and adapts message/error/termination events to the typed pool transport.
 * @returns WorkerTransport | null produced by the described calculation or render.
 * @remarks Branches on typeof Worker === "undefined".
 */
export function createWorkspaceWorker(): WorkerTransport | null {
  if (typeof Worker === "undefined") return null;
  const worker = new Worker(new URL("./workspace.worker.ts", import.meta.url), {
    type: "module",
    name: "directory-visualizer-processing",
  });
  const transport: WorkerTransport = {
    /** Implements postMessage within workers/WorkspaceProcessing/browser-worker; produces worker.postMessage(request). Inputs: request. Returns: void; effect only. */ postMessage:
      (request) => worker.postMessage(request),
    /** Implements terminate within workers/WorkspaceProcessing/browser-worker; produces worker.terminate(). No arguments. Returns: void; effect only. */ terminate:
      () => worker.terminate(),
    onmessage: null,
    onerror: null,
    onmessageerror: null,
  };
  worker.addEventListener(
    "message",
    /** Runs the worker.addEventListener callback; produces transport.onmessage?.({ data: event.data }). Inputs: event. Returns: void | undefined. */ (
      event: MessageEvent<WorkspaceWorkerResponse>,
    ) => transport.onmessage?.({ data: event.data }),
  );
  worker.addEventListener(
    "error",
    /** Runs the worker.addEventListener callback; delegates to event.preventDefault, transport.onerror. Inputs: event. Returns: void; effect only. */ (
      event,
    ) => {
      event.preventDefault();
      transport.onerror?.();
    },
  );
  worker.addEventListener(
    "messageerror",
    /** Runs the worker.addEventListener callback; produces transport.onmessageerror?.(). No arguments. Returns: void | undefined. */ () =>
      transport.onmessageerror?.(),
  );
  return transport;
}
