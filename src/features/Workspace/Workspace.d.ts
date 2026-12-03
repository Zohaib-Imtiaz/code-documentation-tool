import type { WorkspaceCommands } from "runtime/workspace-commands.d";

import type { DetailsCommands } from "features/Details/Details.d";

export interface WorkspaceProps {
  onConnectWorkspace: () => void;
  onLoadSampleProject: () => void;
  commands?: WorkspaceCommands;
  detailsCommands?: DetailsCommands;
}
