export type WorkspaceSyncStatus = "idle" | "watching" | "syncing" | "error";

export type DirectoryHandleWithValues = FileSystemDirectoryHandle & {
  values(): AsyncIterableIterator<FileSystemFileHandle | FileSystemDirectoryHandle>;
};

export interface WorkspaceSyncOptions<TRootHandle, TTree> {
  rootHandle: TRootHandle;
  intervalMs?: number;
  scan: (signal: AbortSignal) => Promise<TTree>;
  getTree: () => TTree | null;
  onChange: (nextTree: TTree, signal: AbortSignal) => Promise<void> | void;
  onStatus?: (status: WorkspaceSyncStatus) => void;
  onError?: (error: unknown) => void;
  fingerprint: (rootHandle: TRootHandle, signal: AbortSignal) => Promise<string>;
}
