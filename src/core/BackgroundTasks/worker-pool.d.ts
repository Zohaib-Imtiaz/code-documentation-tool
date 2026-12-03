import type {
  TaskProgressValue,
  WorkspaceTaskKind,
  WorkspaceTaskMap,
  WorkspaceWorkerRequest,
  WorkspaceWorkerResponse,
} from "workers/WorkspaceProcessing/workspace-protocol.d";
export interface WorkerTransport {
  postMessage(request: WorkspaceWorkerRequest): void;
  terminate(): void;
  onmessage: ((event: { data: WorkspaceWorkerResponse }) => void) | null;
  onerror: (() => void) | null;
  onmessageerror: (() => void) | null;
}
export interface WorkerJobOptions {
  title: string;
  revision: string;
  isCurrent: () => boolean;
  signal?: AbortSignal;
}
export type TaskStatus = "queued" | "running" | "completed" | "cancelled" | "error";
export interface BackgroundTask {
  id: string;
  title: string;
  revision: string;
  status: TaskStatus;
  backend: "worker" | "fallback";
  progress: TaskProgressValue;
  startedAt: number;
  elapsedMs?: number;
  processingMs?: number;
  message?: string;
}
export interface WorkerPoolDependencies {
  createWorker: () => WorkerTransport | null;
  executeFallback: (
    request: WorkspaceWorkerRequest,
    report: (progress: TaskProgressValue) => void,
  ) => Promise<WorkspaceTaskMap[WorkspaceTaskKind]["result"]>;
  onTask: (task: BackgroundTask) => void;
  concurrency?: number;
  timeoutMs?: number;
}
export interface PendingWorkerJob {
  request: WorkspaceWorkerRequest;
  options: WorkerJobOptions;
  task: BackgroundTask;
  resolve: (value: WorkspaceTaskMap[WorkspaceTaskKind]["result"]) => void;
  reject: (error: Error) => void;
  cleanup: () => void;
  done: boolean;
}
export interface WorkerSlot {
  worker: WorkerTransport | null;
  job: PendingWorkerJob | null;
  timer: ReturnType<typeof setTimeout> | null;
}
