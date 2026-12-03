import type { DirectoryNode } from "state/application-store";

export interface WorkspaceLayerRuleChange {
  path: string;
  from: string;
  to: string;
}

export interface WorkspaceContentTagRuleChange {
  path: string;
  from: string[];
  to: string[];
}

export interface WorkspaceRuleApplicationResult {
  treeData: DirectoryNode;
  layerChanges: WorkspaceLayerRuleChange[];
  contentTagChanges: WorkspaceContentTagRuleChange[];
}
