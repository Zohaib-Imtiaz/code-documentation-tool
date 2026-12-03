import type { WorkspaceCommands } from "runtime/workspace-commands.d";
import type { TreeFocusState } from "components/Tree/tree-navigation.d";

export interface WorkspaceTreeProps {
  scrollContainer: HTMLElement;
  commands: WorkspaceCommands;
}

export interface WorkspaceTreeFocusState extends TreeFocusState {
  requestedPath: string | null;
}
