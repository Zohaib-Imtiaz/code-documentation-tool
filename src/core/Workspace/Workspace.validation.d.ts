import type { DirectoryNode } from "state/application-store";
import type { WorkspaceConfiguration } from "core/Workspace/Workspace";

export interface WorkspaceImport {
  treeData: DirectoryNode;
  versionLabel?: string;
  layers?: WorkspaceConfiguration["layers"];
  contentTags?: WorkspaceConfiguration["contentTags"];
  layerRules?: WorkspaceConfiguration["layerRules"];
  contentTagRules?: WorkspaceConfiguration["contentTagRules"];
}
