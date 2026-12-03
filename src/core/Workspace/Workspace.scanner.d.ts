import type { DirectoryNode } from "state/application-store";
import type { WorkspaceConfiguration } from "core/Workspace/Workspace";

import type { WorkspaceIgnoreRule } from "core/Workspace/Workspace.ignore";

export type IterableDirectoryHandle = FileSystemDirectoryHandle & {
  values(): AsyncIterableIterator<FileSystemFileHandle | FileSystemDirectoryHandle>;
};

export interface WorkspaceScannerOptions {
  configuration: WorkspaceConfiguration;
  ignoreRules: readonly WorkspaceIgnoreRule[];
  onWarning?: (message: string, reason?: unknown) => void;
  signal?: AbortSignal;
}

export interface WorkspaceScanJob {
  directory: FileSystemDirectoryHandle;
  node: DirectoryNode;
  relativePath: string;
}
