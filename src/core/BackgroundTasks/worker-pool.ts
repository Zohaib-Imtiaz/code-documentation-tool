import type {
  BackgroundTask,
  PendingWorkerJob,
  WorkerJobOptions,
  WorkerPoolDependencies,
  WorkerSlot,
} from "core/BackgroundTasks/worker-pool.d";
import type {
  TaskProgressValue,
  WorkspaceTaskKind,
  WorkspaceTaskMap,
  WorkspaceWorkerRequest,
  WorkspaceWorkerResponse,
} from "workers/WorkspaceProcessing/workspace-protocol.d";

let nextTaskId = 0;

/** Implements abortError within core/BackgroundTasks/worker-pool; produces new DOMException("Processing cancelled or workspace changed.", "AbortError").
 * @returns DOMException produced by the described calculation or render.
 */
const abortError = (): DOMException =>
  new DOMException("Processing cancelled or workspace changed.", "AbortError");

export class WorkspaceWorkerPool {
  private readonly queue: PendingWorkerJob[] = [];
  private readonly slots: WorkerSlot[];

  /** Creates a lazy bounded processing pool with the supplied transport, fallback processor and task-status sink. Worker processes are created only when jobs are dispatched.
   * @param dependencies Typed dependencies input.
   * @returns WorkspaceWorkerPool produced by the described calculation or render.
   * @remarks Assignments: this.slots.
   */
  public constructor(private readonly dependencies: WorkerPoolDependencies) {
    this.slots = Array.from(
      { length: Math.max(1, Math.min(2, dependencies.concurrency ?? 2)) },
      /** Runs the Array.from callback; produces ({ worker: null, job: null, timer: null }). No arguments. Returns: { worker: null; job: null; timer: null; }. */ () => ({
        worker: null,
        job: null,
        timer: null,
      }),
    );
  }

  /** Queues a typed task in FIFO order with its revision, freshness predicate and optional AbortSignal. Rejects pre-cancelled/stale work; publishes queued status before scheduling one of the bounded worker lanes.
   * @param kind Typed kind input.
   * @param input Validated command input or unknown external data to validate before use.
   * @param options Typed behavior, resource, cancellation or callback configuration for this operation.
   * @returns Promise of WorkspaceTaskMap[K]["result"]; rejection follows the stated failure/guard contract.
   * @remarks Branches on options.signal?.aborted || !options.isCurrent().
   */
  public run<K extends WorkspaceTaskKind>(
    kind: K,
    input: WorkspaceTaskMap[K]["input"],
    options: WorkerJobOptions,
  ): Promise<WorkspaceTaskMap[K]["result"]> {
    if (options.signal?.aborted || !options.isCurrent()) return Promise.reject(abortError());
    const id = `workspace-task-${++nextTaskId}`;
    const request = { id, revision: options.revision, kind, input } as WorkspaceWorkerRequest;
    return new Promise<WorkspaceTaskMap[WorkspaceTaskKind]["result"]>(
      /** Runs the local callback; delegates to performance.now, options.signal?.addEventListener, this.queue.push, this.dependencies.onTask, this.pump. Inputs: resolve, reject. Returns: void; effect only. Updates: job.cleanup. */ (
        resolve,
        reject,
      ) => {
        const task: BackgroundTask = {
          id,
          revision: options.revision,
          title: options.title,
          status: "queued",
          backend: "worker",
          progress: { phase: "Waiting for processing" },
          startedAt: performance.now(),
        };
        const job: PendingWorkerJob = {
          request,
          options,
          task,
          resolve,
          reject,
          /** Implements cleanup within core/BackgroundTasks/worker-pool; produces undefined. No arguments. Returns: undefined. */ cleanup:
            () => undefined,
          done: false,
        };

        /** Implements abort within core/BackgroundTasks/worker-pool; produces this.cancel(id).
         * @returns No return value; applies the described interaction or side effect.
         */
        const abort = (): void => this.cancel(id);
        options.signal?.addEventListener("abort", abort, { once: true });
        job.cleanup =
          /** Runs the local callback; produces options.signal?.removeEventListener("abort", abort). No arguments. Returns: void | undefined. */ () =>
            options.signal?.removeEventListener("abort", abort);
        this.queue.push(job);
        this.dependencies.onTask(task);
        this.pump();
      },
    ) as Promise<WorkspaceTaskMap[K]["result"]>;
  }

  /** Removes a queued job or terminates the lane running an active job, rejects it with AbortError and schedules the next waiting task. Completed jobs remain settled.
   * @param id Typed id input.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on queued; !slot?.job. Assignments: slot.worker.
   */
  public cancel(id: string): void {
    const queued = this.queue.find(
      /** Runs the this.queue.find; produces job.request.id === id. Inputs: job. Returns: boolean. */ (
        job,
      ) => job.request.id === id,
    );
    if (queued) {
      this.queue.splice(this.queue.indexOf(queued), 1);
      this.finish(null, queued, abortError());
      this.pump();
      return;
    }
    const slot = this.slots.find(
      /** Runs the this.slots.find; produces candidate.job?.request.id === id. Inputs: candidate. Returns: boolean. */ (
        candidate,
      ) => candidate.job?.request.id === id,
    );
    if (!slot?.job) return;
    slot.worker?.terminate();
    slot.worker = null;
    this.finish(slot, slot.job, abortError());
    this.pump();
  }

  /** Terminates worker lanes, cancels queued and active jobs and releases owned handlers/timeouts so the pool cannot retain input payloads.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on slot.job. Assignments: slot.worker.
   */
  public dispose(): void {
    for (const job of this.queue.splice(0)) this.finish(null, job, abortError());
    for (const slot of this.slots) {
      slot.worker?.terminate();
      slot.worker = null;
      if (slot.job) this.finish(slot, slot.job, abortError());
    }
  }

  /** Merges one job-status update and sends the new status snapshot to the neutral task store without exposing the job payload.
   * @param job Typed job input.
   * @param change Typed change input.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Assignments: job.task.
   */
  private publish(job: PendingWorkerJob, change: Partial<BackgroundTask>): void {
    job.task = { ...job.task, ...change };
    this.dependencies.onTask(job.task);
  }

  /** Settles a job exactly once, removes its abort/timer/message listeners, releases the lane and publishes completed, cancelled or error status before resolving/rejecting its promise.
   * @param slot Typed slot input.
   * @param job Typed job input.
   * @param error Typed error input.
   * @param result Typed result input.
   * @param processingMs Typed processingMs input.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on job.done; slot; slot.timer. Assignments: job.done, slot.timer, slot.job, slot.worker.onmessage, slot.worker.onerror.
   */
  private finish(
    slot: WorkerSlot | null,
    job: PendingWorkerJob,
    error?: Error,
    result?: WorkspaceTaskMap[WorkspaceTaskKind]["result"],
    processingMs?: number,
  ): void {
    if (job.done) return;
    job.done = true;
    job.cleanup();
    if (slot) {
      if (slot.timer) clearTimeout(slot.timer);
      slot.timer = null;
      slot.job = null;
      if (slot.worker) {
        slot.worker.onmessage = null;
        slot.worker.onerror = null;
        slot.worker.onmessageerror = null;
      }
    }
    this.publish(job, {
      status: error ? (error.name === "AbortError" ? "cancelled" : "error") : "completed",
      elapsedMs: performance.now() - job.task.startedAt,
      processingMs,
      message: error?.message ?? job.task.message,
      progress: error ? job.task.progress : { ...job.task.progress, phase: "Complete" },
    });
    if (error) job.reject(error);
    else job.resolve(result!);
  }

  /** Publishes progress only when task identity and revision still match the running job; stale progress cannot update another task.
   * @param slot Typed slot input.
   * @param job Typed job input.
   * @param progress Typed progress input.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on job.done || slot.job !== job; !job.options.isCurrent().
   */
  private report(slot: WorkerSlot, job: PendingWorkerJob, progress: TaskProgressValue): void {
    if (job.done || slot.job !== job) return;
    if (!job.options.isCurrent()) {
      this.cancel(job.request.id);
      return;
    }
    this.publish(job, { progress });
  }

  /** Validates message ownership before routing progress, result or error. Domain validation errors reject; transport failure can use the explicit fallback path.
   * @param slot Typed slot input.
   * @param job Typed job input.
   * @param response Typed response input.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on job.done || slot.job !== job || response.id !== job.request.id || response.revision !== j…; !job.options.isCurrent(); response.type === "progress".
   */
  private receive(
    slot: WorkerSlot,
    job: PendingWorkerJob,
    response: WorkspaceWorkerResponse,
  ): void {
    if (
      job.done ||
      slot.job !== job ||
      response.id !== job.request.id ||
      response.revision !== job.request.revision
    )
      return;
    if (!job.options.isCurrent()) {
      this.cancel(job.request.id);
      return;
    }
    if (response.type === "progress") {
      this.report(slot, job, response.progress);
      return;
    }
    this.finish(
      slot,
      job,
      response.type === "error" ? new Error(response.message) : undefined,
      response.type === "result" ? response.result : undefined,
      response.type === "result" ? response.processingMs : undefined,
    );
    this.pump();
  }

  /** Releases the failed worker transport and invokes the shared main-thread processor once, retaining cancellation, timeout and result-freshness checks.
   * @param slot Typed slot input.
   * @param job Typed job input.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on job.done || slot.job !== job || job.task.backend === "fallback". Assignments: slot.worker.
   */
  private fallback(slot: WorkerSlot, job: PendingWorkerJob): void {
    if (job.done || slot.job !== job || job.task.backend === "fallback") return;
    slot.worker?.terminate();
    slot.worker = null;
    this.publish(job, {
      backend: "fallback",
      progress: { phase: "Using main-thread fallback" },
      message:
        "Worker unavailable. Processing uses the main thread; responsiveness can be reduced.",
    });
    const started = performance.now();
    void this.dependencies
      .executeFallback(
        job.request,
        /** Runs the this.dependencies.executeFallback callback; delegates to job.options.isCurrent, abortError, this.report. Inputs: progress. Returns: void; effect only. Guards: job.done || !job.options.isCurrent(). */ (
          progress,
        ) => {
          if (job.done || !job.options.isCurrent()) throw abortError();
          this.report(slot, job, progress);
        },
      )
      .then(
        /** Runs the promise then continuation; delegates to this.finish, job.options.isCurrent, abortError, performance.now, this.pump. Inputs: result. Returns: void; effect only. Guards: job.done || slot.job !== job. */ (
          result,
        ) => {
          if (job.done || slot.job !== job) return;
          this.finish(
            slot,
            job,
            job.options.isCurrent() ? undefined : abortError(),
            result,
            performance.now() - started,
          );
          this.pump();
        },
        /** Runs the promise then continuation; delegates to this.finish, String, this.pump. Inputs: reason. Returns: void; effect only. Guards: job.done || slot.job !== job. */ (
          reason: unknown,
        ) => {
          if (job.done || slot.job !== job) return;
          this.finish(slot, job, reason instanceof Error ? reason : new Error(String(reason)));
          this.pump();
        },
      );
  }

  /** Assigns waiting fresh jobs to idle lanes, lazily creates module workers and installs bounded timeouts. Worker startup failures use the labeled fallback instead of dropping tasks.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on slot.job; !job; !job.options.isCurrent() || job.options.signal?.aborted. Assignments: slot.job, slot.timer, slot.worker, slot.worker.onmessage, slot.worker.onerror.
   */
  private pump(): void {
    for (const slot of this.slots) {
      if (slot.job) continue;
      const job = this.queue.shift();
      if (!job) return;
      if (!job.options.isCurrent() || job.options.signal?.aborted) {
        this.finish(null, job, abortError());
        this.pump();
        continue;
      }
      slot.job = job;
      this.publish(job, { status: "running", progress: { phase: "Starting processing" } });
      slot.timer = setTimeout(
        /** Computes the next Timeout state from the supplied previous state; preserves unchanged fields through the returned value. No arguments. Returns: void; effect only. Guards: slot.job !== job. Updates: slot.worker. */ () => {
          if (slot.job !== job) return;
          slot.worker?.terminate();
          slot.worker = null;
          this.finish(
            slot,
            job,
            new Error(
              "Processing timed out. The previous workspace data was retained. Retry the operation.",
            ),
          );
          this.pump();
        },
        this.dependencies.timeoutMs ?? 60_000,
      );
      try {
        slot.worker ??= this.dependencies.createWorker();
        if (!slot.worker) {
          this.fallback(slot, job);
          continue;
        }
        slot.worker.onmessage =
          /** Runs the local callback; produces this.receive(slot, job, event.data). Inputs: event. Returns: void; effect only. */ (
            event,
          ) => this.receive(slot, job, event.data);
        slot.worker.onerror =
          /** Runs the local callback; produces this.fallback(slot, job). No arguments. Returns: void; effect only. */ () =>
            this.fallback(slot, job);
        slot.worker.onmessageerror =
          /** Runs the local callback; produces this.fallback(slot, job). No arguments. Returns: void; effect only. */ () =>
            this.fallback(slot, job);
        slot.worker.postMessage(job.request);
      } catch {
        this.fallback(slot, job);
      }
    }
  }
}
