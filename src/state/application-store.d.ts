import type {
  WorkspaceConfiguration,
  WorkspaceConnectionStatus,
  WorkspaceOnboardingState,
  WorkspaceRescanState,
} from "core/Workspace/Workspace";

import type { WorkspaceFilterCriteria } from "core/WorkspaceFilters/WorkspaceFilters";

import type { DocumentationScope, DocumentationWorkItem } from "core/Documentation/Documentation";

import type { VersionSnapshot } from "core/Versions/Versions";

import type { UserSettings } from "user/settings-types";

import type { SavedUserProfile } from "user/profile-service.d";
import type { IconName } from "shared/icons/icon-names.d";

export type NodeType = "file" | "folder";

export interface DirectoryNode {
  name: string;
  type: NodeType;
  path: string;
  description?: string;
  purpose?: string;
  layer?: string;
  contentTags?: string[];
  children?: DirectoryNode[];
  [key: string]: unknown;
}

/** Read-only published node view; editing is performed through a separate draft. */
export interface DirectoryNodeView {
  readonly name: string;
  readonly type: NodeType;
  readonly path: string;
  readonly description?: string;
  readonly purpose?: string;
  readonly layer?: string;
  readonly contentTags?: readonly string[];
  readonly children?: readonly DirectoryNodeView[];
  readonly [key: string]: unknown;
}

export interface TreeUiState {
  treeData: DirectoryNode | null;
  selectedPath: string | null;
  expandedFolders: Record<string, boolean>;
  focusRootPath: string | null;
  visibleCount: number;
  keyboardFocusPath: string | null;
}

export interface ApplicationActivityEntry {
  timestamp?: string;
  date?: string;
  time?: string;
  userId?: string;
  text: string;
}

export interface ApplicationState {
  user: {
    userId: string;
    settings: UserSettings;
  };
  workspace: {
    nodeCount: number;
    visibleNodeCount: number;
    versionLabel: string;
    syncStatus: string;
    hasUnsavedChanges: boolean;
    diskStatus: string;
    connectionStatus: WorkspaceConnectionStatus;
    rootName: string | null;
    configuration: WorkspaceConfiguration;
    onboarding: WorkspaceOnboardingState | null;
    rescan: WorkspaceRescanState | null;
  };
  ui: {
    theme: string;
    preferences: {
      dirty: boolean;
      saving: boolean;
      error: string;
      savedProfile?: SavedUserProfile;
    };
    iconHydration: IconHydrationState;
    addNodeRequest: { id: number; targetPath: string | null } | null;
    detailsEditRequestId: number;
    customIconManagerOpen: boolean;
    tagManagerOpen: boolean;
    feedback: {
      kind: "notice" | "confirm";
      title: string;
      message: string;
      confirmLabel?: string;
      confirmIcon?: IconName;
      requestId: number;
    } | null;
  };
  tree: TreeUiState;
  filters: {
    query: string;
    criteria: WorkspaceFilterCriteria;
    previousExpandedFolders: Record<string, boolean> | null;
  };
  documentation: {
    statusOpen: boolean;
    workspaceHealthOpen: boolean;
    queue: {
      open: boolean;
      scope: DocumentationScope;
      query: string;
      activePath: string | null;
      activeIndex: number;
      rootPath: string | null;
      orderedPaths: string[];
      activeSnapshot: DocumentationWorkItem | null;
    };
  };
  activity: {
    versionLabel: string;
    entries: ApplicationActivityEntry[];
  };
  versions: {
    items: VersionSnapshot[];
    currentIndex: number;
  };
}

export type Listener = () => void;

export type StateUpdater = ApplicationState | ((previous: ApplicationState) => ApplicationState);

export interface IconHydrationState {
  status: "idle" | "loading" | "ready" | "error";
  packId: string;
  message: string;
  missingAssets: number;
}
