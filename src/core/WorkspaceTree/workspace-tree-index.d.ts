import type { DirectoryNode } from "state/application-store";
export interface WorkspaceTreeIndex {
  nodes: ReadonlyMap<string, DirectoryNode>;
  folderPaths: readonly string[];
  nodeCount: number;
}
