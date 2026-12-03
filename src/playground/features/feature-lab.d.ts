import type { DetailsCommands } from "features/Details/Details.d";
import type { DocumentationQueueCommands } from "features/Documentation/DocumentationQueue.d";
import type { HeaderFeatureCommands } from "features/Header/Header.d";
import type { UserSettingsCommands } from "features/Header/UserSettingsDialog.d";
import type { ToolbarCommands } from "features/Toolbar/Toolbar.d";
import type { TagManagerDialogProps } from "features/Toolbar/TagManagerDialog.d";
import type { WorkspaceCommands } from "runtime/workspace-commands.d";
import type { ApplicationStore } from "state/application-store";

export type FeatureName =
  | "Header"
  | "Toolbar"
  | "Worktree"
  | "Node Details"
  | "Filters"
  | "Add Node"
  | "Manage Tags"
  | "Version History"
  | "Save Version"
  | "User Settings"
  | "Documentation Queue"
  | "Activity Log"
  | "Workspace Connect"
  | "Workspace Sync";
export type FeatureScenario = "ready" | "empty" | "busy" | "error";
export interface FeatureConfirmation {
  request: () => Promise<boolean>;
  settle: (confirmed: boolean) => void;
}
export interface FeatureCommands {
  header: HeaderFeatureCommands;
  toolbar: ToolbarCommands;
  tree: WorkspaceCommands;
  details: DetailsCommands;
  tags: NonNullable<TagManagerDialogProps["commands"]>;
  settings: UserSettingsCommands;
  queue: DocumentationQueueCommands;
}
export interface FeatureFixtureProps {
  name: FeatureName;
  scenario: FeatureScenario;
  theme: "light" | "dark";
  onToggleTheme: () => void;
}
export interface FeaturePreviewProps {
  name: FeatureName;
  store: ApplicationStore;
  commands: FeatureCommands;
  log: (message: string) => void;
  onToggleTheme: () => void;
}
