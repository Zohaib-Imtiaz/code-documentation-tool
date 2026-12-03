export type WorkspaceConnectionStatus =
  "unbound" | "connecting" | "onboarding" | "connected" | "error";

export interface WorkspaceScanSettings {
  scanExcludes: string;
  parseGitignore: boolean;
}

export interface WorkspaceRule {
  names: string[];
  paths: string[];
  extensions: string[];
}

export interface WorkspaceConfiguration extends WorkspaceScanSettings {
  layers: Record<string, string>;
  contentTags: Record<string, string>;
  layerRules: Record<string, WorkspaceRule>;
  contentTagRules: Record<string, WorkspaceRule>;
}

export interface WorkspaceRescanDiff {
  added: string[];
  removed: string[];
  moved: Array<{ from: string; to: string }>;
  typeChanged: Array<{ path: string; from: string; to: string }>;
}

export interface WorkspaceOnboardingState extends WorkspaceScanSettings {
  directoryName: string;
}

export interface WorkspaceRescanState extends WorkspaceScanSettings {
  diff: WorkspaceRescanDiff;
}
