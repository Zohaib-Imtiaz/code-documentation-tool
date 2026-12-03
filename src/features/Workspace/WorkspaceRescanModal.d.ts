import type { WorkspaceRescanState, WorkspaceScanSettings } from "core/Workspace/Workspace";

export interface Props {
  open: boolean;
  detail: WorkspaceRescanState | null;
  onClose: () => void;
  onRebuild: (settings: WorkspaceScanSettings) => void | Promise<void>;
  onApply: () => void;
}
