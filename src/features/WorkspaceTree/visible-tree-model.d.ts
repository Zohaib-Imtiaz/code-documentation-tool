import type { DirectoryNode } from "state/application-store";

export interface VisibleTreeRow {
  node: DirectoryNode;
  depth: number;
  isFolder: boolean;
  isExpanded: boolean;
  isSelected: boolean;
  parentPath: string | null;
  position: number;
  setSize: number;
}

export interface VisibilityContext {
  expandedFolders: Record<string, boolean>;
  selectedPath: string | null;
  focusRootPath: string | null;
  matches: (node: DirectoryNode) => boolean;
  hasMatch: (node: DirectoryNode) => boolean;
}

export interface VisibleTreeModel {
  rows: VisibleTreeRow[];
  matchedNodeCount: number;
  visibleRoot: DirectoryNode | null;
}
