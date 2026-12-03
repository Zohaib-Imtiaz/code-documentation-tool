import type { WorkerJobOptions } from "core/BackgroundTasks/worker-pool.d";
import { workspaceWorkerPool } from "runtime/background-task-runtime";
import { processWorkspaceTask } from "workers/WorkspaceProcessing/workspace-processing";
import type {
  WorkspaceTaskMap,
  WorkspaceWorkerRequest,
} from "workers/WorkspaceProcessing/workspace-protocol.d";

export const JSON_WORKER_THRESHOLD_BYTES = 256 * 1024;

/** Chooses direct processing for small JSON and the bounded worker pool above the measured threshold; both routes share validation and freshness checks.
 * @param kind Typed kind input.
 * @param input Validated command input or unknown external data to validate before use.
 * @param size Typed size input.
 * @param options Typed behavior, resource, cancellation or callback configuration for this operation.
 * @returns Promise of WorkspaceTaskMap[K]["result"]; rejection follows the stated failure/guard contract.
 * @remarks Branches on options.signal?.aborted || !options.isCurrent(); size >= JSON_WORKER_THRESHOLD_BYTES; !options.isCurrent().
 * @throws new DOMException("Workspace changed during processing.", "AbortError")
 */
export async function processWorkspaceJson<K extends "import" | "version">(
  kind: K,
  input: WorkspaceTaskMap[K]["input"],
  size: number,
  options: WorkerJobOptions,
): Promise<WorkspaceTaskMap[K]["result"]> {
  if (options.signal?.aborted || !options.isCurrent())
    throw new DOMException("Workspace changed during processing.", "AbortError");
  if (size >= JSON_WORKER_THRESHOLD_BYTES) return workspaceWorkerPool.run(kind, input, options);
  const request = {
    id: "inline-json",
    revision: options.revision,
    kind,
    input,
  } as WorkspaceWorkerRequest;
  const result = processWorkspaceTask(
    request,
    /** Runs the processWorkspaceTask callback; delegates to options.isCurrent. No arguments. Returns: void; effect only. Guards: options.signal?.aborted || !options.isCurrent(). */ () => {
      if (options.signal?.aborted || !options.isCurrent())
        throw new DOMException("Workspace changed during processing.", "AbortError");
    },
  );
  if (!options.isCurrent())
    throw new DOMException("Workspace changed during processing.", "AbortError");
  return result as WorkspaceTaskMap[K]["result"];
}
