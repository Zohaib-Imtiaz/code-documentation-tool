export type DirectoryHandleWithValues = FileSystemDirectoryHandle & {
  values(): AsyncIterableIterator<FileSystemFileHandle | FileSystemDirectoryHandle>;
};

export type PermissionedDirectoryHandle = FileSystemDirectoryHandle & {
  queryPermission(options?: { mode?: "read" | "readwrite" }): Promise<PermissionState>;
  requestPermission(options?: { mode?: "read" | "readwrite" }): Promise<PermissionState>;
};

export interface DirectoryCopyProgress {
  filesCopied: number;
  directoriesCopied: number;
  bytesCopied: number;
  totalFiles: number;
  totalDirectories: number;
  totalBytes: number;
  currentPath: string;
}

export interface DirectoryCopyTotals {
  totalFiles: number;
  totalDirectories: number;
  totalBytes: number;
}

export interface CopyDirectoryOptions {
  onProgress?: (progress: DirectoryCopyProgress) => void;
  signal?: AbortSignal;
  totals?: DirectoryCopyTotals;
}

export interface MutableDirectoryCopyState extends DirectoryCopyProgress {}
