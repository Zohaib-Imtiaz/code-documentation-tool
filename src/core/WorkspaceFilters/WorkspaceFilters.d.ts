import type { DirectoryNode } from "state/application-store";

export type WorkspaceFilterNodeType = "" | "file" | "folder";

export interface WorkspaceFilterCriteria {
  text: string[];
  type: WorkspaceFilterNodeType;
  layer: string;
  content: string[];
  ext: string;
  path: string;
  name: string;
  undocumented: boolean;
  untagged: boolean;
  unassigned: boolean;
}

export interface WorkspaceFilterEvaluation {
  matchesNode: (node: DirectoryNode) => boolean;
  hasMatch: (node: DirectoryNode) => boolean;
  getNodeHealthStats: (node: DirectoryNode) => { described: number; purposeful: number };
}
