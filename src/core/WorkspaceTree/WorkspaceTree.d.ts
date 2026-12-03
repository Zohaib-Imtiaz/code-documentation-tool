import type { DirectoryNode, NodeType } from "state/application-store";

export interface AddWorkspaceTreeNodeInput {
  targetPath: string;
  name: string;
  type: NodeType;
  layer?: string;
  contentTags?: readonly string[];
  description?: string;
  purpose?: string;
}

export interface UpdateWorkspaceTreeNodeInput {
  name: string;
  layer: string;
  contentTags: readonly string[];
  description: string;
  purpose: string;
}

export interface WorkspaceTreeMutation {
  tree: DirectoryNode;
  selectedPath: string;
  affectedPath: string;
}
