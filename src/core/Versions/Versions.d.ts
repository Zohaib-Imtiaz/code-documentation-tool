import type { WorkspaceConfiguration } from "core/Workspace/Workspace";

import type { ApplicationActivityEntry, DirectoryNode } from "state/application-store";

export interface VersionSnapshot {
  versionLabel: string;
  timestamp: string;
  persisted: boolean;
  draft?: boolean;
  intent?: string;
  done?: string;
  treeData: DirectoryNode;
  filterConfig: Pick<
    WorkspaceConfiguration,
    "layers" | "contentTags" | "layerRules" | "contentTagRules"
  >;
  logs: ApplicationActivityEntry[];
}

export interface VersionManifest {
  latestVersion: string;
  allVersions: Array<
    Pick<VersionSnapshot, "versionLabel"> &
      Partial<Pick<VersionSnapshot, "timestamp" | "intent" | "done">>
  >;
}
