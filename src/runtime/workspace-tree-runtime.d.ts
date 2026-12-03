import type { WorkspaceConfiguration } from "core/Workspace/Workspace";

import type { DirectoryNode } from "state/application-store";

export interface WorkspaceTreeCommitOptions {
  selectedPath?: string | null;
  expandedFolders?: Record<string, boolean>;
  focusRootPath?: string | null;
  versionLabel?: string;
  markUnsaved?: boolean;
  configuration?: WorkspaceConfiguration;
}

export type CommitWorkspaceTree = (
  tree: DirectoryNode | null,
  options?: WorkspaceTreeCommitOptions,
) => void;
