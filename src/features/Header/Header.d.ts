import type { ApplicationState, DirectoryNode } from "state/application-store";
import type { UserSettingsCommands } from "features/Header/UserSettingsDialog.d";

export interface HeaderActivityLog {
  timestamp?: string;
  date?: string;
  time?: string;
  userId?: string;
  text: string;
}

export interface HeaderVersionSnapshot {
  versionLabel: string;
  timestamp: string;
  persisted?: boolean;
  intent?: string;
  done?: string;
  treeData: DirectoryNode;
  logs?: HeaderActivityLog[];
}

export interface HeaderSelectOption {
  value: string;
  label: string;
  color?: string;
}

export interface HeaderFeatureSnapshot {
  hasWorkspace: boolean;
  selectedPath: string | null;
  folders: HeaderSelectOption[];
  layers: HeaderSelectOption[];
  contentTags: HeaderSelectOption[];
  versions: HeaderVersionSnapshot[];
  currentVersionIndex: number;
}

export interface AddNodeInput {
  targetPath: string;
  name: string;
  type: "file" | "folder";
  layer: string;
  contentTags: readonly string[];
  description: string;
  purpose: string;
}

export interface SaveVersionInput {
  intent: string;
  done: string;
}

export interface HeaderFeatureCommands {
  getSnapshot: (source?: HeaderSnapshotSource) => HeaderFeatureSnapshot;
  loadSampleProject: () => void | Promise<void>;
  addNode: (input: AddNodeInput) => void | Promise<void>;
  saveVersion: (
    input: SaveVersionInput,
  ) => HeaderVersionSnapshot | void | Promise<HeaderVersionSnapshot | void>;
  loadVersion: (index: number) => void | Promise<void>;
  importJson: (file: File) => void | Promise<void>;
  exportJson: () => void | Promise<void>;
  exportMarkdown: () => void | Promise<void>;
}

export interface HeaderSnapshotSource {
  tree: Pick<ApplicationState["tree"], "treeData" | "selectedPath">;
  workspace: Pick<ApplicationState["workspace"], "configuration">;
  versions: ApplicationState["versions"];
}

export interface VersionComparison {
  added: string[];
  removed: string[];
  moved: Array<{ from: string; to: string }>;
  documentation: string[];
  layers: Array<{ path: string; from: string; to: string }>;
  contentTags: Array<{ path: string; from: string[]; to: string[] }>;
  nodeTypes: Array<{ path: string; from: string; to: string }>;
}

export interface HeaderProps {
  onConnectWorkspace: () => void | Promise<void>;
  onRescanWorkspace: () => void | Promise<void>;
  onToggleTheme: () => void | Promise<void>;
  commands?: HeaderFeatureCommands;
  userSettingsCommands?: UserSettingsCommands;
  /** Allows an isolated consumer to own notices alongside its injected commands. */
  onNotice?: (notice: { title: string; message: string }) => void;
  /** Embedded feature previews keep the page's main heading distinct from the header identity. */
  headingLevel?: 1 | 2;
}
