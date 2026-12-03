import type { DirectoryNode } from "state/application-store";
import type { CommitWorkspaceTree } from "runtime/workspace-tree-runtime.d";
export interface WorkspaceRescanDependencies {
  scan: (signal?: AbortSignal) => Promise<DirectoryNode>;
  commit: CommitWorkspaceTree;
  startSync: () => Promise<void>;
  stopSync: () => void;
}
