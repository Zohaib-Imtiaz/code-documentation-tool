import { processWorkspaceTask } from "workers/WorkspaceProcessing/workspace-processing";
import type {
  WorkspaceWorkerRequest,
  WorkspaceWorkerResponse,
} from "workers/WorkspaceProcessing/workspace-protocol.d";

self.addEventListener(
  "message",
  /** Runs the self.addEventListener callback; delegates to performance.now, processWorkspaceTask, respond, String. Inputs: event. Returns: value specified by the function signature. */ (
    event: MessageEvent<WorkspaceWorkerRequest>,
  ) => {
    const request = event.data,
      started = performance.now();

    /** Posts a typed worker response to the requesting pool; requests and results retain their task and revision identifiers.
     * @param response Typed response input.
     * @returns No return value; applies the described interaction or side effect.
     */
    const respond = (response: WorkspaceWorkerResponse): void => self.postMessage(response);
    try {
      const result = processWorkspaceTask(
        request,
        /** Runs the processWorkspaceTask callback; produces respond({ id: request.id, revision: request.revision, type: "progress", progress }). Inputs: progress. Returns: value specified by the function signature. */ (
          progress,
        ) => respond({ id: request.id, revision: request.revision, type: "progress", progress }),
      );
      respond({
        id: request.id,
        revision: request.revision,
        type: "result",
        result,
        processingMs: performance.now() - started,
      });
    } catch (reason) {
      respond({
        id: request.id,
        revision: request.revision,
        type: "error",
        message: reason instanceof Error ? reason.message : String(reason),
      });
    }
  },
);
