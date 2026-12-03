import { WorkspaceWorkerPool } from "core/BackgroundTasks/worker-pool";
import { backgroundTaskStore } from "state/background-task-store";
import { createWorkspaceWorker } from "workers/WorkspaceProcessing/browser-worker";
export const workspaceWorkerPool = new WorkspaceWorkerPool({
  createWorker: createWorkspaceWorker,
  onTask: backgroundTaskStore.update,

  /** Yields before running the shared workspace processor on the main thread when worker transport is unavailable; preserves input ownership and cancellation semantics.
   * @param request Typed request input.
   * @param report Typed report input.
   * @returns Promise of FilterResult | { input: WorkspaceImport; configuration: WorkspaceConfiguration; } | VersionSnapshot | DocumentationResult; rejection follows the stated failure/guard contract.
   * @remarks Awaited work: new Promise<void>((resolve) => setTimeout(resolve, 0)); import("workers/WorkspaceProcessing/workspace-processing").
   */
  async executeFallback(request, report) {
    // Yield so status can paint. This is an honest synchronous fallback, not worker parity.
    await new Promise<void>(
      /** Runs the local callback; produces setTimeout(resolve, 0). Inputs: resolve. Returns: Timeout. */ (
        resolve,
      ) => setTimeout(resolve, 0),
    );
    report({ phase: "Preparing fallback input" });
    const { processWorkspaceTask } =
      await import("workers/WorkspaceProcessing/workspace-processing");
    return processWorkspaceTask(structuredClone(request), report);
  },
});
if (import.meta.hot)
  import.meta.hot.dispose(
    /** Runs the import.meta.hot.dispose callback; produces workspaceWorkerPool.dispose(). No arguments. Returns: void; effect only. */ () =>
      workspaceWorkerPool.dispose(),
  );
